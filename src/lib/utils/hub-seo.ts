/**
 * Pure SEO, title, description, indexability, and Schema.org JSON-LD helpers
 * for LawKita's programmatic hub pages (location, practice area, services,
 * bank panels, languages, and ranked firms).
 *
 * No database access here; every URL is built via `absoluteUrl()` so runtime
 * APP_URL changes apply without rebuilds.
 */

import { absoluteUrl } from "@/lib/env";
import {
  isHubPageIndexable,
  MAX_TITLE_LENGTH,
  TITLE_TEMPLATE_SUFFIX,
  truncateForDescription,
} from "@/lib/utils/seo";

const TITLE_BUDGET = MAX_TITLE_LENGTH - TITLE_TEMPLATE_SUFFIX.length;

export const BANK_PANEL_MIN_FIRMS_FOR_INDEXING = 5;
export const LANGUAGE_MIN_LAWYERS_FOR_INDEXING = 10;

export function isBankPanelHubIndexable(firmCount: number): boolean {
  return Number.isFinite(firmCount) && firmCount >= BANK_PANEL_MIN_FIRMS_FOR_INDEXING;
}

/** Firm location hubs reuse the bank panel firm gate: fewer than 5 listed firms is noindex. */
export const FIRM_LOCATION_MIN_FIRMS_FOR_INDEXING = BANK_PANEL_MIN_FIRMS_FOR_INDEXING;

export function isFirmLocationHubIndexable(firmCount: number): boolean {
  return Number.isFinite(firmCount) && firmCount >= FIRM_LOCATION_MIN_FIRMS_FOR_INDEXING;
}

export function isLanguageHubIndexable(lawyerCount: number): boolean {
  return Number.isFinite(lawyerCount) && lawyerCount >= LANGUAGE_MIN_LAWYERS_FOR_INDEXING;
}

export function isLocationHubIndexable(lawyerCount: number): boolean {
  return Number.isFinite(lawyerCount) && isHubPageIndexable(lawyerCount);
}

export function isPracticeAreaHubIndexable(lawyerCount: number): boolean {
  return Number.isFinite(lawyerCount) && isHubPageIndexable(lawyerCount);
}

export function pickFittingTitle(candidates: readonly string[], page = 1): string {
  const pageSuffix = page > 1 ? ` - Page ${page}` : "";
  const budget = TITLE_BUDGET - pageSuffix.length;
  const chosen = candidates.find((c) => c.length <= budget) ?? candidates[candidates.length - 1];
  return `${chosen}${pageSuffix}`;
}

export function buildStateHubTitle(
  stateName: string,
  lawyerCount: number,
  firmCount: number,
  page = 1
): string {
  const candidates: string[] = [];
  if (lawyerCount > 0 && firmCount > 0) {
    candidates.push(
      `${lawyerCount.toLocaleString("en-MY")} Lawyers & ${firmCount.toLocaleString("en-MY")} Firms in ${stateName}`
    );
  }
  if (lawyerCount > 0) {
    candidates.push(`${lawyerCount.toLocaleString("en-MY")} Lawyers in ${stateName}, Malaysia`);
  }
  candidates.push(`Lawyers in ${stateName}, Malaysia`, `Lawyers in ${stateName}`);
  return pickFittingTitle(candidates, page);
}

export function buildStateHubDescription(
  stateName: string,
  lawyerCount: number,
  firmCount: number,
  cityCount: number
): string {
  if (lawyerCount > 0 && firmCount > 0) {
    return truncateForDescription(
      `Browse ${lawyerCount.toLocaleString("en-MY")} Bar-registered lawyers across ${firmCount.toLocaleString("en-MY")} law firms in ${stateName}, Malaysia. Explore ${cityCount} cities, practice areas, courts and services.`
    );
  }
  if (lawyerCount > 0) {
    return truncateForDescription(
      `Browse ${lawyerCount.toLocaleString("en-MY")} Bar-registered lawyers in ${stateName}, Malaysia by city, practice area, language and legal services.`
    );
  }
  return truncateForDescription(
    `Find Bar-registered lawyers and law firms in ${stateName}, Malaysia. Browse by city, practice area, court jurisdiction and legal services.`
  );
}

