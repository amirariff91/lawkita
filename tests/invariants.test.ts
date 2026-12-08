import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import {
  PUBLIC_FIRM_COLUMNS,
  PUBLIC_LAWYER_COLUMNS,
  lawyerOwnerCondition,
  publicCaseAssociationConditions,
  subscriptionTierOrderDesc,
} from "@/lib/db/visibility";
import { getAppUrl } from "@/lib/env";
import { endpointNotFound, notFound } from "@/lib/http";
import { parseStrictPage, resolvePaginationState } from "@/lib/search/search-params";
import { formatMalaysiaDate } from "@/lib/utils/date";
import { safeImageUrl } from "@/lib/utils/json-ld";

const ROOT = join(import.meta.dir, "..");

function walkFiles(dir: string, exts: string[]): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      results.push(...walkFiles(full, exts));
    } else if (exts.some((ext) => entry.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

describe("LawKita mechanical product invariants", () => {
  test("canonical domain is lawkita.com and lawkita.my never appears in src/ or scripts/", () => {
    const prevApp = process.env.APP_URL;
    const prevNext = process.env.NEXT_PUBLIC_APP_URL;
    delete process.env.APP_URL;
    delete process.env.NEXT_PUBLIC_APP_URL;
    try {
      expect(getAppUrl()).toBe("https://lawkita.com");
    } finally {
      if (prevApp !== undefined) process.env.APP_URL = prevApp;
      if (prevNext !== undefined) process.env.NEXT_PUBLIC_APP_URL = prevNext;
    }
    const files = [
      ...walkFiles(join(ROOT, "src"), [".ts", ".astro"]),
      ...walkFiles(join(ROOT, "scripts"), [".ts"]),
    ].filter((f) => !f.endsWith(".test.ts"));

    const offenders: string[] = [];
    for (const file of files) {
      const content = readFileSync(file, "utf8");
      if (/lawkita\.my/i.test(content)) {
        offenders.push(relative(ROOT, file));
      }
    }
    expect(offenders).toEqual([]);
  });

  test("no file in src/ or scripts/ imports from legacy/", () => {
    const files = [
      ...walkFiles(join(ROOT, "src"), [".ts", ".astro"]),
      ...walkFiles(join(ROOT, "scripts"), [".ts"]),
    ];
    const offenders: string[] = [];
    for (const file of files) {
      const content = readFileSync(file, "utf8");
      if (/from\s+["'][^"']*legacy\//.test(content)) {
        offenders.push(relative(ROOT, file));
      }
    }
    expect(offenders).toEqual([]);
  });

  test("no win/loss metrics or AggregateRating schema appear in src/ runtime files", () => {
    const files = walkFiles(join(ROOT, "src"), [".ts", ".astro"]).filter(
      (f) => !f.endsWith(".test.ts") && !f.endsWith("src/lib/utils/seo.ts")
    );
    const banned = /\b(win_?rate|loss_?rate|win_?loss|cases_?won|cases_?lost|AggregateRating|aggregateRating)\b/;
    const offenders: string[] = [];
    for (const file of files) {
      const content = readFileSync(file, "utf8");
      if (banned.test(content)) {
        offenders.push(relative(ROOT, file));
      }
    }
    expect(offenders).toEqual([]);
  });

  test("PUBLIC_LAWYER_COLUMNS excludes private and raw JSONB columns", () => {
    const keys = Object.keys(PUBLIC_LAWYER_COLUMNS);
    expect(keys).not.toContain("userId");
    expect(keys).not.toContain("scrapedData");
    expect(keys).not.toContain("importData");
    expect(keys).not.toContain("emailVerificationToken");
    expect(keys).toContain("slug");
    expect(keys).toContain("name");
  });

  test("PUBLIC_FIRM_COLUMNS excludes ownerId and importData", () => {
    const keys = Object.keys(PUBLIC_FIRM_COLUMNS);
    expect(keys).not.toContain("ownerId");
    expect(keys).not.toContain("importData");
    expect(keys).toContain("slug");
    expect(keys).toContain("name");
  });

  test("publicCaseAssociationConditions returns all 3 mandatory visibility predicates", () => {
    const conds = publicCaseAssociationConditions();
    expect(conds).toHaveLength(3);
  });

  test("lawyerOwnerCondition and subscriptionTierOrderDesc produce valid Drizzle SQL expressions", () => {
    expect(lawyerOwnerCondition("user-123")).toBeDefined();
    expect(subscriptionTierOrderDesc()).toBeDefined();
  });

  test("case & lawyer query modules use publicCaseAssociationConditions (not partial opt-out only)", () => {
    const casesSrc = readFileSync(join(ROOT, "src/lib/db/queries/cases.ts"), "utf8");
    const lawyersSrc = readFileSync(join(ROOT, "src/lib/db/queries/lawyers.ts"), "utf8");
    expect(casesSrc).toContain("publicCaseAssociationConditions");
    expect(lawyersSrc).toContain("publicCaseAssociationConditions");
  });

  test("directory importer requires --confirm-db for --apply writes", () => {
    const importerSrc = readFileSync(join(ROOT, "scripts/import-directory/index.ts"), "utf8");
    expect(importerSrc).toContain("--confirm-db");
    expect(importerSrc).toContain("if (apply && !values[\"confirm-db\"])");
  });

  test("aggregate hub count queries are internally cached", () => {
    const src = readFileSync(join(ROOT, "src/lib/db/queries/practice-area-locations.ts"), "utf8");
    expect(src).toContain("cached(");
  });

  test("safeImageUrl rejects protocol-relative, javascript, data, and retired /api/og URLs", () => {
    expect(safeImageUrl("https://lawkita.com/img.png")).toBe("https://lawkita.com/img.png");
    expect(safeImageUrl("/og-default.png")).toBe("/og-default.png");
    expect(safeImageUrl("//evil.com/x.png")).toBeNull();
    expect(safeImageUrl("javascript:alert(1)")).toBeNull();
    expect(safeImageUrl("data:image/svg+xml,<svg/>")).toBeNull();
    expect(safeImageUrl("/api/og/lawyer/test")).toBeNull();
    expect(safeImageUrl(null)).toBeNull();
  });

  test("strict pagination never leaks malformed or out-of-range ?page= into canonicals", () => {
    expect(parseStrictPage(null)).toEqual({ page: 1, isMalformed: false });
    expect(parseStrictPage("2")).toEqual({ page: 2, isMalformed: false });
    expect(parseStrictPage("abc")).toEqual({ page: 1, isMalformed: true });
    expect(parseStrictPage("0")).toEqual({ page: 1, isMalformed: true });
    expect(parseStrictPage("501")).toEqual({ page: 1, isMalformed: true });

    const validP2 = resolvePaginationState("/lawyers/practice-area/family-law", "2", 5);
    expect(validP2).toEqual({
      page: 2,
      isMalformed: false,
      isOutOfRange: false,
      canonicalPath: "/lawyers/practice-area/family-law?page=2",
    });

    const oor = resolvePaginationState("/lawyers/practice-area/family-law", "99", 5);
    expect(oor.isOutOfRange).toBe(true);
    expect(oor.canonicalPath).toBe("/lawyers/practice-area/family-law");

    const bad = resolvePaginationState("/lawyers/practice-area/family-law", "abc", 5);
    expect(bad.isOutOfRange).toBe(true);
    expect(bad.canonicalPath).toBe("/lawyers/practice-area/family-law");
  });

  test("formatMalaysiaDate handles Asia/Kuala_Lumpur UTC+8 boundary and invalid/null inputs", () => {
    expect(formatMalaysiaDate(null)).toBeNull();
    expect(formatMalaysiaDate("not-a-date")).toBeNull();
    // 2025-01-01T16:30:00Z is 2025-01-02 00:30:00 MYT (UTC+8)
    expect(formatMalaysiaDate("2025-01-01T16:30:00Z", "long")).toBe("2 January 2025");
    expect(formatMalaysiaDate("2025-01-01T16:30:00Z", "short")).toBe("2 Jan 2025");
  });

  test("notFound sets HTTP 404 status before rewriting to /404", async () => {
    const mockAstro = {
      response: { status: 200 },
      rewrite: async (path: string) => new Response(`rewrote:${path}`, { status: 404 }),
    };
    const res = await notFound(mockAstro);
    expect(mockAstro.response.status).toBe(404);
    expect(await res.text()).toBe("rewrote:/404");
  });

  test("endpointNotFound renders /404 and forces HTTP 404 even if the rewrite returned 200", async () => {
    const res = await endpointNotFound({
      rewrite: async (path: string) =>
        new Response(`rewrote:${path}`, { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }),
    });
    expect(res.status).toBe(404);
    expect(res.headers.get("Content-Type")).toBe("text/html; charset=utf-8");
    expect(await res.text()).toBe("rewrote:/404");
  });
});
