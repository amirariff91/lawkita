import type { APIRoute } from "astro";
import {
  generateSitemapShardXml,
  parseSitemapShard,
  SITEMAP_CACHE_CONTROL,
} from "@/lib/seo/sitemap";

export const GET: APIRoute = async ({ params }) => {
  const parsed = parseSitemapShard(params.shard);
  if (!parsed) {
    return new Response("Sitemap shard not found", {
      status: 404,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "private, no-store",
      },
    });
  }

  const xml = await generateSitemapShardXml(parsed);
  if (xml === null) {
    return new Response("Sitemap shard not found", {
      status: 404,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "private, no-store",
      },
    });
  }

  return new Response(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": SITEMAP_CACHE_CONTROL,
    },
  });
};
