import type { APIRoute } from "astro";
import { buildPricingMd, DISCOVERY_CACHE_CONTROL } from "@/lib/seo/discovery";

export const GET: APIRoute = () => {
  return new Response(buildPricingMd(), {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": DISCOVERY_CACHE_CONTROL,
    },
  });
};
