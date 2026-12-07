/**
 * Pure Malaysian Employment Act 1955 (Act 265) calculations:
 * - Ordinary Rate of Pay (ORP) & Hourly Rate of Pay (HRP) under s.60I(1), (1A)
 * - Overtime pay (1.5x normal day, 2.0x rest day, 3.0x public holiday) under s.60A(3), s.60(3), s.60D(3)
 * - Statutory minimum notice period under s.12(2)
 * - Statutory termination & lay-off benefits under Employment (Termination and Lay-Off Benefits) Regulations 1980, Reg. 6
 *
 * Applies to Peninsular Malaysia and Labuan (Sabah and Sarawak have separate Labour Ordinances).
 */

import { assertPositiveAmount } from "./stamp-duty";
import { VERIFIED_ON } from "./rates";

function roundSen(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Statutory monthly wage threshold for automatic overtime & termination benefit coverage (non-manual employees), effective 1 Jan 2023. */
export const EA_OVERTIME_WAGE_THRESHOLD = 4_000;

/** Statutory denominator for converting monthly wages to Ordinary Rate of Pay (s.60I(1)(a)). */
export const EA_ORP_DIVISOR = 26;

/** Statutory multipliers under the Employment Act 1955. */
export const EA_OVERTIME_MULTIPLIERS = {
  normalDay: 1.5,
  restDay: 2.0,
  publicHoliday: 3.0,
} as const;

export const EA_METADATA = {
  verifiedOn: VERIFIED_ON,
  effectiveFrom: "2023-01-01",
  legalBasis:
    "Employment Act 1955 (Act 265), ss.12, 60, 60A, 60D, 60I (as amended by Employment (Amendment) Act 2022) & Employment (Termination and Lay-Off Benefits) Regulations 1980",
  sources: [
    {
      label: "AGC, Employment Act 1955 (Act 265)",
      url: "https://lom.agc.gov.my/act-detail.php?act=265",
    },
    {
      label: "Jabatan Tenaga Kerja Semenanjung Malaysia (JTKSM)",
      url: "https://jtksm.mohr.gov.my/",
    },
  ],
} as const;

export interface OvertimeInput {
  /** Monthly gross wages in RM (excluding overtime/bonus/reimbursements per s.2). */
  monthlyWages: number;
  /** Normal daily working hours (default 8; Employment Act s.60A cap is 8 hours/day, 45 hours/week). */
  normalHoursPerDay?: number;
  /** Overtime hours worked on normal working days (1.5x HRP). */
  normalDayHours?: number;
  /** Overtime hours worked beyond normal hours on a rest day (2.0x HRP). */
  restDayHours?: number;
  /** Overtime hours worked beyond normal hours on a public holiday (3.0x HRP). */
  publicHolidayHours?: number;
}

export interface OvertimeResult {
  monthlyWages: number;
  normalHoursPerDay: number;
  orp: number;
  hrp: number;
  normalDayPay: number;
  restDayPay: number;
  publicHolidayPay: number;
  totalOvertimePay: number;
  exceedsOvertimeWageThreshold: boolean;
}

export function calculateOvertime(input: OvertimeInput): OvertimeResult {
  assertPositiveAmount(input.monthlyWages, "Monthly wages");
  const normalHoursPerDay = input.normalHoursPerDay ?? 8;
  if (!Number.isFinite(normalHoursPerDay) || normalHoursPerDay <= 0 || normalHoursPerDay > 12) {
    throw new RangeError("Normal hours per day must be between 1 and 12");
  }

  const normalDayHours = input.normalDayHours ?? 0;
  const restDayHours = input.restDayHours ?? 0;
  const publicHolidayHours = input.publicHolidayHours ?? 0;

  for (const [name, hours] of [
    ["Normal day overtime hours", normalDayHours],
    ["Rest day overtime hours", restDayHours],
    ["Public holiday overtime hours", publicHolidayHours],
  ] as const) {
    if (!Number.isFinite(hours) || hours < 0) {
      throw new RangeError(`${name} must be zero or positive`);
    }
  }

  const rawOrp = input.monthlyWages / EA_ORP_DIVISOR;
  const rawHrp = rawOrp / normalHoursPerDay;

  const normalDayPay = roundSen(rawHrp * EA_OVERTIME_MULTIPLIERS.normalDay * normalDayHours);
  const restDayPay = roundSen(rawHrp * EA_OVERTIME_MULTIPLIERS.restDay * restDayHours);
  const publicHolidayPay = roundSen(rawHrp * EA_OVERTIME_MULTIPLIERS.publicHoliday * publicHolidayHours);
  const totalOvertimePay = roundSen(normalDayPay + restDayPay + publicHolidayPay);

  return {
    monthlyWages: roundSen(input.monthlyWages),
    normalHoursPerDay,
    orp: roundSen(rawOrp),
    hrp: roundSen(rawHrp),
    normalDayPay,
    restDayPay,
    publicHolidayPay,
    totalOvertimePay,
    exceedsOvertimeWageThreshold: input.monthlyWages > EA_OVERTIME_WAGE_THRESHOLD,
  };
}

export interface NoticePeriodResult {
  yearsOfService: number;
  minimumWeeks: 4 | 6 | 8;
  statutoryClause: string;
  tierLabel: string;
}

/**
 * Statutory minimum notice period under Employment Act 1955, s.12(2)
 * when the contract of service does not specify a notice period.
 */
export function calculateNoticePeriod(yearsOfService: number): NoticePeriodResult {
  if (!Number.isFinite(yearsOfService) || yearsOfService < 0) {
    throw new RangeError("Years of service must be zero or positive");
  }

  if (yearsOfService < 2) {
    return {
      yearsOfService,
      minimumWeeks: 4,
      statutoryClause: "Employment Act 1955, s.12(2)(a)",
      tierLabel: "Less than 2 years of service",
    };
  }
  if (yearsOfService < 5) {
    return {
      yearsOfService,
      minimumWeeks: 6,
      statutoryClause: "Employment Act 1955, s.12(2)(b)",
      tierLabel: "2 years or more, but less than 5 years of service",
    };
  }
  return {
    yearsOfService,
    minimumWeeks: 8,
    statutoryClause: "Employment Act 1955, s.12(2)(c)",
    tierLabel: "5 years or more of service",
  };
}

export interface TerminationBenefitInput {
  monthlyWages: number;
  /** Completed years plus fractional year (e.g. 3.5 for 3 years 6 months). */
  yearsOfService: number;
}

export interface TerminationBenefitResult {
  eligible: boolean;
  daysPerYear: 0 | 10 | 15 | 20;
  totalEntitlementDays: number;
  trueDailyWage: number;
  totalBenefit: number;
  statutoryClause: string;
  exceedsWageThreshold: boolean;
}

/**
 * Statutory termination or lay-off benefits under the Employment
 * (Termination and Lay-Off Benefits) Regulations 1980, Reg. 3 & Reg. 6.
 *
 * Requires at least 12 months of continuous service. Incomplete years are
 * pro-rated to the nearest month per Reg. 6(2), using true day's wages
 * (12 months' wages / 365).
 */
export function calculateTerminationBenefit(input: TerminationBenefitInput): TerminationBenefitResult {
  assertPositiveAmount(input.monthlyWages, "Monthly wages");
  if (!Number.isFinite(input.yearsOfService) || input.yearsOfService < 0) {
    throw new RangeError("Years of service must be zero or positive");
  }

  const exceedsWageThreshold = input.monthlyWages > EA_OVERTIME_WAGE_THRESHOLD;
  const rawDailyWage = (input.monthlyWages * 12) / 365;

  if (input.yearsOfService < 1) {
    return {
      eligible: false,
      daysPerYear: 0,
      totalEntitlementDays: 0,
      trueDailyWage: roundSen(rawDailyWage),
      totalBenefit: 0,
      statutoryClause: "Employment (Termination and Lay-Off Benefits) Regulations 1980, Reg. 3(1)",
      exceedsWageThreshold,
    };
  }

  let daysPerYear: 10 | 15 | 20;
  let statutoryClause: string;
  if (input.yearsOfService < 2) {
    daysPerYear = 10;
    statutoryClause = "Employment (Termination and Lay-Off Benefits) Regulations 1980, Reg. 6(1)(a)";
  } else if (input.yearsOfService < 5) {
    daysPerYear = 15;
    statutoryClause = "Employment (Termination and Lay-Off Benefits) Regulations 1980, Reg. 6(1)(b)";
  } else {
    daysPerYear = 20;
    statutoryClause = "Employment (Termination and Lay-Off Benefits) Regulations 1980, Reg. 6(1)(c)";
  }

  // Pro-rate incomplete year to the nearest month (Reg. 6(2))
  const completedYears = Math.floor(input.yearsOfService);
  const nearestMonths = Math.round((input.yearsOfService - completedYears) * 12);
  const effectiveYears = completedYears + nearestMonths / 12;
  const totalEntitlementDays = Math.round(effectiveYears * daysPerYear * 100) / 100;
  const totalBenefit = roundSen(rawDailyWage * effectiveYears * daysPerYear);

  return {
    eligible: true,
    daysPerYear,
    totalEntitlementDays,
    trueDailyWage: roundSen(rawDailyWage),
    totalBenefit,
    statutoryClause,
    exceedsWageThreshold,
  };
}
