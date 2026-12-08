import type { APIRoute } from "astro";
import { buildRobotsTxt, DISCOVERY_CACHE_CONTROL } from "@/lib/seo/discovery";

export const GET: APIRoute = () => {
  return new Response(buildRobotsTxt(), {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": DISCOVERY_CACHE_CONTROL,
    },
  });
};
