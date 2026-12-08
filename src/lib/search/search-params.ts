/**
 * Validated parsing of directory query strings. Every value is checked
 * against an allowlist or clamped, so a hand-edited URL can never crash a
 * query (e.g. ?experienceLevel=foo) or ask Postgres for OFFSET 10^15.
 */

export const MAX_PAGE = 500;
const MAX_QUERY_LENGTH = 100;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const experienceLevels = ["junior", "mid", "senior"] as const;
export type ExperienceLevel = (typeof experienceLevels)[number];

export const lawyerSortOptions = ["relevance", "experience", "name", "newest"] as const;
export type LawyerSortOption = (typeof lawyerSortOptions)[number];

export const firmSortOptions = ["lawyers", "experience", "name"] as const;
export type FirmSortOption = (typeof firmSortOptions)[number];

export function parsePage(value: string | null | undefined): number {
  const n = Number.parseInt(value ?? "", 10);
  if (!Number.isFinite(n) || n < 1) return 1;
  return Math.min(n, MAX_PAGE);
}

/**
 * Strict pagination parser that distinguishes valid page numbers from
 * malformed or > MAX_PAGE inputs so callers never canonicalize garbage `?page=` URLs.
 */
export function parseStrictPage(raw: string | null | undefined): {
  page: number;
  isMalformed: boolean;
} {
  if (raw === null || raw === undefined || raw.trim() === "") {
    return { page: 1, isMalformed: false };
  }
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return { page: 1, isMalformed: true };
  const n = Number.parseInt(trimmed, 10);
  if (!Number.isSafeInteger(n) || n < 1 || n > MAX_PAGE) {
    return { page: 1, isMalformed: true };
  }
  return { page: n, isMalformed: false };
}

/**
 * Computes pagination indexability and canonical path so out-of-range or
 * malformed `?page=` values are always `noindex` and never leak into canonicals.
 */
export function resolvePaginationState(
  basePath: string,
  rawPage: string | null | undefined,
  totalPages: number
): {
  page: number;
  isMalformed: boolean;
  isOutOfRange: boolean;
  canonicalPath: string;
} {
  const { page, isMalformed } = parseStrictPage(rawPage);
  const isOutOfRange = isMalformed || (page > 1 && page > Math.max(1, totalPages));
  const canonicalPath = !isOutOfRange && page > 1 ? `${basePath}?page=${page}` : basePath;
  return { page, isMalformed, isOutOfRange, canonicalPath };
}

export function parseQuery(value: string | null | undefined): string {
  return (value ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, MAX_QUERY_LENGTH);
}

export function parseSlug(value: string | null | undefined): string | null {
  const v = (value ?? "").trim().toLowerCase();
  return v && v.length <= 80 && SLUG_RE.test(v) ? v : null;
}

/** Free-text place filter (state or city name or slug), bounded and trimmed. */
export function parsePlace(value: string | null | undefined): string | null {
  const v = parseQuery(value).slice(0, 60);
  return v || null;
}

export function parseEnum<T extends string>(
  value: string | null | undefined,
  allowed: readonly T[],
  fallback: T
): T;
export function parseEnum<T extends string>(
  value: string | null | undefined,
  allowed: readonly T[]
): T | null;
export function parseEnum<T extends string>(
  value: string | null | undefined,
  allowed: readonly T[],
  fallback: T | null = null
): T | null {
  return value && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

export interface LawyerSearchInput {
  query: string;
  practiceArea: string | null;
  state: string | null;
  city: string | null;
  experienceLevel: ExperienceLevel | null;
  showInactive: boolean;
  sort: LawyerSortOption;
  page: number;
}

export function parseLawyerSearch(params: URLSearchParams): LawyerSearchInput {
  return {
    // `search` was the old homepage field name; accept it so old links still work.
    query: parseQuery(params.get("query") ?? params.get("search")),
    practiceArea: parseSlug(params.get("practiceArea")),
    state: parsePlace(params.get("state")),
    city: parsePlace(params.get("city")),
    experienceLevel: parseEnum(params.get("experienceLevel"), experienceLevels),
    showInactive: params.get("showInactive") === "true",
    sort: parseEnum(params.get("sort"), lawyerSortOptions, "relevance"),
    page: parsePage(params.get("page")),
  };
}

export interface FirmSearchInput {
  query: string;
  state: string | null;
  city: string | null;
  practiceArea: string | null;
  sort: FirmSortOption;
  page: number;
}

export function parseFirmSearch(params: URLSearchParams): FirmSearchInput {
  return {
    query: parseQuery(params.get("query")),
    state: parsePlace(params.get("state")),
    city: parsePlace(params.get("city")),
    practiceArea: parseSlug(params.get("practiceArea")),
    sort: parseEnum(params.get("sort"), firmSortOptions, "lawyers"),
    page: parsePage(params.get("page")),
  };
}

/** Keys that actually narrow a listing (sort, page and tracking params don't). */
export function hasActiveFilters(params: URLSearchParams, filterKeys: readonly string[]): boolean {
  return filterKeys.some((key) => {
    const value = params.get(key);
    return value !== null && value.trim() !== "";
  });
}

/** Escape LIKE/ILIKE wildcards so user text matches literally. */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (c) => `\\${c}`);
}
