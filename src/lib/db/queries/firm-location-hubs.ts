/**
 * Database queries for the firm location hubs (`/firms/location/**`).
 *
 * Every query is limited to `indexableFirmCondition` (the same predicate the
 * firm sitemap uses), selects the explicit `HUB_FIRM_SELECTION` projection,
 * and orders like the other hub firm listings: lawyer count, then name, then id.
 * The `(state, city)` aggregate is cached for 15 minutes and shared by the
 * hub pages, firm profiles, the lawyer location hubs and the sitemap.
 */

import { and, asc, count, eq, isNotNull, max, sql, type SQL } from "drizzle-orm";
import { cached } from "@/lib/cache";
import type { CityDefinition, StateDefinition } from "@/lib/constants/locations";
import { db } from "@/lib/db";
import { firms } from "@/lib/db/schema";
import { indexableFirmCondition } from "@/lib/db/visibility";
import {
  cityMatchKeys,
  summariseFirmPlaceCounts,
  type FirmPlaceCountRow,
  type FirmPlaceSummary,
} from "@/lib/utils/firm-location-hubs";
import { HUB_CACHE_TTL_SECONDS, HUB_FIRM_SELECTION, toHubFirmItem, type PaginatedFirms } from "./hubs";

/** Raw indexable firm counts and latest `updated_at` per stored `(state, city)`. */
export async function getFirmPlaceCountRows(): Promise<FirmPlaceCountRow[]> {
  return cached("hub:firm-place-counts", HUB_CACHE_TTL_SECONDS, async () => {
    const rows = await db
      .select({
        state: firms.state,
        city: firms.city,
        total: count(),
        maxUpdatedAt: max(firms.updatedAt),
      })
      .from(firms)
      .where(and(indexableFirmCondition, isNotNull(firms.state)))
      .groupBy(firms.state, firms.city);
    return rows.map((row) => ({
      state: row.state,
      city: row.city,
      count: Number(row.total) || 0,
      maxUpdatedAt: row.maxUpdatedAt ?? null,
    }));
  });
}

/** State and canonical-city firm totals (KL `city-centre` and other aliases folded in). */
export async function getFirmPlaceSummary(): Promise<FirmPlaceSummary> {
  return cached("hub:firm-place-summary", HUB_CACHE_TTL_SECONDS, async () =>
    summariseFirmPlaceCounts(await getFirmPlaceCountRows())
  );
}

/** SQL predicate matching a canonical city by its trimmed, lowercased match names. */
export function firmCityMatchCondition(city: CityDefinition): SQL {
  const keys = cityMatchKeys(city);
  const list = sql.join(
    keys.map((key) => sql`${key}`),
    sql`, `
  );
  return sql`lower(trim(${firms.city})) IN (${list})`;
}

export function firmLocationWhere(state: StateDefinition, city?: CityDefinition): SQL {
  const conditions: SQL[] = [indexableFirmCondition, eq(firms.state, state.name)];
  if (city) conditions.push(firmCityMatchCondition(city));
  return and(...conditions)!;
}

/** Paginated indexable firms in a state or canonical city. */
export async function listFirmsByLocation(params: {
  state: StateDefinition;
  city?: CityDefinition;
  page?: number;
  limit?: number;
}): Promise<PaginatedFirms> {
  const page = Math.max(1, Math.floor(params.page ?? 1));
  const limit = Math.max(1, Math.min(50, Math.floor(params.limit ?? 20)));
  const where = firmLocationWhere(params.state, params.city);

  const [[{ total }], rows] = await Promise.all([
    db.select({ total: count() }).from(firms).where(where),
    db
      .select(HUB_FIRM_SELECTION)
      .from(firms)
      .where(where)
      .orderBy(sql`${firms.lawyerCount} DESC NULLS LAST`, asc(firms.name), asc(firms.id))
      .limit(limit)
      .offset((page - 1) * limit),
  ]);

  const numericTotal = Number(total) || 0;
  return {
    firms: rows.map(toHubFirmItem),
    total: numericTotal,
    page,
    totalPages: Math.ceil(numericTotal / limit),
  };
}
