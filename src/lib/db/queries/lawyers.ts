import {
  and,
  asc,
  count,
  eq,
  gt,
  gte,
  ilike,
  inArray,
  isNotNull,
  lte,
  lt,
  ne,
  sql,
} from "drizzle-orm";
import { cached } from "@/lib/cache";
import { db } from "@/lib/db";
import {
  PUBLIC_LAWYER_COLUMNS,
  malaysianBarMemberSql,
  professionalTitleSql,
  publicCaseAssociationConditions,
  subscriptionTierOrderDesc,
} from "@/lib/db/visibility";
import { mergeRingNeighbors } from "@/lib/directory/helpers";
import { listableLawyer } from "@/lib/lawyers/listable";
import { escapeLike } from "@/lib/search/search-params";
import {
  cases,
  caseLawyers,
  firms,
  lawyerEducation,
  lawyerPracticeAreas,
  lawyers,
  practiceAreas,
} from "@/lib/db/schema";
import type {
  LawyerCardData,
  LawyerSearchParams,
  LawyerSearchResult,
  LawyerWithRelations,
  ExperienceLevel,
} from "@/types/lawyer";

const EXPERIENCE_THRESHOLDS: Record<ExperienceLevel, { min: number; max: number }> = {
  junior: { min: 0, max: 5 },
  mid: { min: 6, max: 15 },
  senior: { min: 16, max: Infinity },
};

export type LawyerCardRow = {
  id: string;
  slug: string;
  name: string;
  photo: string | null;
  bio: string | null;
  state: string | null;
  city: string | null;
  firmName: string | null;
  isVerified: boolean;
  isClaimed: boolean;
  subscriptionTier: "free" | "premium" | "featured";
  yearsAtBar: number | null;
  reviewCount: number | null;
  averageRating: string | null;
  responseRate: string | null;
  barStatus: "active" | "inactive" | "suspended" | "deceased" | "struck_off" | null;
  barMembershipNumber: string | null;
  lastScrapedAt: Date | null;
};

export const lawyerCardSelection = {
  id: lawyers.id,
  slug: lawyers.slug,
  name: lawyers.name,
  photo: lawyers.photo,
  bio: lawyers.bio,
  state: lawyers.state,
  city: lawyers.city,
  firmName: lawyers.firmName,
  isVerified: lawyers.isVerified,
  isClaimed: lawyers.isClaimed,
  subscriptionTier: lawyers.subscriptionTier,
  yearsAtBar: lawyers.yearsAtBar,
  reviewCount: lawyers.reviewCount,
  averageRating: lawyers.averageRating,
  responseRate: lawyers.responseRate,
  barStatus: lawyers.barStatus,
  barMembershipNumber: lawyers.barMembershipNumber,
  lastScrapedAt: lawyers.lastScrapedAt,
};

export function toLawyerCard(
  lawyer: LawyerCardRow,
  practiceAreaMap: Map<string, string[]>
): LawyerCardData {
  return {
    id: lawyer.id,
    slug: lawyer.slug,
    name: lawyer.name,
    photo: lawyer.photo,
    bio: lawyer.bio,
    state: lawyer.state,
    city: lawyer.city,
    firmName: lawyer.firmName,
    isVerified: lawyer.isVerified,
    isClaimed: lawyer.isClaimed,
    subscriptionTier: lawyer.subscriptionTier,
    yearsAtBar: lawyer.yearsAtBar,
    reviewCount: lawyer.reviewCount ?? 0,
    averageRating: lawyer.averageRating,
    responseRate: lawyer.responseRate,
    practiceAreas: practiceAreaMap.get(lawyer.id) ?? [],
    barStatus: lawyer.barStatus,
    barMembershipNumber: lawyer.barMembershipNumber,
    lastScrapedAt: lawyer.lastScrapedAt,
  };
}

