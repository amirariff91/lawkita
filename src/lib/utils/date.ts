const MS_PER_DAY = 86_400_000;

function diffDays(later: Date, earlier: Date): number {
  return Math.floor((later.getTime() - earlier.getTime()) / MS_PER_DAY);
}

/**
 * Formats the freshness of a date relative to now.
 * Used for displaying "Last verified X days ago" type messages.
 */
export function formatFreshness(date: Date | null | undefined): string {
  if (!date) return "Unknown";

  const days = Math.max(0, diffDays(new Date(), date));

  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;

  const weeks = Math.floor(days / 7);
  if (weeks < 4) return `${weeks} ${weeks === 1 ? "week" : "weeks"} ago`;

  const months = Math.floor(days / 30);
  if (months < 12) return `${months} ${months === 1 ? "month" : "months"} ago`;

  return "over a year ago";
}

/**
 * Checks if data is considered fresh (within specified days).
 */
export function isDataFresh(date: Date | null | undefined, maxDays = 30): boolean {
  if (!date) return false;
  return diffDays(new Date(), date) <= maxDays;
}
