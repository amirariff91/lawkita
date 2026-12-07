import { describe, expect, test } from "bun:test";
import { flattenPracticeAreas } from "./practice-areas";
import { getPracticeAreaGuide, PRACTICE_AREA_GUIDES } from "./practice-area-guides";

describe("practice area guides coverage & neutrality", () => {
  test("every user-facing practice area (all L1 & L2) has overview, statutes, and 3-4 FAQs", () => {
    const userFacing = flattenPracticeAreas().filter((area) => area.isUserFacing);
    expect(userFacing.length).toBeGreaterThanOrEqual(51);

    const missing: string[] = [];
    for (const area of userFacing) {
      const guide = getPracticeAreaGuide(area.slug);
      if (!guide) {
        missing.push(area.slug);
        continue;
      }
      expect(guide.overview.length).toBeGreaterThanOrEqual(2);
      expect(guide.statutes.length).toBeGreaterThanOrEqual(2);
      expect(guide.faqs.length).toBeGreaterThanOrEqual(3);
      expect(guide.faqs.length).toBeLessThanOrEqual(4);
      for (const faq of guide.faqs) {
        expect(faq.question.trim().endsWith("?")).toBe(true);
        expect(faq.answer.trim().length).toBeGreaterThan(40);
      }
    }
    expect(missing).toEqual([]);
  });

  test("all guides stay neutral (no win/loss claims or ratings copy)", () => {
    const serialized = JSON.stringify(PRACTICE_AREA_GUIDES).toLowerCase();
    expect(serialized).not.toMatch(/\bwin_?rate|\bloss_?rate|\bwin_?loss|aggregaterating/);
  });
});
