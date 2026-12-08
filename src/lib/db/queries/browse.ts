/**
 * Database queries for the A to Z browse pages (`/lawyers/browse/**`,
 * `/firms/browse/**`).
 *
 * Lawyers are limited to `listableLawyer` and firms to `indexableFirmCondition`
 * (the same sets `/lawyers`, the hubs and the firm sitemap use). Rows are
 * ordered by name, then id, like `/lawyers?sort=name`, and selected through the
 * explicit hub projections.
 *
 * Predicate: no existing index serves a one-letter prefix (the `name` trigram
 * GIN indexes need longer patterns, and one letter matches 1% to 15% of rows,
 * so Postgres scans anyway). The predicate is written so each row costs one
 * integer test: `ascii(name)` decides every name that starts with a Latin
 * letter, and only the few names that start with something else (about 26 of
 * 30,000 lawyers start with an apostrophe) run the regex.
 */

import { and, asc, count, sql, type SQL } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { cached } from "@/lib/cache";
import { db } from "@/lib/db";
import { firms, lawyers } from "@/lib/db/schema";
import { indexableFirmCondition } from "@/lib/db/visibility";
import { BROWSE_LETTERS, OTHER_BUCKET, type BrowseLetter } from "@/lib/directory/browse";
import { listableLawyer } from "@/lib/lawyers/listable";
import {
  HUB_CACHE_TTL_SECONDS,
  HUB_FIRM_SELECTION,
  HUB_LAWYER_SELECTION,
  hydrateHubLawyers,
  toHubFirmItem,
  type PaginatedFirms,
  type PaginatedLawyers,
} from "./hubs";

const AZ = BROWSE_LETTERS.filter((letter) => letter !== OTHER_BUCKET);

/** `'a', 'b', ... 'z'` as literal SQL (fixed constants, so GROUP BY can repeat the expression). */
function azList(): SQL {
  return sql.raw(AZ.map((letter) => `'${letter}'`).join(", "));
}

/** True when the name's first character is A-Z or a-z. */
function startsWithAsciiLetter(column: AnyPgColumn): SQL {
  return sql`(ascii(${column}) BETWEEN 65 AND 90 OR ascii(${column}) BETWEEN 97 AND 122)`;
}

/** Lowercased first letter or digit of the name, skipping leading punctuation and spaces. */
function firstAlnumLower(column: AnyPgColumn): SQL {
  return sql`lower(substring(${column} from '[[:alnum:]]'))`;
}

/**
 * SQL twin of `browseLetterOf`: the name belongs to `letter`'s bucket.
 * The 27 buckets partition the rows (each row matches exactly one).
 */
export function browseLetterCondition(column: AnyPgColumn, letter: BrowseLetter): SQL {
  if (letter === OTHER_BUCKET) {
    return sql`(NOT ${startsWithAsciiLetter(column)} AND coalesce(${firstAlnumLower(column)}, '') NOT IN (${azList()}))`;
  }
  const lower = letter.charCodeAt(0);
  const upper = letter.toUpperCase().charCodeAt(0);
  return sql`(ascii(${column}) IN (${upper}, ${lower}) OR (NOT ${startsWithAsciiLetter(column)} AND ${firstAlnumLower(column)} = ${letter}))`;
}

/** Bucket key per row ("a" ... "z", "0-9"), for the per-letter counts. */
export function browseLetterKey(column: AnyPgColumn): SQL<string> {
  return sql<string>`CASE
    WHEN ${startsWithAsciiLetter(column)} THEN lower(left(${column}, 1))
    WHEN ${firstAlnumLower(column)} IN (${azList()}) THEN ${firstAlnumLower(column)}
    ELSE '0-9'
  END`;
}

export function lawyerBrowseWhere(letter: BrowseLetter): SQL {
  return and(listableLawyer, browseLetterCondition(lawyers.name, letter))!;
}

export function firmBrowseWhere(letter: BrowseLetter): SQL {
  return and(indexableFirmCondition, browseLetterCondition(firms.name, letter))!;
}

function clampPaging(params: { page?: number; limit?: number }): { page: number; limit: number } {
  return {
    page: Math.max(1, Math.floor(params.page ?? 1)),
    limit: Math.max(1, Math.min(50, Math.floor(params.limit ?? 20))),
  };
}

/** Listable lawyers whose name starts with `letter`, by name then id. */
export async function listLawyersByLetter(params: {
  letter: BrowseLetter;
  page?: number;
  limit?: number;
}): Promise<PaginatedLawyers> {
  const { page, limit } = clampPaging(params);
  const where = lawyerBrowseWhere(params.letter);

  const [[{ total }], rows] = await Promise.all([
    db.select({ total: count() }).from(lawyers).where(where),
    db
      .select(HUB_LAWYER_SELECTION)
      .from(lawyers)
      .where(where)
      .orderBy(asc(lawyers.name), asc(lawyers.id))
      .limit(limit)
      .offset((page - 1) * limit),
  ]);

  const numericTotal = Number(total) || 0;
  return {
    lawyers: await hydrateHubLawyers(rows),
    total: numericTotal,
    page,
    totalPages: Math.ceil(numericTotal / limit),
  };
}

/** Indexable firms whose name starts with `letter`, by name then id. */
export async function listFirmsByLetter(params: {
  letter: BrowseLetter;
  page?: number;
  limit?: number;
}): Promise<PaginatedFirms> {
  const { page, limit } = clampPaging(params);
  const where = firmBrowseWhere(params.letter);

  const [[{ total }], rows] = await Promise.all([
    db.select({ total: count() }).from(firms).where(where),
    db
      .select(HUB_FIRM_SELECTION)
      .from(firms)
      .where(where)
      .orderBy(asc(firms.name), asc(firms.id))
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

function toLetterCounts(rows: { key: string; total: number | string }[]): Map<BrowseLetter, number> {
  const counts = new Map<BrowseLetter, number>(BROWSE_LETTERS.map((letter) => [letter, 0]));
  for (const row of rows) {
    const key = (BROWSE_LETTERS as readonly string[]).includes(row.key) ? (row.key as BrowseLetter) : OTHER_BUCKET;
    counts.set(key, (counts.get(key) ?? 0) + (Number(row.total) || 0));
  }
  return counts;
}

/** Listable lawyers per browse letter (cached 15 minutes). */
export async function getLawyerLetterCounts(): Promise<Map<BrowseLetter, number>> {
  return cached("browse:lawyer-letter-counts", HUB_CACHE_TTL_SECONDS, async () => {
    const key = browseLetterKey(lawyers.name);
    const rows = await db
      .select({ key, total: count() })
      .from(lawyers)
      .where(listableLawyer)
      .groupBy(key);
    return toLetterCounts(rows);
  });
}

/** Indexable firms per browse letter (cached 15 minutes). */
export async function getFirmLetterCounts(): Promise<Map<BrowseLetter, number>> {
  return cached("browse:firm-letter-counts", HUB_CACHE_TTL_SECONDS, async () => {
    const key = browseLetterKey(firms.name);
    const rows = await db
      .select({ key, total: count() })
      .from(firms)
      .where(indexableFirmCondition)
      .groupBy(key);
    return toLetterCounts(rows);
  });
}
