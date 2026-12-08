import { describe, expect, test } from "bun:test";
import { PgDialect } from "drizzle-orm/pg-core";
import { MALAYSIAN_BAR_JURISDICTIONS, malaysianBarMemberSql, professionalTitleSql } from "./visibility";

const dialect = new PgDialect();
const flat = (value: string) => value.replace(/\s+/g, " ");

describe("derived lawyer accuracy fields", () => {
  test("Malaysian Bar membership comes from source evidence, never from is_verified", () => {
    const query = dialect.sqlToQuery(malaysianBarMemberSql);
    const text = flat(query.sql);
    expect(text).toContain(`"lawyers"."scraped_data" ->> 'source' = 'malaysian_bar_council'`);
    expect(text).toContain(`jsonb_exists_any("lawyers"."import_data" -> 'jurisdictions', ARRAY[`);
    for (const name of MALAYSIAN_BAR_JURISDICTIONS) expect(text).toContain(`'${name}'`);
    // A claim approval sets is_verified for any lawyer, so it proves nothing here.
    expect(text).not.toContain("is_verified");
    // Exact strings only: a substring match could catch "former Malaysian Bar ..." text.
    expect(text).not.toContain("LIKE");
    // Unknown must resolve to false, not NULL.
    expect(text.match(/coalesce\(/g)?.length).toBe(2);
    expect(query.params).toEqual([]);
  });

  test("professional title is limited to the four titles the sources record", () => {
    const text = flat(dialect.sqlToQuery(professionalTitleSql).sql);
    expect(text).toContain(`"lawyers"."import_data" -> 'lawyer_types'`);
    const titles = [...text.matchAll(/THEN '([^']+)'/g)].map((m) => m[1]);
    expect(titles).toEqual(["Advocate & Solicitor", "Advocate (Sabah)", "Advocate (Sarawak)", "Peguam Syarie"]);
    expect(text).toContain("ELSE NULL");
  });
});