export async function getPracticeAreaMap(lawyerIds: string[]): Promise<Map<string, string[]>> {
  const map = new Map<string, string[]>();
  if (lawyerIds.length === 0) return map;

  const rows = await db
    .select({ lawyerId: lawyerPracticeAreas.lawyerId, name: practiceAreas.name })
    .from(lawyerPracticeAreas)
    .innerJoin(
      practiceAreas,
      eq(lawyerPracticeAreas.practiceAreaId, practiceAreas.id)
    )
    .where(inArray(lawyerPracticeAreas.lawyerId, lawyerIds));

  for (const row of rows) {
    const current = map.get(row.lawyerId) ?? [];
    current.push(row.name);
    map.set(row.lawyerId, current);
  }

  return map;
}

function emptySearchResult(page: number): LawyerSearchResult {
  return { lawyers: [], total: 0, page, totalPages: 0, hasMore: false };
}

export type DirectoryLawyerSort =
  | NonNullable<LawyerSearchParams["sort"]>
  | "name"
  | "newest";

export async function searchLawyers(
  params: Omit<LawyerSearchParams, "sort"> & { sort?: DirectoryLawyerSort }
): Promise<LawyerSearchResult> {
  const page = Math.max(1, params.page ?? 1);
  const limit = Math.max(1, params.limit ?? 20);
  const offset = (page - 1) * limit;
  const conditions = [];

  if (!params.showInactive) conditions.push(listableLawyer);

  if (params.practiceArea) {
    const [practiceArea] = await db
      .select({ id: practiceAreas.id })
      .from(practiceAreas)
      .where(eq(practiceAreas.slug, params.practiceArea))
      .limit(1);

    if (!practiceArea) return emptySearchResult(page);

    // A subquery, not a list of ids: one practice area can hold thousands of
    // lawyers, which is too many bind parameters to send per request.
    conditions.push(
      sql`EXISTS (
        SELECT 1 FROM ${lawyerPracticeAreas}
        WHERE ${lawyerPracticeAreas.lawyerId} = ${lawyers.id}
          AND ${lawyerPracticeAreas.practiceAreaId} = ${practiceArea.id}
      )`
    );
  }

  if (params.query) {
    const pattern = `%${escapeLike(params.query)}%`;
    conditions.push(
      sql`(
        ${ilike(lawyers.name, pattern)} OR
        ${ilike(lawyers.firmName, pattern)} OR
        ${ilike(lawyers.bio, pattern)}
      )`
    );
  }

  if (params.state) conditions.push(eq(lawyers.state, params.state));
  if (params.city) conditions.push(eq(lawyers.city, params.city));

  if (params.experienceLevel) {
    const threshold = EXPERIENCE_THRESHOLDS[params.experienceLevel];
    conditions.push(gte(lawyers.yearsAtBar, threshold.min));
    if (threshold.max !== Infinity) conditions.push(lte(lawyers.yearsAtBar, threshold.max));
  }

  const where = and(...conditions);
  const [{ total }] = await db
    .select({ total: count() })
    .from(lawyers)
    .where(where);

  const query = db
    .select(lawyerCardSelection)
    .from(lawyers)
    .where(where);

  switch (params.sort ?? "relevance") {
    case "experience":
      query.orderBy(sql`${lawyers.yearsAtBar} DESC NULLS LAST`, asc(lawyers.id));
      break;
    case "name":
      query.orderBy(asc(lawyers.name), asc(lawyers.id));
      break;
    case "newest":
      query.orderBy(sql`${lawyers.barAdmissionDate} DESC NULLS LAST`, asc(lawyers.id));
      break;
    case "rating":
      query.orderBy(sql`${lawyers.averageRating} DESC NULLS LAST`, asc(lawyers.id));
      break;
    case "reviews":
      query.orderBy(sql`${lawyers.reviewCount} DESC NULLS LAST`, asc(lawyers.id));
      break;
    case "relevance":
    default:
      // Most rows tie on tier; without a final unique key the database may order ties differently per page.
      query.orderBy(
        subscriptionTierOrderDesc(),
        sql`${lawyers.yearsAtBar} DESC NULLS LAST`,
        asc(lawyers.id)
      );
      break;
  }

  const lawyerResults = await query.limit(limit).offset(offset);
  const practiceAreaMap = await getPracticeAreaMap(lawyerResults.map((row) => row.id));
  const lawyerCards = lawyerResults.map((row) =>
    toLawyerCard(row as LawyerCardRow, practiceAreaMap)
  );
  const numericTotal = Number(total);
  const totalPages = Math.ceil(numericTotal / limit);

  return {
    lawyers: lawyerCards,
    total: numericTotal,
    page,
    totalPages,
    hasMore: page < totalPages,
  };
}

