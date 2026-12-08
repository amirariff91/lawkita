import { describe, expect, test } from "bun:test";
import { getAllStates, getCityBySlug, getStateBySlug } from "@/lib/constants/locations";
import {
  bestFirmHubLink,
  cityMatchKeys,
  firmCityHubPath,
  firmCountForCity,
  firmCountForState,
  firmLocationIndexPath,
  firmLocationSitemapPaths,
  firmStateHubPath,
  resolveFirmHubPlace,
  summariseFirmPlaceCounts,
  type FirmPlaceCountRow,
} from "./firm-location-hubs";

const d = (iso: string) => new Date(iso);

describe("firm location hub paths", () => {
  test("mirror the lawyer location slugs under /firms/location", () => {
    expect(firmLocationIndexPath()).toBe("/firms/location");
    expect(firmStateHubPath("selangor")).toBe("/firms/location/selangor");
    expect(firmCityHubPath("kuala-lumpur", "city-centre")).toBe("/firms/location/kuala-lumpur/city-centre");
  });

  test("every state and city slug from the constants is URL-safe", () => {
    for (const state of getAllStates()) {
      expect(firmStateHubPath(state.slug)).toMatch(/^\/firms\/location\/[a-z0-9-]+$/);
      for (const city of state.cities) {
        expect(firmCityHubPath(state.slug, city.slug)).toMatch(/^\/firms\/location\/[a-z0-9-]+\/[a-z0-9-]+$/);
      }
    }
  });
});

describe("resolveFirmHubPlace", () => {
  test("folds stored 'Kuala Lumpur' into the city-centre hub and keeps case/whitespace tolerant", () => {
    expect(resolveFirmHubPlace("Kuala Lumpur", "Kuala Lumpur").city?.slug).toBe("city-centre");
    expect(resolveFirmHubPlace("Kuala Lumpur", "  kuala lumpur ").city?.slug).toBe("city-centre");
    expect(resolveFirmHubPlace("Kuala Lumpur", "KLCC").city?.slug).toBe("city-centre");
    expect(resolveFirmHubPlace("Penang", "Georgetown").city?.slug).toBe("george-town");
    expect(resolveFirmHubPlace("Melaka", "Melaka").city?.slug).toBe("melaka-city");
  });

  test("scopes the city to its state (Cheras exists in both KL and Selangor)", () => {
    expect(resolveFirmHubPlace("Selangor", "Cheras")).toMatchObject({
      state: { slug: "selangor" },
      city: { slug: "cheras" },
    });
    expect(resolveFirmHubPlace("Kuala Lumpur", "Cheras").state?.slug).toBe("kuala-lumpur");
  });

  test("keeps the state when the city is unknown or empty, and drops unknown states", () => {
    expect(resolveFirmHubPlace("Penang", "Penang")).toEqual({ state: getStateBySlug("penang") });
    expect(resolveFirmHubPlace("Selangor", null)).toEqual({ state: getStateBySlug("selangor") });
    expect(resolveFirmHubPlace("Selangor", "   ")).toEqual({ state: getStateBySlug("selangor") });
    expect(resolveFirmHubPlace("selangor", "Klang")).toEqual({}); // SQL matches the exact stored state name
    expect(resolveFirmHubPlace("Singapore", "Orchard")).toEqual({});
    expect(resolveFirmHubPlace(null, "Klang")).toEqual({});
  });

  test("cityMatchKeys are the lowercased match names used by the SQL filter", () => {
    expect(cityMatchKeys(getCityBySlug("kuala-lumpur", "city-centre")!)).toEqual([
      "kuala lumpur city centre",
      "kuala lumpur",
      "kl",
      "klcc",
      "kl city",
    ]);
    expect(cityMatchKeys(getCityBySlug("selangor", "klang")!)).toEqual(["klang"]);
  });
});

