/**
 * Sharded XML Sitemap Index and shard builders for LawKita.
 *
 * Shards:
 * - `static`       : Core pages, calculators, guides, statutes, report, published cases
 * - `hubs`         : States, cities, practice areas, credential services, bank panels, languages,
 *                    firm location hubs (`/firms/location/**`, >= 5 indexable firms)
 * - `area-place`   : Indexable practice area x location pages (>= 10 lawyers, capped at 5,000)
 * - `firms-N`      : Active/contactable firms (5,000 per shard)
 * - `lawyers-N`    : Indexable lawyer profiles (`indexableLawyerProfile`, 5,000 per shard)
 * - `ms-hubs`      : Bahasa Malaysia `/ms` hubs & calculators with reciprocal xhtml:link hreflang
 *
 * All DB-backed shards are cached in memory via `cached()` and use real
 * `updated_at` / `MAX(updated_at)` timestamps (never synthetic wall-clock timestamps).
 */

import { and, asc, count, desc, eq, isNotNull, max, sql, type SQL } from "drizzle-orm";
import { cached } from "@/lib/cache";
import { CREDENTIAL_HUBS } from "@/lib/constants/credentials";
import { getAllStates } from "@/lib/constants/locations";
import { flattenPracticeAreas, getMainPracticeAreas } from "@/lib/constants/practice-areas";
import { db } from "@/lib/db";
import { indexableFirmCondition } from "@/lib/db/visibility";
import { cases, firms, lawyerPracticeAreas, lawyers, practiceAreas } from "@/lib/db/schema";
import { getCredentialHubCountsByPlace } from "@/lib/db/queries/credential-hubs";
import { getFirmPlaceCountRows } from "@/lib/db/queries/firm-location-hubs";
import { getAreaPlaceCounts } from "@/lib/db/queries/practice-area-locations";
import { getAppUrl } from "@/lib/env";
import {
  credentialHubSitemapPaths,
  summariseCredentialHubCounts,
} from "@/lib/lawyers/credential-hubs";
import { indexableLawyerProfile, listableLawyer } from "@/lib/lawyers/listable";
import { GUIDES_VERIFIED_ON, LEGAL_GUIDES } from "@/lib/content/guides";
import { MALAYSIAN_STATUTES, STATUTES_VERIFIED_ON } from "@/lib/content/statutes";
import { VERIFIED_ON } from "@/lib/tools/rates";
import { TOOLS } from "@/lib/tools/registry";
import { isCredentialHubIndexable } from "@/lib/utils/credential-hub-seo";
import {
  firmLocationSitemapPaths,
  summariseFirmPlaceCounts,
  type FirmPlaceCountRow,
} from "@/lib/utils/firm-location-hubs";
import {
  areaPlaceSitemapPaths,
  summariseAreaPlaceCounts,
} from "@/lib/utils/practice-area-location-seo";
import { isHubPageIndexable } from "@/lib/utils/seo";

export const SITEMAP_SHARD_SIZE = 5_000;
export const SITEMAP_CACHE_TTL_SECONDS = 900;
export const SITEMAP_CACHE_CONTROL =
  "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400";
export const MIN_BANK_PANEL_FIRMS = 5;

/** Re-exported from `@/lib/db/visibility` (single SQL source of truth). */
export { indexableFirmCondition };

export function isFirmIndexable(firm: {
  lawyerCount?: number | null;
  address?: string | null;
  phone?: string | null;
}): boolean {
  if ((firm.lawyerCount ?? 0) >= 1) return true;
  return Boolean(firm.address?.trim() || firm.phone?.trim());
}

export interface SitemapAlternate {
  lang: string;
  href: string;
}

export interface SitemapUrlEntry {
  loc: string;
  lastmod?: Date | string | null;
  changefreq?: "daily" | "weekly" | "monthly" | "yearly";
  priority?: number;
  alternates?: SitemapAlternate[];
}

export interface SitemapIndexEntry {
  loc: string;
  lastmod?: Date | string | null;
}

export type ParsedSitemapShard =
  | { kind: "static" }
  | { kind: "hubs" }
  | { kind: "area-place" }
  | { kind: "ms-hubs" }
  | { kind: "firms"; page: number }
  | { kind: "lawyers"; page: number };

const NUMBERED_SHARD_RE = /^(firms|lawyers)-([1-9]\d*)$/;

export function parseSitemapShard(shard: string | undefined): ParsedSitemapShard | null {
  if (!shard) return null;
  if (shard === "static") return { kind: "static" };
  if (shard === "hubs") return { kind: "hubs" };
  if (shard === "area-place") return { kind: "area-place" };
  if (shard === "ms-hubs") return { kind: "ms-hubs" };

  const match = NUMBERED_SHARD_RE.exec(shard);
  if (!match) return null;
  const page = Number(match[2]);
  if (!Number.isSafeInteger(page) || page < 1) return null;
  return { kind: match[1] as "firms" | "lawyers", page };
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function formatLastmod(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
    const parsed = new Date(trimmed);
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
  }
  return Number.isNaN(value.getTime()) ? null : value.toISOString();
}

