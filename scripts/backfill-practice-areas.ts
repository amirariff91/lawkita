/**
 * Local-only, dry-run-by-default backfill script for recovering newly mapped
 * practice areas from existing `lawyers.import_data` JSONB rows into
 * `lawyer_practice_areas` without needing a fresh scrape or touching claimed
 * contact fields.
 *
 * Strictly additive (`ON CONFLICT DO NOTHING`): never deletes or overwrites
 * existing practice-area associations.
 *
 * Usage:
 *   bun --no-env-file run scripts/backfill-practice-areas.ts
 *       Dry run (read-only): reports connection target and planned inserts.
 *
 *   bun --no-env-file run scripts/backfill-practice-areas.ts --apply --confirm-db <host:port>/<dbname>
 *       Inserts missing (lawyer_id, practice_area_id) rows in a single transaction.
 *       NEVER run against production without explicit owner sign-off.
 */
import { parseArgs } from "node:util";
import { isNotNull, sql } from "drizzle-orm";
import { closeDb, db as rootDb } from "@/lib/db";
import { lawyerPracticeAreas, lawyers, practiceAreas } from "@/lib/db/schema";
import { practiceSlugs } from "./import-directory/maps/practice-areas";

const USAGE = `bun --no-env-file run scripts/backfill-practice-areas.ts [options]
  --limit <n>                              Optional cap on lawyers scanned
  --apply --confirm-db <host:port>/<dbname>
                                           Default: read-only dry run; uses exported DATABASE_URL.
                                           --confirm-db must match the connected host/dbname exactly.
  --help                                   Show this usage text
`;

export interface BackfillLawyerRow {
  id: string;
  importData: unknown;
}

export interface BackfillPlan {
  scannedLawyers: number;
  lawyersWithNewLinks: number;
  linksToInsert: { lawyerId: string; practiceAreaId: string }[];
  countsByLabel: Record<string, number>;
  countsBySlug: Record<string, number>;
  missingTaxonomySlugs: string[];
}

/** Extract source practice area labels from a lawyer's stored `import_data` JSONB. */
export function extractImportPracticeLabels(importData: unknown): string[] {
  if (!importData || typeof importData !== "object") return [];
  const raw = (importData as Record<string, unknown>).practice_areas;
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const labels: string[] = [];
  for (const entry of raw) {
    if (typeof entry !== "string") continue;
    const trimmed = entry.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    labels.push(trimmed);
  }
  return labels;
}

/** Pure planner for unit-testable, deterministic practice-area backfills. */
export function planPracticeAreaBackfill(
  lawyerRows: readonly BackfillLawyerRow[],
  practiceIdBySlug: ReadonlyMap<string, string>,
  existingLinks: ReadonlySet<string>
): BackfillPlan {
  const linksToInsert: { lawyerId: string; practiceAreaId: string }[] = [];
  const plannedKeys = new Set<string>();
  const countsByLabel: Record<string, number> = {};
  const countsBySlug: Record<string, number> = {};
  const missingTaxonomySlugs = new Set<string>();
  let lawyersWithNewLinks = 0;

  for (const lawyer of lawyerRows) {
    const labels = extractImportPracticeLabels(lawyer.importData);
    if (labels.length === 0) continue;

    let addedForLawyer = false;
    for (const label of labels) {
      const targetSlugs = practiceSlugs(label);
      if (!targetSlugs || targetSlugs.length === 0) continue;

      let labelMatchedNew = false;
      for (const slug of targetSlugs) {
        const practiceAreaId = practiceIdBySlug.get(slug);
        if (!practiceAreaId) {
          missingTaxonomySlugs.add(slug);
          continue;
        }
        const key = `${lawyer.id}:${practiceAreaId}`;
        if (existingLinks.has(key) || plannedKeys.has(key)) continue;

        plannedKeys.add(key);
        linksToInsert.push({ lawyerId: lawyer.id, practiceAreaId });
        countsBySlug[slug] = (countsBySlug[slug] ?? 0) + 1;
        labelMatchedNew = true;
        addedForLawyer = true;
      }

      if (labelMatchedNew) {
        countsByLabel[label] = (countsByLabel[label] ?? 0) + 1;
      }
    }

    if (addedForLawyer) lawyersWithNewLinks++;
  }

  return {
    scannedLawyers: lawyerRows.length,
    lawyersWithNewLinks,
    linksToInsert,
    countsByLabel,
    countsBySlug,
    missingTaxonomySlugs: [...missingTaxonomySlugs].sort(),
  };
}

