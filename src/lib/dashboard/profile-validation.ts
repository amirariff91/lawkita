/**
 * Strict request schema for `PATCH /api/lawyers/[id]` (lawyer self-service profile edits).
 *
 * Security contract:
 * - `.strict()` rejects every unknown key, so privileged columns (`isVerified`, `isClaimed`,
 *   `userId`, `barMembershipNumber`, `barStatus`, `subscriptionTier`, `isActive`, ...) can
 *   never be escalated through this endpoint.
 * - Omitted keys stay `undefined` so the handler only updates fields the caller sent.
 * - Clearable text fields coerce `""` / whitespace / `null` to `null`.
 */

import { z } from "zod";
import { MALAYSIAN_STATES } from "@/lib/constants/locations";
import { LANGUAGE_DEFINITIONS } from "@/lib/db/queries/hubs";
import { isUuid } from "@/lib/http";
import { safeHttpUrl } from "@/lib/utils/json-ld";

export const CANONICAL_STATE_NAMES: readonly string[] = MALAYSIAN_STATES.map((s) => s.name);
export const CANONICAL_LANGUAGE_NAMES: readonly string[] = LANGUAGE_DEFINITIONS.map((l) => l.name);

export const PROFILE_FIELD_LIMITS = {
  name: 160,
  email: 254,
  phone: 40,
  bio: 5000,
  designation: 120,
  firmName: 200,
  address: 500,
  city: 100,
  linkedin: 500,
  practiceAreaIds: 30,
} as const;

/** Fields a lawyer may edit on their own profile. Anything else is rejected. */
export const EDITABLE_PROFILE_FIELDS = [
  "name",
  "email",
  "phone",
  "bio",
  "designation",
  "firmName",
  "address",
  "city",
  "state",
  "languages",
  "linkedin",
  "practiceAreaIds",
  "caseAssociationOptOut",
] as const;

function dedupe<T>(values: readonly T[]): T[] {
  return [...new Set(values)];
}

/** Optional clearable text: trims, enforces max length, `""` / `null` -> `null`. */
function clearableText(max: number, label: string) {
  return z
    .string()
    .trim()
    .max(max, `${label} must be at most ${max.toLocaleString("en-MY")} characters`)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional();
}

/** True when `value` is an http(s) URL whose host is linkedin.com or a subdomain of it. */
export function isLinkedInUrl(value: string): boolean {
  const safe = safeHttpUrl(value);
  if (!safe) return false;
  const host = new URL(safe).hostname.toLowerCase();
  return host === "linkedin.com" || host.endsWith(".linkedin.com");
}

const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .max(PROFILE_FIELD_LIMITS.email, "Email is too long")
  .refine((v) => v === "" || z.email().safeParse(v).success, "Enter a valid email address")
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .optional();

const stateField = z
  .string()
  .trim()
  .refine((v) => v === "" || CANONICAL_STATE_NAMES.includes(v), "Select a valid Malaysian state")
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .optional();

const languagesField = z
  .array(
    z
      .string()
      .trim()
      .refine((v) => CANONICAL_LANGUAGE_NAMES.includes(v), "Unknown language")
  )
  .max(CANONICAL_LANGUAGE_NAMES.length * 2, "Too many languages")
  .transform((values) => dedupe(values))
  .optional();

const linkedinField = z
  .string()
  .trim()
  .max(PROFILE_FIELD_LIMITS.linkedin, "LinkedIn URL is too long")
  .refine((v) => v === "" || isLinkedInUrl(v), "Enter a valid LinkedIn URL (https://www.linkedin.com/in/...)")
  .transform((v) => (v === "" ? null : (safeHttpUrl(v) as string)))
  .nullable()
  .optional();

const practiceAreaIdsField = z
  .array(z.string().trim().refine((v) => isUuid(v), "Invalid practice area ID"))
  .max(200, "Too many practice areas")
  .transform((ids) => dedupe(ids.map((id) => id.toLowerCase())))
  .pipe(
    z
      .array(z.string())
      .max(PROFILE_FIELD_LIMITS.practiceAreaIds, `Select at most ${PROFILE_FIELD_LIMITS.practiceAreaIds} practice areas`)
  )
  .optional();

export const updateLawyerProfileSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Name is required")
      .max(PROFILE_FIELD_LIMITS.name, `Name must be at most ${PROFILE_FIELD_LIMITS.name} characters`)
      .optional(),
    email: emailField,
    phone: clearableText(PROFILE_FIELD_LIMITS.phone, "Phone"),
    bio: clearableText(PROFILE_FIELD_LIMITS.bio, "Bio"),
    designation: clearableText(PROFILE_FIELD_LIMITS.designation, "Designation"),
    firmName: clearableText(PROFILE_FIELD_LIMITS.firmName, "Firm name"),
    address: clearableText(PROFILE_FIELD_LIMITS.address, "Address"),
    city: clearableText(PROFILE_FIELD_LIMITS.city, "City"),
    state: stateField,
    languages: languagesField,
    linkedin: linkedinField,
    practiceAreaIds: practiceAreaIdsField,
    caseAssociationOptOut: z.boolean().optional(),
  })
  .strict();

export type UpdateLawyerProfileInput = z.output<typeof updateLawyerProfileSchema>;
export type UpdateLawyerProfileRequest = z.input<typeof updateLawyerProfileSchema>;
