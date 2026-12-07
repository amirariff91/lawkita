import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  buildSitemapIndexEntries,
  escapeXml,
  formatLastmod,
  isFirmIndexable,
  parseSitemapShard,
  renderSitemapIndexXml,
  renderUrlSetXml,
  SITEMAP_SHARD_SIZE,
  slugifyTaxonomyLabel,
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
  test("keeps firms with >= 1 lawyer OR both address and phone; excludes empty stubs", () => {
    expect(isFirmIndexable({ lawyerCount: 1, address: null, phone: null })).toBe(true);
    expect(isFirmIndexable({ lawyerCount: 5, address: "", phone: "" })).toBe(true);
    expect(isFirmIndexable({ lawyerCount: 0, address: "12 Jalan Ampang", phone: "03-21611234" })).toBe(true);
    expect(isFirmIndexable({ lawyerCount: 0, address: "12 Jalan Ampang", phone: null })).toBe(false);
    expect(isFirmIndexable({ lawyerCount: 0, address: null, phone: "03-21611234" })).toBe(false);
    expect(isFirmIndexable({ lawyerCount: 0, address: "  ", phone: "  " })).toBe(false);
    expect(isFirmIndexable({ lawyerCount: null, address: null, phone: null })).toBe(false);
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
});