export async function getLawyerBySlug(
  slug: string
): Promise<LawyerWithRelations | null> {
  const [row] = await db
    .select({
      ...PUBLIC_LAWYER_COLUMNS,
      firmSlug: firms.slug,
      isMalaysianBarMember: malaysianBarMemberSql,
      professionalTitle: professionalTitleSql,
    })
    .from(lawyers)
    .leftJoin(firms, eq(lawyers.primaryFirmId, firms.id))
    .where(and(eq(lawyers.slug, slug), eq(lawyers.isActive, true)))
    .limit(1);

  if (!row) return null;
  const { firmSlug, ...lawyerRow } = row;

  const [practiceAreasData, educationData, casesData] = await Promise.all([
    db
      .select({
        experienceLevel: lawyerPracticeAreas.experienceLevel,
        yearsExperience: lawyerPracticeAreas.yearsExperience,
        practiceArea: practiceAreas,
      })
      .from(lawyerPracticeAreas)
      .innerJoin(
        practiceAreas,
        eq(lawyerPracticeAreas.practiceAreaId, practiceAreas.id)
      )
      .where(eq(lawyerPracticeAreas.lawyerId, lawyerRow.id)),
    db
      .select({
        id: lawyerEducation.id,
        institution: lawyerEducation.institution,
        degree: lawyerEducation.degree,
        field: lawyerEducation.field,
        graduationYear: lawyerEducation.graduationYear,
      })
      .from(lawyerEducation)
      .where(eq(lawyerEducation.lawyerId, lawyerRow.id))
      .orderBy(sql`${lawyerEducation.graduationYear} DESC NULLS LAST`),
    db
      .select({
        caseId: caseLawyers.caseId,
        role: caseLawyers.role,
        roleDescription: caseLawyers.roleDescription,
        id: cases.id,
        slug: cases.slug,
        title: cases.title,
        category: cases.category,
        status: cases.status,
      })
      .from(caseLawyers)
      .innerJoin(cases, eq(caseLawyers.caseId, cases.id))
      .innerJoin(lawyers, eq(caseLawyers.lawyerId, lawyers.id))
      .where(
        and(
          eq(caseLawyers.lawyerId, lawyerRow.id),
          eq(cases.isPublished, true),
          ...publicCaseAssociationConditions()
        )
      ),
  ]);

  return {
    ...lawyerRow,
    firmSlug: firmSlug ?? null,
    practiceAreas: practiceAreasData.map((paRow) => ({
      practiceArea: paRow.practiceArea,
      experienceLevel: paRow.experienceLevel,
      yearsExperience: paRow.yearsExperience,
    })),
    education: educationData,
    cases: casesData.map((caseRow) => ({
      caseId: caseRow.caseId,
      role: caseRow.role,
      roleDescription: caseRow.roleDescription,
      case: {
        id: caseRow.id,
        slug: caseRow.slug,
        title: caseRow.title,
        category: caseRow.category,
        status: caseRow.status,
      },
    })),
  };
}

export async function getLawyersByPracticeArea(
  practiceAreaSlug: string,
  limit = 20,
  page = 1
): Promise<LawyerSearchResult> {
  return searchLawyers({ practiceArea: practiceAreaSlug, limit, page });
}

export async function getLawyersByLocation(
  state: string,
  city?: string,
  limit = 20,
  page = 1
): Promise<LawyerSearchResult> {
  return searchLawyers({ state, city, limit, page });
}

