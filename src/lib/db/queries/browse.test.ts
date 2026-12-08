import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PgDialect } from "drizzle-orm/pg-core";
import { firms, lawyers } from "@/lib/db/schema";
import { browseLetterCondition, browseLetterKey, firmBrowseWhere, lawyerBrowseWhere } from "./browse";

const dialect = new PgDialect();
const flat = (s: string) => s.replace(/\s+/g, " ");
const AZ_LIST = "'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm', 'n', 'o', 'p', 'q', 'r', 's', 't', 'u', 'v', 'w', 'x', 'y', 'z'";

describe("browse queries", () => {
  test("letter condition: cheap ascii() test, regex only for names not starting with A-Z/a-z", () => {
    const query = dialect.sqlToQuery(browseLetterCondition(lawyers.name, "n"));
    expect(flat(query.sql)).toBe(
      `(ascii("lawyers"."name") IN ($1, $2) OR (NOT (ascii("lawyers"."name") BETWEEN 65 AND 90 OR ascii("lawyers"."name") BETWEEN 97 AND 122) AND lower(substring("lawyers"."name" from '[[:alnum:]]')) = $3))`
    );
    expect(query.params).toEqual([78, 110, "n"]);
  });

  test("0-9 condition takes every name whose first letter or digit is not a to z", () => {
    const query = dialect.sqlToQuery(browseLetterCondition(firms.name, "0-9"));
    expect(flat(query.sql)).toBe(
      `(NOT (ascii("firms"."name") BETWEEN 65 AND 90 OR ascii("firms"."name") BETWEEN 97 AND 122) AND coalesce(lower(substring("firms"."name" from '[[:alnum:]]')), '') NOT IN (${AZ_LIST}))`
    );
    expect(query.params).toEqual([]);
  });

  test("bucket key repeats as literal SQL so GROUP BY matches the select", () => {
    const query = dialect.sqlToQuery(browseLetterKey(lawyers.name));
    expect(query.params).toEqual([]);
    expect(flat(query.sql)).toContain(`THEN lower(left("lawyers"."name", 1))`);
    expect(flat(query.sql)).toContain(`IN (${AZ_LIST}) THEN lower(substring("lawyers"."name" from '[[:alnum:]]'))`);
    expect(flat(query.sql)).toContain(`ELSE '0-9' END`);
  });

  test("lawyer listing = listableLawyer AND letter; firm listing = indexableFirmCondition AND letter", () => {
    const lawyerSql = flat(dialect.sqlToQuery(lawyerBrowseWhere("a")).sql);
    expect(lawyerSql).toContain(`"lawyers"."is_active" = true AND coalesce("lawyers"."bar_status", 'active') = 'active'`);
    expect(lawyerSql).toContain(`ascii("lawyers"."name") IN ($1, $2)`);

    const firm = dialect.sqlToQuery(firmBrowseWhere("z"));
    const firmSql = flat(firm.sql);
    expect(firmSql).toContain(`coalesce("firms"."lawyer_count", 0) >= 1`);
    expect(firmSql).toContain(`nullif(trim("firms"."address"), '') IS NOT NULL`);
    expect(firmSql).toContain(`nullif(trim("firms"."phone"), '') IS NOT NULL`);
    expect(firm.params).toEqual([90, 122, "z"]);
  });

  test("module projects hub columns, orders by name then id, caches counts", () => {
    const src = readFileSync(join(import.meta.dir, "browse.ts"), "utf8");
    expect(src).toContain(".select(HUB_LAWYER_SELECTION)");
    expect(src).toContain(".select(HUB_FIRM_SELECTION)");
    expect(src).toContain(".orderBy(asc(lawyers.name), asc(lawyers.id))");
    expect(src).toContain(".orderBy(asc(firms.name), asc(firms.id))");
    expect(src).toContain("listableLawyer");
    expect(src).toContain("indexableFirmCondition");
    expect(src).toContain("cached(");
    expect(src).not.toMatch(/db\.select\(\)\.from\((lawyers|firms)\)/);
    expect(src).not.toMatch(/averageRating|reviewCount|importData|ownerId|userId/);
  });
});
