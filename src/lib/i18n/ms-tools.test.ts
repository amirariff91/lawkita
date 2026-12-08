import { describe, expect, test } from "bun:test";
import { EA_METADATA, calculateNoticePeriod, calculateTerminationBenefit } from "@/lib/tools/employment-act";
import { ESTATE_METADATA, calculateEstateDistribution } from "@/lib/tools/estate-distribution";
import { LAD_METADATA } from "@/lib/tools/lad";
import { RPGT_DISPOSER_LABELS, RPGT_METADATA, RPGT_SCHEDULE_5_RATES } from "@/lib/tools/rpgt";
import {
  MS_EA_NOTICE_TIERS,
  MS_ESTATE_NOTES,
  MS_ESTATE_SCENARIOS,
  MS_LEGAL_BASIS,
  MS_RPGT_DISPOSER_LABELS,
  MS_RPGT_HOLDING_LABELS,
  MS_SOURCE_LABELS,
  MS_STATUTORY_CLAUSES,
  msEstateShareText,
} from "./ms-tools";

const YEARS = [0, 0.5, 1, 1.5, 2, 3, 4.99, 5, 10];

function allEstateResults() {
  const results = [];
  for (const hasSpouse of [true, false]) {
    for (const childrenCount of [0, 1, 2, 3]) {
      for (const parentsCount of [0, 1, 2] as const) {
        results.push(calculateEstateDistribution({ netEstateValue: 500_000, hasSpouse, childrenCount, parentsCount }));
      }
    }
  }
  return results;
}

describe("BM labels cover every English label the calculation modules return", () => {
  test("Employment Act clauses and notice tiers", () => {
    for (const years of YEARS) {
      const notice = calculateNoticePeriod(years);
      expect(MS_STATUTORY_CLAUSES[notice.statutoryClause]).toBeDefined();
      expect(MS_EA_NOTICE_TIERS[notice.minimumWeeks]).toBeDefined();
      const term = calculateTerminationBenefit({ monthlyWages: 3_000, yearsOfService: years });
      expect(MS_STATUTORY_CLAUSES[term.statutoryClause]).toBeDefined();
    }
  });

  test("Distribution Act clauses, scenarios, share labels and notes", () => {
    for (const res of allEstateResults()) {
      expect(MS_STATUTORY_CLAUSES[res.statutoryClause]).toBeDefined();
      expect(MS_ESTATE_SCENARIOS[res.statutoryClause]).toBeDefined();
      for (const share of res.shares) {
        if (share.note) expect(MS_ESTATE_NOTES[share.note]).toBeDefined();
        const text = msEstateShareText(share);
        expect(text.label.length).toBeGreaterThan(5);
        expect(text.note).toBe(share.note ? MS_ESTATE_NOTES[share.note] : undefined);
      }
    }
  });

  test("RPGT disposer categories and Schedule 5 holding bands", () => {
    expect(Object.keys(MS_RPGT_DISPOSER_LABELS).sort()).toEqual(Object.keys(RPGT_DISPOSER_LABELS).sort());
    for (const row of RPGT_SCHEDULE_5_RATES) {
      expect(MS_RPGT_HOLDING_LABELS[row.key]).toBeDefined();
    }
  });

  test("legal bases and official source names of all four modules", () => {
    for (const meta of [EA_METADATA, LAD_METADATA, RPGT_METADATA, ESTATE_METADATA]) {
      expect(MS_LEGAL_BASIS[meta.legalBasis]).toBeDefined();
      for (const src of meta.sources) {
        expect(MS_SOURCE_LABELS[src.label]).toBeDefined();
      }
    }
  });

  test("Malay labels keep every section number, fraction and figure of the English label", () => {
    const tokens = (s: string) => (s.match(/\d+(?:\/\d+)?|\([a-z]+\)/g) ?? []).join(" ");
    const maps = [MS_STATUTORY_CLAUSES, MS_ESTATE_NOTES, MS_LEGAL_BASIS, MS_SOURCE_LABELS];
    for (const map of maps) {
      for (const [en, ms] of Object.entries(map)) {
        expect(tokens(ms), en).toBe(tokens(en));
      }
    }
  });
});