export function renderSitemapIndexXml(entries: readonly SitemapIndexEntry[]): string {
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ];
  for (const entry of entries) {
    lines.push("  <sitemap>");
    lines.push(`    <loc>${escapeXml(entry.loc)}</loc>`);
    const lastmod = formatLastmod(entry.lastmod);
    if (lastmod) lines.push(`    <lastmod>${escapeXml(lastmod)}</lastmod>`);
    lines.push("  </sitemap>");
  }
  lines.push("</sitemapindex>");
  return `${lines.join("\n")}\n`;
}

export function renderUrlSetXml(entries: readonly SitemapUrlEntry[]): string {
  const capped = entries.slice(0, SITEMAP_SHARD_SIZE);
  const hasAlternates = capped.some((e) => e.alternates && e.alternates.length > 0);
  const rootAttrs = hasAlternates
    ? 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml"'
    : 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"';

  const lines = ['<?xml version="1.0" encoding="UTF-8"?>', `<urlset ${rootAttrs}>`];
  for (const entry of capped) {
    lines.push("  <url>");
    lines.push(`    <loc>${escapeXml(entry.loc)}</loc>`);
    const lastmod = formatLastmod(entry.lastmod);
    if (lastmod) lines.push(`    <lastmod>${escapeXml(lastmod)}</lastmod>`);
    if (entry.changefreq) lines.push(`    <changefreq>${entry.changefreq}</changefreq>`);
    if (typeof entry.priority === "number") {
      lines.push(`    <priority>${entry.priority.toFixed(1)}</priority>`);
    }
    for (const alt of entry.alternates ?? []) {
      lines.push(
        `    <xhtml:link rel="alternate" hreflang="${escapeXml(alt.lang)}" href="${escapeXml(alt.href)}" />`
      );
    }
    lines.push("  </url>");
  }
  lines.push("</urlset>");
  return `${lines.join("\n")}\n`;
}

export function slugifyTaxonomyLabel(value: string): string {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// ============================================================================
// Known Static, Tool, Guide, Statute & BM Routes
// ============================================================================

interface MsStaticPair {
  msPath: string;
  enPath: string;
  priority: number;
  changefreq: "daily" | "weekly" | "monthly";
  lastmod?: string;
}

const MS_STATIC_PAIRS: readonly MsStaticPair[] = [
  { msPath: "/ms", enPath: "/", priority: 0.9, changefreq: "daily" },
  { msPath: "/ms/peguam", enPath: "/lawyers", priority: 0.8, changefreq: "daily" },
  { msPath: "/ms/firma", enPath: "/firms", priority: 0.8, changefreq: "weekly" },
  { msPath: "/ms/peguam/lokasi", enPath: "/lawyers/location", priority: 0.7, changefreq: "weekly" },
  { msPath: "/ms/peguam/bidang", enPath: "/lawyers/practice-area", priority: 0.7, changefreq: "weekly" },
  { msPath: "/ms/peguam/perkhidmatan", enPath: "/lawyers/services", priority: 0.7, changefreq: "weekly" },
  { msPath: "/ms/kalkulator", enPath: "/tools", priority: 0.7, changefreq: "monthly", lastmod: VERIFIED_ON },
  {
    msPath: "/ms/kalkulator/duti-setem",
    enPath: "/tools/stamp-duty-calculator",
    priority: 0.8,
    changefreq: "monthly",
    lastmod: VERIFIED_ON,
  },
  {
    msPath: "/ms/kalkulator/yuran-guaman",
    enPath: "/tools/legal-fees-calculator",
    priority: 0.8,
    changefreq: "monthly",
    lastmod: VERIFIED_ON,
  },
  {
    msPath: "/ms/kalkulator/duti-setem-sewa",
    enPath: "/tools/tenancy-stamp-duty-calculator",
    priority: 0.8,
    changefreq: "monthly",
    lastmod: VERIFIED_ON,
  },
  {
    msPath: "/ms/kalkulator/akta-kerja",
    enPath: "/tools/employment-act-calculator",
    priority: 0.8,
    changefreq: "monthly",
    lastmod: VERIFIED_ON,
  },
  {
    msPath: "/ms/kalkulator/lad",
    enPath: "/tools/lad-calculator",
    priority: 0.8,
    changefreq: "monthly",
    lastmod: VERIFIED_ON,
  },
  {
    msPath: "/ms/kalkulator/cukai-keuntungan-harta-tanah",
    enPath: "/tools/rpgt-calculator",
    priority: 0.8,
    changefreq: "monthly",
    lastmod: VERIFIED_ON,
  },
  {
    msPath: "/ms/kalkulator/pembahagian-pusaka",
    enPath: "/tools/estate-distribution-calculator",
    priority: 0.8,
    changefreq: "monthly",
    lastmod: VERIFIED_ON,
  },
];

const MS_STATIC_BY_EN_PATH = new Map<string, string>(
  MS_STATIC_PAIRS.map((pair) => [pair.enPath, pair.msPath])
);

function buildBilingualAlternates(baseUrl: string, enPath: string, msPath: string): SitemapAlternate[] {
  const enHref = enPath === "/" ? `${baseUrl}/` : `${baseUrl}${enPath}`;
  const msHref = `${baseUrl}${msPath}`;
  return [
    { lang: "en-MY", href: enHref },
    { lang: "ms-MY", href: msHref },
    { lang: "x-default", href: enHref },
  ];
}

function enCredentialPathToMsPath(enPath: string): string | null {
  const match = /^\/lawyers\/services\/([^/]+)(?:\/([^/]+))?$/.exec(enPath);
  if (!match) return null;
  const [, serviceSlug, stateSlug] = match;
  return stateSlug
    ? `/ms/peguam/perkhidmatan/${serviceSlug}/${stateSlug}`
    : `/ms/peguam/perkhidmatan/${serviceSlug}`;
}

function toDateOrNull(value: Date | string | null | undefined): Date | null {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

// ============================================================================
// Cached DB Summary & Shard Loaders
// ============================================================================

interface SitemapIndexMeta {
  firmCount: number;
  firmMaxUpdatedAt: Date | null;
  lawyerCount: number;
  lawyerMaxUpdatedAt: Date | null;
  listableMaxUpdatedAt: Date | null;
  caseMaxUpdatedAt: Date | null;
}

async function safeQuery<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn();
  } catch {
    return fallback;
  }
}

