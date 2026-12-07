// Pure factual neutral summary generator for unclaimed lawyer profiles,
// mirroring src/lib/utils/firm-about.ts. No database access here.
//
// Every clause comes strictly from stored directory fields and appears only
// when that field has a valid value. Zero superlatives, zero quality claims,
// zero fabricated languages/credentials, and never outcome statistics.

import { getCredentialHubForValue, type CredentialHub } from "@/lib/constants/credentials";
import { credentialHubPath } from "@/lib/utils/credential-hub-seo";
import {
  firmPlaceLabel,
  joinList,
  resolveFirmPlace,
  type FirmPlace,
} from "@/lib/utils/firm-about";

export interface LawyerAboutInput {
  /** Display-formatted lawyer name. */
  name: string;
  /** Role or title at the firm, e.g. "Partner", "Senior Associate". */
  designation?: string | null;
  /** Display-formatted firm name. */
  firmName?: string | null;
  /** Firm slug when the firm has a LawKita profile page. */
  firmSlug?: string | null;
  city?: string | null;
  state?: string | null;
  /** Bar status; non-active lawyers are described neutrally without implying active practice. */
  barStatus?: string | null;
  barAdmissionDate?: Date | string | null;
  yearsAtBar?: number | null;
  practiceAreas?: readonly string[] | null;
  credentials?: readonly string[] | null;
  languages?: readonly string[] | null;
  qualification?: string | null;
  /** Previously recorded firm names (display-formatted). */
  previousFirms?: readonly string[] | null;
  /** Pre-resolved location constants entry; resolved from city/state when omitted. */
  place?: FirmPlace;
  /** Reference year for admission-date sanity checks; defaults to current Malaysia year. */
  currentYear?: number;
}

/** A run of text; with `href` it renders as an internal link. */
export interface LawyerAboutPart {
  text: string;
  href?: string;
}

const MAX_AREAS_IN_ABOUT = 4;
const MAX_PREVIOUS_FIRMS_IN_ABOUT = 3;
const MALAYSIA_OFFSET_MS = 8 * 60 * 60 * 1000;

function uniqueClean(values: readonly (string | null | undefined)[] | null | undefined): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values ?? []) {
    const trimmed = value?.trim();
    if (!trimmed || seen.has(trimmed.toLowerCase())) continue;
    seen.add(trimmed.toLowerCase());
    result.push(trimmed);
  }
  return result;
}

function malaysiaYear(value: Date | string | null | undefined): number | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Date(date.getTime() + MALAYSIA_OFFSET_MS).getUTCFullYear();
}

function articleFor(phrase: string): "a" | "an" {
  return /^[aeiou]/i.test(phrase.trim()) ? "an" : "a";
}

function formatYears(value: number): string {
  const whole = Math.floor(value);
  return `${whole} ${whole === 1 ? "year" : "years"}`;
}

function matchedCredentialHubs(credentials: readonly string[]): CredentialHub[] {
  const seen = new Set<string>();
  const hubs: CredentialHub[] = [];
  for (const value of credentials) {
    const hub = getCredentialHubForValue(value);
    if (!hub || seen.has(hub.slug)) continue;
    seen.add(hub.slug);
    hubs.push(hub);
  }
  return hubs;
}

/**
 * Generates a neutral 2–4 sentence factual overview for an unclaimed lawyer
 * profile from verified directory columns. Returns link-aware text runs so
 * templates can link the firm and credential hubs cleanly.
 */