describe("summariseFirmPlaceCounts", () => {
  const rows: FirmPlaceCountRow[] = [
    { state: "Kuala Lumpur", city: "Kuala Lumpur", count: 2837, maxUpdatedAt: d("2026-11-01T00:00:00Z") },
    { state: "Kuala Lumpur", city: "Kuala Lumpur City Centre", count: 3, maxUpdatedAt: d("2026-11-05T00:00:00Z") },
    { state: "Kuala Lumpur", city: null, count: 45, maxUpdatedAt: d("2026-10-01T00:00:00Z") },
    { state: "Penang", city: "Georgetown", count: 74, maxUpdatedAt: d("2026-09-01T00:00:00Z") },
    { state: "Penang", city: "George Town", count: 71, maxUpdatedAt: d("2026-09-02T00:00:00Z") },
    { state: "Penang", city: "Penang", count: 221, maxUpdatedAt: null },
    { state: "Perlis", city: "Arau", count: 4, maxUpdatedAt: d("2026-08-01T00:00:00Z") },
    { state: "Singapore", city: "Orchard", count: 9, maxUpdatedAt: d("2026-12-01T00:00:00Z") },
    { state: null, city: "Klang", count: 7, maxUpdatedAt: d("2026-12-01T00:00:00Z") },
  ];
  const summary = summariseFirmPlaceCounts(rows);

  test("rolls KL and George Town aliases into one canonical city and keeps the latest updated_at", () => {
    expect(summary.cities.get("kuala-lumpur/city-centre")).toEqual({
      count: 2840,
      maxUpdatedAt: d("2026-11-05T00:00:00Z"),
    });
    expect(summary.cities.get("penang/george-town")).toEqual({
      count: 145,
      maxUpdatedAt: d("2026-09-02T00:00:00Z"),
    });
  });

  test("state totals include firms whose city has no hub; unknown states are dropped everywhere", () => {
    expect(firmCountForState(summary, "kuala-lumpur")).toBe(2885);
    expect(firmCountForState(summary, "penang")).toBe(366);
    expect(firmCountForState(summary, "perlis")).toBe(4);
    expect(summary.states.has("singapore")).toBe(false);
    expect(summary.total.count).toBe(2885 + 366 + 4);
    expect(summary.total.maxUpdatedAt).toEqual(d("2026-11-05T00:00:00Z"));
    expect(firmCountForCity(summary, "selangor", "klang")).toBe(0);
  });

  test("bestFirmHubLink uses the city hub only when it passes the >= 5 firm gate", () => {
    const kl = resolveFirmHubPlace("Kuala Lumpur", "Kuala Lumpur");
    expect(bestFirmHubLink(summary, kl)).toEqual({
      href: "/firms/location/kuala-lumpur/city-centre",
      label: "Kuala Lumpur City Centre",
      level: "city",
    });
    const arau = resolveFirmHubPlace("Perlis", "Arau");
    expect(bestFirmHubLink(summary, arau)).toEqual({
      href: "/firms/location/perlis",
      label: "Perlis",
      level: "state",
    });
    expect(bestFirmHubLink(summary, {})).toBeNull();
  });

  test("sitemap paths: index first, then gated state and city hubs in constants order, with real lastmod", () => {
    const paths = firmLocationSitemapPaths(summary);
    expect(paths.map((p) => p.path)).toEqual([
      "/firms/location",
      "/firms/location/kuala-lumpur",
      "/firms/location/kuala-lumpur/city-centre",
      "/firms/location/penang",
      "/firms/location/penang/george-town",
    ]);
    // Perlis (4 firms) and Arau (4 firms) are gated out
    expect(paths.some((p) => p.path.includes("perlis"))).toBe(false);
    expect(paths[0].lastmod).toEqual(d("2026-11-05T00:00:00Z"));
    expect(paths.find((p) => p.path === "/firms/location/penang")?.lastmod).toEqual(d("2026-09-02T00:00:00Z"));
    expect(new Set(paths.map((p) => p.path)).size).toBe(paths.length);
  });

  test("an empty or zero-count input yields no sitemap paths", () => {
    expect(firmLocationSitemapPaths(summariseFirmPlaceCounts([]))).toEqual([]);
    expect(
      firmLocationSitemapPaths(
        summariseFirmPlaceCounts([{ state: "Selangor", city: "Klang", count: 0, maxUpdatedAt: null }])
      )
    ).toEqual([]);
  });
});