async function getSitemapIndexMeta(): Promise<SitemapIndexMeta> {
  return cached("sitemap:index-meta", SITEMAP_CACHE_TTL_SECONDS, async () => {
    const [firmStats, lawyerStats, listableStats, caseStats] = await Promise.all([
      safeQuery(
        () =>
          db
            .select({
              total: count(),
              maxUpdatedAt: max(firms.updatedAt),
            })
            .from(firms)
            .where(indexableFirmCondition),
        [{ total: 0, maxUpdatedAt: null }]
      ),
      safeQuery(
        () =>
          db
            .select({
              total: count(),
              maxUpdatedAt: max(lawyers.updatedAt),
            })
            .from(lawyers)
            .where(indexableLawyerProfile),
        [{ total: 0, maxUpdatedAt: null }]
      ),
      safeQuery(
        () =>
          db
            .select({
              maxUpdatedAt: max(lawyers.updatedAt),
            })
            .from(lawyers)
            .where(listableLawyer),
        [{ maxUpdatedAt: null }]
      ),
      safeQuery(
        () =>
          db
            .select({
              maxUpdatedAt: max(cases.updatedAt),
            })
            .from(cases)
            .where(eq(cases.isPublished, true)),
        [{ maxUpdatedAt: null }]
      ),
    ]);

    return {
      firmCount: Number(firmStats[0]?.total ?? 0),
      firmMaxUpdatedAt: firmStats[0]?.maxUpdatedAt ?? null,
      lawyerCount: Number(lawyerStats[0]?.total ?? 0),
      lawyerMaxUpdatedAt: lawyerStats[0]?.maxUpdatedAt ?? null,
      listableMaxUpdatedAt: listableStats[0]?.maxUpdatedAt ?? null,
      caseMaxUpdatedAt: caseStats[0]?.maxUpdatedAt ?? null,
    };
  });
}

export function buildSitemapIndexEntries(baseUrl: string, meta: SitemapIndexMeta): SitemapIndexEntry[] {
  const entries: SitemapIndexEntry[] = [
    { loc: `${baseUrl}/sitemaps/static.xml`, lastmod: meta.caseMaxUpdatedAt ?? VERIFIED_ON },
    // hubs.xml carries lawyer hubs and firm location hubs (indexable firms only).
    {
      loc: `${baseUrl}/sitemaps/hubs.xml`,
      lastmod: maxDate(meta.listableMaxUpdatedAt, meta.firmMaxUpdatedAt),
    },
    { loc: `${baseUrl}/sitemaps/area-place.xml`, lastmod: meta.listableMaxUpdatedAt },
    { loc: `${baseUrl}/sitemaps/ms-hubs.xml`, lastmod: meta.listableMaxUpdatedAt ?? VERIFIED_ON },
  ];

  const firmShards = Math.ceil(Math.max(0, meta.firmCount) / SITEMAP_SHARD_SIZE);
  for (let page = 1; page <= firmShards; page++) {
    entries.push({
      loc: `${baseUrl}/sitemaps/firms-${page}.xml`,
      lastmod: meta.firmMaxUpdatedAt,
    });
  }

  const lawyerShards = Math.ceil(Math.max(0, meta.lawyerCount) / SITEMAP_SHARD_SIZE);
  for (let page = 1; page <= lawyerShards; page++) {
    entries.push({
      loc: `${baseUrl}/sitemaps/lawyers-${page}.xml`,
      lastmod: meta.lawyerMaxUpdatedAt,
    });
  }

  return entries;
}

export async function generateSitemapIndexXml(): Promise<string> {
  const baseUrl = getAppUrl();
  const meta = await getSitemapIndexMeta();
  return renderSitemapIndexXml(buildSitemapIndexEntries(baseUrl, meta));
}

