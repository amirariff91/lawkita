/**
 * "Bar-Verified on LawKita" SVG badge generator and embed snippet helper.
 *
 * Strict compliance guardrail:
 * A lawyer is eligible for a Bar-Verified badge ONLY when BOTH:
 * - `isVerified === true` (claimed-only profiles where isVerified === false MUST return 404)
 * - `isActive === true` AND `(barStatus ?? "active") === "active"` (good standing).
 */

import { absoluteUrl } from "@/lib/env";

export type BadgeTheme = "light" | "dark";

export interface BadgeEligibilityInput {
  isVerified: boolean;
  isActive: boolean;
  barStatus?: string | null;
}

/**
 * Strictly gates the Bar-Verified SVG badge on active, good-standing, Bar-verified profiles.
 * Unverified or claimed-only lawyers are rejected.
 */
export function isEligibleForVerifiedBadge(lawyer: BadgeEligibilityInput): boolean {
  return lawyer.isVerified === true && lawyer.isActive === true && (lawyer.barStatus ?? "active") === "active";
}

/** Escape XML special characters so arbitrary names/bar numbers can never inject SVG markup. */
export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function truncateText(text: string, maxChars: number): string {
  const cleaned = text.trim().replace(/\s+/g, " ");
  if (cleaned.length <= maxChars) return cleaned;
  return `${cleaned.slice(0, maxChars - 1).trimEnd()}…`;
}

export interface RenderBadgeInput {
  name: string;
  barMembershipNumber?: string | null;
  theme?: BadgeTheme;
}

/** Render a crisp, self-contained, XML-escaped "Bar-Verified on LawKita" SVG badge (280×68). */
export function renderVerifiedLawyerBadgeSvg(input: RenderBadgeInput): string {
  const theme: BadgeTheme = input.theme === "dark" ? "dark" : "light";
  const safeName = escapeXml(truncateText(input.name, 30));
  const subtitle = input.barMembershipNumber?.trim()
    ? `Malaysian Bar · ${escapeXml(truncateText(input.barMembershipNumber, 22))}`
    : "Verified Malaysian Bar Profile";

  const bg = theme === "dark" ? "#0f172a" : "#ffffff";
  const border = theme === "dark" ? "#334155" : "#e2e8f0";
  const titleColor = theme === "dark" ? "#f8fafc" : "#0f172a";
  const subColor = theme === "dark" ? "#94a3b8" : "#475569";
  const pillBg = theme === "dark" ? "#064e3b" : "#ecfdf5";
  const pillText = theme === "dark" ? "#6ee7b7" : "#065f46";

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="280" height="68" viewBox="0 0 280 68" role="img" aria-label="Bar-Verified on LawKita: ${safeName}">`,
    `  <title>Bar-Verified on LawKita — ${safeName}</title>`,
    `  <rect x="0.5" y="0.5" width="279" height="67" rx="10" fill="${bg}" stroke="${border}" />`,
    `  <g transform="translate(14, 16)">`,
    `    <circle cx="18" cy="18" r="16" fill="#2563eb" />`,
    `    <path d="M11.5 18.5l4.2 4.2 8.8-9.2" fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />`,
    `  </g>`,
    `  <rect x="60" y="10" width="128" height="16" rx="4" fill="${pillBg}" />`,
    `  <text x="66" y="21.5" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="9.5" font-weight="700" fill="${pillText}" letter-spacing="0.2">BAR-VERIFIED ON LAWKITA</text>`,
    `  <text x="60" y="42" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="13" font-weight="600" fill="${titleColor}">${safeName}</text>`,
    `  <text x="60" y="56" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="10" fill="${subColor}">${subtitle}</text>`,
    `</svg>`,
  ].join("\n");
}

export interface BadgeEmbedSnippetInput {
  slug: string;
  name: string;
  theme?: BadgeTheme;
}

/** Generate clean HTML embed code for verified lawyers to place on their firm website or bio. */
export function buildVerifiedBadgeEmbedHtml(input: BadgeEmbedSnippetInput): string {
  const safeSlug = encodeURIComponent(input.slug.trim());
  const profileUrl = absoluteUrl(`/lawyers/${safeSlug}`);
  const themeSuffix = input.theme === "dark" ? "?theme=dark" : "";
  const badgeUrl = absoluteUrl(`/badges/${safeSlug}.svg${themeSuffix}`);
  const alt = escapeXml(`${input.name} — Bar-Verified on LawKita`);
  return `<a href="${profileUrl}" target="_blank" rel="noopener"><img src="${badgeUrl}" alt="${alt}" width="280" height="68" loading="lazy" /></a>`;
}