export function buildCityHubTitle(
  cityName: string,
  stateName: string,
  lawyerCount: number,
  firmCount: number,
  page = 1
): string {
  const place = cityName.toLowerCase() === stateName.toLowerCase() ? cityName : `${cityName}, ${stateName}`;
  const candidates: string[] = [];
  if (lawyerCount > 0 && firmCount > 0) {
    candidates.push(
      `${lawyerCount.toLocaleString("en-MY")} Lawyers & ${firmCount.toLocaleString("en-MY")} Firms in ${place}`
    );
    candidates.push(
      `${lawyerCount.toLocaleString("en-MY")} Lawyers & ${firmCount.toLocaleString("en-MY")} Firms in ${cityName}`
    );
  }
  if (lawyerCount > 0) {
    candidates.push(`${lawyerCount.toLocaleString("en-MY")} Lawyers in ${place}`);
    candidates.push(`${lawyerCount.toLocaleString("en-MY")} Lawyers in ${cityName}`);
  }
  candidates.push(`Lawyers in ${place}`, `Lawyers in ${cityName}`);
  return pickFittingTitle(candidates, page);
}

export function buildCityHubDescription(
  cityName: string,
  stateName: string,
  lawyerCount: number,
  firmCount: number
): string {
  const place = cityName.toLowerCase() === stateName.toLowerCase() ? cityName : `${cityName}, ${stateName}`;
  if (lawyerCount > 0 && firmCount > 0) {
    return truncateForDescription(
      `Find ${lawyerCount.toLocaleString("en-MY")} Bar-registered lawyers across ${firmCount.toLocaleString("en-MY")} law firms in ${place}. Filter by practice area, Commissioner for Oaths, Peguam Syarie and languages.`
    );
  }
  if (lawyerCount > 0) {
    return truncateForDescription(
      `Find ${lawyerCount.toLocaleString("en-MY")} Bar-registered lawyers in ${place}, with firm details, years at the Bar, practice areas and local services.`
    );
  }
  return truncateForDescription(
    `Find Bar-registered lawyers and law firms in ${place}. Browse by practice area, local services and languages spoken.`
  );
}

export function buildBankPanelTitle(
  bankName: string,
  stateName?: string,
  firmCount = 0,
  page = 1
): string {
  const where = stateName ?? "Malaysia";
  const candidates: string[] = [];
  if (firmCount > 0) {
    candidates.push(`${firmCount.toLocaleString("en-MY")} ${bankName} Panel Law Firms in ${where}`);
  }
  candidates.push(
    `${bankName} Panel Lawyers in ${where}`,
    `${bankName} Panel Firms in ${where}`,
    `${bankName} Panel Law Firms`
  );
  return pickFittingTitle(candidates, page);
}

export function buildBankPanelDescription(
  bankName: string,
  stateName?: string,
  firmCount = 0
): string {
  const where = stateName ?? "Malaysia";
  if (firmCount > 0) {
    const noun = firmCount === 1 ? "law firm" : "law firms";
    return truncateForDescription(
      `${firmCount.toLocaleString("en-MY")} ${noun} in ${where} self-declared on the ${bankName} conveyancing and financing panel. View office locations, lawyer counts and contact details.`
    );
  }
  return truncateForDescription(
    `Find ${bankName} panel law firms in ${where} for property conveyancing, loan documentation and refinancing. Confirm current panel status directly with the firm.`
  );
}

function firmPlaceText(cityName: string | undefined, stateName: string): string {
  if (!cityName) return stateName;
  return cityName.toLowerCase() === stateName.toLowerCase() ? cityName : `${cityName}, ${stateName}`;
}

/** Title for `/firms/location/[state]` and `/[state]/[city]`. */
export function buildFirmLocationHubTitle(
  stateName: string,
  cityName: string | undefined,
  firmCount: number,
  page = 1
): string {
  const place = firmPlaceText(cityName, stateName);
  const short = cityName ?? stateName;
  const candidates: string[] = [];
  if (firmCount > 0) {
    const n = firmCount.toLocaleString("en-MY");
    const noun = firmCount === 1 ? "Law Firm" : "Law Firms";
    if (!cityName) candidates.push(`${n} ${noun} in ${stateName}, Malaysia`);
    candidates.push(`${n} ${noun} in ${place}`, `${n} ${noun} in ${short}`);
  }
  if (!cityName) candidates.push(`Law Firms in ${stateName}, Malaysia`);
  candidates.push(`Law Firms in ${place}`, `Law Firms in ${short}`);
  return pickFittingTitle(candidates, page);
}

