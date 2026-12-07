import { describe, expect, test } from "bun:test";
import {
  CANONICAL_LANGUAGE_NAMES,
  CANONICAL_STATE_NAMES,
  isLinkedInUrl,
  updateLawyerProfileSchema,
} from "./profile-validation";

const UUID_A = "11111111-1111-4111-8111-111111111111";
const UUID_B = "22222222-2222-4222-8222-222222222222";

function uuidN(n: number): string {
  return `00000000-0000-4000-8000-${n.toString().padStart(12, "0")}`;
}

function parse(input: unknown) {
  return updateLawyerProfileSchema.safeParse(input);
}

function errorPaths(input: unknown): string[] {
  const result = parse(input);
  if (result.success) return [];
  return result.error.issues.map((i) => i.path.join(".") || `(${i.code})`);
}

describe("canonical constants", () => {
  test("exposes all 16 Malaysian states and canonical languages", () => {
    expect(CANONICAL_STATE_NAMES).toHaveLength(16);
    expect(CANONICAL_STATE_NAMES).toContain("Kuala Lumpur");
    expect(CANONICAL_STATE_NAMES).toContain("Selangor");
    expect(CANONICAL_LANGUAGE_NAMES).toContain("Bahasa Malaysia");
    expect(CANONICAL_LANGUAGE_NAMES).toContain("Mandarin");
  });
});

