import { describe, expect, test } from "bun:test";
import {
  extractImportPracticeLabels,
  planPracticeAreaBackfill,
  validateBackfillCli,
} from "./backfill-practice-areas";

describe("backfill-practice-areas safety & planner", () => {
  test("dry-run is default and --apply strictly requires --confirm-db", () => {
    expect(validateBackfillCli([])).toEqual({
      help: false,
      apply: false,
      confirmDb: undefined,
      limit: undefined,
    });
    expect(() => validateBackfillCli(["--apply"])).toThrow("--confirm-db");
    expect(
      validateBackfillCli(["--apply", "--confirm-db", "localhost:5432/lawkita_dev", "--limit", "50"])
    ).toEqual({
      help: false,
      apply: true,
      confirmDb: "localhost:5432/lawkita_dev",
      limit: 50,
    });
    expect(() => validateBackfillCli(["--limit", "0"])).toThrow("positive integer");
  });

  test("extractImportPracticeLabels handles valid, empty, and malformed importData", () => {
    expect(extractImportPracticeLabels(null)).toEqual([]);
    expect(extractImportPracticeLabels({})).toEqual([]);
    expect(
      extractImportPracticeLabels({
        practice_areas: ["Syariah Law", " Syariah Law ", "", 123, "Bankruptcy & Insolvency"],
      })
    ).toEqual(["Syariah Law", "Bankruptcy & Insolvency"]);
  });

  test("planPracticeAreaBackfill recovers newly mapped labels without duplicating existing links", () => {
    const practiceIds = new Map([
      ["family-law", "pa-family"],
      ["syariah-family-law", "pa-syariah"],
      ["banking-finance", "pa-banking"],
      ["loan-recovery", "pa-loan"],
    ]);
    const existing = new Set(["lawyer-1:pa-family"]);

    const plan = planPracticeAreaBackfill(
      [
        {
          id: "lawyer-1",
          importData: { practice_areas: ["Syariah Law", "Commissioner for Oaths"] },
        },
        {
          id: "lawyer-2",
          importData: { practice_areas: ["Bankruptcy & Insolvency", "General Practice"] },
        },
      ],
      practiceIds,
      existing
    );

    expect(plan.scannedLawyers).toBe(2);
    expect(plan.lawyersWithNewLinks).toBe(2);
    expect(plan.linksToInsert).toEqual([
      { lawyerId: "lawyer-1", practiceAreaId: "pa-syariah" },
      { lawyerId: "lawyer-2", practiceAreaId: "pa-banking" },
      { lawyerId: "lawyer-2", practiceAreaId: "pa-loan" },
    ]);
    expect(plan.countsByLabel).toEqual({
      "Syariah Law": 1,
      "Bankruptcy & Insolvency": 1,
    });
    expect(plan.countsBySlug).toEqual({
      "syariah-family-law": 1,
      "banking-finance": 1,
      "loan-recovery": 1,
    });
    expect(plan.missingTaxonomySlugs).toEqual([]);
  });
});
