/**
 * Server-side lawyer dashboard queries.
 *
 * Every lawyer lookup is scoped by `lawyerOwnerCondition(userId)` and projects explicit
 * columns (never `scrapedData`, `importData`, `reviewCount`, or `averageRating`).
 */

import { and, asc, count, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  caseLawyers,
  cases,
  claims,
  enquiries,
  lawyerPracticeAreas,
  lawyers,
  messages,
  practiceAreas,
} from "@/lib/db/schema";
import { lawyerOwnerCondition } from "@/lib/db/visibility";

export const DASHBOARD_LAWYER_COLUMNS = {
  id: lawyers.id,
  slug: lawyers.slug,
  name: lawyers.name,
  email: lawyers.email,
  phone: lawyers.phone,
  photo: lawyers.photo,
  bio: lawyers.bio,
  barMembershipNumber: lawyers.barMembershipNumber,
  barAdmissionDate: lawyers.barAdmissionDate,
  barStatus: lawyers.barStatus,
  state: lawyers.state,
  city: lawyers.city,
  address: lawyers.address,
  firmName: lawyers.firmName,
  isVerified: lawyers.isVerified,
  isClaimed: lawyers.isClaimed,
  isActive: lawyers.isActive,
  verifiedAt: lawyers.verifiedAt,
  claimedAt: lawyers.claimedAt,
  subscriptionTier: lawyers.subscriptionTier,
  subscriptionExpiresAt: lawyers.subscriptionExpiresAt,
  yearsAtBar: lawyers.yearsAtBar,
  responseRate: lawyers.responseRate,
  avgResponseTimeHours: lawyers.avgResponseTimeHours,
  caseAssociationOptOut: lawyers.caseAssociationOptOut,
  optOutRequestedAt: lawyers.optOutRequestedAt,
  designation: lawyers.designation,
  qualification: lawyers.qualification,
  linkedin: lawyers.linkedin,
  languages: lawyers.languages,
  standingNote: lawyers.standingNote,
  standingSourceUrl: lawyers.standingSourceUrl,
  createdAt: lawyers.createdAt,
  updatedAt: lawyers.updatedAt,
} as const;

function selectOwnedLawyerRows(userId: string) {
  return db
    .select(DASHBOARD_LAWYER_COLUMNS)
    .from(lawyers)
    .where(lawyerOwnerCondition(userId))
    .orderBy(desc(lawyers.claimedAt))
    .limit(1);
}

type DashboardLawyerRow = Awaited<ReturnType<typeof selectOwnedLawyerRows>>[number];

export type DashboardLawyer = DashboardLawyerRow & {
  pendingEnquiryCount: number;
  practiceAreaIds: string[];
  practiceAreaCount: number;
};

export interface PendingDashboardClaim {
  claimId: string;
  lawyerId: string;
  lawyerName: string;
  lawyerSlug: string;
  verificationMethod: "bar_lookup" | "email" | "document" | null;
  status: string;
  createdAt: Date;
}

/** The signed-in user's claimed lawyer profile (or null), with pending enquiry and practice area counts. */
export async function getOwnedDashboardLawyer(userId: string): Promise<DashboardLawyer | null> {
  const rows = await selectOwnedLawyerRows(userId);
  const row = rows[0];
  if (!row) return null;

  const [pendingRows, practiceAreaIds] = await Promise.all([
    db
      .select({ value: count() })
      .from(enquiries)
      .where(and(eq(enquiries.lawyerId, row.id), eq(enquiries.status, "pending"))),
    getLawyerPracticeAreaIds(row.id),
  ]);

  return {
    ...row,
    pendingEnquiryCount: Number(pendingRows[0]?.value ?? 0),
    practiceAreaIds,
    practiceAreaCount: practiceAreaIds.length,
  };
}

/** The user's newest claim still awaiting review. */
export async function getUserPendingClaim(userId: string): Promise<PendingDashboardClaim | null> {
  const rows = await db
    .select({
      claimId: claims.id,
      lawyerId: lawyers.id,
      lawyerName: lawyers.name,
      lawyerSlug: lawyers.slug,
      verificationMethod: claims.verificationMethod,
      status: claims.status,
      createdAt: claims.createdAt,
    })
    .from(claims)
    .innerJoin(lawyers, eq(claims.lawyerId, lawyers.id))
    .where(and(eq(claims.userId, userId), eq(claims.status, "pending")))
    .orderBy(desc(claims.createdAt))
    .limit(1);
  return rows[0] ?? null;
}

export interface DashboardOverviewStats {
  enquiriesLast30Days: number;
  pendingEnquiries: number;
  totalEnquiries: number;
  respondedEnquiries: number;
  /** 0..100, or null when the lawyer has no enquiries yet. */
  responseRate: number | null;
  /** Average first-response time in hours, or null when there are no responses yet. */
  avgResponseTimeHours: number | null;
}

