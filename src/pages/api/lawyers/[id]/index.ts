/**
 * GET   /api/lawyers/[id]  -> public lawyer profile + user-facing practice areas.
 * PATCH /api/lawyers/[id]  -> owner-only self-service profile update.
 *
 * Handlers are built by `createLawyerRouteHandlers(deps)` so unit tests can inject
 * fakes without global `mock.module()` overrides of `@/lib/db`.
 */

import type { APIContext, APIRoute } from "astro";
import { and, eq, inArray, type SQL } from "drizzle-orm";
import { invalidate } from "@/lib/cache";
import { updateLawyerProfileSchema, type UpdateLawyerProfileInput } from "@/lib/dashboard/profile-validation";
import { db } from "@/lib/db";
import { lawyerPracticeAreas, lawyers, practiceAreas } from "@/lib/db/schema";
import { PUBLIC_LAWYER_COLUMNS, lawyerOwnerCondition } from "@/lib/db/visibility";
import { isUuid, json, jsonError, readJson } from "@/lib/http";

export type LawyerUpdateSet = Partial<
  Pick<
    typeof lawyers.$inferInsert,
    | "name"
    | "email"
    | "phone"
    | "bio"
    | "designation"
    | "firmName"
    | "address"
    | "city"
    | "state"
    | "languages"
    | "linkedin"
    | "caseAssociationOptOut"
    | "optOutRequestedAt"
  >
> & { updatedAt: Date };

/** Shown when an owner tries to rename a Bar-verified profile. */
export const VERIFIED_NAME_LOCKED_ERROR =
  "Your Bar-verified name cannot be changed here. Contact support@lawkita.com for official Bar record corrections.";

/** Owner-scoped lookup result used to authorise and shape a PATCH. */
export interface OwnedLawyerForUpdate {
  id: string;
  name: string;
  isVerified: boolean;
  caseAssociationOptOut: boolean;
}

/**
 * Public GET lookup predicate: the id AND an active profile, matching
 * `getLawyerBySlug`, so deactivated profiles 404 here too.
 */
export function publicLawyerLookupCondition(id: string): SQL {
  return and(eq(lawyers.id, id), eq(lawyers.isActive, true)) as SQL;
}

/**
 * A Bar-verified profile's name is locked to the Bar record. Returns true when
 * the payload tries to CHANGE it; an omitted or unchanged name (the schema
 * trims input, so compare against the trimmed stored value) is allowed.
 */
export function isVerifiedNameChange(owned: Pick<OwnedLawyerForUpdate, "isVerified" | "name">, name: string | undefined): boolean {
  if (!owned.isVerified || name === undefined) return false;
  return name !== owned.name && name !== owned.name.trim();
}

export interface PublicPracticeArea {
  id: string;
  name: string;
  slug: string;
}

export interface LawyerProfileTx {
  /** Update the lawyer row; implementations MUST scope by id AND lawyerOwnerCondition(userId). */
  updateOwnedLawyer(id: string, userId: string, set: LawyerUpdateSet): Promise<void>;
  /** Replace the lawyer's practice-area links with exactly `practiceAreaIds`. */
  replacePracticeAreas(lawyerId: string, practiceAreaIds: string[]): Promise<void>;
}

export interface LawyerRouteDeps {
  findPublicLawyer(id: string): Promise<Record<string, unknown> | null>;
  findUserFacingPracticeAreas(lawyerId: string): Promise<PublicPracticeArea[]>;
  lawyerExists(id: string): Promise<boolean>;
  /** Lookup scoped by id AND lawyerOwnerCondition(userId). */
  findOwnedLawyer(id: string, userId: string): Promise<OwnedLawyerForUpdate | null>;
  /** IDs among `ids` that exist and are user-facing. */
  findValidPracticeAreaIds(ids: string[]): Promise<string[]>;
  transaction<T>(work: (tx: LawyerProfileTx) => Promise<T>): Promise<T>;
  invalidateCache(...prefixes: string[]): void;
  now(): Date;
}

type RouteContext = Pick<APIContext, "params" | "request" | "locals">;

const TEXT_FIELDS = [
  "name",
  "email",
  "phone",
  "bio",
  "designation",
  "firmName",
  "address",
  "city",
  "state",
  "linkedin",
] as const;

/** Build an update set containing ONLY fields explicitly present in the parsed payload. */
export function buildLawyerUpdateSet(
  data: UpdateLawyerProfileInput,
  current: { caseAssociationOptOut: boolean },
  now: Date
): LawyerUpdateSet {
  const set: LawyerUpdateSet = { updatedAt: now };
  for (const field of TEXT_FIELDS) {
    const value = data[field];
    if (value !== undefined) (set as Record<string, unknown>)[field] = value;
  }
  if (data.languages !== undefined) set.languages = data.languages;
  if (data.caseAssociationOptOut !== undefined) {
    set.caseAssociationOptOut = data.caseAssociationOptOut;
    if (data.caseAssociationOptOut !== current.caseAssociationOptOut) {
      set.optOutRequestedAt = data.caseAssociationOptOut ? now : null;
    }
  }
  return set;
}

