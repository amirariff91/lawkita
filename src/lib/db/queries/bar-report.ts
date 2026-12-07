/**
 * Live cached SQL aggregations for "State of the Malaysian Legal Profession 2026"
 * (/reports/malaysian-bar-2026).
 *
 * Uses `listableLawyer` and explicit column projections only — never selects
 * private or raw JSONB columns.
 */

import { and, eq, gt, isNotNull, sql } from "drizzle-orm";
import { cached } from "@/lib/cache";
import { CREDENTIAL_HUBS } from "@/lib/constants/credentials";
import { MALAYSIAN_STATES } from "@/lib/constants/locations";
import { db } from "@/lib/db";
import { firms, lawyerPracticeAreas, lawyers, practiceAreas } from "@/lib/db/schema";
import { listableLawyer } from "@/lib/lawyers/listable";

const BAR_REPORT_TTL_SECONDS = 3600;

/**
 * Department of Statistics Malaysia (DOSM) 2024 mid-year Current Population
 * Estimates by state/federal territory (in thousands, converted to persons).
 * Used strictly as transparent denominator for lawyers-per-100,000-residents.
 */
export const DOSM_STATE_POPULATION_2024: Record<string, number> = {
  "Kuala Lumpur": 2_067_500,
  Selangor: 7_362_700,
  Penang: 1_800_400,
  Johor: 4_186_300,
  Perak: 2_569_600,
  "Negeri Sembilan": 1_240_100,
  Melaka: 1_047_100,
  Pahang: 1_668_200,
  Terengganu: 1_232_100,
  Kelantan: 1_888_500,
  Kedah: 2_217_500,
  Perlis: 296_800,
  Sabah: 3_742_200,
  Sarawak: 2_518_100,
  Putrajaya: 120_300,
  Labuan: 100_800,
};

export interface StateDensityRow {
  state: string;
  slug: string;
  lawyerCount: number;
  firmCount: number;
  sharePercent: number;
  population: number | null;
  lawyersPer100k: number | null;
}

export interface TierBucketRow {
  tier: string;
  firmCount: number;
  sharePercent: number;
}

export interface CohortBucketRow {
  cohort: string;
  lawyerCount: number;
  sharePercent: number;
}

export interface PracticeConcentrationRow {
  name: string;
  slug: string;
  lawyerCount: number;
}

export interface CredentialDensityRow {
  slug: string;
  name: string;
  malayName: string;
  lawyerCount: number;
}

export interface BarReportData {
  generatedAt: string;
  totalLawyers: number;
  totalFirms: number;
  activeFirmsWithLawyers: number;
  medianYearsAtBar: number | null;
  lawyersWithAdmissionData: number;
  states: StateDensityRow[];
  firmSizeTiers: TierBucketRow[];
  seniorityCohorts: CohortBucketRow[];
  topPracticeAreas: PracticeConcentrationRow[];
  credentialDensity: CredentialDensityRow[];
}

export function roundOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

export function computeLawyersPer100k(lawyerCount: number, population: number | null): number | null {
  if (!population || population <= 0) return null;
  return roundOneDecimal((lawyerCount / population) * 100_000);
}

export function buildStateDensityRows(
  lawyerCountsByState: Map<string, number>,
  firmCountsByState: Map<string, number>,
  totalLawyers: number,
): StateDensityRow[] {
  const rows: StateDensityRow[] = MALAYSIAN_STATES.map((st) => {
    const lawyerCount = lawyerCountsByState.get(st.name) ?? 0;
    const firmCount = firmCountsByState.get(st.name) ?? 0;
    const population = DOSM_STATE_POPULATION_2024[st.name] ?? null;
    return {
      state: st.name,
      slug: st.slug,
      lawyerCount,
      firmCount,
      sharePercent: totalLawyers > 0 ? roundOneDecimal((lawyerCount / totalLawyers) * 100) : 0,
      population,
      lawyersPer100k: computeLawyersPer100k(lawyerCount, population),
    };
  });
  return rows.sort((a, b) => b.lawyerCount - a.lawyerCount);
}

