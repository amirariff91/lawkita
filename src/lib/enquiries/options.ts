/**
 * Enquiry form options: the single source of truth for EnquiryForm.astro,
 * POST /api/lawyers/[id]/enquiry validation, the lawyer notification email,
 * the dashboard inbox and the enquiry reply email. Pure (no server imports).
 */

export const ENQUIRY_CASE_TYPES = [
  { value: "criminal", label: "Criminal law" },
  { value: "family", label: "Family law & divorce" },
  { value: "syariah", label: "Syariah law" },
  { value: "property", label: "Property & conveyancing" },
  { value: "corporate", label: "Corporate / commercial" },
  { value: "employment", label: "Employment law" },
  { value: "civil", label: "Civil litigation" },
  { value: "wills_probate", label: "Wills, probate & estates" },
  { value: "ip", label: "Intellectual property" },
  { value: "other", label: "Other" },
] as const;

export const ENQUIRY_URGENCY_LEVELS = [
  { value: "low", label: "Low", hint: "No immediate deadline" },
  { value: "medium", label: "Medium", hint: "Within a few weeks" },
  { value: "high", label: "High", hint: "Within a week" },
  { value: "urgent", label: "Urgent", hint: "Needs immediate attention" },
] as const;

export const ENQUIRY_BUDGET_RANGES = [
  { value: "under_5k", label: "Under RM5,000" },
  { value: "5k_to_20k", label: "RM5,000 – RM20,000" },
  { value: "above_20k", label: "Above RM20,000" },
  { value: "not_specified", label: "Prefer not to say" },
] as const;

export const ENQUIRY_TIMELINES = [
  { value: "court_date_soon", label: "I have a court date soon" },
  { value: "ready_to_hire", label: "Ready to hire a lawyer" },
  { value: "just_researching", label: "Just researching options" },
  { value: "not_specified", label: "Not sure yet" },
] as const;

export type Values<T extends readonly { value: string }[]> = T[number]["value"];
export const values = <T extends readonly { value: string }[]>(options: T) =>
  options.map((o) => o.value) as [Values<T>, ...Values<T>[]];

export function optionLabel(options: readonly { value: string; label: string }[], value: string | null | undefined): string | null {
  if (!value) return null;
  return options.find((o) => o.value === value)?.label ?? value;
}

export const DESCRIPTION_MIN = 10;
export const DESCRIPTION_MAX = 5000;

/** Human label for a stored enquiry case type (falls back to the raw value). */
export function enquiryCaseTypeLabel(value: string | null | undefined): string | null {
  return optionLabel(ENQUIRY_CASE_TYPES, value);
}
