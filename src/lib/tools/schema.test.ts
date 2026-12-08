import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { getPracticeAreaBySlug } from "@/lib/constants/practice-areas";
import { VERIFIED_ON } from "./rates";
import { getToolByEmbedSlug, TOOLS } from "./registry";
import { buildEditorialArticleSchema, buildFaqPageSchema, buildToolWebApplicationSchema } from "./schema";

function assertNoNullOrUndefined(value: unknown, path = "$"): void {
  expect(value, `unexpected null/undefined at ${path}`).not.toBeNull();
  expect(value, `unexpected undefined at ${path}`).not.toBeUndefined();
  if (Array.isArray(value)) {
    value.forEach((item, i) => assertNoNullOrUndefined(item, `${path}[${i}]`));
  } else if (typeof value === "object" && value !== null) {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      assertNoNullOrUndefined(v, `${path}.${k}`);
    }
  }
}

describe("tool registry & JSON-LD schemas", () => {
  let prevAppUrl: string | undefined;
  let prevNextAppUrl: string | undefined;

  beforeEach(() => {
    prevAppUrl = process.env.APP_URL;
    prevNextAppUrl = process.env.NEXT_PUBLIC_APP_URL;
    delete process.env.APP_URL;
    delete process.env.NEXT_PUBLIC_APP_URL;
  });

  afterEach(() => {
    if (prevAppUrl !== undefined) process.env.APP_URL = prevAppUrl;
    else delete process.env.APP_URL;
    if (prevNextAppUrl !== undefined) process.env.NEXT_PUBLIC_APP_URL = prevNextAppUrl;
    else delete process.env.NEXT_PUBLIC_APP_URL;
  });
  test("registers all 7 tools with valid practice-area slugs, embed slugs, and <=60 char full titles", () => {
    expect(TOOLS).toHaveLength(7);
    const embedSlugs = new Set<string>();
    for (const tool of TOOLS) {
      expect(getPracticeAreaBySlug(tool.practiceAreaSlug)).toBeDefined();
      expect(getToolByEmbedSlug(tool.embedSlug)).toEqual(tool);
      expect(embedSlugs.has(tool.embedSlug)).toBe(false);
      embedSlugs.add(tool.embedSlug);
      expect(`${tool.metaTitle} | LawKita`.length).toBeLessThanOrEqual(60);
      expect(tool.description.length).toBeLessThanOrEqual(160);
    }
  });

  test("WebApplication schema includes dateModified from rates.ts VERIFIED_ON and zero nulls", () => {
    for (const tool of TOOLS) {
      const schema = buildToolWebApplicationSchema(tool);
      assertNoNullOrUndefined(schema);
      expect(schema["@type"]).toBe("WebApplication");
      expect(schema.dateModified).toBe(VERIFIED_ON);
      expect(String(schema.url)).toBe(`https://lawkita.com${tool.path}`);
    }
  });

  test("Article schema always includes author, publisher, and image fallback with zero nulls", () => {
    const schema = buildEditorialArticleSchema({
      headline: "Test Guide",
      description: "Test description.",
      path: "/guides/test",
      datePublished: "2026-11-26",
      dateModified: VERIFIED_ON,
    });
    assertNoNullOrUndefined(schema);
    expect(schema["@type"]).toBe("Article");
    expect(schema.author).toBeDefined();
    expect(schema.publisher).toBeDefined();
    expect(schema.image).toBe("https://lawkita.com/og-default.png");
  });

  test("FAQPage schema formats Question/Answer pairs cleanly", () => {
    const schema = buildFaqPageSchema([{ question: "Q1?", answer: "A1." }]);
    assertNoNullOrUndefined(schema);
    expect(schema["@type"]).toBe("FAQPage");
    expect(Array.isArray(schema.mainEntity)).toBe(true);
  });
});
