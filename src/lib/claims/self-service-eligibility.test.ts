import { describe, expect, test } from "bun:test";
import {
  canonicalDestination,
  canonicalEmail,
  destinationTag,
  getSelfServiceCandidates,
  getSelfServiceEligibility,
  isSelfServiceWithoutBarNumberEnabled,
  normalizeBarMembershipNumber,
} from "./self-service-eligibility";

const EMAIL = "lawyer@firm.example";

describe("self-service claim eligibility (email-only)", () => {
  test("stored number + exact match is eligible via the on-record email", () => {
    expect(
      getSelfServiceEligibility({
        storedBarMembershipNumber: "BC12345",
        submittedBarMembershipNumber: "BC12345",
        email: EMAIL,
      })
    ).toEqual({ eligible: true, channel: "email", value: EMAIL });
  });

  test("the only channel ever produced is email", () => {
    const candidates = getSelfServiceCandidates({
      storedBarMembershipNumber: "BC1",
      submittedBarMembershipNumber: "bc1",
      email: "a@b.example",
    });
    expect(candidates).toEqual([{ channel: "email", value: "a@b.example" }]);
    expect(candidates.every((c) => c.channel === "email")).toBe(true);
  });

  test("normalises whitespace and case when comparing numbers", () => {
    expect(
      getSelfServiceEligibility({
        storedBarMembershipNumber: "  bc12345 ",
        submittedBarMembershipNumber: "BC12345",
        email: EMAIL,
      })
    ).toEqual({ eligible: true, channel: "email", value: EMAIL });
    expect(
      getSelfServiceEligibility({
        storedBarMembershipNumber: "BC12345",
        submittedBarMembershipNumber: "  Bc12345\t",
        email: EMAIL,
      })
    ).toEqual({ eligible: true, channel: "email", value: EMAIL });
  });

  test("stored number + mismatch is not eligible", () => {
    expect(
      getSelfServiceEligibility({
        storedBarMembershipNumber: "BC12345",
        submittedBarMembershipNumber: "BC99999",
        email: EMAIL,
      })
    ).toEqual({ eligible: false });
    expect(
      getSelfServiceCandidates({
        storedBarMembershipNumber: "BC12345",
        submittedBarMembershipNumber: "BC1234",
        email: EMAIL,
        allowWithoutStoredNumber: true,
      })
    ).toEqual([]);
  });

  test("empty or whitespace submissions never qualify", () => {
    for (const submitted of ["", "   ", null, undefined]) {
      expect(
        getSelfServiceEligibility({
          storedBarMembershipNumber: "BC12345",
          submittedBarMembershipNumber: submitted,
          email: EMAIL,
        })
      ).toEqual({ eligible: false });
      expect(
        getSelfServiceEligibility({
          storedBarMembershipNumber: null,
          submittedBarMembershipNumber: submitted,
          email: EMAIL,
          allowWithoutStoredNumber: true,
        })
      ).toEqual({ eligible: false });
    }
  });

  test("no stored number is NOT eligible unless the switch is on", () => {
    expect(
      getSelfServiceEligibility({
        storedBarMembershipNumber: null,
        submittedBarMembershipNumber: "BC12345",
        email: EMAIL,
      })
    ).toEqual({ eligible: false });
    expect(
      getSelfServiceEligibility({
        storedBarMembershipNumber: null,
        submittedBarMembershipNumber: "BC12345",
        email: EMAIL,
        allowWithoutStoredNumber: false,
      })
    ).toEqual({ eligible: false });
  });

  test("no stored number + switch on is eligible via the on-record email", () => {
    expect(
      getSelfServiceEligibility({
        storedBarMembershipNumber: null,
        submittedBarMembershipNumber: "BC12345",
        email: EMAIL,
        allowWithoutStoredNumber: true,
      })
    ).toEqual({ eligible: true, channel: "email", value: EMAIL });
    // A whitespace-only stored number counts as "no stored number".
    expect(
      getSelfServiceEligibility({
        storedBarMembershipNumber: "   ",
        submittedBarMembershipNumber: "BC12345",
        email: ` ${EMAIL} `,
        allowWithoutStoredNumber: true,
      })
    ).toEqual({ eligible: true, channel: "email", value: EMAIL });
  });

  test("no on-record email is never eligible", () => {
    for (const email of [null, undefined, "", "   ", "\t\n"]) {
      expect(
        getSelfServiceEligibility({
          storedBarMembershipNumber: "BC12345",
          submittedBarMembershipNumber: "BC12345",
          email,
        })
      ).toEqual({ eligible: false });
    }
  });

  test("the no-stored-number switch is off unless explicitly 'true'", () => {
    expect(isSelfServiceWithoutBarNumberEnabled({})).toBe(false);
    expect(isSelfServiceWithoutBarNumberEnabled({ CLAIM_SELF_SERVICE_WITHOUT_BAR_NUMBER: "1" })).toBe(false);
    expect(isSelfServiceWithoutBarNumberEnabled({ CLAIM_SELF_SERVICE_WITHOUT_BAR_NUMBER: "TRUE" })).toBe(false);
    expect(isSelfServiceWithoutBarNumberEnabled({ CLAIM_SELF_SERVICE_WITHOUT_BAR_NUMBER: "true" })).toBe(true);
  });
});

describe("canonical email & destination helpers", () => {
  test("normalizeBarMembershipNumber trims and case-folds", () => {
    expect(normalizeBarMembershipNumber("  BC/1234/2001 ")).toBe("bc/1234/2001");
    expect(normalizeBarMembershipNumber("")).toBeNull();
    expect(normalizeBarMembershipNumber("   ")).toBeNull();
    expect(normalizeBarMembershipNumber(null)).toBeNull();
    expect(normalizeBarMembershipNumber(undefined)).toBeNull();
  });

  test("canonicalEmail compares trimmed and case-folded", () => {
    expect(canonicalEmail(" Info@Firm.MY ")).toBe("info@firm.my");
    expect(canonicalEmail("")).toBeNull();
    expect(canonicalEmail(null)).toBeNull();
    expect(canonicalEmail(undefined)).toBeNull();
  });

  test("canonicalEmail strips tabs, newlines and inner ASCII whitespace like the SQL side", () => {
    expect(canonicalEmail("info@firm.example\t")).toBe("info@firm.example");
    expect(canonicalEmail("\n Info@Firm.Example \r")).toBe("info@firm.example");
    expect(canonicalEmail("in fo@firm.example\f\v")).toBe("info@firm.example");
  });

  test("canonicalDestination uses the email canonical form", () => {
    expect(canonicalDestination({ channel: "email", value: " A@B.Example " })).toBe("a@b.example");
    expect(canonicalDestination({ channel: "email", value: "  " })).toBeNull();
  });

  test("destination tags are 16-hex, stable across format variants, and differ by address", () => {
    const a = destinationTag({ channel: "email", value: "Lawyer@Firm.Example" });
    const b = destinationTag({ channel: "email", value: " lawyer@firm.example\t" });
    const c = destinationTag({ channel: "email", value: "other@firm.example" });
    expect(a).toMatch(/^[0-9a-f]{16}$/);
    expect(a).toBe(b);
    expect(a).not.toBe(c);
  });
});
