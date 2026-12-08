import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CREDENTIAL_HUBS } from "@/lib/constants/credentials";
import { MALAYSIAN_STATES, getCityBySlug, getStateBySlug } from "@/lib/constants/locations";
import { PRACTICE_AREAS } from "@/lib/constants/practice-areas";
import { TOOLS } from "@/lib/tools/registry";
import {
  MS_CALCULATORS,
  MS_DESCRIPTION_BUDGET,
  MS_LOCALE,
  MS_PRACTICE_AREAS,
  MS_SERVICES,
  MS_STATES,
  MS_TITLE_BUDGET,
  MS_TOP_CITIES,
  buildHreflangAlternates,
  buildMsBreadcrumbSchema,
  buildMsCalculatorSchema,
  buildMsCityDescription,
  buildMsCityTitle,
  buildMsCollectionSchema,
  buildMsHomeGraphSchema,
  buildMsPracticeAreaDescription,
  buildMsPracticeAreaTitle,
  buildMsServiceDescription,
  buildMsServiceTitle,
  buildMsStateDescription,
  buildMsStateTitle,
  formatMsAdValoremRateLabel,
  formatMsBandLabel,
  formatMsIsoDate,
  formatMsPercentRateLabel,
  formatMsTenancyTermLabel,
  getMsPracticeAreaByAlias,
  getMsServiceByAlias,
  getMsStaticHubPaths,
  msNotFound,
  normalizeSitePath,
  resolveMsCityInfo,
  translatePracticeAreaName,
} from "./ms";

const LEGACY_DOMAIN = ["lawkita", "my"].join(".");

function hasNullOrUndefined(obj: unknown): boolean {
  if (obj === null || obj === undefined) return true;
  if (Array.isArray(obj)) return obj.some(hasNullOrUndefined);
  if (typeof obj === "object") {
    return Object.values(obj as Record<string, unknown>).some(hasNullOrUndefined);
  }
  return false;
}