export function buildStaticEntriesFromData(
  baseUrl: string,
  publishedCases: readonly { slug: string; updatedAt: Date | string | null }[] = []
): SitemapUrlEntry[] {
  const staticEntry = (
    path: string,
    opts: { changefreq: "daily" | "weekly" | "monthly" | "yearly"; priority: number; lastmod?: string }
  ): SitemapUrlEntry => {
    const msPath = MS_STATIC_BY_EN_PATH.get(path);
    return {
      loc: path === "/" ? `${baseUrl}/` : `${baseUrl}${path}`,
      lastmod: opts.lastmod,
      changefreq: opts.changefreq,
      priority: opts.priority,
      alternates: msPath ? buildBilingualAlternates(baseUrl, path, msPath) : undefined,
    };
  };

  const entries: SitemapUrlEntry[] = [
    staticEntry("/", { changefreq: "daily", priority: 1.0 }),
    staticEntry("/lawyers", { changefreq: "daily", priority: 0.9 }),
    staticEntry("/lawyers/new", { changefreq: "weekly", priority: 0.7 }),
    staticEntry("/lawyers/practice-area", { changefreq: "weekly", priority: 0.8 }),
    staticEntry("/lawyers/location", { changefreq: "weekly", priority: 0.8 }),
    staticEntry("/lawyers/services", { changefreq: "weekly", priority: 0.8 }),
    staticEntry("/lawyers/language", { changefreq: "weekly", priority: 0.7 }),
    staticEntry("/firms", { changefreq: "weekly", priority: 0.8 }),
    staticEntry("/firms/bank-panel", { changefreq: "weekly", priority: 0.7 }),
    staticEntry("/firms/ranked", { changefreq: "weekly", priority: 0.7 }),
    staticEntry("/cases", { changefreq: "weekly", priority: 0.8 }),
    staticEntry("/tools", { lastmod: VERIFIED_ON, changefreq: "monthly", priority: 0.8 }),
    staticEntry("/guides", { lastmod: GUIDES_VERIFIED_ON, changefreq: "monthly", priority: 0.8 }),
    staticEntry("/statutes", { lastmod: STATUTES_VERIFIED_ON, changefreq: "monthly", priority: 0.8 }),
    staticEntry("/reports/malaysian-bar-2026", {
      lastmod: VERIFIED_ON,
      changefreq: "monthly",
      priority: 0.8,
    }),
    staticEntry("/about", { changefreq: "monthly", priority: 0.5 }),
    staticEntry("/contact", { changefreq: "monthly", priority: 0.5 }),
    staticEntry("/pricing", { changefreq: "monthly", priority: 0.6 }),
    staticEntry("/privacy", { changefreq: "yearly", priority: 0.3 }),
    staticEntry("/terms", { changefreq: "yearly", priority: 0.3 }),
  ];

  for (const tool of TOOLS) {
    entries.push(staticEntry(tool.path, { lastmod: VERIFIED_ON, changefreq: "monthly", priority: 0.8 }));
  }

  for (const guide of LEGAL_GUIDES) {
    entries.push({
      loc: `${baseUrl}/guides/${guide.slug}`,
      lastmod: guide.lastVerified,
      changefreq: "monthly",
      priority: 0.7,
    });
  }

  for (const statute of MALAYSIAN_STATUTES) {
    entries.push({
      loc: `${baseUrl}/statutes/${statute.slug}`,
      lastmod: statute.lastVerified,
      changefreq: "monthly",
      priority: 0.7,
    });
  }

  for (const item of publishedCases) {
    entries.push({
      loc: `${baseUrl}/cases/${item.slug}`,
      lastmod: item.updatedAt,
      changefreq: "weekly",
      priority: 0.7,
    });
  }

  return entries;
}

async function buildStaticShardEntries(baseUrl: string): Promise<SitemapUrlEntry[]> {
  const publishedCases = await safeQuery(
    () =>
      db
        .select({
          slug: cases.slug,
          updatedAt: cases.updatedAt,
        })
        .from(cases)
        .where(eq(cases.isPublished, true))
        .orderBy(desc(cases.updatedAt)),
    [] as { slug: string; updatedAt: Date }[]
  );

  return buildStaticEntriesFromData(baseUrl, publishedCases);
}

export interface HubCountsSnapshot {
  stateCounts: Map<string, { count: number; maxUpdatedAt: Date | null }>;
  cityCounts: Map<string, { count: number; maxUpdatedAt: Date | null }>;
  practiceAreaCounts: Map<string, { count: number; maxUpdatedAt: Date | null }>;
  credentialSummary: ReturnType<typeof summariseCredentialHubCounts> | null;
  bankPanelCounts: { bank: string; state: string | null; count: number; maxUpdatedAt: Date | null }[];
  languageCounts: { language: string; state: string | null; count: number; maxUpdatedAt: Date | null }[];
  /** Indexable firm counts per stored (state, city); null or absent when the query failed. */
  firmPlaceCounts?: FirmPlaceCountRow[] | null;
  listableMaxUpdatedAt: Date | null;
}

/** Valid PostgreSQL 10+ LATERAL unnest query for firm bank-panel counts. */
export function buildBankPanelCountsSql(): SQL {
  return sql`
    SELECT
      bank,
      ${firms.state} AS state,
      count(*)::int AS total,
      max(${firms.updatedAt}) AS max_updated_at
    FROM ${firms}
    CROSS JOIN LATERAL unnest(${firms.bankPanels}) AS bank
    WHERE ${indexableFirmCondition}
      AND ${firms.bankPanels} IS NOT NULL
    GROUP BY bank, ${firms.state}
  `;
}

