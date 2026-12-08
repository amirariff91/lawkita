/**
 * Pure profile-completeness scoring for the lawyer dashboard.
 *
 * Eight actionable items, each linking to the exact profile-form anchor
 * (`/dashboard/profile#...`) or, for Bar verification, to `/contact` so a
 * claimed-but-unverified lawyer can request a verification review.
 *
 * Office Location is complete when a state is set AND either a city or a
 * street address is set (state alone is too coarse for clients to find you).
 * Whitespace-only strings always count as empty.
 */

export interface ProfileCompletenessInput {
  bio?: string | null;
  email?: string | null;
  phone?: string | null;
  state?: string | null;
  city?: string | null;
  address?: string | null;
  linkedin?: string | null;
  languages?: readonly string[] | null;
  /** Number of practice areas linked to the profile. */
  practiceAreaCount?: number | null;
  isVerified?: boolean | null;
}

export type CompletenessItemId =
  | "bio"
  | "email"
  | "phone"
  | "office-location"
  | "practice-areas"
  | "languages"
  | "linkedin"
  | "bar-verification";

export interface CompletenessItem {
  id: CompletenessItemId;
  label: string;
  description: string;
  completed: boolean;
  href: string;
}

export interface ProfileCompleteness {
  percentage: number;
  completedCount: number;
  totalCount: number;
  items: CompletenessItem[];
  missingItems: CompletenessItem[];
}

function filled(value: string | null | undefined): boolean {
  return typeof value === "string" && value.trim().length > 0;
}

export function calculateProfileCompleteness(input: ProfileCompletenessInput): ProfileCompleteness {
  const languageCount = (input.languages ?? []).filter((l) => filled(l)).length;

  const items: CompletenessItem[] = [
    {
      id: "bio",
      label: "Bio",
      description: "Describe your experience and the clients you help.",
      completed: filled(input.bio),
      href: "/dashboard/profile#bio",
    },
    {
      id: "email",
      label: "Contact Email",
      description: "Add an email address so clients can reach you directly.",
      completed: filled(input.email),
      href: "/dashboard/profile#email",
    },
    {
      id: "phone",
      label: "Phone Number",
      description: "Add an office or mobile number for enquiries.",
      completed: filled(input.phone),
      href: "/dashboard/profile#phone",
    },
    {
      id: "office-location",
      label: "Office Location",
      description: "Set your state plus a city or office address.",
      completed: filled(input.state) && (filled(input.city) || filled(input.address)),
      href: "/dashboard/profile#office-location",
    },
    {
      id: "practice-areas",
      label: "Practice Areas",
      description: "Select at least one practice area so clients can find you.",
      completed: (input.practiceAreaCount ?? 0) > 0,
      href: "/dashboard/profile#practice-areas",
    },
    {
      id: "languages",
      label: "Languages",
      description: "List the languages you consult in.",
      completed: languageCount > 0,
      href: "/dashboard/profile#languages",
    },
    {
      id: "linkedin",
      label: "LinkedIn Profile",
      description: "Link your LinkedIn profile for added credibility.",
      completed: filled(input.linkedin),
      href: "/dashboard/profile#linkedin",
    },
    {
      id: "bar-verification",
      label: "Malaysian Bar Verification",
      description: "Get your Malaysian Bar credentials verified to unlock the Bar-Verified badge.",
      completed: input.isVerified === true,
      href: "/contact",
    },
  ];

  const completedCount = items.filter((i) => i.completed).length;
  const totalCount = items.length;

  return {
    percentage: Math.round((completedCount / totalCount) * 100),
    completedCount,
    totalCount,
    items,
    missingItems: items.filter((i) => !i.completed),
  };
}