describe("Bahasa Malaysia (ms-MY) i18n taxonomy & copy coverage", () => {
  test("covers all 16 Malaysian states matching canonical English slugs and DB names", () => {
    expect(MS_STATES).toHaveLength(16);
    expect(MS_STATES).toHaveLength(MALAYSIAN_STATES.length);

    for (const state of MS_STATES) {
      const canonical = getStateBySlug(state.slug);
      expect(canonical).toBeDefined();
      expect(state.dbName).toBe(canonical!.name);
      expect(state.msName.length).toBeGreaterThan(2);
      expect(state.intro.length).toBeGreaterThan(40);
      expect(state.guideParagraphs.length).toBeGreaterThanOrEqual(2);
      expect(state.faqs.length).toBeGreaterThanOrEqual(2);

      const title = buildMsStateTitle(state, 1250);
      const desc = buildMsStateDescription(state, 1250);
      expect(title.length).toBeGreaterThan(5);
      expect(title.length).toBeLessThanOrEqual(MS_TITLE_BUDGET);
      expect(desc.length).toBeGreaterThan(40);
      expect(desc.length).toBeLessThanOrEqual(MS_DESCRIPTION_BUDGET);
    }
  });

  test("covers top 30 Malaysian cities matching canonical state/city slugs and DB names", () => {
    expect(MS_TOP_CITIES).toHaveLength(30);
    const seen = new Set<string>();

    for (const city of MS_TOP_CITIES) {
      const key = `${city.stateSlug}/${city.slug}`;
      expect(seen.has(key)).toBe(false);
      seen.add(key);

      const canonical = getCityBySlug(city.stateSlug, city.slug);
      expect(canonical).toBeDefined();
      expect(city.dbName).toBe(canonical!.name);
      expect(city.intro.length).toBeGreaterThan(40);
      expect(city.localContext.length).toBeGreaterThan(30);
      expect(city.faqs.length).toBeGreaterThanOrEqual(2);

      const title = buildMsCityTitle(city, 480);
      const desc = buildMsCityDescription(city, 480);
      expect(title.length).toBeGreaterThan(5);
      expect(title.length).toBeLessThanOrEqual(MS_TITLE_BUDGET);
      expect(desc.length).toBeGreaterThan(40);
      expect(desc.length).toBeLessThanOrEqual(MS_DESCRIPTION_BUDGET);
    }
  });

  test("covers all 20 Level-1 practice areas with unique Malay slugs and full legal copy", () => {
    expect(MS_PRACTICE_AREAS).toHaveLength(20);
    expect(MS_PRACTICE_AREAS).toHaveLength(PRACTICE_AREAS.length);

    const msSlugs = new Set<string>();
    const enSlugs = new Set(PRACTICE_AREAS.map((p) => p.slug));

    for (const area of MS_PRACTICE_AREAS) {
      expect(enSlugs.has(area.enSlug)).toBe(true);
      expect(msSlugs.has(area.msSlug)).toBe(false);
      msSlugs.add(area.msSlug);

      expect(area.msName.length).toBeGreaterThan(3);
      expect(area.directAnswer.length).toBeGreaterThan(60);
      expect(area.overviewParagraphs.length).toBeGreaterThanOrEqual(2);
      expect(area.keyStatutes.length).toBeGreaterThanOrEqual(2);
      expect(area.faqs.length).toBeGreaterThanOrEqual(1);

      const title = buildMsPracticeAreaTitle(area, 320);
      const desc = buildMsPracticeAreaDescription(area, 320);
      expect(title.length).toBeGreaterThan(5);
      expect(title.length).toBeLessThanOrEqual(MS_TITLE_BUDGET);
      expect(desc.length).toBeGreaterThan(40);
      expect(desc.length).toBeLessThanOrEqual(MS_DESCRIPTION_BUDGET);
    }
  });

  test("covers all 5 credential services with exact DB credential arrays", () => {
    expect(MS_SERVICES).toHaveLength(5);
    expect(MS_SERVICES).toHaveLength(CREDENTIAL_HUBS.length);

    for (const service of MS_SERVICES) {
      const canonical = CREDENTIAL_HUBS.find((h) => h.slug === service.enSlug);
      expect(canonical).toBeDefined();
      expect([...service.credentials]).toEqual([...canonical!.credentials]);
      expect(service.description.length).toBeGreaterThanOrEqual(3);
      expect(service.checklist.length).toBeGreaterThanOrEqual(3);
      expect(service.faqs.length).toBeGreaterThanOrEqual(2);

      const natTitle = buildMsServiceTitle(service, undefined, 250);
      const natDesc = buildMsServiceDescription(service, undefined, 250);
      expect(natTitle.length).toBeLessThanOrEqual(MS_TITLE_BUDGET);
      expect(natDesc.length).toBeLessThanOrEqual(MS_DESCRIPTION_BUDGET);

      for (const state of MS_STATES) {
        const stTitle = buildMsServiceTitle(service, state, 45);
        const stDesc = buildMsServiceDescription(service, state, 45);
        expect(stTitle.length).toBeLessThanOrEqual(MS_TITLE_BUDGET);
        expect(stDesc.length).toBeLessThanOrEqual(MS_DESCRIPTION_BUDGET);
      }
    }
  });

  test("covers all 7 calculators matching English tool paths within title/desc budgets", () => {
    expect(MS_CALCULATORS).toHaveLength(7);
    expect(MS_CALCULATORS).toHaveLength(TOOLS.length);
    const toolPaths = new Set(TOOLS.map((t) => t.path));

    for (const calc of MS_CALCULATORS) {
      expect(toolPaths.has(calc.enPath)).toBe(true);
      expect(calc.msPath).toBe(`/ms/kalkulator/${calc.msSlug}`);
      expect(calc.metaTitle.length).toBeLessThanOrEqual(MS_TITLE_BUDGET);
      expect(calc.description.length).toBeLessThanOrEqual(MS_DESCRIPTION_BUDGET);
      expect(calc.directAnswer.length).toBeGreaterThan(60);
      expect(calc.faqs.length).toBeGreaterThanOrEqual(4);
    }
  });

  test("the four newer calculators pair with their English tools on the agreed BM slugs", () => {
    const expected: [string, string][] = [
      ["/tools/employment-act-calculator", "/ms/kalkulator/akta-kerja"],
      ["/tools/lad-calculator", "/ms/kalkulator/lad"],
      ["/tools/rpgt-calculator", "/ms/kalkulator/cukai-keuntungan-harta-tanah"],
      ["/tools/estate-distribution-calculator", "/ms/kalkulator/pembahagian-pusaka"],
    ];
    for (const [enPath, msPath] of expected) {
      expect(MS_CALCULATORS.find((c) => c.enPath === enPath)?.msPath).toBe(msPath);
    }
  });

  test("every English tool declares the same BM path as its MS_CALCULATORS entry (EN side of hreflang)", () => {
    for (const tool of TOOLS) {
      const calc = MS_CALCULATORS.find((c) => c.enPath === tool.path);
      expect(calc, `${tool.path} has no BM calculator`).toBeDefined();
      expect(tool.msPath).toBe(calc!.msPath);
      expect(calc!.enSlug).toBe(tool.slug);
    }
  });

  test("each BM calculator page renders its result from the same calculation module as its English widget", () => {
    const root = join(import.meta.dir, "..", "..", "..");
    const pairs: { msSlug: string; widget: string; module: string; fn?: string }[] = [
      { msSlug: "duti-setem", widget: "StampDutyWidget", module: "@/lib/tools/stamp-duty" },
      { msSlug: "yuran-guaman", widget: "LegalFeesWidget", module: "@/lib/tools/legal-fees", fn: "purchaseCostEstimate" },
      { msSlug: "duti-setem-sewa", widget: "TenancyStampDutyWidget", module: "@/lib/tools/stamp-duty", fn: "tenancyStampDuty" },
      { msSlug: "akta-kerja", widget: "EmploymentActWidget", module: "@/lib/tools/employment-act", fn: "calculateOvertime" },
      { msSlug: "lad", widget: "LadWidget", module: "@/lib/tools/lad", fn: "calculateLad" },
      { msSlug: "cukai-keuntungan-harta-tanah", widget: "RpgtWidget", module: "@/lib/tools/rpgt", fn: "calculateRpgt" },
      {
        msSlug: "pembahagian-pusaka",
        widget: "EstateDistributionWidget",
        module: "@/lib/tools/estate-distribution",
        fn: "calculateEstateDistribution",
      },
    ];
    expect(pairs).toHaveLength(MS_CALCULATORS.length);

    for (const pair of pairs) {
      const page = readFileSync(join(root, "src/pages/ms/kalkulator", `${pair.msSlug}.astro`), "utf8");
      const widget = readFileSync(join(root, "src/components/tools", `${pair.widget}.astro`), "utf8");
      const [, frontmatter = "", template = ""] = page.split("---");
      const script = /<script>([\s\S]*?)<\/script>/.exec(template)?.[1] ?? "";

      expect(widget).toContain(`from "${pair.module}"`);
      expect(frontmatter, `${pair.msSlug} server render`).toContain(`from "${pair.module}"`);
      expect(script, `${pair.msSlug} client script`).toContain(`from "${pair.module}"`);
      if (pair.fn) {
        expect(widget).toContain(`${pair.fn}(`);
        expect(frontmatter).toContain(`${pair.fn}(`);
        expect(script).toContain(`${pair.fn}(`);
      }
    }
  });

  test("translates English practice area names to Bahasa Malaysia", () => {
    expect(translatePracticeAreaName("Family Law")).toBe("Undang-Undang Keluarga");
    expect(translatePracticeAreaName("Conveyancing")).toBe("Pemindahmilikan Hartanah");
    expect(translatePracticeAreaName("Syariah Family Law")).toBe("Undang-Undang Keluarga Syariah");
    expect(translatePracticeAreaName("Unknown Specialty")).toBe("Unknown Specialty");
  });
});

