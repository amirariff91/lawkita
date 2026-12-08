import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PgDialect } from "drizzle-orm/pg-core";
import { getCityBySlug, getStateBySlug } from "@/lib/constants/locations";
import { firmCityMatchCondition, firmLocationWhere } from "./firm-location-hubs";

const dialect = new PgDialect();

describe("firm location hub queries", () => {
  test("state filter = indexableFirmCondition AND exact stored state name", () => {
    const query = dialect.sqlToQuery(firmLocationWhere(getStateBySlug("selangor")!));
    const sqlText = query.sql.replace(/\s+/g, " ");
    expect(sqlText).toContain(`coalesce("firms"."lawyer_count", 0) >= 1`);
    expect(sqlText).toContain(`nullif(trim("firms"."address"), '') IS NOT NULL`);
    expect(sqlText).toContain(`nullif(trim("firms"."phone"), '') IS NOT NULL`);
    expect(sqlText).toContain(`"firms"."state" = $1`);
    expect(sqlText).not.toContain(`"firms"."city"`);
    expect(query.params).toEqual(["Selangor"]);
  });

  test("KL city-centre filter matches every alias, trimmed and lowercased", () => {
    const state = getStateBySlug("kuala-lumpur")!;
    const city = getCityBySlug("kuala-lumpur", "city-centre")!;
    const query = dialect.sqlToQuery(firmLocationWhere(state, city));
    expect(query.sql.replace(/\s+/g, " ")).toContain(`lower(trim("firms"."city")) IN ($2, $3, $4, $5, $6)`);
    expect(query.params).toEqual([
      "Kuala Lumpur",
      "kuala lumpur city centre",
      "kuala lumpur",
      "kl",
      "klcc",
      "kl city",
    ]);
  });

  test("single-name city binds one lowercased value", () => {
    const query = dialect.sqlToQuery(firmCityMatchCondition(getCityBySlug("selangor", "petaling-jaya")!));
    expect(query.sql).toBe(`lower(trim("firms"."city")) IN ($1)`);
    expect(query.params).toEqual(["petaling jaya"]);
  });

  test("module caches the aggregate, projects explicit columns and uses the hub firm ordering", () => {
    const src = readFileSync(join(import.meta.dir, "firm-location-hubs.ts"), "utf8");
    expect(src).toContain("cached(");
    expect(src).toContain("HUB_CACHE_TTL_SECONDS");
    expect(src).toContain("indexableFirmCondition");
    expect(src).toContain(".select(HUB_FIRM_SELECTION)");
    expect(src).toContain('.orderBy(sql`${firms.lawyerCount} DESC NULLS LAST`, asc(firms.name), asc(firms.id))');
    expect(src).not.toMatch(/db\.select\(\)\.from\((lawyers|firms)\)/);
    expect(src).not.toMatch(/averageRating|reviewCount|importData|ownerId/);

    // Same ordering as the bank panel firm listing in hubs.ts
    const hubsSrc = readFileSync(join(import.meta.dir, "hubs.ts"), "utf8");
    expect(hubsSrc).toContain('.orderBy(sql`${firms.lawyerCount} DESC NULLS LAST`, asc(firms.name), asc(firms.id))');
  });
});
