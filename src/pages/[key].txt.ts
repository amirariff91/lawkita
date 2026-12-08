/**
 * IndexNow key file: GET /<INDEXNOW_KEY>.txt returns the key as plain text.
 * Off unless INDEXNOW_KEY is set (and well formed); any other name gets the
 * site's normal 404 page. Static routes such as /robots.txt and /llms.txt
 * take priority over this dynamic route in Astro's route ordering.
 */
import type { APIRoute } from "astro";
import { getIndexNowKey } from "@/lib/env";
import { endpointNotFound } from "@/lib/http";

export const prerender = false;

export const GET: APIRoute = (context) => {
  const key = getIndexNowKey();
  if (!key || context.params.key !== key) return endpointNotFound(context);
  return new Response(key, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
};
