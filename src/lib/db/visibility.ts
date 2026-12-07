import { and, eq, sql, type SQL } from "drizzle-orm";
import { caseLawyers, firms, lawyers } from "./schema";

/**
 * Public-safe column projection for `lawyers`.
 * Structurally excludes private/internal columns (`userId`, `scrapedData`, `importData`).
 */
export const PUBLIC_LAWYER_COLUMNS = {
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
  primaryFirmId: lawyers.primaryFirmId,
  firmName: lawyers.firmName,
  isVerified: lawyers.isVerified,
  isClaimed: lawyers.isClaimed,
  isActive: lawyers.isActive,
  verifiedAt: lawyers.verifiedAt,
  claimedAt: lawyers.claimedAt,
  subscriptionTier: lawyers.subscriptionTier,
  subscriptionExpiresAt: lawyers.subscriptionExpiresAt,
  yearsAtBar: lawyers.yearsAtBar,
  courtAppearances: lawyers.courtAppearances,
  reviewCount: lawyers.reviewCount,
  averageRating: lawyers.averageRating,
  responseRate: lawyers.responseRate,
  avgResponseTimeHours: lawyers.avgResponseTimeHours,
  caseAssociationOptOut: lawyers.caseAssociationOptOut,
  optOutRequestedAt: lawyers.optOutRequestedAt,
  lastScrapedAt: lawyers.lastScrapedAt,
  designation: lawyers.designation,
  qualification: lawyers.qualification,
  linkedin: lawyers.linkedin,
  languages: lawyers.languages,
  credentials: lawyers.credentials,
  rankings: lawyers.rankings,
  standingNote: lawyers.standingNote,
  standingSourceUrl: lawyers.standingSourceUrl,
  importedAt: lawyers.importedAt,
  createdAt: lawyers.createdAt,
  updatedAt: lawyers.updatedAt,
} as const;

/**
 * Public-safe column projection for `firms`.
 * Structurally excludes private/internal columns (`ownerId`, `importData`).
 */
export const PUBLIC_FIRM_COLUMNS = {
  id: firms.id,
  name: firms.name,
  slug: firms.slug,
  description: firms.description,
  logo: firms.logo,
  address: firms.address,
  normalizedAddress: firms.normalizedAddress,
  state: firms.state,
  city: firms.city,
  phone: firms.phone,
  email: firms.email,
  website: firms.website,
  isClaimed: firms.isClaimed,
  claimedAt: firms.claimedAt,
  lawyerCount: firms.lawyerCount,
  avgYearsExperience: firms.avgYearsExperience,
  subscriptionTier: firms.subscriptionTier,
  subscriptionExpiresAt: firms.subscriptionExpiresAt,
  postcode: firms.postcode,
  latitude: firms.latitude,
  longitude: firms.longitude,
  fax: firms.fax,
  whatsapp: firms.whatsapp,
  linkedin: firms.linkedin,
  socialLinks: firms.socialLinks,
  foundedYear: firms.foundedYear,
  openingHours: firms.openingHours,
  languages: firms.languages,
  bankPanels: firms.bankPanels,
  legalNetworks: firms.legalNetworks,
  rankings: firms.rankings,
  logoIsLight: firms.logoIsLight,
  importedAt: firms.importedAt,
  createdAt: firms.createdAt,
  updatedAt: firms.updatedAt,
} as const;

/**
 * Mandatory visibility predicate for public lawyer-case associations.
 * Only verified associations for active lawyers who have not opted out may be shown.
 */
export function publicCaseAssociationConditions(): SQL[] {
  return [
    eq(caseLawyers.isVerified, true),
    eq(lawyers.isActive, true),
    eq(lawyers.caseAssociationOptOut, false),
  ];
}

/**
 * Mandatory ownership predicate for lawyer dashboard/edit mutations.
 * Pairs with DB constraint `is_claimed <=> user_id IS NOT NULL`.
 */
export function lawyerOwnerCondition(userId: string): SQL {
  return and(eq(lawyers.isClaimed, true), eq(lawyers.userId, userId))!;
}

/**
 * Numeric paid-tier sort expression: featured (3) > premium (2) > free (1).
 * Avoids alphabetical `DESC` sorting which wrongly ranks `free` above `featured`.
 */
export function subscriptionTierOrderDesc(): SQL {
  return sql`CASE ${lawyers.subscriptionTier} WHEN 'featured' THEN 3 WHEN 'premium' THEN 2 ELSE 1 END DESC`;
}

/**
 * Indexable firm filter (single SQL source of truth for the sitemap, llms.txt
 * and nearby-firm internal links): keep firms with >= 1 listed lawyer OR an
 * address OR a phone number; only truly empty 0-lawyer stubs (neither) are
 * excluded. Mirrors `isFirmIndexable` in `@/lib/directory/helpers` and
 * `@/lib/seo/sitemap`.
 */
export const indexableFirmCondition: SQL = sql`(
  coalesce(${firms.lawyerCount}, 0) >= 1
  OR nullif(trim(${firms.address}), '') IS NOT NULL
  OR nullif(trim(${firms.phone}), '') IS NOT NULL
)`;
