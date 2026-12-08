import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PgDialect } from "drizzle-orm/pg-core";
import { summariseCredentialHubCounts } from "@/lib/lawyers/credential-hubs";
import {
  buildBankPanelCountsSql,
  buildHubsEntriesFromSnapshot,
  buildLanguageCountsSql,
  buildMsHubsEntriesFromSnapshot,
  buildSitemapIndexEntries,
  buildStaticEntriesFromData,
  escapeXml,
  formatLastmod,
  indexableFirmCondition,
  isFirmIndexable,
  parseSitemapShard,
  renderSitemapIndexXml,
  renderUrlSetXml,
  SITEMAP_SHARD_SIZE,
  slugifyTaxonomyLabel,
  type HubCountsSnapshot,
  type SitemapUrlEntry,
} from "./sitemap";
import { buildLlmsTxt, buildPricingMd, buildRobotsTxt } from "./discovery";

const ROOT = join(import.meta.dir, "../../..");

describe("parseSitemapShard", () => {
  test("parses named shards and strict positive-integer numbered shards", () => {
    expect(parseSitemapShard("static")).toEqual({ kind: "static" });
    expect(parseSitemapShard("hubs")).toEqual({ kind: "hubs" });
    expect(parseSitemapShard("area-place")).toEqual({ kind: "area-place" });
    expect(parseSitemapShard("ms-hubs")).toEqual({ kind: "ms-hubs" });
    expect(parseSitemapShard("firms-1")).toEqual({ kind: "firms", page: 1 });
    expect(parseSitemapShard("firms-12")).toEqual({ kind: "firms", page: 12 });
    expect(parseSitemapShard("lawyers-1")).toEqual({ kind: "lawyers", page: 1 });
    expect(parseSitemapShard("lawyers-6")).toEqual({ kind: "lawyers", page: 6 });
  });

  test("rejects malformed, zero, negative, leading-zero, or unknown shard names", () => {
    expect(parseSitemapShard(undefined)).toBeNull();
    expect(parseSitemapShard("")).toBeNull();
    expect(parseSitemapShard("firms-0")).toBeNull();
    expect(parseSitemapShard("firms-01")).toBeNull();
    expect(parseSitemapShard("firms--1")).toBeNull();
    expect(parseSitemapShard("lawyers-abc")).toBeNull();
    expect(parseSitemapShard("insights")).toBeNull();
    expect(parseSitemapShard("../etc/passwd")).toBeNull();
  });
});

describe("isFirmIndexable", () => {
  test("keeps firms with >= 1 lawyer OR an address OR a phone; excludes only empty stubs", () => {
    expect(isFirmIndexable({ lawyerCount: 1, address: null, phone: null })).toBe(true);
    expect(isFirmIndexable({ lawyerCount: 5, address: "", phone: "" })).toBe(true);
    expect(isFirmIndexable({ lawyerCount: 0, address: "12 Jalan Ampang", phone: "03-21611234" })).toBe(true);
    expect(isFirmIndexable({ lawyerCount: 0, address: "12 Jalan Ampang", phone: null })).toBe(true);
    expect(isFirmIndexable({ lawyerCount: 0, address: null, phone: "03-21611234" })).toBe(true);
    expect(isFirmIndexable({ lawyerCount: 0, address: "  ", phone: "  " })).toBe(false);
    expect(isFirmIndexable({ lawyerCount: null, address: null, phone: null })).toBe(false);
  });

  test("page guard (directory/helpers) and sitemap guard agree on every combination", async () => {
    const { isFirmIndexable: pageGuard } = await import("@/lib/directory/helpers");
    for (const lawyerCount of [0, 1, 3]) {
      for (const address of [null, "", "  ", "12 Jalan Ampang"]) {
        for (const phone of [null, "", " ", "03-21611234"]) {
          expect(pageGuard({ lawyerCount, address, phone })).toBe(isFirmIndexable({ lawyerCount, address, phone }));
        }
      }
    }
  });

  test("SQL predicate ORs address and phone (no AND pairing) and is shared via db/visibility", async () => {
    const visibility = await import("@/lib/db/visibility");
    expect(indexableFirmCondition).toBe(visibility.indexableFirmCondition);
    const rendered = new PgDialect().sqlToQuery(indexableFirmCondition).sql.replace(/\s+/g, " ");
    expect(rendered).toContain(`coalesce("firms"."lawyer_count", 0) >= 1`);
    expect(rendered).toContain(`OR nullif(trim("firms"."address"), '') IS NOT NULL`);
    expect(rendered).toContain(`OR nullif(trim("firms"."phone"), '') IS NOT NULL`);
    expect(rendered).not.toMatch(/\bAND\b/i);
  });
});

