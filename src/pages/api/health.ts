import type { APIRoute } from "astro";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";

export const GET: APIRoute = async () => {
  let database: "ok" | "error" = "ok";
  try {
    await db.execute(sql`select 1`);
  } catch {
    database = "error";
  }
  const status = database === "ok" ? "ok" : "degraded";
  return new Response(
    JSON.stringify({ status, service: "lawkita", timestamp: new Date().toISOString(), checks: { database } }),
    {
      status: database === "ok" ? 200 : 503,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    }
  );
};