describe("Reciprocal hreflang & static BM hub path integrity", () => {
  test("normalizeSitePath strips non-root trailing slashes and preserves query", () => {
    expect(normalizeSitePath("/")).toBe("/");
    expect(normalizeSitePath("/ms/")).toBe("/ms");
    expect(normalizeSitePath("/ms/peguam/?page=2")).toBe("/ms/peguam?page=2");
    expect(normalizeSitePath("ms/kalkulator/duti-setem/")).toBe("/ms/kalkulator/duti-setem");
  });

  test("buildHreflangAlternates returns symmetric en-MY, ms-MY, and x-default on https://lawkita.com", () => {
    const prevApp = process.env.APP_URL;
    const prevNext = process.env.NEXT_PUBLIC_APP_URL;
    delete process.env.APP_URL;
    delete process.env.NEXT_PUBLIC_APP_URL;
    try {
      const alts = buildHreflangAlternates("/", "/ms");
      expect(alts).toEqual([
        { lang: "en-MY", href: "https://lawkita.com/" },
        { lang: "ms-MY", href: "https://lawkita.com/ms" },
        { lang: "x-default", href: "https://lawkita.com/" },
      ]);

      const serviceAlts = buildHreflangAlternates(
        "/lawyers/services/commissioner-for-oaths/selangor",
        "/ms/peguam/perkhidmatan/commissioner-for-oaths/selangor"
      );
      expect(serviceAlts).toEqual([
        { lang: "en-MY", href: "https://lawkita.com/lawyers/services/commissioner-for-oaths/selangor" },
        { lang: "ms-MY", href: "https://lawkita.com/ms/peguam/perkhidmatan/commissioner-for-oaths/selangor" },
        { lang: "x-default", href: "https://lawkita.com/lawyers/services/commissioner-for-oaths/selangor" },
      ]);
    } finally {
      if (prevApp !== undefined) process.env.APP_URL = prevApp;
      if (prevNext !== undefined) process.env.NEXT_PUBLIC_APP_URL = prevNext;
    }
  });

  test("every BM static hub route pair is unique, symmetric, on lawkita.com, and free of legacy domain", () => {
    const prevApp = process.env.APP_URL;
    const prevNext = process.env.NEXT_PUBLIC_APP_URL;
    delete process.env.APP_URL;
    delete process.env.NEXT_PUBLIC_APP_URL;
    try {
      const paths = getMsStaticHubPaths();
      // 7 core + 7 calculators + 16 states + 30 cities + 20 L1 areas + 5 services + 80 service*state = 165
      expect(paths).toHaveLength(165);

      const seenEn = new Set<string>();
      const seenMs = new Set<string>();

      for (const entry of paths) {
        expect(seenEn.has(entry.enPath)).toBe(false);
        expect(seenMs.has(entry.msPath)).toBe(false);
        seenEn.add(entry.enPath);
        seenMs.add(entry.msPath);

        expect(entry.msPath === "/ms" || entry.msPath.startsWith("/ms/")).toBe(true);
        expect(entry.msPath.endsWith("/")).toBe(false);
        if (entry.enPath !== "/") {
          expect(entry.enPath.endsWith("/")).toBe(false);
        }

        const alts = buildHreflangAlternates(entry.enPath, entry.msPath);
        expect(alts).toHaveLength(3);
        const enAlt = alts.find((a) => a.lang === "en-MY")!;
        const msAlt = alts.find((a) => a.lang === "ms-MY")!;
        const defAlt = alts.find((a) => a.lang === "x-default")!;

        expect(enAlt.href.startsWith("https://lawkita.com/")).toBe(true);
        expect(msAlt.href.startsWith("https://lawkita.com/ms")).toBe(true);
        expect(defAlt.href).toBe(enAlt.href);
        expect(enAlt.href).not.toContain(LEGACY_DOMAIN);
        expect(msAlt.href).not.toContain(LEGACY_DOMAIN);
      }
    } finally {
      if (prevApp !== undefined) process.env.APP_URL = prevApp;
      if (prevNext !== undefined) process.env.NEXT_PUBLIC_APP_URL = prevNext;
    }
  });
});

