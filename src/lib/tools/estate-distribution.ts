/**
 * Pure Malaysian Distribution Act 1958 (Act 300), Section 6(1) intestate
 * estate distribution calculator for non-Muslims domiciled in Peninsular
 * Malaysia and Sarawak.
 *
 * Does NOT apply to Muslims (governed by Islamic Faraid law in the Syariah
 * Court) or to estates in Sabah (Intestate Succession Ordinance 1960).
 */

import { assertPositiveAmount } from "./stamp-duty";
import { VERIFIED_ON } from "./rates";

function roundSen(value: number): number {
  return Math.round(value * 100) / 100;
}

export const ESTATE_METADATA = {
  verifiedOn: VERIFIED_ON,
  effectiveFrom: "1997-08-31",
  legalBasis: "Distribution Act 1958 (Act 300), Section 6(1) (as amended by Distribution (Amendment) Act 1997)",
  sources: [
    {
      label: "AGC, Distribution Act 1958 (Act 300)",
      url: "https://lom.agc.gov.my/act-detail.php?act=300",
    },
    {
      label: "AmanahRaya, Estate Administration Reference",
      url: "https://www.amanahraya.my/",
    },
  ],
} as const;

export interface EstateDistributionInput {
  /** Net estate value in RM after debts, funeral expenses, taxes and administration costs. */
  netEstateValue: number;
  /** Whether a lawful surviving spouse exists. */
  hasSpouse: boolean;
  /** Number of living children / issue branches taking per stirpes (0 if none). */
  childrenCount: number;
  /** Number of surviving parents: 0, 1, or 2. */
  parentsCount: 0 | 1 | 2;
}

export interface BeneficiaryShare {
  group: "spouse" | "issue" | "parents" | "extended-kin";
  label: string;
  fractionLabel: string;
  numerator: number;
  denominator: number;
  percent: number;
  groupAmount: number;
  beneficiaryCount: number;
  perPersonAmount: number | null;
  note?: string;
}

export interface EstateDistributionResult {
  netEstateValue: number;
  statutoryClause: string;
  scenarioLabel: string;
  shares: BeneficiaryShare[];
}