export function validateBackfillCli(args: readonly string[]): {
  help: boolean;
  apply: boolean;
  confirmDb?: string;
  limit?: number;
} {
  const { values } = parseArgs({
    args: [...args],
    options: {
      apply: { type: "boolean", default: false },
      "confirm-db": { type: "string" },
      limit: { type: "string" },
      help: { type: "boolean", default: false },
    },
  });

  if (values.help) return { help: true, apply: false };

  const apply = Boolean(values.apply);
  if (apply && !values["confirm-db"]) {
    throw new Error("--apply requires --confirm-db <host:port>/<dbname>");
  }

  let limit: number | undefined;
  if (values.limit !== undefined) {
    if (!/^[1-9]\d*$/.test(values.limit)) {
      throw new Error("--limit must be a positive integer");
    }
    const parsed = Number(values.limit);
    if (!Number.isSafeInteger(parsed)) {
      throw new Error("--limit must be a safe positive integer");
    }
    limit = parsed;
  }

  return {
    help: false,
    apply,
    confirmDb: values["confirm-db"],
    limit,
  };
}

async function main() {
  const cli = validateBackfillCli(Bun.argv.slice(2));
  if (cli.help) {
    console.log(USAGE);
    return;
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL must be exported in the environment");
  }

  let databaseUrl: URL;
  try {
    databaseUrl = new URL(connectionString);
    if (!/^postgres(?:ql)?:$/.test(databaseUrl.protocol) || !databaseUrl.hostname) {
      throw new Error();
    }
  } catch {
    throw new Error("DATABASE_URL must be a valid PostgreSQL URL with a host");
  }

  console.log(`Database host: ${databaseUrl.host}`);

  await rootDb.transaction(async (tx) => {
    const [{ name }] = await tx.execute<{ name: string }>(sql`SELECT current_database() AS name`);
    const target = `${databaseUrl.host}/${name}`;
    console.log(`Connected database: ${target}`);

    if (cli.apply && cli.confirmDb !== target) {
      throw new Error(`--confirm-db does not match the connected database (${target})`);
    }

    const [areaRows, existingLinkRows] = await Promise.all([
      tx.select({ id: practiceAreas.id, slug: practiceAreas.slug }).from(practiceAreas),
      tx
        .select({
          lawyerId: lawyerPracticeAreas.lawyerId,
          practiceAreaId: lawyerPracticeAreas.practiceAreaId,
        })
        .from(lawyerPracticeAreas),
    ]);

    const practiceIdBySlug = new Map(areaRows.map((row) => [row.slug, row.id]));
    const existingLinks = new Set(
      existingLinkRows.map((row) => `${row.lawyerId}:${row.practiceAreaId}`)
    );

    const baseQuery = tx
      .select({ id: lawyers.id, importData: lawyers.importData })
      .from(lawyers)
      .where(isNotNull(lawyers.importData));
    const lawyerRows = cli.limit ? await baseQuery.limit(cli.limit) : await baseQuery;

    const plan = planPracticeAreaBackfill(lawyerRows, practiceIdBySlug, existingLinks);

    if (plan.missingTaxonomySlugs.length > 0) {
      console.warn("Missing taxonomy slugs in DB (run sync:taxonomy first):", plan.missingTaxonomySlugs);
    }

    let inserted = 0;
    if (cli.apply && plan.linksToInsert.length > 0) {
      const BATCH_SIZE = 500;
      for (let i = 0; i < plan.linksToInsert.length; i += BATCH_SIZE) {
        const batch = plan.linksToInsert.slice(i, i + BATCH_SIZE);
        const result = await tx
          .insert(lawyerPracticeAreas)
          .values(batch)
          .onConflictDoNothing()
          .returning({ lawyerId: lawyerPracticeAreas.lawyerId });
        inserted += result.length;
      }
    }

    console.log(
      JSON.stringify(
        {
          mode: cli.apply ? "apply" : "dry-run",
          target,
          scannedLawyers: plan.scannedLawyers,
          lawyersWithNewLinks: plan.lawyersWithNewLinks,
          plannedLinks: plan.linksToInsert.length,
          insertedLinks: inserted,
          countsByLabel: plan.countsByLabel,
          countsBySlug: plan.countsBySlug,
          missingTaxonomySlugs: plan.missingTaxonomySlugs,
        },
        null,
        2
      )
    );
  });
}

if (import.meta.main) {
  try {
    await main();
  } catch (error) {
    const failure = error as Error & { code?: string; cause?: { code?: string } };
    console.error(
      failure.cause?.code || failure.code
        ? `Backfill failed (${failure.cause?.code ?? failure.code})`
        : failure.message
    );
    process.exitCode = 1;
  } finally {
    await closeDb();
  }
}
