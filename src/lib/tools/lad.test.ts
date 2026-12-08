import { describe, expect, test } from "bun:test";
import { addMonthsToIsoDate, calculateLad, daysBetweenIsoDates } from "./lad";

describe("Housing Development Act 1966 LAD calculation", () => {
  test("10% p.a. daily rate on SPA price: RM730,000 -> RM200/day -> 100 days = RM20,000", () => {
    const res = calculateLad({
      spaPrice: 730_000,
      delayDays: 100,
      schedule: "schedule-g",
    });
    expect(res.completionPeriodMonths).toBe(24);
    expect(res.dailyRate).toBe(200);
    expect(res.vacantPossessionLad).toBe(20_000);
    expect(res.commonFacilitiesLad).toBe(0);
    expect(res.totalLad).toBe(20_000);
    expect(res.exceedsTribunalLimit).toBe(false);
  });

  test("Schedule H includes optional 10% p.a. LAD on last 20% for common facilities", () => {
    // RM730,000 -> VP daily RM200; common facilities daily = 20% * RM200 = RM40/day
    const res = calculateLad({
      spaPrice: 730_000,
      delayDays: 200,
      schedule: "schedule-h",
      commonFacilitiesDelayDays: 300,
    });
    expect(res.completionPeriodMonths).toBe(36);
    expect(res.vacantPossessionLad).toBe(40_000);
    expect(res.commonFacilitiesDailyRate).toBe(40);
    expect(res.commonFacilitiesLad).toBe(12_000);
    expect(res.totalLad).toBe(52_000);
    expect(res.exceedsTribunalLimit).toBe(true);
  });

  test("Schedule G ignores common facilities delay", () => {
    const res = calculateLad({
      spaPrice: 500_000,
      delayDays: 30,
      schedule: "schedule-g",
      commonFacilitiesDelayDays: 90,
    });
    expect(res.commonFacilitiesDelayDays).toBe(0);
    expect(res.commonFacilitiesLad).toBe(0);
  });

  test("ISO date helpers compute statutory completion dates and delay days accurately", () => {
    expect(addMonthsToIsoDate("2022-01-31", 24)).toBe("2024-01-31");
    expect(addMonthsToIsoDate("2022-01-31", 36)).toBe("2025-01-31");
    expect(addMonthsToIsoDate("2023-01-31", 1)).toBe("2023-02-28");
    expect(daysBetweenIsoDates("2025-01-01", "2025-04-11")).toBe(100);
    expect(daysBetweenIsoDates("2025-04-11", "2025-01-01")).toBe(0);
  });

  test("rejects invalid inputs", () => {
    expect(() => calculateLad({ spaPrice: 0, delayDays: 10 })).toThrow(RangeError);
    expect(() => calculateLad({ spaPrice: 500_000, delayDays: -5 })).toThrow(RangeError);
    expect(() => calculateLad({ spaPrice: 500_000, delayDays: 10.5 })).toThrow(RangeError);
    expect(() => daysBetweenIsoDates("2025-02-30", "2025-03-01")).toThrow(RangeError);
  });
});