function toNumberOrNull(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export async function getDashboardOverviewStats(lawyerId: string, now = new Date()): Promise<DashboardOverviewStats> {
  const since = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const [row] = await db
    .select({
      total: count(),
      last30: sql<number>`count(*) filter (where ${gte(enquiries.createdAt, since)})`.mapWith(Number),
      pending: sql<number>`count(*) filter (where ${enquiries.status} = 'pending')`.mapWith(Number),
      responded: sql<number>`count(*) filter (where ${enquiries.firstResponseAt} is not null or ${enquiries.status} = 'responded')`.mapWith(
        Number
      ),
      avgHours: sql<string | null>`avg(${enquiries.responseTimeHours})`,
    })
    .from(enquiries)
    .where(eq(enquiries.lawyerId, lawyerId));

  const total = Number(row?.total ?? 0);
  const responded = Number(row?.responded ?? 0);
  return {
    enquiriesLast30Days: Number(row?.last30 ?? 0),
    pendingEnquiries: Number(row?.pending ?? 0),
    totalEnquiries: total,
    respondedEnquiries: responded,
    responseRate: total > 0 ? Math.round((responded / total) * 100) : null,
    avgResponseTimeHours: toNumberOrNull(row?.avgHours),
  };
}

export async function getLawyerPracticeAreaIds(lawyerId: string): Promise<string[]> {
  const rows = await db
    .select({ id: lawyerPracticeAreas.practiceAreaId })
    .from(lawyerPracticeAreas)
    .where(eq(lawyerPracticeAreas.lawyerId, lawyerId));
  return rows.map((r) => r.id);
}

export interface SelectablePracticeArea {
  id: string;
  name: string;
  slug: string;
  level: number;
  parentId: string | null;
}

/** All user-facing practice areas for the profile form selector. */
export async function getUserFacingPracticeAreas(): Promise<SelectablePracticeArea[]> {
  return db
    .select({
      id: practiceAreas.id,
      name: practiceAreas.name,
      slug: practiceAreas.slug,
      level: practiceAreas.level,
      parentId: practiceAreas.parentId,
    })
    .from(practiceAreas)
    .where(eq(practiceAreas.isUserFacing, true))
    .orderBy(asc(practiceAreas.name));
}

export const DASHBOARD_ENQUIRY_COLUMNS = {
  id: enquiries.id,
  lawyerId: enquiries.lawyerId,
  senderName: enquiries.senderName,
  senderEmail: enquiries.senderEmail,
  senderPhone: enquiries.senderPhone,
  isEmailVerified: enquiries.isEmailVerified,
  caseType: enquiries.caseType,
  urgency: enquiries.urgency,
  description: enquiries.description,
  budgetRange: enquiries.budgetRange,
  timeline: enquiries.timeline,
  isFirstLawyer: enquiries.isFirstLawyer,
  status: enquiries.status,
  viewedAt: enquiries.viewedAt,
  firstResponseAt: enquiries.firstResponseAt,
  responseTimeHours: enquiries.responseTimeHours,
  createdAt: enquiries.createdAt,
  updatedAt: enquiries.updatedAt,
} as const;

export const DASHBOARD_MESSAGE_COLUMNS = {
  id: messages.id,
  enquiryId: messages.enquiryId,
  senderType: messages.senderType,
  content: messages.content,
  createdAt: messages.createdAt,
} as const;

export type DashboardEnquiry = typeof enquiries.$inferSelect;
export type DashboardMessage = Pick<typeof messages.$inferSelect, keyof typeof DASHBOARD_MESSAGE_COLUMNS>;
export type DashboardEnquiryWithMessages = DashboardEnquiry & { messages: DashboardMessage[] };

/** Latest enquiries for a lawyer, each with its chronological message thread. */
export async function getDashboardEnquiries(lawyerId: string, limit = 50): Promise<DashboardEnquiryWithMessages[]> {
  const rows = await db
    .select(DASHBOARD_ENQUIRY_COLUMNS)
    .from(enquiries)
    .where(eq(enquiries.lawyerId, lawyerId))
    .orderBy(desc(enquiries.createdAt))
    .limit(limit);
  if (rows.length === 0) return [];

  const messageRows = await db
    .select(DASHBOARD_MESSAGE_COLUMNS)
    .from(messages)
    .where(
      inArray(
        messages.enquiryId,
        rows.map((r) => r.id)
      )
    )
    .orderBy(asc(messages.createdAt));

  const byEnquiry = new Map<string, DashboardMessage[]>();
  for (const m of messageRows) {
    const list = byEnquiry.get(m.enquiryId) ?? [];
    list.push(m);
    byEnquiry.set(m.enquiryId, list);
  }
  return rows.map((r) => ({ ...r, messages: byEnquiry.get(r.id) ?? [] }));
}

export interface DashboardCaseAssociation {
  caseId: string;
  caseSlug: string;
  caseTitle: string;
  caseCategory: string;
  caseStatus: string;
  role: string;
  roleDescription: string | null;
  isVerified: boolean;
  createdAt: Date;
}

/** Every case association for the lawyer (verified or not) for the settings page. */
export async function getLawyerCaseAssociations(lawyerId: string): Promise<DashboardCaseAssociation[]> {
  return db
    .select({
      caseId: cases.id,
      caseSlug: cases.slug,
      caseTitle: cases.title,
      caseCategory: cases.category,
      caseStatus: cases.status,
      role: caseLawyers.role,
      roleDescription: caseLawyers.roleDescription,
      isVerified: caseLawyers.isVerified,
      createdAt: caseLawyers.createdAt,
    })
    .from(caseLawyers)
    .innerJoin(cases, eq(caseLawyers.caseId, cases.id))
    .where(eq(caseLawyers.lawyerId, lawyerId))
    .orderBy(desc(caseLawyers.createdAt));
}