describe("sharded sitemap index & XML rendering", () => {
  test("splits firms and lawyers into 5,000-URL shards with real MAX(updated_at) lastmod", () => {
    const firmDate = new Date("2026-11-15T10:00:00Z");
    const lawyerDate = new Date("2026-11-20T12:30:00Z");
    const caseDate = new Date("2026-10-05T08:00:00Z");

    const entries = buildSitemapIndexEntries("https://lawkita.com", {
      firmCount: 10_250,
      firmMaxUpdatedAt: firmDate,
      lawyerCount: 27_400,
      lawyerMaxUpdatedAt: lawyerDate,
      listableMaxUpdatedAt: lawyerDate,
      caseMaxUpdatedAt: caseDate,
    });

    const locs = entries.map((e) => e.loc);
    expect(locs).toEqual([
      "https://lawkita.com/sitemaps/static.xml",
      "https://lawkita.com/sitemaps/hubs.xml",
      "https://lawkita.com/sitemaps/area-place.xml",
      "https://lawkita.com/sitemaps/ms-hubs.xml",
      "https://lawkita.com/sitemaps/firms-1.xml",
      "https://lawkita.com/sitemaps/firms-2.xml",
      "https://lawkita.com/sitemaps/firms-3.xml",
      "https://lawkita.com/sitemaps/lawyers-1.xml",
      "https://lawkita.com/sitemaps/lawyers-2.xml",
      "https://lawkita.com/sitemaps/lawyers-3.xml",
      "https://lawkita.com/sitemaps/lawyers-4.xml",
      "https://lawkita.com/sitemaps/lawyers-5.xml",
      "https://lawkita.com/sitemaps/lawyers-6.xml",
    ]);

    const xml = renderSitemapIndexXml(entries);
    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(xml).toContain("<sitemapindex");
    expect(xml).toContain("<lastmod>2026-11-15T10:00:00.000Z</lastmod>");
    expect(xml).toContain("<lastmod>2026-11-20T12:30:00.000Z</lastmod>");
    expect(xml).toContain("<lastmod>2026-10-05T08:00:00.000Z</lastmod>");
  });

  test("renderUrlSetXml enforces 5,000-URL shard cap, XML escaping, and xhtml:link alternates", () => {
    const oversized: SitemapUrlEntry[] = Array.from({ length: SITEMAP_SHARD_SIZE + 10 }, (_, i) => ({
      loc: `https://lawkita.com/lawyers/lawyer-${i}`,
      lastmod: "2026-11-20",
      priority: 0.6,
    }));
    const cappedXml = renderUrlSetXml(oversized);
    const urlCount = (cappedXml.match(/<url>/g) ?? []).length;
    expect(urlCount).toBe(SITEMAP_SHARD_SIZE);

    const msXml = renderUrlSetXml([
      {
        loc: "https://lawkita.com/ms/peguam/lokasi/selangor",
        lastmod: new Date("2026-11-20T00:00:00Z"),
        alternates: [
          { lang: "en-MY", href: "https://lawkita.com/lawyers/location/selangor" },
          { lang: "ms-MY", href: "https://lawkita.com/ms/peguam/lokasi/selangor" },
          { lang: "x-default", href: "https://lawkita.com/lawyers/location/selangor" },
        ],
      },
    ]);
    expect(msXml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
    expect(msXml).toContain('hreflang="en-MY"');
    expect(msXml).toContain('hreflang="ms-MY"');
    expect(msXml).toContain('hreflang="x-default"');

    expect(escapeXml(`a & b < c > d "e" 'f'`)).toBe("a &amp; b &lt; c &gt; d &quot;e&quot; &apos;f&apos;");
    expect(formatLastmod(null)).toBeNull();
    expect(formatLastmod("invalid")).toBeNull();
    expect(formatLastmod("2026-11-26")).toBe("2026-11-26");
  });

  test("sitemap module never uses synthetic new Date() for lastmod and excludes retired /insights", () => {
    const src = readFileSync(join(ROOT, "src/lib/seo/sitemap.ts"), "utf8");
    expect(src).not.toContain("new Date()");
    expect(src).not.toContain('"/insights"');
    expect(src).not.toContain("/insights`");
    expect(src).toContain("cached(");
    expect(src).toContain("Cache-Control".toLowerCase().length > 0 ? "public, max-age=300, s-maxage=3600" : "");
  });

  test("slugifyTaxonomyLabel produces clean URL slugs", () => {
    expect(slugifyTaxonomyLabel("Hong Leong Bank")).toBe("hong-leong-bank");
    expect(slugifyTaxonomyLabel("Bahasa Melayu")).toBe("bahasa-melayu");
    expect(slugifyTaxonomyLabel("RHB & Co")).toBe("rhb-and-co");
  });

  test("bank-panel and language unnest SQL uses LATERAL unnest in FROM (valid PG 10+, never SRF in SELECT/GROUP BY)", () => {
    const dialect = new PgDialect();
    const bankSql = dialect.sqlToQuery(buildBankPanelCountsSql()).sql;
    const langSql = dialect.sqlToQuery(buildLanguageCountsSql()).sql;

    for (const query of [bankSql, langSql]) {
      expect(query).toMatch(/CROSS JOIN LATERAL unnest\(/i);
      const [selectPart] = query.split(/\bFROM\b/i);
      expect(selectPart).not.toMatch(/unnest\(/i);
      const groupByPart = query.split(/\bGROUP BY\b/i)[1] ?? "";
      expect(groupByPart).not.toMatch(/unnest\(/i);
      expect(groupByPart).not.toMatch(/\bGROUP BY\s+1\b/i);
    }
  });

  test("xhtml:link hreflang alternates are 100% bidirectional between static+hubs and ms-hubs", () => {
    const baseUrl = "https://lawkita.com";
    const now = new Date("2026-11-20T00:00:00Z");
    const snapshot: HubCountsSnapshot = {
      stateCounts: new Map([
        ["Selangor", { count: 250, maxUpdatedAt: now }],
        ["Perlis", { count: 4, maxUpdatedAt: now }], // below threshold -> excluded from both
      ]),
      cityCounts: new Map([
        ["Selangor|Petaling Jaya", { count: 120, maxUpdatedAt: now }],
        ["Selangor|Rawang", { count: 5, maxUpdatedAt: now }], // below threshold
      ]),
      practiceAreaCounts: new Map([
        ["family-law", { count: 80, maxUpdatedAt: now }], // L1 -> bilingual
        ["divorce-separation", { count: 40, maxUpdatedAt: now }], // L2 -> English-only
      ]),
      credentialSummary: summariseCredentialHubCounts([
        {
          state: "Selangor",
          city: "Petaling Jaya",
          counts: { "commissioner-for-oaths": 25, "notary-public": 12 },
        },
      ]),
      bankPanelCounts: [{ bank: "Maybank", state: "Selangor", count: 15, maxUpdatedAt: now }],
      languageCounts: [{ language: "Mandarin", state: "Selangor", count: 40, maxUpdatedAt: now }],
      listableMaxUpdatedAt: now,
    };

    const staticEntries = buildStaticEntriesFromData(baseUrl, [{ slug: "sample-case", updatedAt: now }]);
    const hubsEntries = buildHubsEntriesFromSnapshot(baseUrl, snapshot);
    const msEntries = buildMsHubsEntriesFromSnapshot(baseUrl, snapshot);

    const enByLoc = new Map<string, SitemapUrlEntry>();
    for (const entry of [...staticEntries, ...hubsEntries]) {
      enByLoc.set(entry.loc, entry);
    }
    const msByLoc = new Map<string, SitemapUrlEntry>();
    for (const entry of msEntries) {
      msByLoc.set(entry.loc, entry);
    }

    // Every ms-hubs URL must have reciprocal alternates matching its English partner in static+hubs.
    expect(msEntries.length).toBeGreaterThan(10);
    for (const msEntry of msEntries) {
      expect(msEntry.alternates?.length).toBe(3);
      const enAlt = msEntry.alternates?.find((a) => a.lang === "en-MY");
      const msAlt = msEntry.alternates?.find((a) => a.lang === "ms-MY");
      const defAlt = msEntry.alternates?.find((a) => a.lang === "x-default");
      expect(msAlt?.href).toBe(msEntry.loc);
      expect(defAlt?.href).toBe(enAlt?.href);
      expect(enAlt).toBeDefined();

      const enPartner = enByLoc.get(enAlt!.href);
      expect(enPartner, `Missing English sitemap partner for ${msEntry.loc} -> ${enAlt!.href}`).toBeDefined();
      expect(enPartner?.alternates).toEqual(msEntry.alternates);
    }

    // Every English URL with alternates must point to an existing ms-hubs entry with identical alternates.
    const enWithAlternates = [...staticEntries, ...hubsEntries].filter((e) => e.alternates?.length);
    expect(enWithAlternates.length).toBe(msEntries.length);
    for (const enEntry of enWithAlternates) {
      const msAlt = enEntry.alternates?.find((a) => a.lang === "ms-MY");
      const msPartner = msByLoc.get(msAlt!.href);
      expect(msPartner, `Missing BM sitemap partner for ${enEntry.loc} -> ${msAlt!.href}`).toBeDefined();
      expect(msPartner?.alternates).toEqual(enEntry.alternates);
    }

    // English-only hubs (L2 area, city credential, bank panel, language) must NOT emit broken ms-MY alternates.
    expect(enByLoc.get("https://lawkita.com/lawyers/practice-area/divorce-separation")?.alternates).toBeUndefined();
    expect(
      enByLoc.get("https://lawkita.com/lawyers/services/commissioner-for-oaths/selangor/petaling-jaya")?.alternates
    ).toBeUndefined();
    expect(enByLoc.get("https://lawkita.com/firms/bank-panel/maybank")?.alternates).toBeUndefined();
    expect(enByLoc.get("https://lawkita.com/lawyers/language/mandarin")?.alternates).toBeUndefined();
  });

  test("hubs.xml adds gated firm location hubs with real lastmod and no hreflang", () => {
    const baseUrl = "https://lawkita.com";
    const klDate = new Date("2026-11-05T00:00:00Z");
    const pjDate = new Date("2026-10-01T00:00:00Z");
    const base: HubCountsSnapshot = {
      stateCounts: new Map(),
      cityCounts: new Map(),
      practiceAreaCounts: new Map(),
      credentialSummary: null,
      bankPanelCounts: [],
      languageCounts: [],
      listableMaxUpdatedAt: null,
    };

    // Older snapshots without firm counts (or a failed query) emit no firm hub URLs.
    expect(buildHubsEntriesFromSnapshot(baseUrl, base)).toEqual([]);
    expect(buildHubsEntriesFromSnapshot(baseUrl, { ...base, firmPlaceCounts: null })).toEqual([]);

    const entries = buildHubsEntriesFromSnapshot(baseUrl, {
      ...base,
      firmPlaceCounts: [
        { state: "Kuala Lumpur", city: "Kuala Lumpur", count: 2837, maxUpdatedAt: klDate },
        { state: "Selangor", city: "Petaling Jaya", count: 1017, maxUpdatedAt: pjDate },
        { state: "Selangor", city: "Sungai Besar", count: 4, maxUpdatedAt: pjDate }, // gated city
        { state: "Labuan", city: "Labuan", count: 4, maxUpdatedAt: pjDate }, // gated state and city
      ],
    });
    const byLoc = new Map(entries.map((e) => [e.loc, e]));
    expect([...byLoc.keys()]).toEqual([
      `${baseUrl}/firms/location`,
      `${baseUrl}/firms/location/kuala-lumpur`,
      `${baseUrl}/firms/location/kuala-lumpur/city-centre`,
      `${baseUrl}/firms/location/selangor`,
      `${baseUrl}/firms/location/selangor/petaling-jaya`,
    ]);
    expect(byLoc.get(`${baseUrl}/firms/location`)?.lastmod).toEqual(klDate);
    expect(byLoc.get(`${baseUrl}/firms/location/selangor`)?.lastmod).toEqual(pjDate);
    for (const entry of entries) {
      expect(entry.alternates).toBeUndefined();
      expect(entry.lastmod).toBeInstanceOf(Date);
    }

    // The index dates hubs.xml by the newer of listable lawyers and indexable firms.
    const indexEntries = buildSitemapIndexEntries(baseUrl, {
      firmCount: 1,
      firmMaxUpdatedAt: klDate,
      lawyerCount: 1,
      lawyerMaxUpdatedAt: pjDate,
      listableMaxUpdatedAt: pjDate,
      caseMaxUpdatedAt: null,
    });
    expect(indexEntries.find((e) => e.loc.endsWith("/sitemaps/hubs.xml"))?.lastmod).toEqual(klDate);

    const xml = renderUrlSetXml(entries);
    expect((xml.match(/<url>/g) ?? []).length).toBe(5);
    expect(xml).toContain("<lastmod>2026-11-05T00:00:00.000Z</lastmod>");
    expect(xml).not.toContain("?state=");
  });
});

describe("robots.txt, llms.txt & pricing.md", () => {
  test("robots.txt blocks private paths without trailing-slash bypasses and parameterized traps while allowing wildcard crawlers", () => {
    const robots = buildRobotsTxt("https://lawkita.com");
    expect(robots).toContain("User-agent: *");
    expect(robots).toContain("Allow: /");
    expect(robots).toContain("Disallow: /claim\n");
    expect(robots).toContain("Disallow: /dashboard\n");
    expect(robots).toContain("Disallow: /auth\n");
    expect(robots).toContain("Disallow: /api\n");
    expect(robots).toContain("Disallow: /*?*query=");
    expect(robots).toContain("Disallow: /*?*search=");
    expect(robots).toContain("Disallow: /*?*sort=");
    expect(robots).toContain("Disallow: /*?*showInactive=");
    expect(robots).toContain("Disallow: /*?*experienceLevel=");
    // Pagination must remain crawlable
    expect(robots).not.toContain("Disallow: /*?*page=");
    expect(robots).toContain("Sitemap: https://lawkita.com/sitemap.xml");
  });

  test("llms.txt presents accurate, neutral overview with dynamic counts and canonical links", () => {
    const txt = buildLlmsTxt({ lawyerCount: 30_176, firmCount: 10_902 }, "https://lawkita.com");
    expect(txt).toContain("# LawKita");
    expect(txt).toContain("30,100+");
    expect(txt).toContain("10,900+");
    expect(txt).toContain("https://lawkita.com/sitemap.xml");
    expect(txt).toContain("https://lawkita.com/pricing.md");
    expect(txt).toContain("https://lawkita.com/reports/malaysian-bar-2026");
    expect(txt).toContain("https://lawkita.com/ms");
    expect(txt).not.toMatch(/lawkita\.my/i);
  });

  test("pricing.md gives structured machine-readable MYR pricing tiers", () => {
    const md = buildPricingMd("https://lawkita.com");
    expect(md).toContain("# Pricing — LawKita");
    expect(md).toContain("RM0");
    expect(md).toContain("RM299 / month");
    expect(md).toContain("RM2,990 / year");
    expect(md).toContain("RM1,499 / month");
    expect(md).toContain("RM14,990 / year");
    expect(md).toContain("https://lawkita.com/pricing");
    expect(md).not.toMatch(/lawkita\.my/i);
  });

  test("pricing.md billing copy matches lean-core manual onboarding (no payment processor)", () => {
    const md = buildPricingMd("https://lawkita.com");
    const billing = md.slice(md.indexOf("## Billing & Policies"));
    expect(billing.length).toBeGreaterThan(30);
    expect(md).not.toMatch(/stripe/i);
    expect(md).not.toMatch(/credit\/debit card|\bFPX\b|checkout page|payment processor/i);
    expect(billing).toContain("no self-service online checkout");
    expect(billing).toContain("invoiced manually");
    expect(billing).toContain("lawyers@lawkita.com");
    expect(billing).toContain("https://lawkita.com/contact");
  });
});
