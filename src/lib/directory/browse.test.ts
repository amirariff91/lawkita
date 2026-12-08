import { describe, expect, test } from "bun:test";
import {
  BROWSE_LETTERS,
  browseIndexPath,
  browseLetterLabel,
  browseLetterOf,
  browseLetterPath,
  buildBrowseDescription,
  buildBrowseHeading,
  buildBrowseIndexTitle,
  buildBrowseTitle,
  parseBrowseLetter,
} from "./browse";

describe("browse letters", () => {
  test("27 buckets: a to z, then 0-9", () => {
    expect(BROWSE_LETTERS).toHaveLength(27);
    expect(BROWSE_LETTERS[0]).toBe("a");
    expect(BROWSE_LETTERS[25]).toBe("z");
    expect(BROWSE_LETTERS[26]).toBe("0-9");
  });

  test("parseBrowseLetter accepts only the exact lowercase route forms", () => {
    for (const letter of BROWSE_LETTERS) expect(parseBrowseLetter(letter)).toBe(letter);
    for (const bad of ["A", "Z", "0", "9", "09", "0-9 ", "aa", "", "%61", "ab", "-", "é", "browse", undefined, null]) {
      expect(parseBrowseLetter(bad)).toBeNull();
    }
  });

  test("browseLetterOf uses the first letter or digit, ignoring case and leading punctuation", () => {
    expect(browseLetterOf("AARON GANAPATHY NAIDU A/L ENGITARRAMAN")).toBe("a");
    expect(browseLetterOf("Siti Aminah binti Ali")).toBe("s");
    expect(browseLetterOf("'Aaishah binti Ahmad")).toBe("a");
    expect(browseLetterOf("‘ainaa' 'Atikah")).toBe("a");
    expect(browseLetterOf(" ' AINUL - HIDAYAH")).toBe("a");
    expect(browseLetterOf("_msyc")).toBe("m");
    expect(browseLetterOf("zul & co")).toBe("z");
  });

  test("digits, non-Latin first letters and empty names go under 0-9", () => {
    expect(browseLetterOf("1Malaysia Law Chambers")).toBe("0-9");
    expect(browseLetterOf("'3 Partners")).toBe("0-9");
    expect(browseLetterOf("Émile")).toBe("0-9");
    expect(browseLetterOf("李律师")).toBe("0-9");
    expect(browseLetterOf("")).toBe("0-9");
    expect(browseLetterOf("' - '")).toBe("0-9");
    expect(browseLetterOf(null)).toBe("0-9");
  });

  test("labels and paths", () => {
    expect(browseLetterLabel("a")).toBe("A");
    expect(browseLetterLabel("0-9")).toBe("0-9");
    expect(browseIndexPath("lawyers")).toBe("/lawyers/browse");
    expect(browseLetterPath("firms", "0-9")).toBe("/firms/browse/0-9");
    expect(browseLetterPath("lawyers", "q")).toBe("/lawyers/browse/q");
  });

  test("titles and headings are plain, factual and brand-free", () => {
    expect(buildBrowseHeading("lawyers", "a")).toBe("Lawyers in Malaysia: names starting with A");
    expect(buildBrowseHeading("firms", "0-9")).toBe(
      "Law firms in Malaysia: names starting with a digit or other character"
    );
    expect(buildBrowseTitle("lawyers", "a", 1)).toBe("Lawyers in Malaysia: names starting with A");
    expect(buildBrowseTitle("lawyers", "a", 3)).toBe("Lawyers in Malaysia: names starting with A - Page 3");
    expect(buildBrowseIndexTitle("firms")).toBe("Law firms in Malaysia: A to Z");
    for (const letter of BROWSE_LETTERS) {
      for (const kind of ["lawyers", "firms"] as const) {
        const text = `${buildBrowseTitle(kind, letter, 2)} ${buildBrowseDescription(kind, letter, 1234)}`;
        expect(text).not.toContain("|");
        expect(text).not.toMatch(/Bar-registered|Malaysian Bar|best|top|rated|review/i);
      }
    }
    expect(buildBrowseDescription("lawyers", "b", 1)).toBe(
      "Names starting with B: 1 lawyer listed on LawKita, in alphabetical order."
    );
    expect(buildBrowseDescription("firms", "b", 2400)).toBe(
      "Names starting with B: 2,400 law firms listed on LawKita, in alphabetical order."
    );
    expect(buildBrowseDescription("firms", "0-9", 0)).toBe(
      "No law firms with names starting with a digit or other character are listed on LawKita."
    );
  });
});
