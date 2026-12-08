import { describe, expect, test } from "bun:test";
import { calculateProfileCompleteness, type ProfileCompletenessInput } from "./completeness";

const FULL: ProfileCompletenessInput = {
  bio: "Experienced litigator.",
  email: "lawyer@example.com",
  phone: "+60 3-1234 5678",
  state: "Selangor",
  city: "Petaling Jaya",
  address: null,
  linkedin: "https://www.linkedin.com/in/lawyer",
  languages: ["English"],
  practiceAreaCount: 2,
  isVerified: true,
};

describe("calculateProfileCompleteness", () => {
  test("empty profile is 0% with all 8 items missing", () => {
    const result = calculateProfileCompleteness({});
    expect(result.percentage).toBe(0);
    expect(result.completedCount).toBe(0);
    expect(result.totalCount).toBe(8);
    expect(result.items).toHaveLength(8);
    expect(result.missingItems).toHaveLength(8);
  });

  test("full profile is 100%", () => {
    const result = calculateProfileCompleteness(FULL);
    expect(result.percentage).toBe(100);
    expect(result.completedCount).toBe(8);
    expect(result.missingItems).toEqual([]);
  });

  test("partial profile rounds to an integer percentage", () => {
    const result = calculateProfileCompleteness({ bio: "Hi", email: "a@b.co", phone: "123" });
    expect(result.completedCount).toBe(3);
    expect(result.percentage).toBe(38); // 3/8 = 37.5 -> 38
    expect(result.missingItems.map((i) => i.id)).toEqual([
      "office-location",
      "practice-areas",
      "languages",
      "linkedin",
      "bar-verification",
    ]);
  });

  test("whitespace-only strings count as incomplete", () => {
    const result = calculateProfileCompleteness({
      ...FULL,
      bio: "   ",
      email: "\n\t",
      phone: " ",
      linkedin: "  ",
      languages: ["  "],
    });
    const missing = result.missingItems.map((i) => i.id);
    expect(missing).toEqual(["bio", "email", "phone", "languages", "linkedin"]);
  });

  test("office location requires state plus city or address", () => {
    const loc = (input: ProfileCompletenessInput) =>
      calculateProfileCompleteness(input).items.find((i) => i.id === "office-location")!.completed;
    expect(loc({ state: "Selangor" })).toBe(false);
    expect(loc({ city: "Petaling Jaya" })).toBe(false);
    expect(loc({ address: "1 Jalan X" })).toBe(false);
    expect(loc({ state: "Selangor", city: "Petaling Jaya" })).toBe(true);
    expect(loc({ state: "Selangor", address: "1 Jalan X" })).toBe(true);
    expect(loc({ state: "  ", city: "Petaling Jaya", address: "1 Jalan X" })).toBe(false);
  });

  test("practice areas and Bar verification", () => {
    const r1 = calculateProfileCompleteness({ ...FULL, practiceAreaCount: 0, isVerified: false });
    expect(r1.missingItems.map((i) => i.id)).toEqual(["practice-areas", "bar-verification"]);
    const r2 = calculateProfileCompleteness({ ...FULL, practiceAreaCount: null, isVerified: null });
    expect(r2.percentage).toBe(75);
  });

  test("items are ordered with correct anchor hrefs", () => {
    const result = calculateProfileCompleteness({});
    expect(result.items.map((i) => [i.id, i.label, i.href])).toEqual([
      ["bio", "Bio", "/dashboard/profile#bio"],
      ["email", "Contact Email", "/dashboard/profile#email"],
      ["phone", "Phone Number", "/dashboard/profile#phone"],
      ["office-location", "Office Location", "/dashboard/profile#office-location"],
      ["practice-areas", "Practice Areas", "/dashboard/profile#practice-areas"],
      ["languages", "Languages", "/dashboard/profile#languages"],
      ["linkedin", "LinkedIn Profile", "/dashboard/profile#linkedin"],
      ["bar-verification", "Malaysian Bar Verification", "/contact"],
    ]);
    for (const item of result.items) expect(item.description.length).toBeGreaterThan(0);
  });
});