export async function getFeaturedLawyers(limit = 6): Promise<LawyerCardData[]> {
  const rows = await db
    .select(lawyerCardSelection)
    .from(lawyers)
    .where(listableLawyer)
    .orderBy(
      subscriptionTierOrderDesc(),
      sql`${lawyers.yearsAtBar} DESC NULLS LAST`,
      asc(lawyers.id)
    )
    .limit(Math.max(1, limit));
  const practiceAreaMap = await getPracticeAreaMap(rows.map((row) => row.id));
  return rows.map((row) => toLawyerCard(row as LawyerCardRow, practiceAreaMap));
}

export interface HomepageStats {
  lawyerCount: number;
  firmCount: number;
  activeFirmCount: number;
  stateCount: number;
  practiceAreaCount: number;
  newlyAdmittedCount: number;
}

const STATS_TTL_SECONDS = 900;

/** Live cached directory counts for the homepage and About page (never hardcoded). */
export async function getHomepageStats(): Promise<HomepageStats> {
  return cached("homepage:stats", STATS_TTL_SECONDS, async () => {
    const [
      [lawyerRow],
      [firmRow],
      [activeFirmRow],
      [stateRow],
      [practiceRow],
      [newRow],
    ] = await Promise.all([
      db.select({ total: count() }).from(lawyers).where(listableLawyer),
      db.select({ total: count() }).from(firms),
      db
        .select({ total: count() })
        .from(firms)
        .where(sql`coalesce(${firms.lawyerCount}, 0) >= 1`),
      db
        .select({ total: sql<number>`count(distinct ${lawyers.state})` })
        .from(lawyers)
        .where(and(listableLawyer, isNotNull(lawyers.state))),
      db
        .select({ total: count() })
        .from(practiceAreas)
        .where(eq(practiceAreas.isUserFacing, true)),
      db
        .select({ total: count() })
        .from(lawyers)
        .where(and(listableLawyer, lt(lawyers.yearsAtBar, 1))),
    ]);

    return {
      lawyerCount: Number(lawyerRow?.total ?? 0),
      firmCount: Number(firmRow?.total ?? 0),
      activeFirmCount: Number(activeFirmRow?.total ?? 0),
      stateCount: Number(stateRow?.total ?? 0),
      practiceAreaCount: Number(practiceRow?.total ?? 0),
      newlyAdmittedCount: Number(newRow?.total ?? 0),
    };
  });
}

export async function getLawyerCountsByState(): Promise<
  { state: string; count: number }[]
> {
  return cached("lawyers:counts:state", STATS_TTL_SECONDS, async () => {
    const rows = await db
      .select({ state: lawyers.state, total: count() })
      .from(lawyers)
      .where(and(listableLawyer, isNotNull(lawyers.state)))
      .groupBy(lawyers.state);

    return rows.flatMap((row) =>
      row.state ? [{ state: row.state, count: Number(row.total) }] : []
    );
  });
}

export async function getLawyerCountsByPracticeArea(): Promise<
  { slug: string; name: string; count: number }[]
> {
  return cached("lawyers:counts:practice-area", STATS_TTL_SECONDS, async () => {
    const rows = await db
      .select({
        slug: practiceAreas.slug,
        name: practiceAreas.name,
        total: count(),
      })
      .from(lawyerPracticeAreas)
      .innerJoin(
        practiceAreas,
        eq(lawyerPracticeAreas.practiceAreaId, practiceAreas.id)
      )
      .innerJoin(lawyers, eq(lawyerPracticeAreas.lawyerId, lawyers.id))
      .where(and(listableLawyer, eq(practiceAreas.isUserFacing, true)))
      .groupBy(practiceAreas.slug, practiceAreas.name);

    return rows
      .map((row) => ({ slug: row.slug, name: row.name, count: Number(row.total) }))
      .sort((a, b) => b.count - a.count);
  });
}

