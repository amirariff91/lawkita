// Pure helpers for LawKita directory, profile, case, and static pages:
// deterministic ring-hash merging, thin-firm indexability, pagination URLs,
// bank-panel slugs, factual neutral lawyer summaries, and valid Schema.org JSON-LD.

import { getAppUrl, absoluteUrl } from "@/lib/env";
import { safeHttpUrl, safeImageUrl } from "@/lib/utils/json-ld";
import { formatFirmName, formatPersonName } from "@/lib/utils/name-format";
import { firmPlaceLabel, joinList } from "@/lib/utils/firm-about";
import { hasValidCoordinates, mapOpeningHours, directionsHref } from "@/lib/utils/firm-contact";
import { formatMalaysiaDate } from "@/lib/utils/date";
import type { LawyerWithRelations } from "@/types/lawyer";
import type { FirmWithStats } from "@/lib/db/queries/firms";
import type { CaseWithRelations } from "@/types/case";

/**
 * Recursively strips `null` and `undefined` properties (and empty arrays/objects
 * produced as a result) so emitted JSON-LD never carries null fields.
 */
export function stripNullish<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .map((item) => stripNullish(item))
      .filter((item) => item !== null && item !== undefined) as unknown as T;
  }
  if (value && typeof value === "object" && !(value instanceof Date)) {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (val === null || val === undefined) continue;
      const cleaned = stripNullish(val);
      if (cleaned === null || cleaned === undefined) continue;
      if (Array.isArray(cleaned) && cleaned.length === 0) continue;
      if (
        typeof cleaned === "object" &&
        !Array.isArray(cleaned) &&
        !(cleaned instanceof Date) &&
        Object.keys(cleaned as Record<string, unknown>).length === 0
      ) {
        continue;
      }
      out[key] = cleaned;
    }
    return out as T;
  }
  return value;
}

/**
 * Combines deterministic ring-hash neighbor slices (`slug > current` followed by
 * wrap-around `slug < current`), excluding the current entity and deduplicating
 * by `id` up to `limit`.
 */
export function mergeRingNeighbors<T extends { id: string }>(
  after: readonly T[],
  before: readonly T[],
  excludeId: string,
  limit: number
): T[] {
  const max = Math.max(0, Math.floor(limit));
  if (max === 0) return [];
  const seen = new Set<string>([excludeId]);
  const result: T[] = [];
  for (const list of [after, before]) {
    for (const item of list) {
      if (result.length >= max) return result;
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      result.push(item);
    }
  }
  return result;
}

/**
 * Thin-firm indexability guard:
 * All firm URLs stay live (200 OK). A firm is indexable when it lists at least
 * one lawyer OR has an address OR a phone number; only truly empty 0-lawyer
 * stubs with neither receive `noindex, follow`. Must stay in lockstep with
 * `isFirmIndexable` / `indexableFirmCondition` in `@/lib/seo/sitemap`.
 */
export function isFirmIndexable(firm: {
  lawyerCount: number;
  address?: string | null;
  phone?: string | null;
}): boolean {
  const count = Number.isFinite(firm.lawyerCount) ? firm.lawyerCount : 0;
  if (count > 0) return true;
  return Boolean(firm.address?.trim() || firm.phone?.trim());
}

/** Build a crawlable pagination href, omitting `?page=1` and preserving active params. */
export function buildPageHref(
  basePath: string,
  page: number,
  params?: URLSearchParams
): string {
  const next = new URLSearchParams();
  if (params) {
    for (const [key, value] of params.entries()) {
      if (key === "page") continue;
      if (value.trim() !== "") next.append(key, value);
    }
  }
  if (page > 1) next.set("page", String(page));
  const qs = next.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

/** Compact pagination sequence with ellipses (e.g. [1, "ellipsis", 4, 5, 6, "ellipsis", 20]). */
export function buildPaginationNumbers(
  currentPage: number,
  totalPages: number
): (number | "ellipsis")[] {
  if (totalPages <= 1) return [];
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages = new Set<number>([1, totalPages]);
  for (let p = currentPage - 1; p <= currentPage + 1; p++) {
    if (p >= 1 && p <= totalPages) pages.add(p);
  }
  if (currentPage <= 3) {
    pages.add(2);
    pages.add(3);
    pages.add(4);
  }
  if (currentPage >= totalPages - 2) {
    pages.add(totalPages - 3);
    pages.add(totalPages - 2);
    pages.add(totalPages - 1);
  }
  const sorted = [...pages].sort((a, b) => a - b);
  const output: (number | "ellipsis")[] = [];
  for (let i = 0; i < sorted.length; i++) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1) {
      output.push("ellipsis");
    }
    output.push(sorted[i]);
  }
  return output;
}

