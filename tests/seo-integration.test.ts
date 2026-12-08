import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { LEGAL_GUIDES } from "@/lib/content/guides";
import { MALAYSIAN_STATUTES } from "@/lib/content/statutes";
import { resolveCanonicalBankSlug } from "@/lib/db/queries/hubs";
import { BROWSE_LETTERS, parseBrowseLetter } from "@/lib/directory/browse";
import { RESERVED_FIRM_SLUGS, RESERVED_LAWYER_SLUGS } from "@/lib/directory/reserved-slugs";
import { buildHreflangAlternates, MS_CALCULATORS } from "@/lib/i18n/ms";
import { buildRobotsTxt } from "@/lib/seo/discovery";
import {
  buildHubsEntriesFromSnapshot,
  buildMsHubsEntriesFromSnapshot,
  buildStaticEntriesFromData,
  type HubCountsSnapshot,
} from "@/lib/seo/sitemap";
import { TOOLS } from "@/lib/tools/registry";
import { buildBilingualHreflang } from "@/lib/utils/hub-seo";

const ROOT = join(import.meta.dir, "..");

function walkAstroPages(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    if (entry.startsWith("_")) continue;
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      results.push(...walkAstroPages(full));
    } else if (entry.endsWith(".astro")) {
      results.push(full);
    }
  }
  return results.sort();
}

