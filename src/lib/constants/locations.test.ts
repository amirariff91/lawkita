import { describe, expect, test } from "bun:test";
import {
  getCityBySlug,
  getCityQueryNames,
  resolveCanonicalCity,
} from "./locations";

describe("location city alias resolution (KL mismatch fix)", () => {
  test("preserves existing city-centre slug while matching stored 'Kuala Lumpur' rows", () => {
    const city = getCityBySlug("kuala-lumpur", "city-centre");
    expect(city?.name).toBe("Kuala Lumpur City Centre");

    const queryNames = getCityQueryNames("kuala-lumpur", "city-centre");
    expect(queryNames).toContain("Kuala Lumpur City Centre");
    expect(queryNames).toContain("Kuala Lumpur");
    expect(queryNames).toContain("KL City");
  });

  test("resolveCanonicalCity maps stored aliases back to canonical city definitions", () => {
    expect(resolveCanonicalCity("kuala-lumpur", "Kuala Lumpur")?.slug).toBe("city-centre");
    expect(resolveCanonicalCity("Kuala Lumpur", "Kuala Lumpur")?.slug).toBe("city-centre");
    expect(resolveCanonicalCity("kuala-lumpur", "Kuala Lumpur City Centre")?.slug).toBe("city-centre");
    expect(resolveCanonicalCity("kuala-lumpur", "Bangsar")?.slug).toBe("bangsar");
    expect(resolveCanonicalCity("melaka", "Melaka")?.slug).toBe("melaka-city");
    expect(resolveCanonicalCity("penang", "Georgetown")?.slug).toBe("george-town");
    expect(resolveCanonicalCity("selangor", "Atlantis")).toBeUndefined();
  });
});
