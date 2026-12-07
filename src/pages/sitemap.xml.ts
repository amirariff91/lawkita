import type { APIRoute } from "astro";
import { generateSitemapIndexXml, SITEMAP_CACHE_CONTROL } from "@/lib/seo/sitemap";

export const GET: APIRoute = async () => {
  const xml = await generateSitemapIndexXml();
  return new Response(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": SITEMAP_CACHE_CONTROL,
    },
  });
};
