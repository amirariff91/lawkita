import type { APIRoute } from "astro";
import { eq } from "drizzle-orm";
import {
  isEligibleForVerifiedBadge,
  renderVerifiedLawyerBadgeSvg,
  type BadgeTheme,
} from "@/lib/badges";
import { db } from "@/lib/db";
import { lawyers } from "@/lib/db/schema";
import { formatPersonName } from "@/lib/utils/name-format";

const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,199}$/;

function notFoundResponse(): Response {
  return new Response("Not Found", {
    status: 404,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}

export const GET: APIRoute = async ({ params, url }) => {
  const slug = (params.slug ?? "").trim().toLowerCase();
  if (!SLUG_RE.test(slug)) {
    return notFoundResponse();
  }

  let row:
    | {
        name: string;
        barMembershipNumber: string | null;
        isVerified: boolean;
        isActive: boolean;
        barStatus: string | null;
      }
    | undefined;

  try {
    const rows = await db
      .select({
        name: lawyers.name,
        barMembershipNumber: lawyers.barMembershipNumber,
        isVerified: lawyers.isVerified,
        isActive: lawyers.isActive,
        barStatus: lawyers.barStatus,
      })
      .from(lawyers)
      .where(eq(lawyers.slug, slug))
      .limit(1);
    row = rows[0];
  } catch {
    return notFoundResponse();
  }

  if (!row || !isEligibleForVerifiedBadge(row)) {
    return notFoundResponse();
  }

  const theme: BadgeTheme = url.searchParams.get("theme") === "dark" ? "dark" : "light";
  const svg = renderVerifiedLawyerBadgeSvg({
    name: formatPersonName(row.name),
    barMembershipNumber: row.barMembershipNumber,
    theme,
  });

  return new Response(svg, {
    status: 200,
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400",
    },
  });
};