export function buildFirmLocationHubDescription(
  stateName: string,
  cityName: string | undefined,
  firmCount: number
): string {
  const place = firmPlaceText(cityName, stateName);
  if (firmCount > 0) {
    const noun = firmCount === 1 ? "law firm" : "law firms";
    return truncateForDescription(
      `Browse ${firmCount.toLocaleString("en-MY")} ${noun} in ${place}, Malaysia on LawKita, with listed lawyers, office addresses and contact details where recorded.`
    );
  }
  return truncateForDescription(
    `Browse law firms in ${place}, Malaysia on LawKita, with listed lawyers, office addresses and contact details where recorded.`
  );
}

export function buildLanguageHubTitle(
  languageName: string,
  stateName?: string,
  lawyerCount = 0,
  page = 1
): string {
  const where = stateName ?? "Malaysia";
  const candidates: string[] = [];
  if (lawyerCount > 0) {
    candidates.push(`${lawyerCount.toLocaleString("en-MY")} ${languageName}-Speaking Lawyers in ${where}`);
  }
  candidates.push(
    `${languageName}-Speaking Lawyers in ${where}`,
    `${languageName} Lawyers in ${where}`,
    `${languageName} Lawyers`
  );
  return pickFittingTitle(candidates, page);
}

export function buildLanguageHubDescription(
  languageName: string,
  stateName?: string,
  lawyerCount = 0
): string {
  const where = stateName ?? "Malaysia";
  if (lawyerCount > 0) {
    const noun = lawyerCount === 1 ? "lawyer" : "lawyers";
    return truncateForDescription(
      `${lawyerCount.toLocaleString("en-MY")} ${languageName}-speaking Bar-registered ${noun} in ${where}, with firm details, practice areas and years at the Bar.`
    );
  }
  return truncateForDescription(
    `Find ${languageName}-speaking Bar-registered lawyers in ${where} by practice area, city and firm on LawKita.`
  );
}

export interface HreflangAlternate {
  lang: "en-MY" | "ms-MY" | "x-default";
  href: string;
}

/**
 * Reciprocal EN ↔ BM hreflang alternates for English hub pages paired with `/ms/**`.
 * Preserves `?page=N` on both locales when `!isOutOfRange && page > 1`.
 */
export function buildBilingualHreflang(
  enPath: string,
  msPath: string,
  page = 1,
  isOutOfRange = false
): HreflangAlternate[] {
  const suffix = !isOutOfRange && page > 1 ? `?page=${page}` : "";
  const enUrl = absoluteUrl(`${enPath}${suffix}`);
  const msUrl = absoluteUrl(`${msPath}${suffix}`);
  return [
    { lang: "en-MY", href: enUrl },
    { lang: "ms-MY", href: msUrl },
    { lang: "x-default", href: enUrl },
  ];
}

export interface CollectionListItemInput {
  name: string;
  path: string;
}

/**
 * Valid Schema.org CollectionPage + ItemList JSON-LD for programmatic hubs.
 * Zero null/undefined values, real `numberOfItems`, continuous `position`.
 */
export function buildHubCollectionSchema(input: {
  name: string;
  description: string;
  path: string;
  totalItems: number;
  items: readonly CollectionListItemInput[];
  startPosition?: number;
  inLanguage?: string;
}): Record<string, unknown> {
  const start = Math.max(1, input.startPosition ?? 1);
  const safeTotal = Number.isFinite(input.totalItems) && input.totalItems >= 0 ? input.totalItems : 0;
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: input.name,
    description: input.description,
    url: absoluteUrl(input.path),
    inLanguage: input.inLanguage ?? "en-MY",
    mainEntity: {
      "@type": "ItemList",
      name: input.name,
      numberOfItems: safeTotal,
      itemListElement: input.items.map((item, idx) => ({
        "@type": "ListItem",
        position: start + idx,
        name: item.name,
        url: absoluteUrl(item.path),
      })),
    },
  };
}