const KNOWN_BANK_PANEL_SLUGS: Record<string, string> = {
  maybank: "maybank",
  "malayan banking": "maybank",
  "maybank islamic": "maybank",
  cimb: "cimb",
  "cimb bank": "cimb",
  "cimb islamic": "cimb",
  "public bank": "public-bank",
  "public islamic bank": "public-bank",
  rhb: "rhb",
  "rhb bank": "rhb",
  "rhb islamic": "rhb",
  "hong leong": "hong-leong",
  "hong leong bank": "hong-leong",
  hlb: "hong-leong",
  ambank: "ambank",
  "amislamic bank": "ambank",
  "bank islam": "bank-islam",
  "bank islam malaysia": "bank-islam",
  bsn: "bsn",
  "bank simpanan nasional": "bsn",
  alliance: "alliance",
  "alliance bank": "alliance",
  affin: "affin",
  "affin bank": "affin",
  uob: "uob",
  "uob malaysia": "uob",
  ocbc: "ocbc",
  "ocbc bank": "ocbc",
  hsbc: "hsbc",
  "hsbc bank": "hsbc",
  "standard chartered": "standard-chartered",
  lppsa: "lppsa",
  "bank rakyat": "bank-rakyat",
  "bank muamalat": "bank-muamalat",
  mbsb: "mbsb",
  "mbsb bank": "mbsb",
};

