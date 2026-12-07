/**
 * SEO metadata, canonical URL, and high-CTR title/description builders.
 *
 * Every URL helper evaluates `getAppUrl()` per call so runtime APP_URL changes
 * take effect without a rebuild. All copy is strictly factual and neutral.
 */

import { absoluteUrl, getAppUrl } from "@/lib/env";
import {
  buildBreadcrumbListNode,
  buildOrganizationNode,
  buildWebsiteNode,
  type BreadcrumbSchemaItem,
} from "@/lib/seo/schema";

/**
 * Programmatic hub pages (practice area / state / city) are only worth
 * indexing once they list enough lawyers. Below this threshold they are
 * `noindex, follow` and excluded from the sitemap.
 */
export const MIN_LAWYERS_FOR_INDEXING = 10;

/** Whether a hub page listing `lawyerCount` active lawyers may be indexed. */
export function isHubPageIndexable(lawyerCount: number): boolean {
  return Number.isFinite(lawyerCount) && lawyerCount >= MIN_LAWYERS_FOR_INDEXING;
}

/** Generate canonical URL for a lawyer profile. */
export function getLawyerCanonicalUrl(slug: string): string {
  return `${getAppUrl()}/lawyers/${slug}`;
}

/** Generate canonical URL for a firm page. */
export function getFirmCanonicalUrl(slug: string): string {
  return `${getAppUrl()}/firms/${slug}`;
}

/** Generate canonical URL for a case. */
export function getCaseCanonicalUrl(slug: string): string {
  return `${getAppUrl()}/cases/${slug}`;
}

/** Generate canonical URL for a practice area. */
export function getPracticeAreaCanonicalUrl(slug: string): string {
  return `${getAppUrl()}/lawyers/practice-area/${slug}`;
}

/** Generate canonical URL for a state location page. */
export function getStateCanonicalUrl(stateSlug: string): string {
  return `${getAppUrl()}/lawyers/location/${stateSlug}`;
}

/** Generate canonical URL for a city location page. */
export function getCityCanonicalUrl(stateSlug: string, citySlug: string): string {
  return `${getAppUrl()}/lawyers/location/${stateSlug}/${citySlug}`;
}

/** Truncate text for meta descriptions (max 155 chars recommended). */
export function truncateForDescription(text: string, maxLength = 155): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength - 3).trim() + "...";
}

/**
 * Page titles get " | LawKita" appended by the root layout's title template.
 * Google shows roughly 60 characters, so the page's own part gets the rest.
 */
export const TITLE_TEMPLATE_SUFFIX = " | LawKita";
export const MAX_TITLE_LENGTH = 60;
const TITLE_BUDGET = MAX_TITLE_LENGTH - TITLE_TEMPLATE_SUFFIX.length;

/**
 * Lawyer profiles are found by name, often with the firm ("majid & chen
 * subang"). Keeping the firm in the title matters more than staying inside
 * the width Google displays, so these titles may run to 70 characters: the
 * name and firm still match the query when the tail is cut off on screen.
 */
export const MAX_LAWYER_TITLE_LENGTH = 70;
const LAWYER_TITLE_BUDGET = MAX_LAWYER_TITLE_LENGTH - TITLE_TEMPLATE_SUFFIX.length;
const DESCRIPTION_BUDGET = 155;

/** First candidate that fits the title budget, else the shortest (last). */
function firstFittingTitle(candidates: string[], budget = TITLE_BUDGET): string {
  return candidates.find((c) => c.length <= budget) ?? candidates[candidates.length - 1];
}

/**
 * Join sentences in priority order, skipping any that would push the text
 * past `maxLength`. The first sentence is always kept (truncated if needed),
 * so a later fact is never cut mid-word.
 */
function joinWithinBudget(sentences: string[], maxLength = DESCRIPTION_BUDGET): string {
  const [first, ...rest] = sentences.filter(Boolean);
  if (!first) return "";
  let text = truncateForDescription(first, maxLength);
  for (const sentence of rest) {
    if (text.length + 1 + sentence.length <= maxLength) text += ` ${sentence}`;
  }
  return text;
}