/** Valid PostgreSQL 10+ LATERAL unnest query for listable lawyer language counts. */
export function buildLanguageCountsSql(): SQL {
  return sql`
    SELECT
      language,
      ${lawyers.state} AS state,
      count(*)::int AS total,
      max(${lawyers.updatedAt}) AS max_updated_at
    FROM ${lawyers}
    CROSS JOIN LATERAL unnest(${lawyers.languages}) AS language
    WHERE ${listableLawyer}
      AND ${lawyers.languages} IS NOT NULL
    GROUP BY language, ${lawyers.state}
  `;
}

async function getHubCountsSnapshot(): Promise<HubCountsSnapshot> {
  return cached("sitemap:hub-counts", SITEMAP_CACHE_TTL_SECONDS, async () => {
    const [
      stateRows,
      cityRows,
      areaRows,
      credentialRows,
      bankPanelRows,
      languageRows,
      listableStats,
      firmPlaceRows,
    ] = await Promise.all([
      safeQuery(
        () =>
          db
            .select({
              state: lawyers.state,
              total: count(),
              maxUpdatedAt: max(lawyers.updatedAt),
            })
            .from(lawyers)
            .where(and(listableLawyer, isNotNull(lawyers.state)))
            .groupBy(lawyers.state),
        null
      ),
      safeQuery(
        () =>
          db
            .select({
              state: lawyers.state,
              city: lawyers.city,
              total: count(),
              maxUpdatedAt: max(lawyers.updatedAt),
            })
            .from(lawyers)
            .where(and(listableLawyer, isNotNull(lawyers.state), isNotNull(lawyers.city)))
            .groupBy(lawyers.state, lawyers.city),
        null
      ),
      safeQuery(
        () =>
          db
            .select({
              slug: practiceAreas.slug,
              total: count(),
              maxUpdatedAt: max(lawyers.updatedAt),
            })
            .from(practiceAreas)
            .innerJoin(lawyerPracticeAreas, eq(lawyerPracticeAreas.practiceAreaId, practiceAreas.id))
            .innerJoin(lawyers, eq(lawyerPracticeAreas.lawyerId, lawyers.id))
            .where(and(listableLawyer, eq(practiceAreas.isUserFacing, true)))
            .groupBy(practiceAreas.slug),
        null
      ),
      safeQuery(() => getCredentialHubCountsByPlace(), null),
      safeQuery(
        () =>
          db.execute<{
            bank: string;
            state: string | null;
            total: number;
            max_updated_at: Date | string | null;
          }>(buildBankPanelCountsSql()),
        null
      ),
      safeQuery(
        () =>
          db.execute<{
            language: string;
            state: string | null;
            total: number;
            max_updated_at: Date | string | null;
          }>(buildLanguageCountsSql()),
        null
      ),
      safeQuery(
        () =>
          db
            .select({ maxUpdatedAt: max(lawyers.updatedAt) })
            .from(lawyers)
            .where(listableLawyer),
        [{ maxUpdatedAt: null }]
      ),
      safeQuery(() => getFirmPlaceCountRows(), null),
    ]);

    const stateCounts = new Map<string, { count: number; maxUpdatedAt: Date | null }>();
    for (const row of stateRows ?? []) {
      if (row.state) {
        stateCounts.set(row.state, { count: Number(row.total), maxUpdatedAt: row.maxUpdatedAt });
      }
    }

    const cityCounts = new Map<string, { count: number; maxUpdatedAt: Date | null }>();
    for (const row of cityRows ?? []) {
      if (row.state && row.city) {
        cityCounts.set(`${row.state}|${row.city}`, {
          count: Number(row.total),
          maxUpdatedAt: row.maxUpdatedAt,
        });
      }
    }

    const practiceAreaCounts = new Map<string, { count: number; maxUpdatedAt: Date | null }>();
    for (const row of areaRows ?? []) {
      practiceAreaCounts.set(row.slug, {
        count: Number(row.total),
        maxUpdatedAt: row.maxUpdatedAt,
      });
    }

    return {
      stateCounts,
      cityCounts,
      practiceAreaCounts,
      credentialSummary:
        credentialRows === null ? null : summariseCredentialHubCounts(credentialRows),
      bankPanelCounts: (bankPanelRows ?? []).map((r) => ({
        bank: r.bank,
        state: r.state,
        count: Number(r.total),
        maxUpdatedAt: toDateOrNull(r.max_updated_at),
      })),
      languageCounts: (languageRows ?? []).map((r) => ({
        language: r.language,
        state: r.state,
        count: Number(r.total),
        maxUpdatedAt: toDateOrNull(r.max_updated_at),
      })),
      firmPlaceCounts: firmPlaceRows,
      listableMaxUpdatedAt: listableStats[0]?.maxUpdatedAt ?? null,
    };
  });
}

function maxDate(a: Date | null | undefined, b: Date | null | undefined): Date | null {
  if (!a) return b ?? null;
  if (!b) return a;
  return a.getTime() >= b.getTime() ? a : b;
}