export async function getBarReport2026(): Promise<BarReportData> {
  return cached("bar-report:2026", BAR_REPORT_TTL_SECONDS, async () => {
    const [
      summaryRows,
      firmSummaryRows,
      lawyersByStateRows,
      firmsByStateRows,
      firmTierRows,
      cohortRows,
      practiceRows,
      credentialRows,
    ] = await Promise.all([
      db
        .select({
          totalLawyers: sql<number>`count(*)`.mapWith(Number),
          lawyersWithAdmissionData: sql<number>`count(${lawyers.yearsAtBar})`.mapWith(Number),
          medianYearsAtBar: sql<number | null>`percentile_cont(0.5) WITHIN GROUP (ORDER BY ${lawyers.yearsAtBar})`,
        })
        .from(lawyers)
        .where(listableLawyer),

      db
        .select({
          totalFirms: sql<number>`count(*)`.mapWith(Number),
          activeFirmsWithLawyers: sql<number>`count(*) FILTER (WHERE coalesce(${firms.lawyerCount}, 0) >= 1)`.mapWith(
            Number,
          ),
        })
        .from(firms),

      db
        .select({
          state: lawyers.state,
          total: sql<number>`count(*)`.mapWith(Number),
        })
        .from(lawyers)
        .where(and(listableLawyer, isNotNull(lawyers.state)))
        .groupBy(lawyers.state),

      db
        .select({
          state: firms.state,
          total: sql<number>`count(*)`.mapWith(Number),
        })
        .from(firms)
        .where(and(isNotNull(firms.state), gt(firms.lawyerCount, 0)))
        .groupBy(firms.state),

      db
        .select({
          tier: sql<string>`CASE
            WHEN ${firms.lawyerCount} = 1 THEN 'Solo (1 lawyer)'
            WHEN ${firms.lawyerCount} BETWEEN 2 AND 5 THEN 'Small (2–5 lawyers)'
            WHEN ${firms.lawyerCount} BETWEEN 6 AND 15 THEN 'Mid-size (6–15 lawyers)'
            WHEN ${firms.lawyerCount} BETWEEN 16 AND 50 THEN 'Large (16–50 lawyers)'
            ELSE 'Mega (51+ lawyers)'
          END`,
          sortOrder: sql<number>`CASE
            WHEN ${firms.lawyerCount} = 1 THEN 1
            WHEN ${firms.lawyerCount} BETWEEN 2 AND 5 THEN 2
            WHEN ${firms.lawyerCount} BETWEEN 6 AND 15 THEN 3
            WHEN ${firms.lawyerCount} BETWEEN 16 AND 50 THEN 4
            ELSE 5
          END`,
          total: sql<number>`count(*)`.mapWith(Number),
        })
        .from(firms)
        .where(gt(firms.lawyerCount, 0))
        .groupBy(sql`1, 2`)
        .orderBy(sql`2`),

      db
        .select({
          cohort: sql<string>`CASE
            WHEN ${lawyers.yearsAtBar} < 3 THEN 'Newly admitted (< 3 years)'
            WHEN ${lawyers.yearsAtBar} BETWEEN 3 AND 7 THEN 'Early-career (3–7 years)'
            WHEN ${lawyers.yearsAtBar} BETWEEN 8 AND 14 THEN 'Mid-career (8–14 years)'
            WHEN ${lawyers.yearsAtBar} BETWEEN 15 AND 24 THEN 'Senior (15–24 years)'
            ELSE 'Veteran (25+ years)'
          END`,
          sortOrder: sql<number>`CASE
            WHEN ${lawyers.yearsAtBar} < 3 THEN 1
            WHEN ${lawyers.yearsAtBar} BETWEEN 3 AND 7 THEN 2
            WHEN ${lawyers.yearsAtBar} BETWEEN 8 AND 14 THEN 3
            WHEN ${lawyers.yearsAtBar} BETWEEN 15 AND 24 THEN 4
            ELSE 5
          END`,
          total: sql<number>`count(*)`.mapWith(Number),
        })
        .from(lawyers)
        .where(and(listableLawyer, isNotNull(lawyers.yearsAtBar)))
        .groupBy(sql`1, 2`)
        .orderBy(sql`2`),

      db
        .select({
          name: practiceAreas.name,
          slug: practiceAreas.slug,
          total: sql<number>`count(distinct ${lawyers.id})`.mapWith(Number),
        })
        .from(lawyerPracticeAreas)
        .innerJoin(practiceAreas, eq(lawyerPracticeAreas.practiceAreaId, practiceAreas.id))
        .innerJoin(lawyers, eq(lawyerPracticeAreas.lawyerId, lawyers.id))
        .where(and(listableLawyer, eq(practiceAreas.isUserFacing, true)))
        .groupBy(practiceAreas.name, practiceAreas.slug)
        .orderBy(sql`count(distinct ${lawyers.id}) DESC`)
        .limit(15),

      Promise.all(
        CREDENTIAL_HUBS.map(async (hub) => {
          const vals = hub.credentials;
          const [row] = await db
            .select({
              total: sql<number>`count(*)`.mapWith(Number),
            })
            .from(lawyers)
            .where(
              and(
                listableLawyer,
                sql`${lawyers.credentials} && ARRAY[${sql.join(
                  vals.map((v) => sql`${v}`),
                  sql`, `,
                )}]::text[]`,
              ),
            );
          return {
            slug: hub.slug,
            name: hub.name,
            malayName: hub.malayName,
            lawyerCount: Number(row?.total ?? 0),
          };
        }),
      ),
    ]);

    const summary = summaryRows[0];
    const firmSummary = firmSummaryRows[0];
    const totalLawyers = Number(summary?.totalLawyers ?? 0);
    const totalFirms = Number(firmSummary?.totalFirms ?? 0);
    const activeFirmsWithLawyers = Number(firmSummary?.activeFirmsWithLawyers ?? 0);
    const lawyersWithAdmissionData = Number(summary?.lawyersWithAdmissionData ?? 0);
    const medianYearsAtBar =
      summary?.medianYearsAtBar !== null && summary?.medianYearsAtBar !== undefined
        ? roundOneDecimal(Number(summary.medianYearsAtBar))
        : null;

    const lawyerStateMap = new Map<string, number>();
    for (const r of lawyersByStateRows) {
      if (r.state) lawyerStateMap.set(r.state, Number(r.total));
    }
    const firmStateMap = new Map<string, number>();
    for (const r of firmsByStateRows) {
      if (r.state) firmStateMap.set(r.state, Number(r.total));
    }

    const states = buildStateDensityRows(lawyerStateMap, firmStateMap, totalLawyers);

    const firmSizeTiers: TierBucketRow[] = firmTierRows.map((r) => ({
      tier: r.tier,
      firmCount: Number(r.total),
      sharePercent: activeFirmsWithLawyers > 0 ? roundOneDecimal((Number(r.total) / activeFirmsWithLawyers) * 100) : 0,
    }));

    const seniorityCohorts: CohortBucketRow[] = cohortRows.map((r) => ({
      cohort: r.cohort,
      lawyerCount: Number(r.total),
      sharePercent:
        lawyersWithAdmissionData > 0 ? roundOneDecimal((Number(r.total) / lawyersWithAdmissionData) * 100) : 0,
    }));

    const topPracticeAreas: PracticeConcentrationRow[] = practiceRows.map((r) => ({
      name: r.name,
      slug: r.slug,
      lawyerCount: Number(r.total),
    }));

    return {
      generatedAt: new Date().toISOString().slice(0, 10),
      totalLawyers,
      totalFirms,
      activeFirmsWithLawyers,
      medianYearsAtBar,
      lawyersWithAdmissionData,
      states,
      firmSizeTiers,
      seniorityCohorts,
      topPracticeAreas,
      credentialDensity: credentialRows.sort((a, b) => b.lawyerCount - a.lawyerCount),
    };
  });
}
