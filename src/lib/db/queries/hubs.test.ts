import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  BANK_PANEL_DEFINITIONS,
  getBankPanelDefinitionBySlug,
  getLanguageDefinitionBySlug,
  HUB_CACHE_TTL_SECONDS,
  LANGUAGE_DEFINITIONS,
  resolveBankPanel,
  resolveLanguage,
  slugifyLabel,
} from "./hubs";

describe("hubs query module invariants & normalization", () => {
  test("cache TTL is 15 minutes (900s)", () => {
    expect(HUB_CACHE_TTL_SECONDS).toBe(900);
  });

  test("hubs.ts wraps aggregate queries in cached(), uses LATERAL unnest, and never uses unprojected selects", () => {
    const src = readFileSync(join(import.meta.dir, "hubs.ts"), "utf8");
    expect(src).toContain("cached(");
    expect(src).toContain("subscriptionTierOrderDesc()");
    expect(src).toContain("listableLawyer");
    expect(src).toContain("CROSS JOIN LATERAL unnest(");
    expect(src).not.toMatch(/groupBy\([^)]*unnest/i);
    expect(src).not.toMatch(/db\.select\(\)\.from\((lawyers|firms)\)/);
    expect(src).not.toMatch(/averageRating|reviewCount|importData|scrapedData|userId|ownerId/);
  });

  test("slugifyLabel produces URL-safe lowercase slugs", () => {
    expect(slugifyLabel("Hong Leong Bank")).toBe("hong-leong-bank");
    expect(slugifyLabel("  Maybank (M) Bhd  ")).toBe("maybank-m-bhd");
    expect(slugifyLabel("Wills & Estate")).toBe("wills-and-estate");
  });

  test("resolveBankPanel normalizes bank aliases and falls back cleanly", () => {
    expect(resolveBankPanel("Malayan Banking Berhad").slug).toBe("maybank");
    expect(resolveBankPanel("Maybank Islamic").slug).toBe("maybank");
    expect(resolveBankPanel("CIMB Bank Berhad").slug).toBe("cimb");
    expect(resolveBankPanel("Public Islamic Bank").slug).toBe("public-bank");
    expect(resolveBankPanel("Lembaga Pembiayaan Perumahan Sektor Awam").slug).toBe("lppsa");
    expect(resolveBankPanel("Bank Simpanan Nasional").slug).toBe("bsn");
    expect(resolveBankPanel("HLB").slug).toBe("hong-leong-bank");

    const custom = resolveBankPanel("Sabah Development Bank");
    expect(custom.slug).toBe("sabah-development-bank");
    expect(custom.name).toBe("Sabah Development Bank");
  });

  test("curated bank panel slugs are unique and URL-safe", () => {
    const slugs = BANK_PANEL_DEFINITIONS.map((d) => d.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) {
      expect(slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(getBankPanelDefinitionBySlug(slug)).toBeDefined();
    }
  });

  test("resolveLanguage normalizes Malaysian language aliases", () => {
    expect(resolveLanguage("Malay").slug).toBe("bahasa-malaysia");
    expect(resolveLanguage("Bahasa Melayu").slug).toBe("bahasa-malaysia");
    expect(resolveLanguage("BM").slug).toBe("bahasa-malaysia");
    expect(resolveLanguage("Chinese").slug).toBe("mandarin");
    expect(resolveLanguage("中文").slug).toBe("mandarin");
    expect(resolveLanguage("Tamil").slug).toBe("tamil");
    expect(resolveLanguage("Cantonese").slug).toBe("cantonese");
    expect(resolveLanguage("Hokkien").slug).toBe("hokkien");
    expect(resolveLanguage("Kadazan").slug).toBe("kadazan-dusun");

    const custom = resolveLanguage("Bidayuh");
    expect(custom.slug).toBe("bidayuh");
    expect(custom.name).toBe("Bidayuh");
  });

  test("curated language slugs are unique and URL-safe", () => {
    const slugs = LANGUAGE_DEFINITIONS.map((d) => d.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) {
      expect(slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(getLanguageDefinitionBySlug(slug)).toBeDefined();
    }
  });
});