/** Up to `limit` other listable lawyers at the same firm. */
export async function getFirmColleagues(
  firmId: string,
  excludeLawyerId: string,
  limit = 6
): Promise<LawyerCardData[]> {
  const safeLimit = Math.max(1, limit);
  const rows = await db
    .select(lawyerCardSelection)
    .from(lawyers)
    .where(
      and(
        eq(lawyers.primaryFirmId, firmId),
        listableLawyer,
        ne(lawyers.id, excludeLawyerId)
      )
    )
    .orderBy(
      subscriptionTierOrderDesc(),
      sql`${lawyers.yearsAtBar} DESC NULLS LAST`,
      asc(lawyers.slug)
    )
    .limit(safeLimit);

  if (rows.length === 0) return [];
  const practiceAreaMap = await getPracticeAreaMap(rows.map((row) => row.id));
  return rows.map((row) => toLawyerCard(row as LawyerCardRow, practiceAreaMap));
}

export async function getNewlyAdmittedLawyers(
  limit = 20,
  page = 1
): Promise<LawyerSearchResult> {
  const safePage = Math.max(1, page);
  const safeLimit = Math.max(1, limit);
  const offset = (safePage - 1) * safeLimit;
  const where = and(listableLawyer, lt(lawyers.yearsAtBar, 1));
  const [{ total }] = await db
    .select({ total: count() })
    .from(lawyers)
    .where(where);
  const rows = await db
    .select(lawyerCardSelection)
    .from(lawyers)
    .where(where)
    .orderBy(sql`${lawyers.yearsAtBar} ASC NULLS LAST`, asc(lawyers.id))
    .limit(safeLimit)
    .offset(offset);
  const practiceAreaMap = await getPracticeAreaMap(rows.map((row) => row.id));
  const lawyerCards = rows.map((row) => toLawyerCard(row as LawyerCardRow, practiceAreaMap));
  const numericTotal = Number(total);
  const totalPages = Math.ceil(numericTotal / safeLimit);

  return {
    lawyers: lawyerCards,
    total: numericTotal,
    page: safePage,
    totalPages,
    hasMore: safePage < totalPages,
  };
}

/**
 * Deterministic ring-hash neighbor query (`slug > currentSlug ORDER BY slug ASC`
 * with wrap-around `slug < currentSlug ORDER BY slug ASC`). Guarantees balanced
 * inbound internal links across all 30k+ lawyers in each state (0% orphans).
 */
export async function getSimilarLawyers(
  lawyerSlug: string,
  limit = 6
): Promise<LawyerCardData[]> {
  const safeLimit = Math.max(1, limit);
  const [target] = await db
    .select({
      id: lawyers.id,
      slug: lawyers.slug,
      state: lawyers.state,
    })
    .from(lawyers)
    .where(eq(lawyers.slug, lawyerSlug))
    .limit(1);
  if (!target) return [];

  async function fetchRing(stateFilter: string | null, max: number): Promise<LawyerCardRow[]> {
    const baseConditions = [listableLawyer];
    if (stateFilter) baseConditions.push(eq(lawyers.state, stateFilter));

    const after = await db
      .select(lawyerCardSelection)
      .from(lawyers)
      .where(and(...baseConditions, gt(lawyers.slug, target.slug)))
      .orderBy(asc(lawyers.slug))
      .limit(max);

    const remaining = max - after.length;
    const before =
      remaining > 0
        ? await db
            .select(lawyerCardSelection)
            .from(lawyers)
            .where(and(...baseConditions, lt(lawyers.slug, target.slug)))
            .orderBy(asc(lawyers.slug))
            .limit(remaining)
        : [];

    return mergeRingNeighbors(
      after as LawyerCardRow[],
      before as LawyerCardRow[],
      target.id,
      max
    );
  }

  let selected = await fetchRing(target.state, safeLimit);

  // If a small state/territory has fewer than `limit` peers, pad from the national ring.
  if (selected.length < safeLimit && target.state) {
    const national = await fetchRing(null, safeLimit + selected.length);
    selected = mergeRingNeighbors(selected, national, target.id, safeLimit);
  }

  if (selected.length === 0) return [];

  const practiceAreaMap = await getPracticeAreaMap(selected.map((row) => row.id));
  return selected.map((lawyer) => toLawyerCard(lawyer, practiceAreaMap));
}
