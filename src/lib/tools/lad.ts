/**
 * Pure Malaysian Housing Development (Control and Licensing) Act 1966 (Act 118)
 * Liquidated Ascertained Damages (LAD) calculator for late delivery of vacant
 * possession and common facilities.
 *
 * Statutory basis:
 * - Housing Development (Control and Licensing) Regulations 1989:
 *   - Schedule G (Landed properties): 24 months completion, 10% p.a. daily LAD on SPA price.
 *   - Schedule H (Strata properties): 36 months completion, 10% p.a. daily LAD on SPA price
 *     + 10% p.a. daily LAD on the last 20% of SPA price for late completion of common facilities.
 */

import { assertPositiveAmount } from "./stamp-duty";
import { VERIFIED_ON } from "./rates";

function roundSen(value: number): number {
  return Math.round(value * 100) / 100;
}

export const LAD_ANNUAL_RATE = 0.1;
export const LAD_DAYS_PER_YEAR = 365;
export const LAD_COMMON_FACILITIES_SHARE = 0.2;
export const HOMEBUYER_TRIBUNAL_LIMIT = 50_000;

export type HdaSchedule = "schedule-g" | "schedule-h";

export const HDA_SCHEDULE_MONTHS: Record<HdaSchedule, number> = {
  "schedule-g": 24,
  "schedule-h": 36,
};

export const LAD_METADATA = {
  verifiedOn: VERIFIED_ON,
  effectiveFrom: "2015-07-01",
  legalBasis:
    "Housing Development (Control and Licensing) Act 1966 (Act 118) & Housing Development (Control and Licensing) Regulations 1989 (Schedules G & H)",
  sources: [
    {
      label: "AGC, Housing Development (Control and Licensing) Act 1966 (Act 118)",
      url: "https://lom.agc.gov.my/act-detail.php?act=118",
    },
    {
      label: "KPKT, Tribunal for Homebuyer Claims (TTPR)",
      url: "https://www.kpkt.gov.my/",
    },
  ],
} as const;

export interface LadInput {
  /** Purchase price stated in the Sale and Purchase Agreement (RM). */
  spaPrice: number;
  /** Number of calendar days of delay in delivering vacant possession. */
  delayDays: number;
  /** Schedule G (landed, 24 months) or Schedule H (strata, 36 months). */
  schedule?: HdaSchedule;
  /** Optional delay days for completion of common facilities (Schedule H only). */
  commonFacilitiesDelayDays?: number;
}

export interface LadResult {
  spaPrice: number;
  schedule: HdaSchedule;
  completionPeriodMonths: number;
  delayDays: number;
  dailyRate: number;
  vacantPossessionLad: number;
  commonFacilitiesDelayDays: number;
  commonFacilitiesDailyRate: number;
  commonFacilitiesLad: number;
  totalLad: number;
  exceedsTribunalLimit: boolean;
}

/**
 * Count whole calendar days between two ISO YYYY-MM-DD dates (UTC, timezone-safe).
 * Returns 0 if actualDate is on or before expectedDate.
 */
export function daysBetweenIsoDates(expectedIso: string, actualIso: string): number {
  const parse = (iso: string): number => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
    if (!match) throw new RangeError(`Invalid ISO date: ${iso}`);
    const [, y, m, d] = match;
    const ms = Date.UTC(Number(y), Number(m) - 1, Number(d));
    const check = new Date(ms);
    if (
      check.getUTCFullYear() !== Number(y) ||
      check.getUTCMonth() !== Number(m) - 1 ||
      check.getUTCDate() !== Number(d)
    ) {
      throw new RangeError(`Invalid calendar date: ${iso}`);
    }
    return ms;
  };
  const diffDays = Math.floor((parse(actualIso) - parse(expectedIso)) / 86_400_000);
  return Math.max(0, diffDays);
}

/** Add calendar months to an ISO YYYY-MM-DD date to derive the statutory completion deadline. */
export function addMonthsToIsoDate(startIso: string, months: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(startIso.trim());
  if (!match) throw new RangeError(`Invalid ISO date: ${startIso}`);
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);

  const targetMonthIndex = month + months;
  const targetYear = year + Math.floor(targetMonthIndex / 12);
  const targetMonth = ((targetMonthIndex % 12) + 12) % 12;
  const lastDayOfMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(day, lastDayOfMonth);

  const yyyy = String(targetYear).padStart(4, "0");
  const mm = String(targetMonth + 1).padStart(2, "0");
  const dd = String(clampedDay).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function calculateLad(input: LadInput): LadResult {
  assertPositiveAmount(input.spaPrice, "SPA purchase price");
  if (!Number.isInteger(input.delayDays) || input.delayDays < 0) {
    throw new RangeError("Delay days must be a whole non-negative number");
  }

  const schedule = input.schedule ?? "schedule-h";
  const rawCommonDelay = input.commonFacilitiesDelayDays ?? 0;
  if (!Number.isInteger(rawCommonDelay) || rawCommonDelay < 0) {
    throw new RangeError("Common facilities delay days must be a whole non-negative number");
  }
  const commonFacilitiesDelayDays = schedule === "schedule-h" ? rawCommonDelay : 0;

  const rawDailyRate = (input.spaPrice * LAD_ANNUAL_RATE) / LAD_DAYS_PER_YEAR;
  const vacantPossessionLad = roundSen(rawDailyRate * input.delayDays);

  const rawCommonDailyRate = (input.spaPrice * LAD_COMMON_FACILITIES_SHARE * LAD_ANNUAL_RATE) / LAD_DAYS_PER_YEAR;
  const commonFacilitiesLad =
    commonFacilitiesDelayDays > 0 ? roundSen(rawCommonDailyRate * commonFacilitiesDelayDays) : 0;

  const totalLad = roundSen(vacantPossessionLad + commonFacilitiesLad);

  return {
    spaPrice: roundSen(input.spaPrice),
    schedule,
    completionPeriodMonths: HDA_SCHEDULE_MONTHS[schedule],
    delayDays: input.delayDays,
    dailyRate: roundSen(rawDailyRate),
    vacantPossessionLad,
    commonFacilitiesDelayDays,
    commonFacilitiesDailyRate: schedule === "schedule-h" ? roundSen(rawCommonDailyRate) : 0,
    commonFacilitiesLad,
    totalLad,
    exceedsTribunalLimit: totalLad > HOMEBUYER_TRIBUNAL_LIMIT,
  };
}
