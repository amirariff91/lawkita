/**
 * Slugs taken by static routes under `/lawyers/*` and `/firms/*`. Astro
 * serves a static route before `[slug]`, so a profile with one of these slugs
 * would be unreachable. The directory import never allocates them
 * (`scripts/import-directory/plan.ts`), and `tests/seo-integration.test.ts`
 * checks these lists against `src/pages`.
 */

export const RESERVED_LAWYER_SLUGS: readonly string[] = [
  "browse",
  "language",
  "location",
  "new",
  "practice-area",
  "services",
];

export const RESERVED_FIRM_SLUGS: readonly string[] = ["bank-panel", "browse", "location", "ranked"];
