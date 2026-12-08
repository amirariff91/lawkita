/**
 * A to Z browse pages for lawyers and firms (`/lawyers/browse/[letter]`,
 * `/firms/browse/[letter]`). These are navigation pages: `noindex, follow`,
 * self-canonical and kept out of the sitemap. They give crawlers and people a
 * short path to every listed profile, which deep `/lawyers?page=N` links
 * cannot (pagination stops at `MAX_PAGE`).
 *
 * First-letter rule: the first letter or digit of the stored name, ignoring
 * leading punctuation and spaces, case-insensitive. Display names only change
 * case (`formatPersonName`, `formatFirmName`), and the site's name sort uses
 * the database collation (en_US), which also ignores leading punctuation, so
 * "'Aaishah" files and sorts under A. Names whose first letter or digit is not
 * a to z (a digit, a non-Latin letter, or no letter at all) go under "0-9".
 * `browseLetterSql` in `@/lib/db/queries/browse` is the SQL twin of
 * `browseLetterOf`.
 */

export const BROWSE_LETTERS = [
  "a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "l", "m",
  "n", "o", "p", "q", "r", "s", "t", "u", "v", "w", "x", "y", "z",
  "0-9",
] as const;

export type BrowseLetter = (typeof BROWSE_LETTERS)[number];
export type BrowseKind = "lawyers" | "firms";

export const OTHER_BUCKET: BrowseLetter = "0-9";

const LETTER_SET: ReadonlySet<string> = new Set(BROWSE_LETTERS);

/** Route param to a browse letter. Only the exact lowercase forms are valid; anything else 404s. */
export function parseBrowseLetter(raw: string | null | undefined): BrowseLetter | null {
  return typeof raw === "string" && LETTER_SET.has(raw) ? (raw as BrowseLetter) : null;
}

/** The browse bucket a stored name belongs to (JS twin of `browseLetterSql`). */
export function browseLetterOf(name: string | null | undefined): BrowseLetter {
  const first = /[\p{L}\p{N}]/u.exec(name ?? "")?.[0]?.toLowerCase() ?? "";
  return /^[a-z]$/.test(first) ? (first as BrowseLetter) : OTHER_BUCKET;
}

/** "A" ... "Z", "0-9". */
export function browseLetterLabel(letter: BrowseLetter): string {
  return letter === OTHER_BUCKET ? "0-9" : letter.toUpperCase();
}

export function browseIndexPath(kind: BrowseKind): string {
  return `/${kind}/browse`;
}

export function browseLetterPath(kind: BrowseKind, letter: BrowseLetter): string {
  return `/${kind}/browse/${letter}`;
}

const NOUN: Record<BrowseKind, string> = { lawyers: "Lawyers", firms: "Law firms" };

/** "names starting with A" / "names starting with a digit or other character". */
export function browseStartPhrase(letter: BrowseLetter): string {
  return letter === OTHER_BUCKET
    ? "names starting with a digit or other character"
    : `names starting with ${browseLetterLabel(letter)}`;
}

/** H1: "Lawyers in Malaysia: names starting with A". */
export function buildBrowseHeading(kind: BrowseKind, letter: BrowseLetter): string {
  return `${NOUN[kind]} in Malaysia: ${browseStartPhrase(letter)}`;
}

/** Title without the brand suffix (BaseLayout appends " | LawKita"). */
export function buildBrowseTitle(kind: BrowseKind, letter: BrowseLetter, page: number): string {
  const suffix = page > 1 ? ` - Page ${page}` : "";
  return `${buildBrowseHeading(kind, letter)}${suffix}`;
}

export function buildBrowseIndexTitle(kind: BrowseKind): string {
  return `${NOUN[kind]} in Malaysia: A to Z`;
}

export function buildBrowseDescription(kind: BrowseKind, letter: BrowseLetter, total: number): string {
  const noun = kind === "lawyers" ? (total === 1 ? "lawyer" : "lawyers") : total === 1 ? "law firm" : "law firms";
  const nameNoun = kind === "lawyers" ? "lawyer" : "law firm";
  if (total === 0) {
    return `No ${nameNoun}s with ${browseStartPhrase(letter)} are listed on LawKita.`;
  }
  const phrase = browseStartPhrase(letter);
  return `${phrase[0].toUpperCase()}${phrase.slice(1)}: ${total.toLocaleString("en-MY")} ${noun} listed on LawKita, in alphabetical order.`;
}

export function buildBrowseIndexDescription(kind: BrowseKind): string {
  return kind === "lawyers"
    ? "Browse every lawyer listed on LawKita by the first letter of their name."
    : "Browse every law firm listed on LawKita by the first letter of its name.";
}
