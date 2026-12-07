import { describe, expect, test } from "bun:test";
import { MAX_TITLE_LENGTH, TITLE_TEMPLATE_SUFFIX } from "./seo";
import {
  BANK_PANEL_MIN_FIRMS_FOR_INDEXING,
  buildBankPanelDescription,
  buildBankPanelTitle,
  buildBilingualHreflang,
  buildCityHubDescription,
  buildCityHubTitle,
  buildHubCollectionSchema,
  buildLanguageHubDescription,
  buildLanguageHubTitle,
  buildStateHubDescription,
  buildStateHubTitle,
  isBankPanelHubIndexable,
  isLanguageHubIndexable,
  isLocationHubIndexable,
  isPracticeAreaHubIndexable,
  LANGUAGE_MIN_LAWYERS_FOR_INDEXING,
} from "./hub-seo";

const TITLE_BUDGET = MAX_TITLE_LENGTH - TITLE_TEMPLATE_SUFFIX.length;

function assertNoNullValues(obj: unknown, path = "$"): void {
  if (obj === null || obj === undefined) {
    throw new Error(`Nullish value at ${path}`);
  }
  if (Array.isArray(obj)) {
    obj.forEach((v, i) => assertNoNullValues(v, `${path}[${i}]`));
  } else if (typeof obj === "object") {
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      assertNoNullValues(v, `${path}.${k}`);
    }
  }
}

describe("hub indexation gates (fail-closed)", () => {
  test("bank panel threshold is 5 and fails closed", () => {
    expect(BANK_PANEL_MIN_FIRMS_FOR_INDEXING).toBe(5);
    expect(isBankPanelHubIndexable(0)).toBe(false);
    expect(isBankPanelHubIndexable(4)).toBe(false);
    expect(isBankPanelHubIndexable(5)).toBe(true);
    expect(isBankPanelHubIndexable(Number.NaN)).toBe(false);
    expect(isBankPanelHubIndexable(Number.POSITIVE_INFINITY)).toBe(false);
  });

  test("language, location, practice area thresholds are 10 and fail closed", () => {
    expect(LANGUAGE_MIN_LAWYERS_FOR_INDEXING).toBe(10);
    for (const fn of [isLanguageHubIndexable, isLocationHubIndexable, isPracticeAreaHubIndexable]) {
      expect(fn(0)).toBe(false);
      expect(fn(9)).toBe(false);
      expect(fn(10)).toBe(true);
      expect(fn(Number.NaN)).toBe(false);
      expect(fn(Number.POSITIVE_INFINITY)).toBe(false);
    }
  });
});

describe("hub titles & descriptions fit SERP budgets and stay neutral", () => {
  test("state & city hub titles stay within budget and omit duplicate city/state", () => {
    const klTitle = buildStateHubTitle("Kuala Lumpur", 12450, 3400);
    expect(klTitle.length).toBeLessThanOrEqual(TITLE_BUDGET);
    const pjTitle = buildCityHubTitle("Petaling Jaya", "Selangor", 1850, 420);
    expect(pjTitle.length).toBeLessThanOrEqual(TITLE_BUDGET);
    const pjP2 = buildCityHubTitle("Petaling Jaya", "Selangor", 1850, 420, 2);
    expect(pjP2).toContain("- Page 2");
    expect(pjP2.length).toBeLessThanOrEqual(TITLE_BUDGET);

    const labuanDesc = buildCityHubDescription("Labuan", "Labuan", 25, 8);
    expect(labuanDesc).not.toContain("Labuan, Labuan");
    expect(labuanDesc.length).toBeLessThanOrEqual(155);

    const stateDesc = buildStateHubDescription("Selangor", 5000, 1200, 24);
    expect(stateDesc.length).toBeLessThanOrEqual(155);
    expect(stateDesc.toLowerCase()).not.toMatch(/reviews|ratings|win|loss/);
  });

  test("bank panel & language titles and descriptions stay within budget", () => {
    const bankTitle = buildBankPanelTitle("Maybank", "Selangor", 142);
    expect(bankTitle.length).toBeLessThanOrEqual(TITLE_BUDGET);
    const bankDesc = buildBankPanelDescription("Maybank", "Selangor", 142);
    expect(bankDesc.length).toBeLessThanOrEqual(155);

    const langTitle = buildLanguageHubTitle("Mandarin", "Kuala Lumpur", 890);
    expect(langTitle.length).toBeLessThanOrEqual(TITLE_BUDGET);
    const langDesc = buildLanguageHubDescription("Mandarin", "Kuala Lumpur", 890);
    expect(langDesc.length).toBeLessThanOrEqual(155);
  });
});

describe("buildHubCollectionSchema", () => {
  test("produces valid CollectionPage + ItemList with continuous positions and zero nulls", () => {
    const schema = buildHubCollectionSchema({
      name: "Maybank Panel Law Firms in Selangor",
      description: "Self-declared Maybank panel law firms in Selangor.",
      path: "/firms/bank-panel/maybank/selangor?page=2",
      totalItems: 42,
      startPosition: 21,
      items: [
        { name: "Ahmad & Partners", path: "/firms/ahmad-partners" },
        { name: "Lim & Co", path: "/firms/lim-co" },
      ],
    });

    assertNoNullValues(schema);
    expect(schema["@type"]).toBe("CollectionPage");
    expect(schema.inLanguage).toBe("en-MY");
    const mainEntity = schema.mainEntity as {
      "@type": string;
      numberOfItems: number;
      itemListElement: Array<{ "@type": string; position: number; name: string; url: string }>;
    };
    expect(mainEntity["@type"]).toBe("ItemList");
    expect(mainEntity.numberOfItems).toBe(42);
    expect(mainEntity.itemListElement).toHaveLength(2);
    expect(mainEntity.itemListElement[0].position).toBe(21);
    expect(mainEntity.itemListElement[1].position).toBe(22);
    expect(mainEntity.itemListElement[0].url).toMatch(/^https?:\/\/.+\/firms\/ahmad-partners$/);
  });
});

describe("buildBilingualHreflang", () => {
  test("emits symmetric en-MY, ms-MY, and x-default alternates with pagination awareness", () => {
    const p1 = buildBilingualHreflang("/lawyers/location/selangor", "/ms/peguam/lokasi/selangor");
    expect(p1).toEqual([
      { lang: "en-MY", href: expect.stringMatching(/\/lawyers\/location\/selangor$/) },
      { lang: "ms-MY", href: expect.stringMatching(/\/ms\/peguam\/lokasi\/selangor$/) },
      { lang: "x-default", href: expect.stringMatching(/\/lawyers\/location\/selangor$/) },
    ]);

    const p2 = buildBilingualHreflang(
      "/lawyers/location/selangor",
      "/ms/peguam/lokasi/selangor",
      2,
      false
    );
    expect(p2[0].href).toMatch(/\/lawyers\/location\/selangor\?page=2$/);
    expect(p2[1].href).toMatch(/\/ms\/peguam\/lokasi\/selangor\?page=2$/);
    expect(p2[2].href).toBe(p2[0].href);

    // Out-of-range page drops ?page= from alternates
    const oor = buildBilingualHreflang(
      "/lawyers/location/selangor",
      "/ms/peguam/lokasi/selangor",
      99,
      true
    );
    expect(oor[0].href).not.toContain("?page=");
    expect(oor[1].href).not.toContain("?page=");
  });
});
