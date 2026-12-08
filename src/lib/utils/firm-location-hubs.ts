/**
 * Pure helpers for the firm location hubs (`/firms/location/**`): URL paths,
 * place resolution and the fold from raw `(state, city)` firm counts into
 * state and canonical-city totals. No database access here.
 *
 * State and city matching mirrors the SQL in `@/lib/db/queries/firm-location-hubs`
 * exactly: the stored state must equal the state's name in
 * `@/lib/constants/locations`, and the stored city, trimmed and lowercased,
 * must equal one of the city's match names (its name plus aliases, so stored
 * "Kuala Lumpur" belongs to `kuala-lumpur/city-centre`). A count shown or used
 * for a gate therefore always equals the number of firms the hub lists.
 */

import {
  getAllStates,
  getCityMatchNames,
  type CityDefinition,
  type StateDefinition,
} from "@/lib/constants/locations";
import { isFirmLocationHubIndexable } from "@/lib/utils/hub-seo";

export const FIRM_LOCATION_BASE_PATH = "/firms/location";

export function firmLocationIndexPath(): string {
  return FIRM_LOCATION_BASE_PATH;
}

export function firmStateHubPath(stateSlug: string): string {
  return `${FIRM_LOCATION_BASE_PATH}/${stateSlug}`;
}

export function firmCityHubPath(stateSlug: string, citySlug: string): string {
  return `${FIRM_LOCATION_BASE_PATH}/${stateSlug}/${citySlug}`;
}

/** Lowercased, trimmed stored-city values that belong to a canonical city hub. */
export function cityMatchKeys(city: CityDefinition): string[] {
  return getCityMatchNames(city).map((name) => name.trim().toLowerCase());
}

const STATE_BY_NAME = new Map<string, StateDefinition>(getAllStates().map((s) => [s.name, s]));
const CITY_BY_KEY = new Map<string, Map<string, CityDefinition>>(
  getAllStates().map((state) => {
    const byKey = new Map<string, CityDefinition>();
    for (const city of state.cities) {
      for (const key of cityMatchKeys(city)) {
        if (!byKey.has(key)) byKey.set(key, city);
      }
    }
    return [state.slug, byKey];
  })
);

export interface FirmHubPlace {
  state?: StateDefinition;
  city?: CityDefinition;
}

/**
 * The state and canonical city whose firm hubs list a firm with this stored
 * state and city. Anything that does not resolve is left out.
 */
export function resolveFirmHubPlace(
  stateName: string | null | undefined,
  cityName: string | null | undefined
): FirmHubPlace {
  const state = stateName ? STATE_BY_NAME.get(stateName) : undefined;
  if (!state) return {};
  const key = cityName?.trim().toLowerCase();
  const city = key ? CITY_BY_KEY.get(state.slug)?.get(key) : undefined;
  return city ? { state, city } : { state };
}

export interface FirmPlaceCountRow {
  state: string | null;
  city: string | null;
  count: number;
  maxUpdatedAt: Date | null;
}

export interface FirmPlaceTotal {
  count: number;
  maxUpdatedAt: Date | null;
}

export interface FirmPlaceSummary {
  /** Firms in any of the 16 states (rows with an unknown or empty state are dropped). */
  total: FirmPlaceTotal;
  /** Keyed by state slug. */
  states: Map<string, FirmPlaceTotal>;
  /** Keyed by `${stateSlug}/${citySlug}`. */
  cities: Map<string, FirmPlaceTotal>;
}

function laterOf(a: Date | null, b: Date | null): Date | null {
  if (!a) return b;
  if (!b) return a;
  return a.getTime() >= b.getTime() ? a : b;
}

function addTo(map: Map<string, FirmPlaceTotal>, key: string, row: FirmPlaceCountRow): void {
  const prev = map.get(key);
  map.set(key, {
    count: (prev?.count ?? 0) + row.count,
    maxUpdatedAt: laterOf(prev?.maxUpdatedAt ?? null, row.maxUpdatedAt),
  });
}

export function cityKey(stateSlug: string, citySlug: string): string {
  return `${stateSlug}/${citySlug}`;
}

/** Folds raw `(state, city)` rows into state and canonical-city totals. */
export function summariseFirmPlaceCounts(rows: readonly FirmPlaceCountRow[]): FirmPlaceSummary {
  const summary: FirmPlaceSummary = {
    total: { count: 0, maxUpdatedAt: null },
    states: new Map(),
    cities: new Map(),
  };
  for (const raw of rows) {
    const row = { ...raw, count: Number(raw.count) || 0 };
    if (row.count <= 0) continue;
    const place = resolveFirmHubPlace(row.state, row.city);
    if (!place.state) continue;
    summary.total = {
      count: summary.total.count + row.count,
      maxUpdatedAt: laterOf(summary.total.maxUpdatedAt, row.maxUpdatedAt),
    };
    addTo(summary.states, place.state.slug, row);
    if (place.city) addTo(summary.cities, cityKey(place.state.slug, place.city.slug), row);
  }
  return summary;
}

export function firmCountForState(summary: FirmPlaceSummary, stateSlug: string): number {
  return summary.states.get(stateSlug)?.count ?? 0;
}

export function firmCountForCity(summary: FirmPlaceSummary, stateSlug: string, citySlug: string): number {
  return summary.cities.get(cityKey(stateSlug, citySlug))?.count ?? 0;
}

/**
 * Best firm hub for a place: its city hub when that hub passes the indexing
 * gate, otherwise its state hub. Null when the state does not resolve.
 */
export function bestFirmHubLink(
  summary: FirmPlaceSummary,
  place: FirmHubPlace
): { href: string; label: string; level: "city" | "state" } | null {
  if (!place.state) return null;
  if (
    place.city &&
    isFirmLocationHubIndexable(firmCountForCity(summary, place.state.slug, place.city.slug))
  ) {
    return {
      href: firmCityHubPath(place.state.slug, place.city.slug),
      label: place.city.name,
      level: "city",
    };
  }
  return { href: firmStateHubPath(place.state.slug), label: place.state.name, level: "state" };
}

export interface FirmHubSitemapPath {
  path: string;
  lastmod: Date | null;
  priority: number;
}

/**
 * Indexable firm hub URLs for the sitemap: the index (when any firm is
 * listed), then state hubs and city hubs that pass the gate, in constants order.
 */
export function firmLocationSitemapPaths(summary: FirmPlaceSummary): FirmHubSitemapPath[] {
  const out: FirmHubSitemapPath[] = [];
  if (summary.total.count > 0) {
    out.push({ path: firmLocationIndexPath(), lastmod: summary.total.maxUpdatedAt, priority: 0.7 });
  }
  for (const state of getAllStates()) {
    const stateTotal = summary.states.get(state.slug);
    if (stateTotal && isFirmLocationHubIndexable(stateTotal.count)) {
      out.push({ path: firmStateHubPath(state.slug), lastmod: stateTotal.maxUpdatedAt, priority: 0.6 });
    }
    for (const city of state.cities) {
      const cityTotal = summary.cities.get(cityKey(state.slug, city.slug));
      if (cityTotal && isFirmLocationHubIndexable(cityTotal.count)) {
        out.push({
          path: firmCityHubPath(state.slug, city.slug),
          lastmod: cityTotal.maxUpdatedAt,
          priority: 0.5,
        });
      }
    }
  }
  return out;
}
