import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const QUERIES_DIR = import.meta.dir;

describe("ring-hash neighbor and cached stats query contracts", () => {
  test("lawyers.ts uses deterministic slug ring-hash, cached stats, firm colleagues, and visibility helpers", () => {
    const src = readFileSync(join(QUERIES_DIR, "lawyers.ts"), "utf8");
    expect(src).toContain("PUBLIC_LAWYER_COLUMNS");
    expect(src).toContain("publicCaseAssociationConditions()");
    expect(src).toContain("subscriptionTierOrderDesc()");
    expect(src).toContain("escapeLike(");
    expect(src).toContain("export async function getFirmColleagues");
    expect(src).toContain("export async function getHomepageStats");
    expect(src).toContain('cached("homepage:stats"');
    expect(src).toContain("gt(lawyers.slug, target.slug)");
    expect(src).toContain("lt(lawyers.slug, target.slug)");
    expect(src).toContain("orderBy(asc(lawyers.slug))");
    expect(src).toContain("mergeRingNeighbors(");
  });

  test("firms.ts uses deterministic slug ring-hash for getNearbyFirms and preserves PUBLIC_FIRM_COLUMNS", () => {
    const src = readFileSync(join(QUERIES_DIR, "firms.ts"), "utf8");
    expect(src).toContain("PUBLIC_FIRM_COLUMNS");
    expect(src).toContain("PUBLIC_LAWYER_COLUMNS");
    expect(src).toContain("escapeLike(");
    expect(src).toContain("gt(firms.slug, currentSlug)");
    expect(src).toContain("lt(firms.slug, currentSlug)");
    expect(src).toContain("orderBy(asc(firms.slug))");
    expect(src).toContain("mergeRingNeighbors(");
  });
});