export function buildHubsEntriesFromSnapshot(
  baseUrl: string,
  snapshot: HubCountsSnapshot
): SitemapUrlEntry[] {
  const entries: SitemapUrlEntry[] = [];
  const stateByName = new Map(getAllStates().map((s) => [s.name, s]));

  // 1. States & Cities (strictly from TypeScript constants, fail-closed >= 10)
  for (const state of getAllStates()) {
    const stateRow = snapshot.stateCounts.get(state.name);
    if (stateRow && isHubPageIndexable(stateRow.count)) {
      const enPath = `/lawyers/location/${state.slug}`;
      const msPath = `/ms/peguam/lokasi/${state.slug}`;
      entries.push({
        loc: `${baseUrl}${enPath}`,
        lastmod: stateRow.maxUpdatedAt,
        changefreq: "weekly",
        priority: 0.7,
        alternates: buildBilingualAlternates(baseUrl, enPath, msPath),
      });
    }
    for (const city of state.cities) {
      const cityRow = snapshot.cityCounts.get(`${state.name}|${city.name}`);
      if (cityRow && isHubPageIndexable(cityRow.count)) {
        const enPath = `/lawyers/location/${state.slug}/${city.slug}`;
        const msPath = `/ms/peguam/lokasi/${state.slug}/${city.slug}`;
        entries.push({
          loc: `${baseUrl}${enPath}`,
          lastmod: cityRow.maxUpdatedAt,
          changefreq: "weekly",
          priority: 0.6,
          alternates: buildBilingualAlternates(baseUrl, enPath, msPath),
        });
      }
    }
  }

  // 2. Practice Areas (strictly from TypeScript constants, user-facing L1 & L2, >= 10)
  for (const area of flattenPracticeAreas()) {
    if (!area.isUserFacing) continue;
    const areaRow = snapshot.practiceAreaCounts.get(area.slug);
    if (areaRow && isHubPageIndexable(areaRow.count)) {
      const enPath = `/lawyers/practice-area/${area.slug}`;
      const msPath = area.level === 1 ? `/ms/peguam/bidang/${area.slug}` : null;
      entries.push({
        loc: `${baseUrl}${enPath}`,
        lastmod: areaRow.maxUpdatedAt,
        changefreq: "weekly",
        priority: area.level === 1 ? 0.7 : 0.6,
        alternates: msPath ? buildBilingualAlternates(baseUrl, enPath, msPath) : undefined,
      });
    }
  }

  // 3. Credential Services (fail-closed via credentialHubSitemapPaths)
  for (const hubPath of credentialHubSitemapPaths(snapshot.credentialSummary)) {
    if (hubPath.path === "/lawyers/services") continue; // already in static.xml
    const msPath = enCredentialPathToMsPath(hubPath.path);
    entries.push({
      loc: `${baseUrl}${hubPath.path}`,
      lastmod: snapshot.listableMaxUpdatedAt,
      changefreq: "weekly",
      priority: hubPath.priority,
      alternates: msPath ? buildBilingualAlternates(baseUrl, hubPath.path, msPath) : undefined,
    });
  }

  // 4. Bank Panel Firm Hubs (>= 5 firms)
  const bankTotals = new Map<string, { count: number; maxUpdatedAt: Date | null }>();
  const bankStateTotals = new Map<string, { bankSlug: string; stateSlug: string; count: number; maxUpdatedAt: Date | null }>();
  for (const row of snapshot.bankPanelCounts) {
    const bankSlug = slugifyTaxonomyLabel(row.bank);
    if (!bankSlug) continue;
    const prev = bankTotals.get(bankSlug);
    bankTotals.set(bankSlug, {
      count: (prev?.count ?? 0) + row.count,
      maxUpdatedAt: maxDate(prev?.maxUpdatedAt, row.maxUpdatedAt),
    });
    const stateDef = row.state ? stateByName.get(row.state) : undefined;
    if (stateDef) {
      const key = `${bankSlug}|${stateDef.slug}`;
      const prevState = bankStateTotals.get(key);
      bankStateTotals.set(key, {
        bankSlug,
        stateSlug: stateDef.slug,
        count: (prevState?.count ?? 0) + row.count,
        maxUpdatedAt: maxDate(prevState?.maxUpdatedAt, row.maxUpdatedAt),
      });
    }
  }
  for (const [bankSlug, info] of [...bankTotals.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    if (info.count >= MIN_BANK_PANEL_FIRMS) {
      entries.push({
        loc: `${baseUrl}/firms/bank-panel/${bankSlug}`,
        lastmod: info.maxUpdatedAt,
        changefreq: "weekly",
        priority: 0.6,
      });
    }
  }
  for (const info of [...bankStateTotals.values()].sort(
    (a, b) => a.bankSlug.localeCompare(b.bankSlug) || a.stateSlug.localeCompare(b.stateSlug)
  )) {
    if (info.count >= MIN_BANK_PANEL_FIRMS) {
      entries.push({
        loc: `${baseUrl}/firms/bank-panel/${info.bankSlug}/${info.stateSlug}`,
        lastmod: info.maxUpdatedAt,
        changefreq: "weekly",
        priority: 0.5,
      });
    }
  }

  // 5. Language-Spoken Lawyer Hubs (>= 10 lawyers)
  const langTotals = new Map<string, { count: number; maxUpdatedAt: Date | null }>();
  const langStateTotals = new Map<string, { langSlug: string; stateSlug: string; count: number; maxUpdatedAt: Date | null }>();
  for (const row of snapshot.languageCounts) {
    const langSlug = slugifyTaxonomyLabel(row.language);
    if (!langSlug) continue;
    const prev = langTotals.get(langSlug);
    langTotals.set(langSlug, {
      count: (prev?.count ?? 0) + row.count,
      maxUpdatedAt: maxDate(prev?.maxUpdatedAt, row.maxUpdatedAt),
    });
    const stateDef = row.state ? stateByName.get(row.state) : undefined;
    if (stateDef) {
      const key = `${langSlug}|${stateDef.slug}`;
      const prevState = langStateTotals.get(key);
      langStateTotals.set(key, {
        langSlug,
        stateSlug: stateDef.slug,
        count: (prevState?.count ?? 0) + row.count,
        maxUpdatedAt: maxDate(prevState?.maxUpdatedAt, row.maxUpdatedAt),
      });
    }
  }
  for (const [langSlug, info] of [...langTotals.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    if (isHubPageIndexable(info.count)) {
      entries.push({
        loc: `${baseUrl}/lawyers/language/${langSlug}`,
        lastmod: info.maxUpdatedAt,
        changefreq: "weekly",
        priority: 0.6,
      });
    }
  }
  for (const info of [...langStateTotals.values()].sort(
    (a, b) => a.langSlug.localeCompare(b.langSlug) || a.stateSlug.localeCompare(b.stateSlug)
  )) {
    if (isHubPageIndexable(info.count)) {
      entries.push({
        loc: `${baseUrl}/lawyers/language/${info.langSlug}/${info.stateSlug}`,
        lastmod: info.maxUpdatedAt,
        changefreq: "weekly",
        priority: 0.5,
      });
    }
  }

  // 6. Firm Location Hubs (index + state + canonical city, >= 5 indexable firms)
  if (snapshot.firmPlaceCounts) {
    for (const hub of firmLocationSitemapPaths(summariseFirmPlaceCounts(snapshot.firmPlaceCounts))) {
      entries.push({
        loc: `${baseUrl}${hub.path}`,
        lastmod: hub.lastmod,
        changefreq: "weekly",
        priority: hub.priority,
      });
    }
  }

  return entries;
}

async function buildHubsShardEntries(baseUrl: string): Promise<SitemapUrlEntry[]> {
  const snapshot = await getHubCountsSnapshot();
  return buildHubsEntriesFromSnapshot(baseUrl, snapshot);
}

async function buildAreaPlaceShardEntries(baseUrl: string): Promise<SitemapUrlEntry[]> {
  const [counts, meta] = await Promise.all([
    safeQuery(() => getAreaPlaceCounts(), null),
    getSitemapIndexMeta(),
  ]);
  if (counts === null) return [];
  const paths = areaPlaceSitemapPaths(summariseAreaPlaceCounts(counts), SITEMAP_SHARD_SIZE);
  return paths.map((item) => ({
    loc: `${baseUrl}${item.path}`,
    lastmod: meta.listableMaxUpdatedAt,
    changefreq: "weekly",
    priority: item.priority,
  }));
}

export function buildMsHubsEntriesFromSnapshot(
  baseUrl: string,
  snapshot: HubCountsSnapshot
): SitemapUrlEntry[] {
  const entries: SitemapUrlEntry[] = [];

  for (const pair of MS_STATIC_PAIRS) {
    entries.push({
      loc: `${baseUrl}${pair.msPath}`,
      lastmod: pair.lastmod ?? snapshot.listableMaxUpdatedAt,
      changefreq: pair.changefreq,
      priority: pair.priority,
      alternates: buildBilingualAlternates(baseUrl, pair.enPath, pair.msPath),
    });
  }

  // BM State & City hubs (indexable >= 10)
  for (const state of getAllStates()) {
    const stateRow = snapshot.stateCounts.get(state.name);
    if (stateRow && isHubPageIndexable(stateRow.count)) {
      const msPath = `/ms/peguam/lokasi/${state.slug}`;
      const enPath = `/lawyers/location/${state.slug}`;
      entries.push({
        loc: `${baseUrl}${msPath}`,
        lastmod: stateRow.maxUpdatedAt,
        changefreq: "weekly",
        priority: 0.7,
        alternates: buildBilingualAlternates(baseUrl, enPath, msPath),
      });
    }
    for (const city of state.cities) {
      const cityRow = snapshot.cityCounts.get(`${state.name}|${city.name}`);
      if (cityRow && isHubPageIndexable(cityRow.count)) {
        const msPath = `/ms/peguam/lokasi/${state.slug}/${city.slug}`;
        const enPath = `/lawyers/location/${state.slug}/${city.slug}`;
        entries.push({
          loc: `${baseUrl}${msPath}`,
          lastmod: cityRow.maxUpdatedAt,
          changefreq: "weekly",
          priority: 0.6,
          alternates: buildBilingualAlternates(baseUrl, enPath, msPath),
        });
      }
    }
  }

  // BM Level-1 Practice Area hubs (indexable >= 10)
  for (const area of getMainPracticeAreas()) {
    const areaRow = snapshot.practiceAreaCounts.get(area.slug);
    if (areaRow && isHubPageIndexable(areaRow.count)) {
      const msPath = `/ms/peguam/bidang/${area.slug}`;
      const enPath = `/lawyers/practice-area/${area.slug}`;
      entries.push({
        loc: `${baseUrl}${msPath}`,
        lastmod: areaRow.maxUpdatedAt,
        changefreq: "weekly",
        priority: 0.7,
        alternates: buildBilingualAlternates(baseUrl, enPath, msPath),
      });
    }
  }

  // BM Credential Service hubs (national + state, fail-closed)
  if (snapshot.credentialSummary) {
    for (const hub of CREDENTIAL_HUBS) {
      if (!isCredentialHubIndexable("service", snapshot.credentialSummary.national[hub.slug] ?? 0)) {
        continue;
      }
      const serviceMsPath = `/ms/peguam/perkhidmatan/${hub.slug}`;
      const serviceEnPath = `/lawyers/services/${hub.slug}`;
      entries.push({
        loc: `${baseUrl}${serviceMsPath}`,
        lastmod: snapshot.listableMaxUpdatedAt,
        changefreq: "weekly",
        priority: 0.7,
        alternates: buildBilingualAlternates(baseUrl, serviceEnPath, serviceMsPath),
      });

      for (const state of getAllStates()) {
        const stateCount = snapshot.credentialSummary.byState.get(state.name)?.[hub.slug] ?? 0;
        if (isCredentialHubIndexable("state", stateCount)) {
          const msPath = `/ms/peguam/perkhidmatan/${hub.slug}/${state.slug}`;
          const enPath = `/lawyers/services/${hub.slug}/${state.slug}`;
          entries.push({
            loc: `${baseUrl}${msPath}`,
            lastmod: snapshot.listableMaxUpdatedAt,
            changefreq: "weekly",
            priority: 0.6,
            alternates: buildBilingualAlternates(baseUrl, enPath, msPath),
          });
        }
      }
    }
  }

  return entries;
}

async function buildMsHubsShardEntries(baseUrl: string): Promise<SitemapUrlEntry[]> {
  const snapshot = await getHubCountsSnapshot();
  return buildMsHubsEntriesFromSnapshot(baseUrl, snapshot);
}

async function buildFirmShardEntries(
  baseUrl: string,
  page: number
): Promise<SitemapUrlEntry[] | null> {
  const meta = await getSitemapIndexMeta();
  const totalShards = Math.ceil(meta.firmCount / SITEMAP_SHARD_SIZE);
  if (totalShards === 0 || page > totalShards) return null;

  const rows = await db
    .select({
      slug: firms.slug,
      updatedAt: firms.updatedAt,
    })
    .from(firms)
    .where(indexableFirmCondition)
    .orderBy(asc(firms.createdAt), asc(firms.id))
    .limit(SITEMAP_SHARD_SIZE)
    .offset((page - 1) * SITEMAP_SHARD_SIZE);

  if (rows.length === 0) return null;
  return rows.map((firm) => ({
    loc: `${baseUrl}/firms/${firm.slug}`,
    lastmod: firm.updatedAt,
    changefreq: "weekly",
    priority: 0.7,
  }));
}

async function buildLawyerShardEntries(
  baseUrl: string,
  page: number
): Promise<SitemapUrlEntry[] | null> {
  const meta = await getSitemapIndexMeta();
  const totalShards = Math.ceil(meta.lawyerCount / SITEMAP_SHARD_SIZE);
  if (totalShards === 0 || page > totalShards) return null;

  const rows = await db
    .select({
      slug: lawyers.slug,
      updatedAt: lawyers.updatedAt,
      isClaimed: lawyers.isClaimed,
    })
    .from(lawyers)
    .where(indexableLawyerProfile)
    .orderBy(asc(lawyers.createdAt), asc(lawyers.id))
    .limit(SITEMAP_SHARD_SIZE)
    .offset((page - 1) * SITEMAP_SHARD_SIZE);

  if (rows.length === 0) return null;
  return rows.map((lawyer) => ({
    loc: `${baseUrl}/lawyers/${lawyer.slug}`,
    lastmod: lawyer.updatedAt,
    changefreq: lawyer.isClaimed ? "weekly" : "monthly",
    priority: lawyer.isClaimed ? 0.8 : 0.6,
  }));
}

/**
 * Generates the XML body for a parsed sitemap shard, cached in memory for 15
 * minutes. Returns `null` when a numbered shard is out of range (caller sends 404).
 */
export async function generateSitemapShardXml(
  parsed: ParsedSitemapShard
): Promise<string | null> {
  const baseUrl = getAppUrl();
  const cacheKey =
    parsed.kind === "firms" || parsed.kind === "lawyers"
      ? `sitemap:shard:${parsed.kind}-${parsed.page}:${baseUrl}`
      : `sitemap:shard:${parsed.kind}:${baseUrl}`;

  return cached(cacheKey, SITEMAP_CACHE_TTL_SECONDS, async () => {
    let entries: SitemapUrlEntry[] | null;
    switch (parsed.kind) {
      case "static":
        entries = await buildStaticShardEntries(baseUrl);
        break;
      case "hubs":
        entries = await buildHubsShardEntries(baseUrl);
        break;
      case "area-place":
        entries = await buildAreaPlaceShardEntries(baseUrl);
        break;
      case "ms-hubs":
        entries = await buildMsHubsShardEntries(baseUrl);
        break;
      case "firms":
        entries = await buildFirmShardEntries(baseUrl, parsed.page);
        break;
      case "lawyers":
        entries = await buildLawyerShardEntries(baseUrl, parsed.page);
        break;
    }
    if (entries === null) return null;
    return renderUrlSetXml(entries);
  });
}