/** "Batu Caves, Selangor"; a city that repeats its state is shown once. */
function formatPlace(city?: string | null, state?: string | null): string {
  const parts = [city, state]
    .map((p) => p?.trim())
    .filter((p): p is string => Boolean(p));
  if (parts.length === 2 && parts[0].toLowerCase() === parts[1].toLowerCase()) {
    return parts[0];
  }
  return parts.join(", ");
}

/** Calendar year in Malaysia time (UTC+8), so a midnight-MYT date is not read as the previous year. */
function malaysiaYear(date: Date): number {
  return new Date(date.getTime() + 8 * 60 * 60 * 1000).getUTCFullYear();
}

function collapseWhitespace(text: string): string {
  return text.trim().replace(/\s+/g, " ");
}

function formatRoundedCount(count: number): string {
  if (count >= 1_000) {
    const rounded = Math.floor(count / 100) * 100;
    return `${rounded.toLocaleString("en-US")}+`;
  }
  return count.toLocaleString("en-US");
}

// ============================================================================
// High-CTR Meta Title & Description Builders
// ============================================================================

/**
 * Homepage title (without the " | LawKita" suffix, obeying MAX_TITLE_LENGTH).
 * Targets "find a lawyer" and "find a law firm" in Malaysia directly.
 */
export function getHomeMetaTitle(lawyerCount?: number): string {
  const countLabel =
    typeof lawyerCount === "number" && lawyerCount >= 1000
      ? formatRoundedCount(lawyerCount)
      : null;
  const candidates = [
    ...(countLabel ? [`Find a Lawyer in Malaysia (${countLabel} Listed)`] : []),
    "Find a Lawyer or Law Firm in Malaysia",
    "Find a Lawyer in Malaysia",
  ];
  return firstFittingTitle(candidates);
}

/**
 * Homepage meta description using real dynamic counts (fallback when omitted),
 * obeying the 155-char budget with zero stale copy.
 */
export function getHomeMetaDescription(stats?: {
  lawyerCount?: number;
  firmCount?: number;
}): string {
  const lawyersText =
    typeof stats?.lawyerCount === "number" && stats.lawyerCount > 0
      ? `${formatRoundedCount(stats.lawyerCount)} Malaysian Bar registered lawyers`
      : "Malaysian Bar registered lawyers";
  const firmsText =
    typeof stats?.firmCount === "number" && stats.firmCount > 0
      ? `${formatRoundedCount(stats.firmCount)} law firms`
      : "Malaysian law firms";

  return joinWithinBudget([
    `Search ${lawyersText} and ${firmsText} by practice area, city, bank panel and language.`,
    "Free stamp duty & SRO 2023 calculators.",
  ]);
}

/**
 * A lawyer's meta title, written for searches on the lawyer's own name:
 * name first, then role, firm and city. When the result would run past
 * MAX_LAWYER_TITLE_LENGTH (with the site suffix) the city is dropped first,
 * then the firm. The name itself is never cut.
 *
 * Pass display-formatted names (formatPersonName / formatFirmName).
 */
export function getLawyerMetaTitle(
  name: string,
  firmName?: string | null,
  city?: string | null
): string {
  const firm = firmName?.trim();
  const place = city?.trim();
  const candidates: string[] = [];
  if (firm && place) candidates.push(`${name} – Lawyer at ${firm}, ${place}`);
  if (firm) candidates.push(`${name} – Lawyer at ${firm}`);
  if (!firm && place) candidates.push(`${name} – Lawyer in ${place}`);
  candidates.push(`${name} – Lawyer`);
  return firstFittingTitle(candidates, LAWYER_TITLE_BUDGET);
}

export interface LawyerMetaDescriptionInput {
  /** Display-formatted name. */
  name: string;
  /** Display-formatted firm name. */
  firmName?: string | null;
  city?: string | null;
  state?: string | null;
  barAdmissionDate?: Date | null;
  yearsAtBar?: number | null;
  practiceAreas?: string[];
  credentials?: string[] | null;
  bio?: string | null;
}

/**
 * A lawyer's meta description: only facts present on the row (firm,
 * location, year admitted, practice areas, credentials), most important
 * first, within ~155 characters. Nothing is inferred or invented; a sparse
 * row gives a short description.
 */