describe("Cross-branch SEO integration invariants", () => {
  let prevAppUrl: string | undefined;
  let prevNextAppUrl: string | undefined;

  beforeEach(() => {
    prevAppUrl = process.env.APP_URL;
    prevNextAppUrl = process.env.NEXT_PUBLIC_APP_URL;
    delete process.env.APP_URL;
    delete process.env.NEXT_PUBLIC_APP_URL;
  });

  afterEach(() => {
    if (prevAppUrl !== undefined) process.env.APP_URL = prevAppUrl;
    else delete process.env.APP_URL;
    if (prevNextAppUrl !== undefined) process.env.NEXT_PUBLIC_APP_URL = prevNextAppUrl;
    else delete process.env.NEXT_PUBLIC_APP_URL;
  });

  test("all 15 /ms/** pages pass lang='ms-MY' and hreflang onto BaseLayout without duplicate head tags", () => {
    const msPages = walkAstroPages(join(ROOT, "src/pages/ms"));
    expect(msPages).toHaveLength(15);

    for (const file of msPages) {
      const rel = relative(ROOT, file);
      const src = readFileSync(file, "utf8");
      const baseLayoutTagMatch = /<BaseLayout[\s\S]*?>/.exec(src);
      expect(baseLayoutTagMatch, `${rel} must render <BaseLayout>`).not.toBeNull();
      const baseLayoutTag = baseLayoutTagMatch![0];
      expect(baseLayoutTag, `${rel} must pass lang="ms-MY" to BaseLayout`).toContain('lang="ms-MY"');
      expect(baseLayoutTag, `${rel} must pass hreflang prop to BaseLayout`).toMatch(/\bhreflang=\{/);
    }

    const msHeadSrc = readFileSync(join(ROOT, "src/pages/ms/_components/MsHead.astro"), "utf8");
    const msHeadTemplate = msHeadSrc.split("---").slice(2).join("---");
    expect(msHeadTemplate).toContain('http-equiv="content-language"');
    expect(msHeadTemplate).not.toContain('rel="alternate"');
    expect(msHeadTemplate).not.toContain("og:locale");
  });

  test("sitemap static.xml matches all tool, guide, statute registries and key hub landing pages", () => {
    const baseUrl = "https://lawkita.com";
    const entries = buildStaticEntriesFromData(baseUrl, []);
    const locs = entries.map((e) => e.loc);
    const locSet = new Set(locs);

    // No duplicate URLs and no retired /insights route
    expect(locSet.size).toBe(locs.length);
    expect(locSet.has(`${baseUrl}/insights`)).toBe(false);

    // All 7 calculators from src/lib/tools/registry.ts
    expect(TOOLS).toHaveLength(7);
    expect(locSet.has(`${baseUrl}/tools`)).toBe(true);
    for (const tool of TOOLS) {
      expect(locSet.has(`${baseUrl}${tool.path}`), `missing tool ${tool.path} in static.xml`).toBe(true);
    }

    // /guides + all 8 pillar guides from src/lib/content/guides.ts
    expect(LEGAL_GUIDES).toHaveLength(8);
    expect(locSet.has(`${baseUrl}/guides`)).toBe(true);
    for (const guide of LEGAL_GUIDES) {
      const entry = entries.find((e) => e.loc === `${baseUrl}/guides/${guide.slug}`);
      expect(entry, `missing guide /guides/${guide.slug} in static.xml`).toBeDefined();
      expect(entry?.lastmod).toBe(guide.lastVerified);
    }

    // /statutes + all 6 statutes from src/lib/content/statutes.ts
    expect(MALAYSIAN_STATUTES).toHaveLength(6);
    expect(locSet.has(`${baseUrl}/statutes`)).toBe(true);
    for (const statute of MALAYSIAN_STATUTES) {
      const entry = entries.find((e) => e.loc === `${baseUrl}/statutes/${statute.slug}`);
      expect(entry, `missing statute /statutes/${statute.slug} in static.xml`).toBeDefined();
      expect(entry?.lastmod).toBe(statute.lastVerified);
    }

    // Required static report & hub index pages
    for (const requiredPath of [
      "/",
      "/lawyers",
      "/firms",
      "/reports/malaysian-bar-2026",
      "/firms/bank-panel",
      "/firms/ranked",
      "/lawyers/language",
    ]) {
      const expected = requiredPath === "/" ? `${baseUrl}/` : `${baseUrl}${requiredPath}`;
      expect(locSet.has(expected), `missing ${requiredPath} in static.xml`).toBe(true);
    }
  });

  test("EN/BM hreflang symmetry holds across /, /lawyers, /firms, tools, hubs, and sitemaps", () => {
    // 1. Core paired EN pages wire hreflang onto BaseLayout
    const homeSrc = readFileSync(join(ROOT, "src/pages/index.astro"), "utf8");
    expect(homeSrc).toContain('buildBilingualHreflang("/", "/ms")');
    expect(homeSrc).toMatch(/<BaseLayout[\s\S]*?hreflang=\{/);

    const lawyersSrc = readFileSync(join(ROOT, "src/pages/lawyers/index.astro"), "utf8");
    expect(lawyersSrc).toContain('buildBilingualHreflang("/lawyers", "/ms/peguam"');
    expect(lawyersSrc).toContain("!isFiltered && !isSorted && !pagination.isOutOfRange");
    expect(lawyersSrc).toMatch(/<BaseLayout[\s\S]*?hreflang=\{/);

    const firmsSrc = readFileSync(join(ROOT, "src/pages/firms/index.astro"), "utf8");
    expect(firmsSrc).toContain('buildBilingualHreflang("/firms", "/ms/firma"');
    expect(firmsSrc).toContain("!isFiltered && !isSorted && !pagination.isOutOfRange");
    expect(firmsSrc).toMatch(/<BaseLayout[\s\S]*?hreflang=\{/);

    // 2. Paired BM directory pages also gate hreflang on unfiltered & in-range state
    for (const msDirFile of ["src/pages/ms/peguam/index.astro", "src/pages/ms/firma/index.astro"]) {
      const src = readFileSync(join(ROOT, msDirFile), "utf8");
      expect(src).toContain("!isFiltered && !pagination.isOutOfRange");
    }

    // 3. EN builder (buildBilingualHreflang) and BM builder (buildHreflangAlternates) produce identical tuples
    const corePairs: readonly [string, string][] = [
      ["/", "/ms"],
      ["/lawyers", "/ms/peguam"],
      ["/firms", "/ms/firma"],
      ["/lawyers/location", "/ms/peguam/lokasi"],
      ["/lawyers/location/selangor", "/ms/peguam/lokasi/selangor"],
      ["/lawyers/location/selangor/petaling-jaya", "/ms/peguam/lokasi/selangor/petaling-jaya"],
      ["/lawyers/practice-area", "/ms/peguam/bidang"],
      ["/lawyers/practice-area/family-law", "/ms/peguam/bidang/family-law"],
      ["/lawyers/services", "/ms/peguam/perkhidmatan"],
      ["/lawyers/services/commissioner-for-oaths", "/ms/peguam/perkhidmatan/commissioner-for-oaths"],
      [
        "/lawyers/services/commissioner-for-oaths/selangor",
        "/ms/peguam/perkhidmatan/commissioner-for-oaths/selangor",
      ],
      ["/tools", "/ms/kalkulator"],
      ...MS_CALCULATORS.map((c): [string, string] => [c.enPath, c.msPath]),
    ];

    for (const [enPath, msPath] of corePairs) {
      expect(buildBilingualHreflang(enPath, msPath)).toEqual(buildHreflangAlternates(enPath, msPath));
      if (enPath !== "/") {
        expect(buildBilingualHreflang(enPath, msPath, 2, false)).toEqual(
          buildHreflangAlternates(`${enPath}?page=2`, `${msPath}?page=2`)
        );
        expect(buildBilingualHreflang(enPath, msPath, 99, true)).toEqual(
          buildHreflangAlternates(enPath, msPath)
        );
      }
    }

    // 4. Sitemap static.xml + hubs.xml <-> ms-hubs.xml bilingual pairs match registry-defined localized tools
    const emptySnapshot: HubCountsSnapshot = {
      stateCounts: new Map(),
      cityCounts: new Map(),
      practiceAreaCounts: new Map(),
      credentialSummary: null,
      bankPanelCounts: [],
      languageCounts: [],
      listableMaxUpdatedAt: null,
    };
    const staticEntries = buildStaticEntriesFromData("https://lawkita.com", []);
    const hubEntries = buildHubsEntriesFromSnapshot("https://lawkita.com", emptySnapshot);
    const msEntries = buildMsHubsEntriesFromSnapshot("https://lawkita.com", emptySnapshot);

    const localizedTools = TOOLS.filter((t) => Boolean(t.msPath));
    expect(localizedTools).toHaveLength(MS_CALCULATORS.length);
    for (const tool of localizedTools) {
      const enEntry = [...staticEntries, ...hubEntries].find(
        (e) => e.loc === `https://lawkita.com${tool.path}`
      );
      const msEntry = msEntries.find((e) => e.loc === `https://lawkita.com${tool.msPath}`);
      expect(enEntry?.alternates).toBeDefined();
      expect(msEntry?.alternates).toEqual(enEntry?.alternates);
    }
  });

  test("firm location hubs exist for every state and city, 404 unknown places, and replace /firms?state= links", () => {
    const pagesDir = join(ROOT, "src/pages");
    const firmLocationPages = walkAstroPages(join(pagesDir, "firms/location")).map((f) =>
      relative(pagesDir, f)
    );
    expect(firmLocationPages).toEqual([
      "firms/location/[state].astro",
      "firms/location/[state]/[city].astro",
      "firms/location/index.astro",
    ]);

    // Same route shape as the lawyer location hubs
    const lawyerLocationPages = walkAstroPages(join(pagesDir, "lawyers/location")).map((f) =>
      relative(pagesDir, f).replace(/^lawyers\//, "firms/")
    );
    expect(lawyerLocationPages).toEqual(firmLocationPages);

    for (const rel of ["firms/location/[state].astro", "firms/location/[state]/[city].astro"]) {
      const src = readFileSync(join(pagesDir, rel), "utf8");
      expect(src, `${rel} must 404 unknown places`).toMatch(/Astro\.response\.status = 404;\s*return Astro\.rewrite\("\/404"\)/);
    }

    // Crawlable firm paths replace the robots-disallowed ?state= filter links
    for (const rel of ["lawyers/location/[state].astro", "lawyers/location/[state]/[city].astro"]) {
      const src = readFileSync(join(pagesDir, rel), "utf8");
      expect(src, `${rel} still links /firms?state=`).not.toContain("/firms?state=");
    }
    expect(readFileSync(join(pagesDir, "lawyers/location/[state].astro"), "utf8")).toContain(
      "firmStateHubPath(state.slug)"
    );
    expect(readFileSync(join(pagesDir, "lawyers/location/[state]/[city].astro"), "utf8")).toContain(
      "bestFirmHubLink(firmSummary, { state, city })"
    );

    // Firm profile breadcrumbs and /firms both link into the hubs
    expect(readFileSync(join(pagesDir, "firms/[slug].astro"), "utf8")).toContain("...firmHubCrumbs");
    expect(readFileSync(join(pagesDir, "firms/index.astro"), "utf8")).toContain("Browse Law Firms by State");

    // Firm hubs are English-only: no hreflang pairing with /ms routes
    const hubView = readFileSync(join(ROOT, "src/components/hubs/FirmLocationHubPage.astro"), "utf8");
    expect(hubView).not.toContain("hreflang");
    expect(hubView).toContain("resolvePaginationState(basePath, rawPage, result.totalPages)");
    expect(hubView).toContain("canonical={pagination.canonicalPath}");
  });

  test("A to Z browse pages are noindex navigation, 404 unknown letters, stay out of sitemaps and do not shadow profiles", () => {
    const pagesDir = join(ROOT, "src/pages");
    for (const kind of ["lawyers", "firms"] as const) {
      const browsePages = walkAstroPages(join(pagesDir, kind, "browse")).map((f) => relative(pagesDir, f));
      expect(browsePages).toEqual([`${kind}/browse/[letter].astro`, `${kind}/browse/index.astro`]);

      const letterSrc = readFileSync(join(pagesDir, kind, "browse/[letter].astro"), "utf8");
      expect(letterSrc).toContain("parseBrowseLetter(Astro.params.letter)");
      expect(letterSrc, `${kind}/browse/[letter] must 404 unknown letters`).toMatch(
        /if \(!letter\) \{\s*Astro\.response\.status = 404;\s*return Astro\.rewrite\("\/404"\)/
      );
      expect(letterSrc).toContain(`kind="${kind}"`);
      expect(readFileSync(join(pagesDir, kind, "browse/index.astro"), "utf8")).toContain(`kind="${kind}"`);

      // /lawyers and /firms carry the strip
      expect(readFileSync(join(pagesDir, kind, "index.astro"), "utf8")).toContain(`<AzStrip kind="${kind}"`);
    }

    // Both views are noindex, self-canonical, and emit no JSON-LD beyond breadcrumbs
    const letterView = readFileSync(join(ROOT, "src/components/browse/BrowseLetterPage.astro"), "utf8");
    const indexView = readFileSync(join(ROOT, "src/components/browse/BrowseIndexPage.astro"), "utf8");
    expect(letterView).toMatch(/<BaseLayout[^>]*canonical=\{pagination\.canonicalPath\}[^>]*noindex=\{true\}/);
    expect(letterView).toContain("resolvePaginationState(basePath, rawPage, totalPages)");
    expect(letterView).toContain('<AzStrip kind={kind} current={letter}');
    expect(indexView).toMatch(/<BaseLayout[^>]*canonical=\{basePath\}[^>]*noindex=\{true\}/);
    for (const view of [letterView, indexView]) {
      expect(view).not.toContain("JsonLd");
      expect(view).not.toContain("hreflang");
    }
    const strip = readFileSync(join(ROOT, "src/components/AzStrip.astro"), "utf8");
    expect(strip).toContain('aria-current={letter === current ? "page" : undefined}');

    // Unknown letters do not parse (so the route 404s)
    for (const bad of ["A", "aa", "0", "09", "all", "browse", ""]) {
      expect(parseBrowseLetter(bad)).toBeNull();
    }
    expect(BROWSE_LETTERS.map((l) => parseBrowseLetter(l))).toEqual([...BROWSE_LETTERS]);

    // No browse URL in any sitemap shard: static, hubs, ms-hubs are built from data here;
    // area-place, lawyers-N and firms-N are built only from hub paths and profile slugs.
    const snapshot: HubCountsSnapshot = {
      stateCounts: new Map(),
      cityCounts: new Map(),
      practiceAreaCounts: new Map(),
      credentialSummary: null,
      bankPanelCounts: [],
      languageCounts: [],
      listableMaxUpdatedAt: null,
    };
    const allLocs = [
      ...buildStaticEntriesFromData("https://lawkita.com", []),
      ...buildHubsEntriesFromSnapshot("https://lawkita.com", snapshot),
      ...buildMsHubsEntriesFromSnapshot("https://lawkita.com", snapshot),
    ].map((e) => e.loc);
    expect(allLocs.length).toBeGreaterThan(0);
    expect(allLocs.filter((loc) => loc.includes("/browse"))).toEqual([]);
    expect(readFileSync(join(ROOT, "src/lib/seo/sitemap.ts"), "utf8")).not.toContain("browse");
    expect(buildRobotsTxt("https://lawkita.com")).not.toMatch(/Disallow: \/(lawyers|firms)/);

    // Static routes under /lawyers and /firms shadow [slug]: their names are reserved for the import
    for (const [kind, reserved] of [
      ["lawyers", RESERVED_LAWYER_SLUGS],
      ["firms", RESERVED_FIRM_SLUGS],
    ] as const) {
      const staticNames = readdirSync(join(pagesDir, kind))
        .filter((name) => !name.startsWith("[") && !name.startsWith("_") && name !== "index.astro")
        .map((name) => name.replace(/\.astro$/, ""))
        .sort();
      expect([...reserved].sort(), `reserved ${kind} slugs must match src/pages/${kind}`).toEqual(staticNames);
    }
    expect(readFileSync(join(ROOT, "scripts/import-directory/plan.ts"), "utf8")).toContain(
      "new Set([...RESERVED_LAWYER_SLUGS"
    );
  });

  test("homepage bank panel links point directly to canonical bank slugs (zero internal 301 hops)", () => {
    const homeSrc = readFileSync(join(ROOT, "src/pages/index.astro"), "utf8");
    const blockMatch = /const featuredBankPanels = \[([\s\S]*?)\];/.exec(homeSrc);
    expect(blockMatch).not.toBeNull();
    const slugs = [...blockMatch![1].matchAll(/slug:\s*"([^"]+)"/g)].map((m) => m[1]);
    expect(slugs.length).toBeGreaterThanOrEqual(8);
    for (const slug of slugs) {
      expect(resolveCanonicalBankSlug(slug), `non-canonical bank slug '${slug}' on homepage`).toBeNull();
    }
  });
});