export function calculateEstateDistribution(input: EstateDistributionInput): EstateDistributionResult {
  assertPositiveAmount(input.netEstateValue, "Net estate value");
  if (!Number.isInteger(input.childrenCount) || input.childrenCount < 0 || input.childrenCount > 50) {
    throw new RangeError("Number of children must be a whole number between 0 and 50");
  }
  if (input.parentsCount !== 0 && input.parentsCount !== 1 && input.parentsCount !== 2) {
    throw new RangeError("Number of surviving parents must be 0, 1, or 2");
  }

  const estate = roundSen(input.netEstateValue);
  const hasSpouse = input.hasSpouse;
  const hasIssue = input.childrenCount > 0;
  const hasParents = input.parentsCount > 0;

  const makeShare = (
    group: BeneficiaryShare["group"],
    label: string,
    numerator: number,
    denominator: number,
    beneficiaryCount: number,
    note?: string,
  ): BeneficiaryShare => {
    const groupAmount = roundSen((estate * numerator) / denominator);
    const percent = Math.round(((numerator / denominator) * 100) * 100) / 100;
    const perPersonAmount =
      beneficiaryCount > 0 ? roundSen((estate * numerator) / (denominator * beneficiaryCount)) : null;
    return {
      group,
      label,
      fractionLabel: `${numerator}/${denominator}`,
      numerator,
      denominator,
      percent,
      groupAmount,
      beneficiaryCount,
      perPersonAmount,
      note,
    };
  };

  // s.6(1)(g): Spouse + Issue + Parents
  if (hasSpouse && hasIssue && hasParents) {
    return {
      netEstateValue: estate,
      statutoryClause: "Distribution Act 1958, s.6(1)(g)",
      scenarioLabel: "Surviving spouse, issue (children) and parent(s)",
      shares: [
        makeShare("spouse", "Surviving Spouse", 1, 4, 1),
        makeShare(
          "issue",
          `Issue (${input.childrenCount} ${input.childrenCount === 1 ? "child" : "children"})`,
          1,
          2,
          input.childrenCount,
          input.childrenCount > 1 ? "Divided equally among children (per stirpes)." : undefined,
        ),
        makeShare(
          "parents",
          `Surviving ${input.parentsCount === 1 ? "Parent" : "Parents (2)"}`,
          1,
          4,
          input.parentsCount,
          input.parentsCount === 2 ? "Divided equally between both parents (1/8 each)." : undefined,
        ),
      ],
    };
  }

  // s.6(1)(e): Spouse + Issue (no parents)
  if (hasSpouse && hasIssue && !hasParents) {
    return {
      netEstateValue: estate,
      statutoryClause: "Distribution Act 1958, s.6(1)(e)",
      scenarioLabel: "Surviving spouse and issue (no surviving parents)",
      shares: [
        makeShare("spouse", "Surviving Spouse", 1, 3, 1),
        makeShare(
          "issue",
          `Issue (${input.childrenCount} ${input.childrenCount === 1 ? "child" : "children"})`,
          2,
          3,
          input.childrenCount,
          input.childrenCount > 1 ? "Divided equally among children (per stirpes)." : undefined,
        ),
      ],
    };
  }

  // s.6(1)(b): Spouse + Parents (no issue)
  if (hasSpouse && !hasIssue && hasParents) {
    return {
      netEstateValue: estate,
      statutoryClause: "Distribution Act 1958, s.6(1)(b)",
      scenarioLabel: "Surviving spouse and parent(s) (no issue)",
      shares: [
        makeShare("spouse", "Surviving Spouse", 1, 2, 1),
        makeShare(
          "parents",
          `Surviving ${input.parentsCount === 1 ? "Parent" : "Parents (2)"}`,
          1,
          2,
          input.parentsCount,
          input.parentsCount === 2 ? "Divided equally between both parents (1/4 each)." : undefined,
        ),
      ],
    };
  }

  // s.6(1)(f): Issue + Parents (no spouse)
  if (!hasSpouse && hasIssue && hasParents) {
    return {
      netEstateValue: estate,
      statutoryClause: "Distribution Act 1958, s.6(1)(f)",
      scenarioLabel: "Surviving issue and parent(s) (no spouse)",
      shares: [
        makeShare(
          "issue",
          `Issue (${input.childrenCount} ${input.childrenCount === 1 ? "child" : "children"})`,
          2,
          3,
          input.childrenCount,
          input.childrenCount > 1 ? "Divided equally among children (per stirpes)." : undefined,
        ),
        makeShare(
          "parents",
          `Surviving ${input.parentsCount === 1 ? "Parent" : "Parents (2)"}`,
          1,
          3,
          input.parentsCount,
          input.parentsCount === 2 ? "Divided equally between both parents (1/6 each)." : undefined,
        ),
      ],
    };
  }

  // s.6(1)(a): Spouse only
  if (hasSpouse) {
    return {
      netEstateValue: estate,
      statutoryClause: "Distribution Act 1958, s.6(1)(a)",
      scenarioLabel: "Surviving spouse only (no issue, no surviving parents)",
      shares: [makeShare("spouse", "Surviving Spouse", 1, 1, 1)],
    };
  }

  // s.6(1)(c): Issue only
  if (hasIssue) {
    return {
      netEstateValue: estate,
      statutoryClause: "Distribution Act 1958, s.6(1)(c)",
      scenarioLabel: "Surviving issue only (no spouse, no surviving parents)",
      shares: [
        makeShare(
          "issue",
          `Issue (${input.childrenCount} ${input.childrenCount === 1 ? "child" : "children"})`,
          1,
          1,
          input.childrenCount,
          input.childrenCount > 1 ? "Divided equally among children (per stirpes)." : undefined,
        ),
      ],
    };
  }

  // s.6(1)(d): Parents only
  if (hasParents) {
    return {
      netEstateValue: estate,
      statutoryClause: "Distribution Act 1958, s.6(1)(d)",
      scenarioLabel: "Surviving parent(s) only (no spouse, no issue)",
      shares: [
        makeShare(
          "parents",
          `Surviving ${input.parentsCount === 1 ? "Parent" : "Parents (2)"}`,
          1,
          1,
          input.parentsCount,
          input.parentsCount === 2 ? "Divided equally between both parents (1/2 each)." : undefined,
        ),
      ],
    };
  }

  // s.6(1)(i) & (j): No spouse, issue or parents
  return {
    netEstateValue: estate,
    statutoryClause: "Distribution Act 1958, s.6(1)(i) & (j)",
    scenarioLabel: "No surviving spouse, issue or parents",
    shares: [
      makeShare(
        "extended-kin",
        "Next-of-Kin in Statutory Priority (or Government under s.6(1)(j))",
        1,
        1,
        0,
        "Passes in strict priority order: (1) brothers and sisters, (2) grandparents, (3) uncles and aunts, (4) great-grandparents, (5) great-uncles and great-aunts, and failing all kin, to the Government of Malaysia.",
      ),
    ],
  };
}