export function createLawyerRouteHandlers(deps: LawyerRouteDeps) {
  async function GET({ params }: Pick<APIContext, "params">): Promise<Response> {
    const id = params.id;
    if (!isUuid(id)) return jsonError("Invalid lawyer ID", 400);

    const lawyer = await deps.findPublicLawyer(id);
    if (!lawyer) return jsonError("Lawyer not found", 404);

    const practiceAreaRows = await deps.findUserFacingPracticeAreas(id);
    return json({ lawyer, practiceAreas: practiceAreaRows }, 200, {
      "Cache-Control": "public, max-age=60, s-maxage=300",
    });
  }

  async function PATCH({ params, request, locals }: RouteContext): Promise<Response> {
    const user = locals.user;
    if (!user) return jsonError("Unauthorized", 401);

    const id = params.id;
    if (!isUuid(id)) return jsonError("Invalid lawyer ID", 400);

    const body = await readJson(request);
    if (body === null) return jsonError("Invalid JSON body", 400);

    const parsed = updateLawyerProfileSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError("Invalid profile data", 400, {
        details: parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
          code: issue.code,
        })),
      });
    }
    const data = parsed.data;

    if (!(await deps.lawyerExists(id))) return jsonError("Lawyer not found", 404);

    const owned = await deps.findOwnedLawyer(id, user.id);
    if (!owned) return jsonError("You do not have permission to edit this profile", 403);

    if (isVerifiedNameChange(owned, data.name)) return jsonError(VERIFIED_NAME_LOCKED_ERROR, 400);
    // An unchanged name on a verified profile is a no-op: never rewrite the Bar-record value.
    const writable: UpdateLawyerProfileInput = owned.isVerified ? { ...data, name: undefined } : data;

    if (data.practiceAreaIds !== undefined && data.practiceAreaIds.length > 0) {
      const valid = await deps.findValidPracticeAreaIds(data.practiceAreaIds);
      const validSet = new Set(valid.map((v) => v.toLowerCase()));
      if (validSet.size !== data.practiceAreaIds.length || !data.practiceAreaIds.every((pid) => validSet.has(pid))) {
        return jsonError("One or more practice areas are invalid", 400);
      }
    }

    const now = deps.now();
    const updateSet = buildLawyerUpdateSet(writable, owned, now);

    await deps.transaction(async (tx) => {
      await tx.updateOwnedLawyer(id, user.id, updateSet);
      if (data.practiceAreaIds !== undefined) {
        await tx.replacePracticeAreas(id, data.practiceAreaIds);
      }
    });

    deps.invalidateCache("hub:", "lawyers:counts:", "ms:");
    return json({ ok: true });
  }

  return { GET, PATCH };
}

export const defaultLawyerRouteDeps: LawyerRouteDeps = {
  async findPublicLawyer(id) {
    const rows = await db.select(PUBLIC_LAWYER_COLUMNS).from(lawyers).where(publicLawyerLookupCondition(id)).limit(1);
    return rows[0] ?? null;
  },
  async findUserFacingPracticeAreas(lawyerId) {
    return db
      .select({ id: practiceAreas.id, name: practiceAreas.name, slug: practiceAreas.slug })
      .from(lawyerPracticeAreas)
      .innerJoin(practiceAreas, eq(lawyerPracticeAreas.practiceAreaId, practiceAreas.id))
      .where(and(eq(lawyerPracticeAreas.lawyerId, lawyerId), eq(practiceAreas.isUserFacing, true)));
  },
  async lawyerExists(id) {
    const rows = await db.select({ id: lawyers.id }).from(lawyers).where(eq(lawyers.id, id)).limit(1);
    return rows.length > 0;
  },
  async findOwnedLawyer(id, userId) {
    const rows = await db
      .select({
        id: lawyers.id,
        name: lawyers.name,
        isVerified: lawyers.isVerified,
        caseAssociationOptOut: lawyers.caseAssociationOptOut,
      })
      .from(lawyers)
      .where(and(eq(lawyers.id, id), lawyerOwnerCondition(userId)))
      .limit(1);
    return rows[0] ?? null;
  },
  async findValidPracticeAreaIds(ids) {
    const rows = await db
      .select({ id: practiceAreas.id })
      .from(practiceAreas)
      .where(and(inArray(practiceAreas.id, ids), eq(practiceAreas.isUserFacing, true)));
    return rows.map((r) => r.id);
  },
  async transaction(work) {
    return db.transaction(async (tx) =>
      work({
        async updateOwnedLawyer(id, userId, set) {
          await tx
            .update(lawyers)
            .set(set)
            .where(and(eq(lawyers.id, id), lawyerOwnerCondition(userId)));
        },
        async replacePracticeAreas(lawyerId, practiceAreaIds) {
          await tx.delete(lawyerPracticeAreas).where(eq(lawyerPracticeAreas.lawyerId, lawyerId));
          if (practiceAreaIds.length > 0) {
            await tx
              .insert(lawyerPracticeAreas)
              .values(practiceAreaIds.map((practiceAreaId) => ({ lawyerId, practiceAreaId })));
          }
        },
      })
    );
  },
  invalidateCache: (...prefixes) => invalidate(...prefixes),
  now: () => new Date(),
};

const handlers = createLawyerRouteHandlers(defaultLawyerRouteDeps);

export const GET: APIRoute = (context) => handlers.GET(context);
export const PATCH: APIRoute = (context) => handlers.PATCH(context);