describe("updateLawyerProfileSchema", () => {
  test("accepts a full valid payload and normalises it", () => {
    const result = parse({
      name: "  Tan Wei Ming  ",
      email: "  Wei.Ming@Example.COM ",
      phone: " +60 12-345 6789 ",
      bio: "  Advocate & Solicitor.  ",
      designation: "Partner",
      firmName: "Tan & Co",
      address: "Level 10, Menara X",
      city: "Petaling Jaya",
      state: "Selangor",
      languages: ["English", "Mandarin"],
      linkedin: "https://www.linkedin.com/in/tanweiming",
      practiceAreaIds: [UUID_A, UUID_B],
      caseAssociationOptOut: true,
    });
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data).toEqual({
      name: "Tan Wei Ming",
      email: "wei.ming@example.com",
      phone: "+60 12-345 6789",
      bio: "Advocate & Solicitor.",
      designation: "Partner",
      firmName: "Tan & Co",
      address: "Level 10, Menara X",
      city: "Petaling Jaya",
      state: "Selangor",
      languages: ["English", "Mandarin"],
      linkedin: "https://www.linkedin.com/in/tanweiming",
      practiceAreaIds: [UUID_A, UUID_B],
      caseAssociationOptOut: true,
    });
  });

  test("partial payload leaves omitted keys undefined", () => {
    const result = parse({ bio: "Hello" });
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.bio).toBe("Hello");
    expect(result.data.name).toBeUndefined();
    expect(result.data.email).toBeUndefined();
    expect(result.data.languages).toBeUndefined();
    expect(result.data.practiceAreaIds).toBeUndefined();
    expect(result.data.caseAssociationOptOut).toBeUndefined();
    expect(Object.keys(result.data)).toEqual(["bio"]);
  });

  test("empty object is valid (no-op)", () => {
    expect(parse({}).success).toBe(true);
  });

  test("coerces empty / whitespace / null clearable fields to null", () => {
    const fields = ["email", "phone", "bio", "designation", "firmName", "address", "city", "state", "linkedin"];
    for (const field of fields) {
      for (const value of ["", "   ", null]) {
        const result = parse({ [field]: value });
        expect(result.success).toBe(true);
        if (result.success) expect((result.data as Record<string, unknown>)[field]).toBeNull();
      }
    }
  });

  test("name rejects empty, whitespace-only, and null", () => {
    expect(errorPaths({ name: "" })).toContain("name");
    expect(errorPaths({ name: "   " })).toContain("name");
    expect(errorPaths({ name: null })).toContain("name");
  });

  test("rejects invalid emails", () => {
    expect(errorPaths({ email: "not-an-email" })).toContain("email");
    expect(errorPaths({ email: "a@b" })).toContain("email");
    expect(errorPaths({ email: "javascript:alert(1)" })).toContain("email");
  });

  test("enforces max lengths", () => {
    const cases: Array<[string, number]> = [
      ["name", 160],
      ["phone", 40],
      ["bio", 5000],
      ["designation", 120],
      ["firmName", 200],
      ["address", 500],
      ["city", 100],
    ];
    for (const [field, max] of cases) {
      expect(parse({ [field]: "x".repeat(max) }).success).toBe(true);
      expect(errorPaths({ [field]: "x".repeat(max + 1) })).toContain(field);
    }
  });

  test("length limits apply after trimming", () => {
    expect(parse({ phone: `  ${"1".repeat(40)}  ` }).success).toBe(true);
  });

  test("rejects non-canonical states", () => {
    expect(errorPaths({ state: "Atlantis" })).toContain("state");
    expect(errorPaths({ state: "selangor" })).toContain("state");
    expect(errorPaths({ state: "KL" })).toContain("state");
    const ok = parse({ state: "  Kuala Lumpur " });
    expect(ok.success && ok.data.state).toBe("Kuala Lumpur");
  });

  test("deduplicates languages preserving order and rejects unknown languages", () => {
    const ok = parse({ languages: ["Tamil", "English", "Tamil", "English", "Bahasa Malaysia"] });
    expect(ok.success).toBe(true);
    if (ok.success) expect(ok.data.languages).toEqual(["Tamil", "English", "Bahasa Malaysia"]);
    expect(errorPaths({ languages: ["English", "Klingon"] })).toContain("languages.1");
    expect(errorPaths({ languages: "English" })).toContain("languages");
    const empty = parse({ languages: [] });
    expect(empty.success && empty.data.languages).toEqual([]);
  });

  test("LinkedIn host validation", () => {
    for (const url of [
      "https://linkedin.com/in/foo",
      "https://www.linkedin.com/in/foo",
      "https://my.linkedin.com/in/foo",
      "http://www.linkedin.com/in/foo",
    ]) {
      expect(isLinkedInUrl(url)).toBe(true);
      expect(parse({ linkedin: url }).success).toBe(true);
    }
    for (const url of [
      "javascript:alert(1)",
      "https://notlinkedin.com/in/foo",
      "https://linkedin.com.evil.com/in/foo",
      "http://evil-linkedin.com/in/foo",
      "ftp://linkedin.com/in/foo",
      "linkedin.com/in/foo",
      "data:text/html,<script>alert(1)</script>",
    ]) {
      expect(isLinkedInUrl(url)).toBe(false);
      expect(errorPaths({ linkedin: url })).toContain("linkedin");
    }
  });

  test("practiceAreaIds: validates UUIDs, dedupes, caps at 30", () => {
    const deduped = parse({ practiceAreaIds: [UUID_A, UUID_B, UUID_A, UUID_A.toUpperCase()] });
    expect(deduped.success).toBe(true);
    if (deduped.success) expect(deduped.data.practiceAreaIds).toEqual([UUID_A, UUID_B]);

    expect(errorPaths({ practiceAreaIds: ["not-a-uuid"] })).toContain("practiceAreaIds.0");
    expect(errorPaths({ practiceAreaIds: [UUID_A, "1; DROP TABLE lawyers"] })).toContain("practiceAreaIds.1");

    const thirty = Array.from({ length: 30 }, (_, i) => uuidN(i));
    expect(parse({ practiceAreaIds: thirty }).success).toBe(true);
    // 30 unique + duplicates still passes after dedup
    expect(parse({ practiceAreaIds: [...thirty, ...thirty] }).success).toBe(true);
    const thirtyOne = Array.from({ length: 31 }, (_, i) => uuidN(i));
    expect(errorPaths({ practiceAreaIds: thirtyOne })).toContain("practiceAreaIds");

    const empty = parse({ practiceAreaIds: [] });
    expect(empty.success && empty.data.practiceAreaIds).toEqual([]);
  });

  test("caseAssociationOptOut must be boolean", () => {
    expect(parse({ caseAssociationOptOut: false }).success).toBe(true);
    expect(errorPaths({ caseAssociationOptOut: "true" })).toContain("caseAssociationOptOut");
  });

  test("rejects every privileged or unknown field", () => {
    const privileged: Record<string, unknown> = {
      isVerified: true,
      isClaimed: true,
      userId: "attacker",
      barMembershipNumber: "BC/X/1234",
      barStatus: "active",
      subscriptionTier: "featured",
      isActive: true,
      verifiedAt: new Date().toISOString(),
      claimedAt: new Date().toISOString(),
      slug: "hijack",
      responseRate: 100,
      optOutRequestedAt: null,
      id: UUID_A,
    };
    for (const [key, value] of Object.entries(privileged)) {
      const result = parse({ bio: "ok", [key]: value });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some((i) => i.code === "unrecognized_keys")).toBe(true);
      }
    }
  });

  test("rejects non-object bodies", () => {
    expect(parse(null).success).toBe(false);
    expect(parse([]).success).toBe(false);
    expect(parse("name").success).toBe(false);
  });
});