export function getLawyerMetaDescription(input: LawyerMetaDescriptionInput): string {
  const place = formatPlace(input.city, input.state);
  const firm = input.firmName?.trim() ? ` at ${input.firmName.trim()}` : "";
  const intro = `${input.name} is a lawyer${firm} in ${place || "Malaysia"}.`;

  let admission = "";
  if (input.barAdmissionDate) {
    admission = `Admitted to the Bar in ${malaysiaYear(input.barAdmissionDate)}.`;
  } else if (input.yearsAtBar && input.yearsAtBar > 0) {
    admission = `${input.yearsAtBar} ${input.yearsAtBar === 1 ? "year" : "years"} at the Bar.`;
  }

  const areas = (input.practiceAreas ?? []).filter(Boolean).slice(0, 3);
  const practice = areas.length > 0 ? `Practice areas: ${areas.join(", ")}.` : "";

  const credentials = (input.credentials ?? []).filter(Boolean).slice(0, 2);
  const credential = credentials.length > 0 ? `${credentials.join("; ")}.` : "";

  const bio = input.bio ? collapseWhitespace(input.bio) : "";

  return joinWithinBudget([
    intro,
    admission,
    practice,
    credential,
    // A self-written bio only fills space when the record has few facts.
    bio && !admission && !practice ? truncateForDescription(bio, 90) : "",
    "View the profile on LawKita.",
  ]);
}

/**
 * A firm's meta title for searches on the firm's name:
 * "<Firm> – Law Firm in <City>", dropping the place, then the role, when
 * it would run past MAX_TITLE_LENGTH with the site suffix.
 *
 * Pass the display-formatted firm name (formatFirmName).
 */
export function getFirmMetaTitle(
  firmName: string,
  city?: string | null,
  state?: string | null
): string {
  const place = city?.trim() || state?.trim() || "Malaysia";
  return firstFittingTitle([
    `${firmName} – Law Firm in ${place}`,
    `${firmName} – Law Firm`,
    firmName,
  ]);
}

export interface FirmMetaDescriptionInput {
  /** Display-formatted firm name. */
  name: string;
  city?: string | null;
  state?: string | null;
  address?: string | null;
  phone?: string | null;
  lawyerCount: number;
  practiceAreas?: string[];
}

/**
 * A firm's meta description from data shown on the page only: location,
 * number of lawyers listed, top practice areas, office address, and whether
 * a phone number is listed.
 */
export function getFirmMetaDescription(input: FirmMetaDescriptionInput): string {
  const place = formatPlace(input.city, input.state) || "Malaysia";
  const count =
    input.lawyerCount > 0
      ? ` with ${input.lawyerCount} ${input.lawyerCount === 1 ? "lawyer" : "lawyers"} listed`
      : "";
  const intro = `${input.name} is a law firm in ${place}${count}.`;

  const areas = (input.practiceAreas ?? []).filter(Boolean).slice(0, 3);
  const practice = areas.length > 0 ? `Practice areas: ${areas.join(", ")}.` : "";

  const address = input.address ? collapseWhitespace(input.address).replace(/[.,]+$/, "") : "";
  const office = address ? `Office: ${address}.` : "";

  const contact = input.phone?.trim()
    ? "Phone number and lawyer profiles on LawKita."
    : input.lawyerCount > 0
      ? "Lawyer profiles on LawKita."
      : "";

  return joinWithinBudget([intro, practice, office, contact]);
}

/**
 * Location hub title (state or city) obeying MAX_TITLE_LENGTH (without suffix).
 */
export function getLocationHubMetaTitle(
  state: string,
  city?: string | null,
  counts?: { lawyers?: number; firms?: number },
  page = 1
): string {
  const pageSuffix = page > 1 ? ` - Page ${page}` : "";
  const fullPlace = formatPlace(city, state) || state;
  const shortPlace = city?.trim() || state;
  const lawyerCount = counts?.lawyers && counts.lawyers > 0 ? counts.lawyers.toLocaleString("en-US") : null;
  const firmCount = counts?.firms && counts.firms > 0 ? counts.firms.toLocaleString("en-US") : null;

  const candidates: string[] = [];
  if (lawyerCount && firmCount) {
    candidates.push(`${lawyerCount} Lawyers & ${firmCount} Firms in ${fullPlace}${pageSuffix}`);
    if (shortPlace !== fullPlace) {
      candidates.push(`${lawyerCount} Lawyers & ${firmCount} Firms in ${shortPlace}${pageSuffix}`);
    }
  }
  if (lawyerCount) {
    candidates.push(`${lawyerCount} Lawyers in ${fullPlace}${pageSuffix}`);
    if (shortPlace !== fullPlace) {
      candidates.push(`${lawyerCount} Lawyers in ${shortPlace}${pageSuffix}`);
    }
  }
  candidates.push(`Lawyers in ${fullPlace}${pageSuffix}`);
  if (shortPlace !== fullPlace) {
    candidates.push(`Lawyers in ${shortPlace}${pageSuffix}`);
  }
  return firstFittingTitle(candidates);
}

