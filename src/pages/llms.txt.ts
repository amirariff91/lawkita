import type { APIRoute } from "astro";
import { count } from "drizzle-orm";
import { cached } from "@/lib/cache";
import { db } from "@/lib/db";
import { firms, lawyers } from "@/lib/db/schema";
import { listableLawyer } from "@/lib/lawyers/listable";
import {
  buildLlmsTxt,
  DISCOVERY_CACHE_CONTROL,
  type LlmsTxtStats,
} from "@/lib/seo/discovery";
import { indexableFirmCondition, SITEMAP_CACHE_TTL_SECONDS } from "@/lib/seo/sitemap";

async function safeCount(fn: () => Promise<{ total: number }[]>): Promise<number | undefined> {
  try {
    const rows = await fn();
    return rows[0] ? Number(rows[0].total) : undefined;
  } catch {
    return undefined;
  }
}

async function getLlmsStats(): Promise<LlmsTxtStats> {
  return cached("llms:coverage-stats", SITEMAP_CACHE_TTL_SECONDS, async () => {
    const [lawyerCount, firmCount] = await Promise.all([
      safeCount(() => db.select({ total: count() }).from(lawyers).where(listableLawyer)),
      safeCount(() => db.select({ total: count() }).from(firms).where(indexableFirmCondition)),
    ]);
    return { lawyerCount, firmCount };
  });
}

export const GET: APIRoute = async () => {
  const stats = await getLlmsStats();
  return new Response(buildLlmsTxt(stats), {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": DISCOVERY_CACHE_CONTROL,
    },
  });
};
