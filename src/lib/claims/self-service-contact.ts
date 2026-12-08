import { and, ne, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { lawyers } from "@/lib/db/schema";
import {
  canonicalDestination,
  getSelfServiceCandidates,
  isSelfServiceWithoutBarNumberEnabled,
  type SelfServiceCandidate,
} from "./self-service-eligibility";

// Same canonical form as canonicalEmail(), in SQL.
const canonicalEmailSql = sql<string>`NULLIF(lower(regexp_replace(${lawyers.email}, '[ \\t\\n\\r\\f\\v]', '', 'g')), '')`;

/**
 * True when the candidate email (canonicalised) also appears on ANY other
 * lawyer row, active or not. Shared firm inboxes therefore never qualify.
 */
async function isEmailOnAnotherLawyer(lawyerId: string, candidate: SelfServiceCandidate): Promise<boolean> {
  const canonical = canonicalDestination(candidate);
  // A contact with no deliverable canonical form cannot prove anything.
  if (!canonical) return true;
  const rows = await db
    .select({ id: lawyers.id })
    .from(lawyers)
    .where(and(ne(lawyers.id, lawyerId), sql`${canonicalEmailSql} = ${canonical}`))
    .limit(1);
  return rows.length > 0;
}

/**
 * The single gate for self-service claiming, used when a code is issued,
 * re-issued or resumed (POST) AND when ownership is granted (PATCH).
 *
 * Returns the on-record email a code may go to, or null for admin review.
 * An email that also appears on another lawyer's record proves nothing about
 * which lawyer holds it, so it never qualifies.
 */
export async function resolveSelfServiceContact(
  lawyer: {
    id: string;
    barMembershipNumber: string | null;
    email: string | null;
  },
  barMembershipNumberToCheck: string | null | undefined
): Promise<SelfServiceCandidate | null> {
  const candidates = getSelfServiceCandidates({
    storedBarMembershipNumber: lawyer.barMembershipNumber,
    submittedBarMembershipNumber: barMembershipNumberToCheck,
    email: lawyer.email,
    allowWithoutStoredNumber: isSelfServiceWithoutBarNumberEnabled(),
  });
  for (const candidate of candidates) {
    if (!(await isEmailOnAnotherLawyer(lawyer.id, candidate))) {
      return candidate;
    }
  }
  return null;
}
