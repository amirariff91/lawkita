/**
 * Pure Malaysian Real Property Gains Tax (RPGT) calculations under the
 * Real Property Gains Tax Act 1976 (Act 169), Schedule 5 (as amended by
 * Finance Act 2021, effective 1 January 2022) and Schedule 4 exemption.
 */

import { assertPositiveAmount } from "./stamp-duty";
import { VERIFIED_ON } from "./rates";

function roundSen(value: number): number {
  return Math.round(value * 100) / 100;
}

export type RpgtDisposerType = "citizen-pr" | "company" | "foreign-individual" | "foreign-company";

export const RPGT_DISPOSER_LABELS: Record<RpgtDisposerType, string> = {
  "citizen-pr": "Malaysian Citizen or Permanent Resident (Individual)",
  company: "Company incorporated in Malaysia",
  "foreign-individual": "Non-Citizen / Foreign Individual",
  "foreign-company": "Foreign Company (incorporated outside Malaysia)",
};

export type HoldingBandKey = "years-1-3" | "year-4" | "year-5" | "year-6-plus";

export interface RpgtRateRow {
  key: HoldingBandKey;
  label: string;
  citizenPr: number;
  company: number;
  foreigner: number;
}

/** Schedule 5 RPGT rates (in percent), effective 1 January 2022. */
export const RPGT_SCHEDULE_5_RATES: readonly RpgtRateRow[] = [
  { key: "years-1-3", label: "Within 3 years (Years 1–3)", citizenPr: 30, company: 30, foreigner: 30 },
  { key: "year-4", label: "In the 4th year", citizenPr: 20, company: 20, foreigner: 30 },
  { key: "year-5", label: "In the 5th year", citizenPr: 15, company: 15, foreigner: 30 },
  { key: "year-6-plus", label: "In the 6th year and subsequent years", citizenPr: 0, company: 10, foreigner: 10 },
];

export const RPGT_METADATA = {
  verifiedOn: VERIFIED_ON,
  effectiveFrom: "2022-01-01",
  legalBasis:
    "Real Property Gains Tax Act 1976 (Act 169), Schedule 4, Schedule 5 (Finance Act 2021) & Section 21B",
  sources: [
    {
      label: "LHDN, Real Property Gains Tax (RPGT) Rates",
      url: "https://www.hasil.gov.my/en/rpgt/real-property-gains-tax-rpgt-rates/",
    },
    {
      label: "AGC, Real Property Gains Tax Act 1976 (Act 169)",
      url: "https://lom.agc.gov.my/act-detail.php?act=169",
    },
  ],
} as const;

export function rpgtHoldingBandFor(holdingYear: number): HoldingBandKey {
  if (!Number.isInteger(holdingYear) || holdingYear < 1) {
    throw new RangeError("Holding year must be a whole number of at least 1");
  }
  if (holdingYear <= 3) return "years-1-3";
  if (holdingYear === 4) return "year-4";
  if (holdingYear === 5) return "year-5";
  return "year-6-plus";
}

export function rpgtRateFor(disposer: RpgtDisposerType, holdingYear: number): number {
  const bandKey = rpgtHoldingBandFor(holdingYear);
  const row = RPGT_SCHEDULE_5_RATES.find((r) => r.key === bandKey)!;
  switch (disposer) {
    case "citizen-pr":
      return row.citizenPr;
    case "company":
      return row.company;
    case "foreign-individual":
    case "foreign-company":
      return row.foreigner;
  }
}

/** Statutory purchaser retention percentage under s.21B of the RPGT Act 1976. */
export function rpgtRetentionPercentFor(disposer: RpgtDisposerType, holdingYear: number): number {
  if (disposer === "foreign-individual" || disposer === "foreign-company") {
    return 7;
  }
  if (disposer === "company" && holdingYear <= 3) {
    return 5;
  }
  if (disposer === "citizen-pr" && holdingYear >= 6) {
    return 0;
  }
  return 3;
}

export interface RpgtInput {
  /** Disposal (selling) price in RM. */
  disposalPrice: number;
  /** Original acquisition (purchase) price in RM. */
  acquisitionPrice: number;
  /** Permitted capital enhancement + incidental acquisition/disposal expenses in RM (Schedule 2 paras 4–5). */
  allowableExpenses?: number;
  /** Disposer category under Schedule 5. */
  disposer: RpgtDisposerType;
  /** Disposal year counted from acquisition date (1, 2, 3, 4, 5, 6+). */
  holdingYear: number;
  /** Once-in-a-lifetime private residence exemption under s.8 (Malaysian citizen/PR individuals only). */
  privateResidenceExemption?: boolean;
}

export interface RpgtResult {
  disposalPrice: number;
  acquisitionPrice: number;
  allowableExpenses: number;
  grossChargeableGain: number;
  schedule4Exemption: number;
  netChargeableGain: number;
  ratePercent: number;
  privateResidenceExemptionApplied: boolean;
  rpgtPayable: number;
  retentionPercent: number;
  retentionSum: number;
  holdingBand: HoldingBandKey;
}

export function calculateRpgt(input: RpgtInput): RpgtResult {
  assertPositiveAmount(input.disposalPrice, "Disposal price");
  assertPositiveAmount(input.acquisitionPrice, "Acquisition price");

  const allowableExpenses = input.allowableExpenses ?? 0;
  if (!Number.isFinite(allowableExpenses) || allowableExpenses < 0) {
    throw new RangeError("Allowable expenses must be zero or positive");
  }

  const holdingBand = rpgtHoldingBandFor(input.holdingYear);
  const ratePercent = rpgtRateFor(input.disposer, input.holdingYear);
  const grossChargeableGain = Math.max(
    0,
    roundSen(input.disposalPrice - input.acquisitionPrice - allowableExpenses),
  );

  const isIndividual = input.disposer === "citizen-pr" || input.disposer === "foreign-individual";
  const rawSchedule4 =
    grossChargeableGain > 0 && isIndividual
      ? Math.min(grossChargeableGain, Math.max(10_000, roundSen(grossChargeableGain * 0.1)))
      : 0;

  const netChargeableGain = Math.max(0, roundSen(grossChargeableGain - rawSchedule4));
  const privateResidenceExemptionApplied =
    Boolean(input.privateResidenceExemption) && input.disposer === "citizen-pr";

  const rpgtPayable = privateResidenceExemptionApplied
    ? 0
    : roundSen((netChargeableGain * ratePercent) / 100);

  const retentionPercent = privateResidenceExemptionApplied
    ? 0
    : rpgtRetentionPercentFor(input.disposer, input.holdingYear);
  const retentionSum = roundSen((input.disposalPrice * retentionPercent) / 100);

  return {
    disposalPrice: roundSen(input.disposalPrice),
    acquisitionPrice: roundSen(input.acquisitionPrice),
    allowableExpenses: roundSen(allowableExpenses),
    grossChargeableGain,
    schedule4Exemption: rawSchedule4,
    netChargeableGain,
    ratePercent,
    privateResidenceExemptionApplied,
    rpgtPayable,
    retentionPercent,
    retentionSum,
    holdingBand,
  };
}