/** Canonical slug for `/firms/bank-panel/[slug]` links. */
export function bankPanelSlug(bankName: string): string {
  const cleaned = bankName.trim().toLowerCase().replace(/\s+/g, " ");
  if (KNOWN_BANK_PANEL_SLUGS[cleaned]) return KNOWN_BANK_PANEL_SLUGS[cleaned];
  return cleaned.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

/** Canonical slug for `/lawyers/language/[slug]` links. */
export function languageHubSlug(language: string): string {
  return language
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function malaysiaYear(date: Date): number {
  return new Date(date.getTime() + 8 * 3_600_000).getUTCFullYear();
}

export interface LawyerNeutralSummaryInput {
  /** Display-formatted name. */
  name: string;
  designation?: string | null;
  /** Display-formatted firm name. */
  firmName?: string | null;
  city?: string | null;
  state?: string | null;
  barAdmissionDate?: Date | null;
  yearsAtBar?: number | null;
  practiceAreas?: readonly string[];
  credentials?: readonly string[] | null;
  languages?: readonly string[] | null;
  qualification?: string | null;
  /** Title recorded by the source ("Advocate (Sabah)", "Peguam Syarie", ...). */
  professionalTitle?: string | null;
  /** Only true when the record supports Malaysian Bar membership. Defaults to false. */
  isMalaysianBarMember?: boolean;
}

/**
 * The role shown for a lawyer: their own designation, else the title the
 * source records, else "Advocate & Solicitor" for recorded Malaysian Bar
 * members, else the neutral "Lawyer". Sabah and Sarawak advocates and Peguam
 * Syarie are not Advocates & Solicitors of the High Court of Malaya.
 */
export function resolveLawyerRole(input: {
  designation?: string | null;
  professionalTitle?: string | null;
  isMalaysianBarMember?: boolean;
}): string {
  return (
    input.designation?.trim() ||
    input.professionalTitle?.trim() ||
    (input.isMalaysianBarMember ? "Advocate & Solicitor" : "Lawyer")
  );
}

/**
 * Generates a factual, neutral 2-3 sentence profile summary strictly from
 * verified database fields. Never invents claims, superlatives, or outcomes.
 */
export function buildLawyerNeutralSummary(input: LawyerNeutralSummaryInput): string {
  const role = resolveLawyerRole(input);
  const isMember = input.isMalaysianBarMember === true;
  const article = /^[aeiou]/i.test(role) ? "an" : "a";
  const firm = input.firmName?.trim();
  const where = firmPlaceLabel(input.city ?? null, input.state ?? null);
  const sentences: string[] = [];

  const atFirm = firm ? ` at ${firm}` : "";
  const inPlace = where ? ` in ${where}` : " in Malaysia";
  sentences.push(`${input.name} is ${article} ${role}${atFirm}${inPlace}.`);

  if (input.barAdmissionDate) {
    const year = malaysiaYear(input.barAdmissionDate);
    const yearsLabel = `${input.yearsAtBar} ${input.yearsAtBar === 1 ? "year" : "years"}`;
    const hasYears = typeof input.yearsAtBar === "number" && input.yearsAtBar > 0;
    if (isMember) {
      const yearsNote = hasYears ? ` (${yearsLabel} at the Bar)` : "";
      sentences.push(`Admitted to the Malaysian Bar in ${year}${yearsNote}.`);
    } else {
      const yearsNote = hasYears ? ` (${yearsLabel} since admission)` : "";
      sentences.push(`Admitted to practice in ${year}${yearsNote}.`);
    }
  } else if (typeof input.yearsAtBar === "number" && input.yearsAtBar > 0) {
    const yearsLabel = `${input.yearsAtBar} ${input.yearsAtBar === 1 ? "year" : "years"}`;
    sentences.push(
      isMember
        ? `Recorded with ${yearsLabel} at the Malaysian Bar.`
        : `Recorded with ${yearsLabel} since admission.`
    );
  }

  const areas = (input.practiceAreas ?? []).map((a) => a.trim()).filter(Boolean).slice(0, 5);
  if (areas.length > 0) {
    sentences.push(`Listed practice areas include ${joinList(areas)}.`);
  }

  const creds = (input.credentials ?? []).map((c) => c.trim()).filter(Boolean).slice(0, 3);
  if (creds.length > 0) {
    sentences.push(`Recorded appointments and panels: ${joinList(creds)}.`);
  }

  const langs = (input.languages ?? []).map((l) => l.trim()).filter(Boolean);
  if (langs.length > 0) {
    sentences.push(`Languages listed: ${joinList(langs)}.`);
  }

  const qual = input.qualification?.trim();
  if (qual && sentences.length < 4) {
    sentences.push(`Academic qualification: ${qual}.`);
  }

  return sentences.join(" ");
}

// ============================================================================
// Valid Schema.org JSON-LD Builders (zero null values, zero invalid types)
// ============================================================================

export function buildLawyerProfileGraphSchema(
  lawyer: LawyerWithRelations,
  canonicalUrl: string
): Record<string, unknown> {
  const displayName = formatPersonName(lawyer.name);
  const displayFirmName = lawyer.firmName ? formatFirmName(lawyer.firmName) : null;
  const personId = `${canonicalUrl}#person`;
  const profileId = `${canonicalUrl}#profile`;
  const image = safeImageUrl(lawyer.photo);
  const linkedin = safeHttpUrl(lawyer.linkedin);
  const firmUrl = lawyer.firmSlug ? absoluteUrl(`/firms/${lawyer.firmSlug}`) : null;

  const isMember = lawyer.isMalaysianBarMember === true;
  const role = resolveLawyerRole(lawyer);

  const hasCredential: Record<string, unknown>[] = [];
  if (isMember && (lawyer.barMembershipNumber || lawyer.barAdmissionDate)) {
    hasCredential.push(
      stripNullish({
        "@type": "EducationalOccupationalCredential",
        credentialCategory: "Malaysian Bar Admission",
        name: lawyer.barMembershipNumber
          ? `Advocate & Solicitor (Bar No. ${lawyer.barMembershipNumber})`
          : "Advocate & Solicitor of the High Court of Malaya",
        recognizedBy: {
          "@type": "Organization",
          name: "Malaysian Bar",
          url: "https://www.malaysianbar.org.my",
        },
        ...(lawyer.barAdmissionDate
          ? { dateCreated: lawyer.barAdmissionDate.toISOString().slice(0, 10) }
          : {}),
      })
    );
  } else if (!isMember && lawyer.barAdmissionDate) {
    // Not recorded with the Malaysian Bar (Sabah or Sarawak advocate, Peguam
    // Syarie, or unknown): state the admission date only, name no body.
    hasCredential.push({
      "@type": "EducationalOccupationalCredential",
      credentialCategory: "Professional Admission",
      name: lawyer.professionalTitle?.trim() || "Admission to legal practice",
      dateCreated: lawyer.barAdmissionDate.toISOString().slice(0, 10),
    });
  }
  for (const cred of lawyer.credentials ?? []) {
    const trimmed = cred?.trim();
    if (!trimmed) continue;
    hasCredential.push({
      "@type": "EducationalOccupationalCredential",
      credentialCategory: "Professional Appointment",
      name: trimmed,
    });
  }

  const alumniOf = lawyer.education
    .filter((edu) => edu.institution?.trim())
    .map((edu) => ({
      "@type": "EducationalOrganization",
      name: edu.institution.trim(),
    }));

  const knowsAbout = lawyer.practiceAreas
    .map((pa) => pa.practiceArea.name?.trim())
    .filter((name): name is string => Boolean(name));

  const knowsLanguage = (lawyer.languages ?? [])
    .map((l) => l?.trim())
    .filter((l): l is string => Boolean(l));

  const address =
    lawyer.address?.trim() || lawyer.city?.trim() || lawyer.state?.trim()
      ? stripNullish({
          "@type": "PostalAddress",
          streetAddress: lawyer.address?.trim() || undefined,
          addressLocality: lawyer.city?.trim() || undefined,
          addressRegion: lawyer.state?.trim() || undefined,
          addressCountry: "MY",
        })
      : undefined;

  const person = stripNullish({
    "@type": "Person",
    "@id": personId,
    name: displayName,
    url: canonicalUrl,
    jobTitle: role,
    description: lawyer.bio?.trim() || undefined,
    image: image ? absoluteUrl(image) : undefined,
    telephone: lawyer.phone?.trim() || undefined,
    email: lawyer.email?.trim() || undefined,
    identifier: lawyer.barMembershipNumber?.trim() || undefined,
    address,
    worksFor: displayFirmName
      ? stripNullish({
          "@type": "LegalService",
          "@id": firmUrl ? `${firmUrl}#org` : undefined,
          name: displayFirmName,
          url: firmUrl ?? undefined,
        })
      : undefined,
    memberOf: isMember
      ? {
          "@type": "Organization",
          name: "Malaysian Bar",
          url: "https://www.malaysianbar.org.my",
        }
      : undefined,
    alumniOf: alumniOf.length > 0 ? alumniOf : undefined,
    hasCredential: hasCredential.length > 0 ? hasCredential : undefined,
    knowsAbout: knowsAbout.length > 0 ? knowsAbout : undefined,
    knowsLanguage: knowsLanguage.length > 0 ? knowsLanguage : undefined,
    sameAs: linkedin ? [linkedin] : undefined,
  });

  const profilePage = stripNullish({
    "@type": "ProfilePage",
    "@id": profileId,
    url: canonicalUrl,
    name: displayName,
    inLanguage: "en-MY",
    dateModified: lawyer.updatedAt ? lawyer.updatedAt.toISOString() : undefined,
    mainEntity: { "@id": personId },
  });

  return {
    "@context": "https://schema.org",
    "@graph": [profilePage, person],
  };
}

export function buildFirmProfileSchema(
  firm: FirmWithStats,
  canonicalUrl: string
): Record<string, unknown> {
  const displayName = formatFirmName(firm.name);
  const logo = safeImageUrl(firm.logo);
  const logoAbs = logo ? absoluteUrl(logo) : undefined;
  const fallbackImage = absoluteUrl("/og-default.png");
  const website = safeHttpUrl(firm.website);
  const linkedin = safeHttpUrl(firm.linkedin);
  const sameAs = [
    ...(website ? [website] : []),
    ...(linkedin ? [linkedin] : []),
    ...(firm.socialLinks ?? [])
      .map((link) => safeHttpUrl(link))
      .filter((link): link is string => Boolean(link)),
  ].filter((url, index, arr) => arr.indexOf(url) === index);

  const address =
    firm.address?.trim() || firm.city?.trim() || firm.state?.trim() || firm.postcode?.trim()
      ? stripNullish({
          "@type": "PostalAddress",
          streetAddress: firm.address?.trim() || undefined,
          addressLocality: firm.city?.trim() || undefined,
          addressRegion: firm.state?.trim() || undefined,
          postalCode: firm.postcode?.trim() || undefined,
          addressCountry: "MY",
        })
      : undefined;

  const geo = hasValidCoordinates(firm.latitude, firm.longitude)
    ? {
        "@type": "GeoCoordinates",
        latitude: firm.latitude,
        longitude: firm.longitude,
      }
    : undefined;

  const hasMap = directionsHref(firm.latitude, firm.longitude) ?? undefined;
  const openingHours = mapOpeningHours(firm.openingHours) ?? undefined;
  const place = firmPlaceLabel(firm.city, firm.state);
  const areaServed = place
    ? [
        { "@type": "Place", name: place },
        { "@type": "Country", name: "Malaysia" },
      ]
    : [{ "@type": "Country", name: "Malaysia" }];

  const knowsAbout = firm.practiceAreas.map((a) => a.trim()).filter(Boolean);
  const knowsLanguage = (firm.languages ?? []).map((l) => l.trim()).filter(Boolean);
  const rankings = (firm.rankings ?? []).map((r) => r.trim()).filter(Boolean);

  const employees = firm.lawyers.slice(0, 50).map((lawyer) => {
    const lawyerUrl = absoluteUrl(`/lawyers/${lawyer.slug}`);
    return {
      "@type": "Person",
      "@id": `${lawyerUrl}#person`,
      name: formatPersonName(lawyer.name),
      url: lawyerUrl,
    };
  });

  return stripNullish({
    "@context": "https://schema.org",
    "@type": "LegalService",
    "@id": `${canonicalUrl}#org`,
    name: displayName,
    url: canonicalUrl,
    description: firm.description?.trim() || undefined,
    image: logoAbs ?? fallbackImage,
    logo: logoAbs,
    telephone: firm.phone?.trim() || undefined,
    faxNumber: firm.fax?.trim() || undefined,
    email: firm.email?.trim() || undefined,
    address,
    geo,
    hasMap,
    openingHours,
    foundingDate:
      typeof firm.foundedYear === "number" &&
      firm.foundedYear >= 1800 &&
      firm.foundedYear <= new Date().getFullYear()
        ? String(firm.foundedYear)
        : undefined,
    areaServed,
    knowsAbout: knowsAbout.length > 0 ? knowsAbout : undefined,
    knowsLanguage: knowsLanguage.length > 0 ? knowsLanguage : undefined,
    numberOfEmployees:
      firm.lawyerCount > 0
        ? { "@type": "QuantitativeValue", value: firm.lawyerCount }
        : undefined,
    employee: employees.length > 0 ? employees : undefined,
    award: rankings.length > 0 ? rankings : undefined,
    sameAs: sameAs.length > 0 ? sameAs : undefined,
  });
}

export function buildCaseArticleSchema(
  caseData: CaseWithRelations,
  canonicalUrl: string,
  description: string
): Record<string, unknown> {
  const appUrl = getAppUrl();
  const safeOg = safeImageUrl(caseData.ogImage);
  const imageUrl = safeOg ? absoluteUrl(safeOg) : absoluteUrl("/og-default.png");

  const mentions = caseData.lawyers.map((entry) => {
    const lawyerUrl = absoluteUrl(`/lawyers/${entry.lawyer.slug}`);
    return {
      "@type": "Person",
      "@id": `${lawyerUrl}#person`,
      name: formatPersonName(entry.lawyer.name),
      url: lawyerUrl,
    };
  });

  const orgRef = {
    "@type": "Organization",
    "@id": `${appUrl}/#org`,
    name: "LawKita",
    url: appUrl,
  };

  return stripNullish({
    "@context": "https://schema.org",
    "@type": "Article",
    "@id": `${canonicalUrl}#article`,
    headline: caseData.title,
    description,
    url: canonicalUrl,
    mainEntityOfPage: canonicalUrl,
    image: imageUrl,
    inLanguage: "en-MY",
    datePublished: (caseData.verdictDate ?? caseData.createdAt).toISOString(),
    dateModified: caseData.updatedAt.toISOString(),
    author: orgRef,
    publisher: {
      ...orgRef,
      logo: {
        "@type": "ImageObject",
        url: absoluteUrl("/og-default.png"),
      },
    },
    about: stripNullish({
      "@type": "Thing",
      name: caseData.title,
      identifier: caseData.caseNumber?.trim() || caseData.citation?.trim() || undefined,
    }),
    mentions: mentions.length > 0 ? mentions : undefined,
  });
}

export function buildDirectoryCollectionSchema(input: {
  name: string;
  description: string;
  url: string;
  total: number;
  items: readonly { name: string; url: string }[];
  startPosition?: number;
}): Record<string, unknown> {
  const start = input.startPosition ?? 1;
  return stripNullish({
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: input.name,
    description: input.description,
    url: input.url,
    inLanguage: "en-MY",
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: input.total,
      itemListElement: input.items.map((item, index) => ({
        "@type": "ListItem",
        position: start + index,
        url: item.url,
        name: item.name,
      })),
    },
  });
}

export function buildStaticPageSchema(input: {
  type: "AboutPage" | "ContactPage" | "WebPage";
  name: string;
  description: string;
  url: string;
}): Record<string, unknown> {
  const appUrl = getAppUrl();
  return stripNullish({
    "@context": "https://schema.org",
    "@type": input.type,
    name: input.name,
    description: input.description,
    url: input.url,
    inLanguage: "en-MY",
    isPartOf: {
      "@type": "WebSite",
      "@id": `${appUrl}/#website`,
      name: "LawKita",
      url: appUrl,
    },
    about: {
      "@type": "Organization",
      "@id": `${appUrl}/#org`,
      name: "LawKita",
      url: appUrl,
    },
  });
}

/** Friendly display date for cases and admission records in Asia/Kuala_Lumpur. */
export function formatDisplayDate(
  date: Date | string | null | undefined,
  style: "long" | "short" = "long"
): string | null {
  return formatMalaysiaDate(date, style);
}