describe("Bahasa Malaysia JSON-LD and formatting helpers", () => {
  test("JSON-LD builders emit ms-MY inLanguage and zero null/undefined fields", () => {
    const home = buildMsHomeGraphSchema("Direktori peguam Malaysia.");
    const collection = buildMsCollectionSchema({
      name: "Peguam di Selangor",
      description: "Senarai peguam berdaftar di Selangor.",
      path: "/ms/peguam/lokasi/selangor",
      total: 42,
      items: [
        { name: "Ahmad bin Ali", path: "/lawyers/ahmad-ali" },
        { name: "Siti Aminah", path: "/lawyers/siti-aminah" },
      ],
      startPosition: 21,
    });
    const calc = buildMsCalculatorSchema(MS_CALCULATORS[0]);
    const crumbs = buildMsBreadcrumbSchema([
      { name: "Laman Utama", path: "/ms" },
      { name: "Peguam", path: "/ms/peguam" },
    ]);

    for (const schema of [home, collection, calc, crumbs]) {
      expect(hasNullOrUndefined(schema)).toBe(false);
      const json = JSON.stringify(schema);
      expect(json).not.toContain("LegalCase");
      expect(json).not.toContain("AggregateRating");
      expect(json).not.toContain("serviceType");
      expect(json).not.toContain(LEGACY_DOMAIN);
    }

    expect(collection.inLanguage).toBe(MS_LOCALE);
    const mainEntity = collection.mainEntity as {
      numberOfItems: number;
      itemListElement: { position: number }[];
    };
    expect(mainEntity.numberOfItems).toBe(42);
    expect(mainEntity.itemListElement.map((i) => i.position)).toEqual([21, 22]);
  });

  test("Malay date and calculator label formatters produce natural Bahasa Malaysia", () => {
    expect(formatMsIsoDate("2026-11-26")).toBe("26 November 2026");
    expect(formatMsIsoDate("2025-03-01")).toBe("1 Mac 2025");
    expect(formatMsBandLabel(0, 100_000, true)).toBe("RM100,000 pertama");
    expect(formatMsBandLabel(100_000, 500_000, false)).toBe("RM400,000 seterusnya (RM100,001 hingga RM500,000)");
    expect(formatMsBandLabel(1_000_000, null, false)).toBe("Melebihi RM1,000,000");
    expect(formatMsAdValoremRateLabel(1, 100)).toBe("RM1 bagi setiap RM100 atau sebahagiannya (1%)");
    expect(formatMsPercentRateLabel(1, true)).toBe("Sehingga 1% (boleh dirunding)");
    expect(formatMsTenancyTermLabel(0, 12)).toBe("Sehingga 1 tahun");
    expect(formatMsTenancyTermLabel(12, 36)).toBe("Melebihi 1 tahun hingga 3 tahun");
    expect(formatMsTenancyTermLabel(60, null)).toBe("Melebihi 5 tahun");
  });

  test("Malay slug aliases resolve cleanly to canonical slugs and resolveMsCityInfo covers all canonical Malaysian cities", () => {
    expect(getMsServiceByAlias("pesuruhjaya-sumpah")?.msSlug).toBe("commissioner-for-oaths");
    expect(getMsServiceByAlias("peguam-syarie")?.msSlug).toBe("syariah-lawyers");
    expect(getMsPracticeAreaByAlias("undang-undang-keluarga")?.msSlug).toBe("family-law");
    expect(getMsPracticeAreaByAlias("hartanah-pemindahmilikan")?.msSlug).toBe("property-real-estate");

    const topCity = resolveMsCityInfo("selangor", "petaling-jaya");
    expect(topCity?.msName).toBe("Petaling Jaya");

    const nonTopCanonicalCity = resolveMsCityInfo("selangor", "bangi");
    expect(nonTopCanonicalCity?.dbName).toBe("Bangi");
    expect(nonTopCanonicalCity?.intro).toContain("Bangi");
    expect(nonTopCanonicalCity?.faqs.length).toBeGreaterThanOrEqual(2);

    expect(resolveMsCityInfo("selangor", "non-existent-city")).toBeUndefined();
    expect(resolveMsCityInfo("atlantis", "city")).toBeUndefined();
  });

  test("msNotFound delegates to notFound and sets HTTP 404 before rewriting to /404", async () => {
    const mockAstro: { response: { status?: number }; rewrite: (path: string) => Promise<Response> } = {
      response: {},
      rewrite: async (path: string) => new Response(`rewrote:${path}`, { status: 404 }),
    };
    const res = await msNotFound(mockAstro);
    expect(mockAstro.response.status).toBe(404);
    expect(await res.text()).toBe("rewrote:/404");
  });
});
