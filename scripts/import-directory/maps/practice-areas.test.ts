import { expect, test } from "bun:test";
import { flattenPracticeAreas } from "@/lib/constants/practice-areas";
import { PRACTICE_AREA_MAP, practiceSlugs } from "./practice-areas";

test("every mapped practice slug exists in the LawKita taxonomy", () => {
  const slugs = new Set(flattenPracticeAreas().map(({ slug }) => slug));
  const missing = Object.values(PRACTICE_AREA_MAP)
    .flatMap((target) => target ?? [])
    .filter((slug) => !slugs.has(slug));
  expect(missing).toEqual([]);

  expect(practiceSlugs("Defamation & Media")).toEqual(["defamation"]);
  expect(practiceSlugs("Syariah Law")).toEqual(["family-law", "syariah-family-law"]);
  expect(practiceSlugs("Bankruptcy & Insolvency")).toEqual(["banking-finance", "loan-recovery"]);
  expect(practiceSlugs("Fraud & Asset Recovery")).toEqual([
    "criminal-law",
    "white-collar-crime",
    "civil-litigation",
  ]);
  expect(practiceSlugs("Commissioner for Oaths")).toBeNull();
  expect(practiceSlugs("Notary Public")).toBeNull();
  expect(practiceSlugs("Legal Aid (YBGK)")).toBeNull();
  expect(practiceSlugs("General Practice")).toBeNull();
  expect(practiceSlugs("Unfamiliar specialism")).toBeNull();
});