/**
 * Location hub meta description obeying 155-char budget with neutral facts only.
 */
export function getLocationHubMetaDescription(
  state: string,
  city?: string | null,
  counts?: { lawyers?: number; firms?: number }
): string {
  const place = formatPlace(city, state) || state;
  const lawyerPart =
    counts?.lawyers && counts.lawyers > 0
      ? `${counts.lawyers.toLocaleString("en-US")} Bar-registered lawyers`
      : "Bar-registered lawyers";
  const firmPart =
    counts?.firms && counts.firms > 0
      ? ` across ${counts.firms.toLocaleString("en-US")} law firms`
      : "";
  return joinWithinBudget([
    `Find ${lawyerPart}${firmPart} in ${place}, Malaysia.`,
    "Filter by practice area, Commissioner for Oaths, Peguam Syarie and languages.",
  ]);
}

/**
 * Practice area hub title obeying MAX_TITLE_LENGTH (without suffix).
 */
export function getPracticeAreaHubMetaTitle(
  areaName: string,
  lawyerCount?: number,
  page = 1
): string {
  const pageSuffix = page > 1 ? ` - Page ${page}` : "";
  const countPrefix =
    typeof lawyerCount === "number" && lawyerCount > 0
      ? `${lawyerCount.toLocaleString("en-US")} `
      : "";
  const candidates: string[] = [];
  if (countPrefix) {
    candidates.push(`${countPrefix}${areaName} Lawyers in Malaysia${pageSuffix}`);
    candidates.push(`${countPrefix}${areaName} Lawyers${pageSuffix}`);
  }
  candidates.push(`${areaName} Lawyers in Malaysia${pageSuffix}`);
  candidates.push(`${areaName} Lawyers${pageSuffix}`);
  return firstFittingTitle(candidates);
}

/**
 * Practice area hub meta description obeying 155-char budget.
 */
export function getPracticeAreaHubMetaDescription(
  areaName: string,
  description?: string | null,
  lawyerCount?: number
): string {
  const countPart =
    typeof lawyerCount === "number" && lawyerCount > 0
      ? `${lawyerCount.toLocaleString("en-US")} `
      : "";
  const intro = `Browse ${countPart}${areaName.toLowerCase()} lawyers in Malaysia with Bar admission details and firm locations.`;
  const summary = description?.trim()
    ? /[.!?]$/.test(description.trim())
      ? description.trim()
      : `${description.trim()}.`
    : "";
  return joinWithinBudget([intro, summary]);
}

// ============================================================================
// Backwards-Compatible Schema Helpers (delegating to src/lib/seo/schema.ts)
// ============================================================================

/** Generate Schema.org BreadcrumbList (used by Breadcrumbs.astro). */
export function getBreadcrumbSchema(items: BreadcrumbSchemaItem[]): object {
  const node = buildBreadcrumbListNode(items);
  return {
    "@context": "https://schema.org",
    ...(node ?? { "@type": "BreadcrumbList", itemListElement: [] }),
  };
}

/** Generate Organization schema for the site. */
export function getOrganizationSchema(): object {
  return {
    "@context": "https://schema.org",
    ...buildOrganizationNode(),
  };
}

/** Generate WebSite schema for the site. */
export function getWebsiteSchema(): object {
  return {
    "@context": "https://schema.org",
    ...buildWebsiteNode(),
  };
}

/** Site-wide share image metadata. */
export const DEFAULT_OG_IMAGES = [
  {
    url: "/og-default.png",
    width: 1200,
    height: 630,
    alt: "LawKita — Malaysian Lawyer and Law Firm Directory",
  },
];

export { absoluteUrl };
