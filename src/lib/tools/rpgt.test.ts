import { describe, expect, test } from "bun:test";
import { calculateRpgt, rpgtRateFor, rpgtRetentionPercentFor } from "./rpgt";

describe("RPGT Act 1976 Schedule 5 rates & Schedule 4 exemption", () => {
  test("Schedule 5 rates match LHDN rates across all disposer types and holding years", () => {
    expect([1, 2, 3, 4, 5, 6, 10].map((y) => rpgtRateFor("citizen-pr", y))).toEqual([
      30, 30, 30, 20, 15, 0, 0,
    ]);
    expect([1, 2, 3, 4, 5, 6].map((y) => rpgtRateFor("company", y))).toEqual([
      30, 30, 30, 20, 15, 10,
    ]);
    expect([1, 2, 3, 4, 5, 6].map((y) => rpgtRateFor("foreign-individual", y))).toEqual([
      30, 30, 30, 30, 30, 10,
    ]);
    expect([1, 2, 3, 4, 5, 6].map((y) => rpgtRateFor("foreign-company", y))).toEqual([
      30, 30, 30, 30, 30, 10,
    ]);
  });

  test("Malaysian citizen selling in Year 4 with RM100,000 gain -> RM10,000 Schedule 4 exemption -> 20% = RM18,000", () => {
    const res = calculateRpgt({
      disposalPrice: 650_000,
      acquisitionPrice: 500_000,
      allowableExpenses: 50_000,
      disposer: "citizen-pr",
      holdingYear: 4,
    });
    expect(res.grossChargeableGain).toBe(100_000);
    expect(res.schedule4Exemption).toBe(10_000);
    expect(res.netChargeableGain).toBe(90_000);
    expect(res.ratePercent).toBe(20);
    expect(res.rpgtPayable).toBe(18_000);
    expect(res.retentionPercent).toBe(3);
    expect(res.retentionSum).toBe(19_500);
  });

  test("Schedule 4 takes 10% when greater than RM10,000 (individuals only)", () => {
    const res = calculateRpgt({
      disposalPrice: 800_000,
      acquisitionPrice: 500_000,
      disposer: "citizen-pr",
      holdingYear: 5,
    });
    expect(res.grossChargeableGain).toBe(300_000);
    expect(res.schedule4Exemption).toBe(30_000); // 10% of 300k > 10k
    expect(res.netChargeableGain).toBe(270_000);
    expect(res.rpgtPayable).toBe(40_500); // 15% of 270k
  });

  test("Malaysian citizen selling in Year 6+ pays 0% RPGT and 0% retention", () => {
    const res = calculateRpgt({
      disposalPrice: 900_000,
      acquisitionPrice: 500_000,
      disposer: "citizen-pr",
      holdingYear: 6,
    });
    expect(res.ratePercent).toBe(0);
    expect(res.rpgtPayable).toBe(0);
    expect(res.retentionPercent).toBe(0);
    expect(res.retentionSum).toBe(0);
  });

  test("Malaysian company gets NO Schedule 4 exemption and 5% retention within 3 years", () => {
    const res = calculateRpgt({
      disposalPrice: 700_000,
      acquisitionPrice: 500_000,
      disposer: "company",
      holdingYear: 2,
    });
    expect(res.schedule4Exemption).toBe(0);
    expect(res.netChargeableGain).toBe(200_000);
    expect(res.rpgtPayable).toBe(60_000);
    expect(res.retentionPercent).toBe(5);
    expect(res.retentionSum).toBe(35_000);
  });

  test("Foreign individual gets Schedule 4 exemption, 30% in year 5, and 7% s.21B retention", () => {
    const res = calculateRpgt({
      disposalPrice: 1_000_000,
      acquisitionPrice: 800_000,
      disposer: "foreign-individual",
      holdingYear: 5,
    });
    expect(res.schedule4Exemption).toBe(20_000);
    expect(res.netChargeableGain).toBe(180_000);
    expect(res.rpgtPayable).toBe(54_000);
    expect(rpgtRetentionPercentFor("foreign-individual", 5)).toBe(7);
    expect(res.retentionSum).toBe(70_000);
  });

  test("Once-in-a-lifetime s.8 private residence exemption zeroes tax for citizens/PRs only", () => {
    const citizen = calculateRpgt({
      disposalPrice: 800_000,
      acquisitionPrice: 500_000,
      disposer: "citizen-pr",
      holdingYear: 2,
      privateResidenceExemption: true,
    });
    expect(citizen.privateResidenceExemptionApplied).toBe(true);
    expect(citizen.rpgtPayable).toBe(0);
    expect(citizen.retentionSum).toBe(0);

    const foreign = calculateRpgt({
      disposalPrice: 800_000,
      acquisitionPrice: 500_000,
      disposer: "foreign-individual",
      holdingYear: 2,
      privateResidenceExemption: true,
    });
    expect(foreign.privateResidenceExemptionApplied).toBe(false);
    expect(foreign.rpgtPayable).toBeGreaterThan(0);
  });

  test("No gain / loss results in RM0 RPGT", () => {
    const res = calculateRpgt({
      disposalPrice: 400_000,
      acquisitionPrice: 500_000,
      disposer: "company",
      holdingYear: 2,
    });
    expect(res.grossChargeableGain).toBe(0);
    expect(res.rpgtPayable).toBe(0);
  });
});
