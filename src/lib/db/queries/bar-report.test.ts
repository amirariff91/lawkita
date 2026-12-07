import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { MALAYSIAN_STATES } from "@/lib/constants/locations";
import {
  buildStateDensityRows,
  computeLawyersPer100k,
  DOSM_STATE_POPULATION_2024,
} from "./bar-report";

describe("bar-report query helpers & invariants", () => {
  test("DOSM population map covers all 16 Malaysian states and territories", () => {
    for (const st of MALAYSIAN_STATES) {
      expect(DOSM_STATE_POPULATION_2024[st.name]).toBeGreaterThan(50_000);
    }
  });

  test("computeLawyersPer100k calculates density to 1 decimal place and handles null/zero", () => {
    expect(computeLawyersPer100k(10_000, 2_000_000)).toBe(500);
    expect(computeLawyersPer100k(1_234, 1_800_400)).toBe(68.5);
    expect(computeLawyersPer100k(100, null)).toBeNull();
    expect(computeLawyersPer100k(100, 0)).toBeNull();
  });

  test("buildStateDensityRows returns all 16 states sorted by lawyer count with accurate share%", () => {
    const lawyerMap = new Map([
      ["Kuala Lumpur", 12_000],
      ["Selangor", 8_000],
    ]);
    const firmMap = new Map([
      ["Kuala Lumpur", 3_000],
      ["Selangor", 2_500],
    ]);

    const rows = buildStateDensityRows(lawyerMap, firmMap, 20_000);
    expect(rows).toHaveLength(16);
    expect(rows[0].state).toBe("Kuala Lumpur");
    expect(rows[0].sharePercent).toBe(60);
    expect(rows[1].state).toBe("Selangor");
    expect(rows[1].sharePercent).toBe(40);
    expect(rows[0].lawyersPer100k).toBeGreaterThan(rows[1].lawyersPer100k!);
  });

  test("bar-report.ts uses cached(), listableLawyer, and explicit column projections", () => {
    const src = readFileSync(join(import.meta.dir, "bar-report.ts"), "utf8");
    expect(src).toContain("cached(");
    expect(src).toContain("listableLawyer");
    expect(src).not.toContain("scrapedData");
    expect(src).not.toContain("importData");
    expect(src).not.toContain("userId");
    expect(src).not.toContain("ownerId");
    expect(src).not.toMatch(/\.select\(\s*\)/);
  });
});
