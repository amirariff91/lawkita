import { describe, expect, test } from "bun:test";
import {
  calculateNoticePeriod,
  calculateOvertime,
  calculateTerminationBenefit,
} from "./employment-act";

describe("Employment Act 1955 overtime calculation (s.60I, s.60A, s.60, s.60D)", () => {
  test("RM2,600/month, 8h/day -> ORP RM100, HRP RM12.50; 1.5x / 2x / 3x exact", () => {
    const res = calculateOvertime({
      monthlyWages: 2_600,
      normalHoursPerDay: 8,
      normalDayHours: 10,
      restDayHours: 4,
      publicHolidayHours: 4,
    });
    expect(res.orp).toBe(100);
    expect(res.hrp).toBe(12.5);
    expect(res.normalDayPay).toBe(187.5); // 12.50 * 1.5 * 10
    expect(res.restDayPay).toBe(100); // 12.50 * 2.0 * 4
    expect(res.publicHolidayPay).toBe(150); // 12.50 * 3.0 * 4
    expect(res.totalOvertimePay).toBe(437.5);
    expect(res.exceedsOvertimeWageThreshold).toBe(false);
  });

  test("flags wages above RM4,000 First Schedule threshold", () => {
    const atCap = calculateOvertime({ monthlyWages: 4_000, normalDayHours: 2 });
    expect(atCap.exceedsOvertimeWageThreshold).toBe(false);

    const aboveCap = calculateOvertime({ monthlyWages: 4_500, normalDayHours: 2 });
    expect(aboveCap.exceedsOvertimeWageThreshold).toBe(true);
  });

  test("rejects invalid wages, hours, or negative overtime", () => {
    expect(() => calculateOvertime({ monthlyWages: 0 })).toThrow(RangeError);
    expect(() => calculateOvertime({ monthlyWages: 3_000, normalHoursPerDay: 0 })).toThrow(RangeError);
    expect(() => calculateOvertime({ monthlyWages: 3_000, normalHoursPerDay: 13 })).toThrow(RangeError);
    expect(() => calculateOvertime({ monthlyWages: 3_000, normalDayHours: -1 })).toThrow(RangeError);
  });
});

describe("Employment Act 1955 minimum notice period (s.12(2))", () => {
  test("returns 4, 6, and 8 weeks across tenure boundaries", () => {
    expect(calculateNoticePeriod(0).minimumWeeks).toBe(4);
    expect(calculateNoticePeriod(1.99).minimumWeeks).toBe(4);
    expect(calculateNoticePeriod(2).minimumWeeks).toBe(6);
    expect(calculateNoticePeriod(4.99).minimumWeeks).toBe(6);
    expect(calculateNoticePeriod(5).minimumWeeks).toBe(8);
    expect(calculateNoticePeriod(12).minimumWeeks).toBe(8);
  });

  test("rejects negative tenure", () => {
    expect(() => calculateNoticePeriod(-0.5)).toThrow(RangeError);
  });
});

describe("Employment (Termination and Lay-Off Benefits) Regulations 1980", () => {
  test("under 12 months service is not eligible (Reg. 3(1))", () => {
    const res = calculateTerminationBenefit({ monthlyWages: 3_000, yearsOfService: 0.9 });
    expect(res.eligible).toBe(false);
    expect(res.daysPerYear).toBe(0);
    expect(res.totalBenefit).toBe(0);
  });

  test("1 to <2 years: 10 days/year using (monthlyWages * 12) / 365", () => {
    // 1.5 years at RM3,650/month -> annual RM43,800 -> daily RM120 -> 15 days = RM1,800
    const res = calculateTerminationBenefit({ monthlyWages: 3_650, yearsOfService: 1.5 });
    expect(res.eligible).toBe(true);
    expect(res.daysPerYear).toBe(10);
    expect(res.trueDailyWage).toBe(120);
    expect(res.totalEntitlementDays).toBe(15);
    expect(res.totalBenefit).toBe(1_800);
  });

  test("2 to <5 years: 15 days/year", () => {
    // 3 years at RM3,650/month -> daily RM120 -> 45 days = RM5,400
    const res = calculateTerminationBenefit({ monthlyWages: 3_650, yearsOfService: 3 });
    expect(res.daysPerYear).toBe(15);
    expect(res.totalEntitlementDays).toBe(45);
    expect(res.totalBenefit).toBe(5_400);
  });

  test("5+ years: 20 days/year", () => {
    // 6 years at RM3,650/month -> daily RM120 -> 120 days = RM14,400
    const res = calculateTerminationBenefit({ monthlyWages: 3_650, yearsOfService: 6 });
    expect(res.daysPerYear).toBe(20);
    expect(res.totalEntitlementDays).toBe(120);
    expect(res.totalBenefit).toBe(14_400);
  });
});
