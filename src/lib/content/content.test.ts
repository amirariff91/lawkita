import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { getCredentialHubBySlug } from "@/lib/constants/credentials";
import { getPracticeAreaBySlug } from "@/lib/constants/practice-areas";
import { buildEditorialArticleSchema } from "@/lib/tools/schema";
import { TOOLS } from "@/lib/tools/registry";
import { getGuideBySlug, LEGAL_GUIDES } from "./guides";
import { getStatuteBySlug, MALAYSIAN_STATUTES } from "./statutes";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function assertValidInternalHref(href: string): void {
  expect(href.startsWith("/")).toBe(true);
  if (href.startsWith("/lawyers/practice-area/")) {
    const slug = href.replace("/lawyers/practice-area/", "").split("/")[0];
    expect(getPracticeAreaBySlug(slug), `unknown practice area slug in ${href}`).toBeDefined();
  } else if (href.startsWith("/lawyers/services/")) {
    const slug = href.replace("/lawyers/services/", "").split("/")[0];
    expect(getCredentialHubBySlug(slug), `unknown credential hub slug in ${href}`).toBeDefined();
  } else if (href.startsWith("/tools/")) {
    const slug = href.replace("/tools/", "");
    expect(TOOLS.some((t) => t.slug === slug), `unknown tool slug in ${href}`).toBe(true);
  } else if (href.startsWith("/guides/")) {
    const slug = href.replace("/guides/", "");
    expect(getGuideBySlug(slug), `unknown guide slug in ${href}`).toBeDefined();
  } else if (href.startsWith("/statutes/")) {
    const slug = href.replace("/statutes/", "");
    expect(getStatuteBySlug(slug), `unknown statute slug in ${href}`).toBeDefined();
  }
}

describe("Malaysian legal guides & statutes content integrity", () => {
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
  test("contains all 8 pillar guides with valid metadata, slugs, citations, and internal links", () => {
    expect(LEGAL_GUIDES).toHaveLength(8);
    const slugs = new Set<string>();

    for (const guide of LEGAL_GUIDES) {
      expect(slugs.has(guide.slug)).toBe(false);
      slugs.add(guide.slug);
      expect(getGuideBySlug(guide.slug)).toEqual(guide);
      expect(`${guide.metaTitle} | LawKita`.length).toBeLessThanOrEqual(60);
      expect(guide.description.length).toBeLessThanOrEqual(160);
      expect(guide.datePublished).toMatch(ISO_DATE);
      expect(guide.lastVerified).toMatch(ISO_DATE);
      expect(guide.directAnswer.split(/\s+/).length).toBeGreaterThanOrEqual(35);
      expect(guide.sources.length).toBeGreaterThan(0);
      for (const s of guide.sources) expect(s.url.startsWith("https://")).toBe(true);
      expect(guide.faqs.length).toBeGreaterThanOrEqual(4);
      expect(getPracticeAreaBySlug(guide.practiceAreaSlug)).toBeDefined();

      for (const link of [...guide.relatedCalculators, ...guide.relatedLinks]) {
        assertValidInternalHref(link.href);
      }

      const schema = buildEditorialArticleSchema({
        headline: guide.title,
        description: guide.description,
        path: `/guides/${guide.slug}`,
        datePublished: guide.datePublished,
        dateModified: guide.lastVerified,
        keywords: guide.keywords,
      });
      expect(schema["@type"]).toBe("Article");
      expect(schema.author).toBeDefined();
      expect(schema.publisher).toBeDefined();
      expect(schema.image).toBe("https://lawkita.com/og-default.png");
    }
  });

  test("contains all 6 core Malaysian statutes with valid metadata, slugs, citations, and internal links", () => {
    expect(MALAYSIAN_STATUTES).toHaveLength(6);
    const slugs = new Set<string>();

    for (const statute of MALAYSIAN_STATUTES) {
      expect(slugs.has(statute.slug)).toBe(false);
      slugs.add(statute.slug);
      expect(getStatuteBySlug(statute.slug)).toEqual(statute);
      expect(`${statute.metaTitle} | LawKita`.length).toBeLessThanOrEqual(60);
      expect(statute.description.length).toBeLessThanOrEqual(160);
      expect(statute.datePublished).toMatch(ISO_DATE);
      expect(statute.lastVerified).toMatch(ISO_DATE);
      expect(statute.sources.length).toBeGreaterThan(0);
      for (const s of statute.sources) expect(s.url.startsWith("https://")).toBe(true);
      expect(statute.faqs.length).toBeGreaterThanOrEqual(4);
      expect(getPracticeAreaBySlug(statute.practiceAreaSlug)).toBeDefined();

      for (const link of [...statute.relatedCalculators, ...statute.relatedLinks]) {
        assertValidInternalHref(link.href);
      }
    }
  });
});
