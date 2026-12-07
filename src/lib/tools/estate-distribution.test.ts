import { describe, expect, test } from "bun:test";
import { calculateEstateDistribution } from "./estate-distribution";

describe("Distribution Act 1958 s.6(1) intestate estate split (non-Muslim)", () => {
  test("s.6(1)(a): Spouse only -> 100%", () => {
    const res = calculateEstateDistribution({
      netEstateValue: 600_000,
      hasSpouse: true,
      childrenCount: 0,
      parentsCount: 0,
    });
    expect(res.statutoryClause).toBe("Distribution Act 1958, s.6(1)(a)");
    expect(res.shares).toHaveLength(1);
    expect(res.shares[0].fractionLabel).toBe("1/1");
    expect(res.shares[0].groupAmount).toBe(600_000);
  });

  test("s.6(1)(b): Spouse + 2 Parents -> 1/2 spouse, 1/2 parents (1/4 each)", () => {
    const res = calculateEstateDistribution({
      netEstateValue: 600_000,
      hasSpouse: true,
      childrenCount: 0,
      parentsCount: 2,
    });
    expect(res.statutoryClause).toBe("Distribution Act 1958, s.6(1)(b)");
    expect(res.shares.map((s) => [s.group, s.fractionLabel, s.groupAmount, s.perPersonAmount])).toEqual([
      ["spouse", "1/2", 300_000, 300_000],
      ["parents", "1/2", 300_000, 150_000],
    ]);
  });

  test("s.6(1)(c): Issue only (3 children) -> 100% split equally", () => {
    const res = calculateEstateDistribution({
      netEstateValue: 600_000,
      hasSpouse: false,
      childrenCount: 3,
      parentsCount: 0,
    });
    expect(res.statutoryClause).toBe("Distribution Act 1958, s.6(1)(c)");
    expect(res.shares[0].groupAmount).toBe(600_000);
    expect(res.shares[0].perPersonAmount).toBe(200_000);
  });

  test("s.6(1)(d): Parents only (2 parents) -> 100% split equally", () => {
    const res = calculateEstateDistribution({
      netEstateValue: 400_000,
      hasSpouse: false,
      childrenCount: 0,
      parentsCount: 2,
    });
    expect(res.statutoryClause).toBe("Distribution Act 1958, s.6(1)(d)");
    expect(res.shares[0].groupAmount).toBe(400_000);
    expect(res.shares[0].perPersonAmount).toBe(200_000);
  });

  test("s.6(1)(e): Spouse + Issue (2 children) -> 1/3 spouse, 2/3 issue", () => {
    const res = calculateEstateDistribution({
      netEstateValue: 600_000,
      hasSpouse: true,
      childrenCount: 2,
      parentsCount: 0,
    });
    expect(res.statutoryClause).toBe("Distribution Act 1958, s.6(1)(e)");
    expect(res.shares.map((s) => [s.group, s.fractionLabel, s.groupAmount, s.perPersonAmount])).toEqual([
      ["spouse", "1/3", 200_000, 200_000],
      ["issue", "2/3", 400_000, 200_000],
    ]);
  });

  test("s.6(1)(f): Issue + Parents -> 2/3 issue, 1/3 parents", () => {
    const res = calculateEstateDistribution({
      netEstateValue: 600_000,
      hasSpouse: false,
      childrenCount: 2,
      parentsCount: 2,
    });
    expect(res.statutoryClause).toBe("Distribution Act 1958, s.6(1)(f)");
    expect(res.shares.map((s) => [s.group, s.fractionLabel, s.groupAmount, s.perPersonAmount])).toEqual([
      ["issue", "2/3", 400_000, 200_000],
      ["parents", "1/3", 200_000, 100_000],
    ]);
  });

  test("s.6(1)(g): Spouse + Issue + Parents -> 1/4 spouse, 1/2 issue, 1/4 parents", () => {
    const res = calculateEstateDistribution({
      netEstateValue: 800_000,
      hasSpouse: true,
      childrenCount: 2,
      parentsCount: 2,
    });
    expect(res.statutoryClause).toBe("Distribution Act 1958, s.6(1)(g)");
    expect(res.shares.map((s) => [s.group, s.fractionLabel, s.groupAmount, s.perPersonAmount])).toEqual([
      ["spouse", "1/4", 200_000, 200_000],
      ["issue", "1/2", 400_000, 200_000],
      ["parents", "1/4", 200_000, 100_000],
    ]);
  });

  test("s.6(1)(i)&(j): No spouse, issue, or parents -> extended kin statutory priority", () => {
    const res = calculateEstateDistribution({
      netEstateValue: 500_000,
      hasSpouse: false,
      childrenCount: 0,
      parentsCount: 0,
    });
    expect(res.statutoryClause).toBe("Distribution Act 1958, s.6(1)(i) & (j)");
    expect(res.shares[0].group).toBe("extended-kin");
    expect(res.shares[0].groupAmount).toBe(500_000);
  });

  test("rejects invalid inputs", () => {
    expect(() =>
      calculateEstateDistribution({ netEstateValue: 0, hasSpouse: true, childrenCount: 0, parentsCount: 0 }),
    ).toThrow(RangeError);
    expect(() =>
      calculateEstateDistribution({ netEstateValue: 100_000, hasSpouse: true, childrenCount: -1, parentsCount: 0 }),
    ).toThrow(RangeError);
  });
});
