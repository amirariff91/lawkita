import { sql } from "drizzle-orm";
import { cached } from "@/lib/cache";
import { db } from "@/lib/db";

const DATA_DATE_TTL_SECONDS = 3600;

/**
 * Date of the latest directory import (the newest `imported_at` across
 * lawyers and firms), or null when nothing was imported. Shown on hub pages
 * whose facts can go stale (bank panels, languages, rankings).
 */
export async function getDirectoryDataDate(): Promise<Date | null> {
  return cached("hub:data-date", DATA_DATE_TTL_SECONDS, async () => {
    const rows = await db.execute<{ latest: Date | string | null }>(sql`
      SELECT greatest(
        (SELECT max(imported_at) FROM lawyers),
        (SELECT max(imported_at) FROM firms)
      ) AS latest
    `);
    const latest = rows[0]?.latest ?? null;
    if (!latest) return null;
    const parsed = latest instanceof Date ? latest : new Date(latest);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  });
}