export function buildLawyerAbout(input: LawyerAboutInput): LawyerAboutPart[] {
  const parts: LawyerAboutPart[] = [];
  const text = (value: string) => parts.push({ text: value });
  const currentYear = input.currentYear ?? malaysiaYear(new Date()) ?? new Date().getUTCFullYear();
  const place = input.place ?? resolveFirmPlace(input.state, input.city);

  const cleanName = input.name.trim();
  const cleanDesignation = input.designation?.trim();
  const cleanFirm = input.firmName?.trim();
  const cleanFirmSlug = input.firmSlug?.trim();
  const where = firmPlaceLabel(input.city ?? null, input.state ?? null);
  const isActive = !input.barStatus || input.barStatus === "active";

  // Sentence 1: identity, role, firm, and location.
  if (isActive) {
    const role = cleanDesignation || "Advocate & Solicitor";
    text(`${cleanName} is ${articleFor(role)} ${role}`);
  } else {
    text(`${cleanName} is recorded in the LawKita directory`);
  }

  if (cleanFirm) {
    text(isActive ? " at " : " formerly associated with ");
    if (cleanFirmSlug) {
      parts.push({ text: cleanFirm, href: `/firms/${cleanFirmSlug}` });
    } else {
      text(cleanFirm);
    }
  }

  text(` in ${where ?? "Malaysia"}.`);

  // Sentence 2: Bar admission year and/or years at the Bar + qualification.
  const rawAdmissionYear = malaysiaYear(input.barAdmissionDate);
  const admissionYear =
    rawAdmissionYear !== null && rawAdmissionYear >= 1900 && rawAdmissionYear <= currentYear
      ? rawAdmissionYear
      : null;
  const yearsAtBar =
    typeof input.yearsAtBar === "number" &&
    Number.isFinite(input.yearsAtBar) &&
    input.yearsAtBar > 0 &&
    input.yearsAtBar <= 90
      ? Math.floor(input.yearsAtBar)
      : null;

  if (admissionYear !== null && yearsAtBar !== null) {
    text(
      ` Admitted to the Malaysian Bar in ${admissionYear} (${formatYears(yearsAtBar)} at the Bar).`
    );
  } else if (admissionYear !== null) {
    text(` Admitted to the Malaysian Bar in ${admissionYear}.`);
  } else if (yearsAtBar !== null) {
    text(` Recorded with ${formatYears(yearsAtBar)} at the Malaysian Bar.`);
  }

  const qualification = input.qualification?.trim();
  if (qualification) {
    text(` Recorded qualification: ${qualification}.`);
  }

  // Sentence 3: Practice areas.
  const areas = uniqueClean(input.practiceAreas);
  if (areas.length > 0) {
    const named = areas.slice(0, MAX_AREAS_IN_ABOUT);
    const more = areas.length - named.length;
    const list = more > 0 ? `${named.join(", ")} and ${more} more` : joinList(named);
    text(
      areas.length === 1
        ? ` Listed practice area: ${list}.`
        : ` Listed practice areas include ${list}.`
    );
  }

  // Sentence 4: Credentials / panel appointments (linked to localized services hubs).
  const cleanCredentials = uniqueClean(input.credentials);
  const hubs = matchedCredentialHubs(cleanCredentials);
  const hubValues = new Set(hubs.flatMap((hub) => [...hub.credentials]));
  const otherCredentials = cleanCredentials.filter((value) => !hubValues.has(value));

  if (hubs.length > 0 || otherCredentials.length > 0) {
    text(" Recorded appointments and panels include ");
    const totalEntries = hubs.length + otherCredentials.length;
    let index = 0;
    for (const hub of hubs) {
      if (index > 0) text(index === totalEntries - 1 ? " and " : ", ");
      parts.push({
        text: `${articleFor(hub.singular)} ${hub.singular}`,
        href: credentialHubPath(hub.slug, place.state?.slug, place.city?.slug),
      });
      index += 1;
    }
    for (const cred of otherCredentials) {
      if (index > 0) text(index === totalEntries - 1 ? " and " : ", ");
      text(cred);
      index += 1;
    }
    text(".");
  }

  // Sentence 5: Real languages spoken (only when recorded in DB).
  const languages = uniqueClean(input.languages);
  if (languages.length > 0) {
    text(
      ` ${languages.length === 1 ? "Language" : "Languages"} listed on the profile: ${joinList(languages)}.`
    );
  }

  // Sentence 6: Prior firm history (excluding current firm name).
  const previousFirms = uniqueClean(input.previousFirms)
    .filter((f) => !cleanFirm || f.toLowerCase() !== cleanFirm.toLowerCase())
    .slice(0, MAX_PREVIOUS_FIRMS_IN_ABOUT);
  if (previousFirms.length > 0) {
    text(` Previously recorded at ${joinList(previousFirms)}.`);
  }

  // Merge adjacent plain text runs for clean rendering and testing.
  const merged: LawyerAboutPart[] = [];
  for (const part of parts) {
    const last = merged[merged.length - 1];
    if (last && !last.href && !part.href) last.text += part.text;
    else merged.push({ ...part });
  }
  return merged;
}

export function lawyerAboutText(parts: readonly LawyerAboutPart[]): string {
  return parts.map((part) => part.text).join("");
}
