/**
 * Mechanical cross-track invariants for the auth-forms, claim-flow and
 * dashboard tracks (Astro 7 lean core). Source-level checks are deliberately
 * discovery-based (they walk src/pages) so new pages/endpoints are covered
 * automatically; behavioural checks import the pure helpers directly.
 */
import { describe, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { authLinkWithCallback, DEFAULT_CALLBACK_URL, sanitizeCallbackUrl } from "@/lib/auth-helpers";
import { isEligibleForVerifiedBadge } from "@/lib/badges";
import { canonicalRedirectCacheControl, isPrivatePath } from "@/lib/seo/middleware-helpers";
import { buildEnquiryReplyEmail } from "@/lib/dashboard/enquiry-reply";
import { ENQUIRY_CASE_TYPES, enquiryCaseTypeLabel } from "@/lib/enquiries/options";
import {
  buildAdminNotificationEmail,
  buildClaimStatusEmail,
  buildClaimSubmittedEmail,
  buildClaimVerificationEmail,
  buildContactFormConfirmationEmail,
  buildContactFormNotificationEmail,
  buildEnquiryNotificationEmail,
  buildPasswordResetEmail,
  type EmailContent,
} from "@/lib/integrations/resend";
import { lockForWrite, parseClaimsCliArgs } from "../scripts/claims-cli";

const ROOT = join(import.meta.dir, "..");
const SRC = join(ROOT, "src");
const PAGES = join(SRC, "pages");

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

const rel = (file: string) => relative(ROOT, file).split(sep).join("/");
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");
/** Source with comments removed, so documentation can never satisfy a literal assertion. */
const readCode = (path: string) => stripComments(read(path));

/** Server-side code only: the frontmatter of an .astro file, or the whole .ts file. */
function serverCode(file: string): string {
  const content = readFileSync(file, "utf8");
  if (!file.endsWith(".astro")) return content;
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  return match ? match[1] : "";
}

/** .astro markup after the frontmatter fence. */
function astroTemplate(file: string): string {
  const content = readFileSync(file, "utf8");
  const match = content.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/);
  return match ? content.slice(match[0].length) : content;
}

/** Drop line and block comments so documentation never trips a source check. */
function stripComments(code: string): string {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .split("\n")
    .filter((line) => !/^\s*\/\//.test(line))
    .join("\n");
}

function pagesUnder(prefix: string): string[] {
  const dir = join(PAGES, prefix);
  return walk(dir).filter((f) => f.endsWith(".astro") && !/\.test\./.test(f));
}

/** A page whose frontmatter only redirects and that renders no markup of its own. */
function isRedirectOnlyPage(file: string): boolean {
  return /Astro\.redirect\(/.test(serverCode(file)) && astroTemplate(file).trim() === "";
}

/** Every opening tag `<Name ...>` with brace-aware scanning (`>` inside `{...}` is not the end). */
function openingTags(template: string, name: string): string[] {
  const tags: string[] = [];
  const re = new RegExp(`<${name}\\b`, "g");
  for (const m of template.matchAll(re)) {
    let depth = 0;
    let quote: string | null = null;
    for (let i = m.index ?? 0; i < template.length; i++) {
      const c = template[i];
      if (quote) {
        if (c === quote) quote = null;
      } else if (depth === 0 && (c === '"' || c === "'")) quote = c;
      else if (c === "{") depth++;
      else if (c === "}") depth--;
      else if (c === ">" && depth === 0) {
        tags.push(template.slice(m.index ?? 0, i + 1));
        break;
      }
    }
  }
  return tags;
}

/**
 * Source of a named function/method DEFINITION up to its matching brace.
 * Only definition forms match (`async name(`, `function name(`, `const name`),
 * so interface declarations like `name(...): Promise<{...}>;` are never picked;
 * a match must also reach `{` before any `;`.
 */
function bodyOf(code: string, name: string): string {
  const re = new RegExp(`(?:async\\s+(?:function\\s+)?|function\\s+|const\\s+)${name}\\b\\s*(?:<[^>]*>)?(?:\\(|:|=)`, "g");
  for (const m of code.matchAll(re)) {
    const start = m.index ?? 0;
    // For `name(`, skip the whole parameter list: destructured or typed params
    // (`({ a, b })`, `(x: { y: T })`) contain braces that are not the body.
    let from = start + m[0].length;
    if (m[0].endsWith("(")) {
      let parens = 1;
      while (from < code.length && parens > 0) {
        if (code[from] === "(") parens++;
        else if (code[from] === ")") parens--;
        from++;
      }
    }
    const open = code.indexOf("{", from);
    const semi = code.indexOf(";", from);
    if (open === -1 || (semi !== -1 && semi < open)) continue;
    let depth = 0;
    for (let i = open; i < code.length; i++) {
      if (code[i] === "{") depth++;
      else if (code[i] === "}" && --depth === 0) return code.slice(start, i + 1);
    }
  }
  return "";
}

/** Public (anonymous) mutation endpoints; anything else that mutates must authenticate. */
const PUBLIC_MUTATION_ENDPOINTS = new Set([
  "src/pages/api/auth/[...all].ts", // better-auth handles its own sessions
  "src/pages/api/contact.ts",
  "src/pages/api/lawyers/[id]/enquiry.ts",
]);

const sourceFiles = () =>
  walk(SRC).filter((f) => /\.(ts|astro)$/.test(f) && !/\.test\.ts$/.test(f));

// ---------------------------------------------------------------------------
// 1) Owner scoping & explicit projections
// ---------------------------------------------------------------------------

describe("owner scoping and explicit projections", () => {
  const DATA_FILES = () => [
    ...pagesUnder("dashboard"),
    ...pagesUnder("claim"),
    ...walk(join(PAGES, "api")).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts")),
    ...walk(join(SRC, "lib", "dashboard")).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts")),
    ...walk(join(SRC, "layouts")).filter((f) => f.endsWith(".astro")),
  ];

  test("no whole-row .select() / .returning() / SELECT * / relational queries in dashboard, claim, layout or API server code", () => {
    const offenders: string[] = [];
    for (const file of DATA_FILES()) {
      const code = stripComments(serverCode(file));
      if (/\.select\(\s*\)/.test(code)) offenders.push(`${rel(file)}: .select()`);
      if (/\.returning\(\s*\)/.test(code)) offenders.push(`${rel(file)}: .returning()`);
      if (/select\s+\*/i.test(code)) offenders.push(`${rel(file)}: SELECT *`);
      // Relational queries return whole rows unless every call lists columns; ban them here outright.
      if (/\bdb\.query\./.test(code) || /\btx\.query\./.test(code)) offenders.push(`${rel(file)}: relational query`);
    }
    expect(offenders).toEqual([]);
  });

  test("every dashboard page loads its lawyer through the owner-scoped query helper (never raw db)", () => {
    const pages = pagesUnder("dashboard");
    expect(pages.length).toBeGreaterThanOrEqual(4);
    let checked = 0;
    for (const file of pages) {
      if (isRedirectOnlyPage(file)) continue;
      checked++;
      const code = stripComments(serverCode(file));
      expect({ file: rel(file), ownerScoped: /getOwnedDashboardLawyer\(\s*user\.id\s*\)/.test(code) }).toEqual({
        file: rel(file),
        ownerScoped: true,
      });
      expect({ file: rel(file), rawDb: /from\s+["']@\/lib\/db(\/schema)?["']/.test(code) }).toEqual({
        file: rel(file),
        rawDb: false,
      });
    }
    expect(checked).toBeGreaterThanOrEqual(4);
  });

  test("dashboard query helpers scope the lawyer lookup by lawyerOwnerCondition", () => {
    const code = stripComments(readCode("src/lib/dashboard/queries.ts"));
    expect(bodyOf(code, "selectOwnedLawyerRows")).toMatch(
      /\.select\(DASHBOARD_LAWYER_COLUMNS\)[\s\S]*\.where\(lawyerOwnerCondition\(userId\)\)/
    );
    expect(bodyOf(code, "getOwnedDashboardLawyer")).toMatch(/await selectOwnedLawyerRows\(userId\);/);
    // The only `lawyers` lookup in this module is the owner-scoped one above.
    expect(code.match(/\.from\(lawyers\)/g)?.length).toBe(1);
  });

  test("every non-public mutation endpoint authenticates and scopes lawyer access by lawyerOwnerCondition", () => {
    const endpoints = walk(join(PAGES, "api")).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"));
    const mutations = endpoints.filter((f) => /export const (POST|PATCH|PUT|DELETE|ALL)\b/.test(readFileSync(f, "utf8")));
    for (const known of PUBLIC_MUTATION_ENDPOINTS) expect(mutations.map(rel)).toContain(known);
    const authenticated = mutations.filter((f) => !PUBLIC_MUTATION_ENDPOINTS.has(rel(f)));
    expect(authenticated.map(rel).sort()).toEqual(
      expect.arrayContaining([
        "src/pages/api/enquiries/[id].ts",
        "src/pages/api/lawyers/[id]/claim.ts",
        "src/pages/api/lawyers/[id]/index.ts",
      ])
    );
    for (const file of authenticated) {
      const code = stripComments(readFileSync(file, "utf8"));
      expect({ file: rel(file), owner: code.includes("lawyerOwnerCondition(") }).toEqual({ file: rel(file), owner: true });
      expect({ file: rel(file), unauthorized: /locals\.user;\s*\n\s*if \(!user\)/.test(code) }).toEqual({
        file: rel(file),
        unauthorized: true,
      });
    }
  });

  test("the owner lookups that gate each authenticated endpoint are themselves owner-scoped", () => {
    // These lookups ARE the authorisation check: losing the predicate = cross-owner access.
    const gates: Array<[string, string, RegExp]> = [
      ["src/pages/api/enquiries/[id].ts", "findOwnedLawyer", /\.where\(lawyerOwnerCondition\(userId\)\)/],
      ["src/pages/api/enquiries/[id].ts", "findEnquiry", /eq\(enquiries\.lawyerId, lawyerId\)/],
      ["src/pages/api/enquiries/[id].ts", "updateScopedEnquiry", /eq\(enquiries\.lawyerId, lawyerId\)/],
      ["src/pages/api/enquiries/[id].ts", "updateOwnedLawyerMetrics", /lawyerOwnerCondition\(userId\)/],
      ["src/pages/api/lawyers/[id]/index.ts", "findOwnedLawyer", /and\(eq\(lawyers\.id, id\), lawyerOwnerCondition\(userId\)\)/],
      ["src/pages/api/lawyers/[id]/index.ts", "updateOwnedLawyer", /and\(eq\(lawyers\.id, id\), lawyerOwnerCondition\(userId\)\)/],
      ["src/pages/api/lawyers/[id]/claim.ts", "findOwnedLawyerId", /\.where\(lawyerOwnerCondition\(userId\)\)/],
    ];
    for (const [path, fn, predicate] of gates) {
      const body = bodyOf(stripComments(read(path)), fn);
      expect({ path, fn, found: body.length > 0 }).toEqual({ path, fn, found: true });
      expect({ path, fn, scoped: predicate.test(body) }).toEqual({ path, fn, scoped: true });
    }
  });

  test("every lawyer row update anywhere is owner-scoped (or, for a claim grant, guarded by is_claimed = false)", () => {
    const files = [...sourceFiles(), ...walk(join(ROOT, "scripts")).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"))];
    const GUARDS: Record<string, RegExp> = {
      // Claim grants: the profile is unowned until this statement wins the race.
      "src/pages/api/lawyers/[id]/claim.ts": /eq\(lawyers\.isClaimed, false\)/,
      "scripts/claims-cli.ts": /eq\(lawyers\.isClaimed, false\)/,
    };
    // Batch data jobs that never act on behalf of a signed-in user.
    const SYSTEM_JOBS = /^scripts\/(import-directory|backfill-practice-areas|sync-taxonomy)/;
    const seen: string[] = [];
    for (const file of files) {
      const path = rel(file);
      const statements = stripComments(readFileSync(file, "utf8")).split(/\.update\(lawyers\)/).slice(1);
      if (statements.length === 0 || SYSTEM_JOBS.test(path)) continue;
      seen.push(path);
      const guard = GUARDS[path] ?? /lawyerOwnerCondition\(/;
      for (const statement of statements) {
        const body = statement.slice(0, statement.indexOf(";"));
        expect({ path, guarded: guard.test(body) }).toEqual({ path, guarded: true });
      }
    }
    expect(seen.sort()).toEqual(
      expect.arrayContaining([
        "scripts/claims-cli.ts",
        "src/pages/api/enquiries/[id].ts",
        "src/pages/api/lawyers/[id]/claim.ts",
        "src/pages/api/lawyers/[id]/index.ts",
      ])
    );
  });

  test("public endpoints never read the session (contact + enquiry are anonymous forms)", () => {
    for (const path of ["src/pages/api/contact.ts", "src/pages/api/lawyers/[id]/enquiry.ts"]) {
      expect(read(path)).not.toContain("locals.user");
    }
  });
});

// ---------------------------------------------------------------------------
// 2) noindex on every private page
// ---------------------------------------------------------------------------

describe("private pages are noindex", () => {
  test("AuthLayout and DashboardLayout hard-code noindex={true} on BaseLayout (no prop spreading)", () => {
    for (const path of ["src/layouts/AuthLayout.astro", "src/layouts/DashboardLayout.astro"]) {
      const template = astroTemplate(join(ROOT, path));
      const tags = openingTags(template, "BaseLayout");
      expect({ path, count: tags.length }).toEqual({ path, count: 1 });
      expect(tags[0]).toMatch(/\snoindex=\{true\}/);
      expect(tags[0]).not.toContain("{...");
      expect(serverCode(join(ROOT, path))).not.toMatch(/\bnoindex\??\s*:/); // no override prop
    }
  });

  test("BaseLayout turns noindex into a robots noindex meta tag", () => {
    expect(readCode("src/layouts/BaseLayout.astro")).toMatch(/noindex \? "noindex, follow"/);
  });

  test("every /auth, /claim and /dashboard page renders through a noindex layout", () => {
    const offenders: string[] = [];
    for (const prefix of ["auth", "claim", "dashboard"]) {
      const pages = pagesUnder(prefix);
      expect(pages.length).toBeGreaterThan(0);
      for (const file of pages) {
        if (isRedirectOnlyPage(file)) continue;
        const template = astroTemplate(file);
        const usesPrivateLayout =
          (prefix === "auth" && /<AuthLayout\b/.test(template)) ||
          (prefix === "dashboard" && /<DashboardLayout\b/.test(template));
        const baseTags = openingTags(template, "BaseLayout");
        const usesNoindexBase = baseTags.length > 0 && baseTags.every((tag) => /\snoindex=\{true\}/.test(tag));
        if (!usesPrivateLayout && !usesNoindexBase) offenders.push(rel(file));
        if (usesPrivateLayout && baseTags.length > 0) offenders.push(`${rel(file)} (mixes layouts)`);
      }
    }
    expect(offenders).toEqual([]);
  });

  test("middleware keeps /auth, /claim, /dashboard and /api private, including canonical redirects", () => {
    for (const p of ["/dashboard", "/dashboard/profile", "/claim", "/claim/x", "/auth/reset-password", "/api/contact"]) {
      expect(isPrivatePath(p)).toBe(true);
      // A www. reset link carries its token in the query: the 301 must never be edge-cached.
      expect(canonicalRedirectCacheControl(p)).toBe("private, no-store");
    }
    for (const p of ["/", "/lawyers/x", "/claimed-cases", "/authors", "/dashboards"]) {
      expect(isPrivatePath(p)).toBe(false);
      expect(canonicalRedirectCacheControl(p)).toContain("public");
    }
    const code = stripComments(readCode("src/middleware.ts"));
    expect(code).toContain('"Cache-Control": canonicalRedirectCacheControl(url.pathname)');
    expect(code).toContain("const privatePath = isPrivatePath(url.pathname);");
  });
});

// ---------------------------------------------------------------------------
// 3) Badge embed gating
// ---------------------------------------------------------------------------

describe("dashboard badge studio", () => {
  const file = join(PAGES, "dashboard", "index.astro");

  test("eligibility helper requires verified + active + good standing", () => {
    const base = { isVerified: true, isActive: true, barStatus: "active" as string | null };
    expect(isEligibleForVerifiedBadge(base)).toBe(true);
    expect(isEligibleForVerifiedBadge({ ...base, barStatus: null })).toBe(true);
    expect(isEligibleForVerifiedBadge({ ...base, isVerified: false })).toBe(false);
    expect(isEligibleForVerifiedBadge({ ...base, isActive: false })).toBe(false);
    for (const status of ["inactive", "suspended", "deceased", "struck_off"]) {
      expect(isEligibleForVerifiedBadge({ ...base, barStatus: status })).toBe(false);
    }
  });

  test("embed snippets are only built inside the isEligibleForVerifiedBadge branch", () => {
    const code = stripComments(serverCode(file));
    expect(code).toMatch(/const eligible = lawyer \? isEligibleForVerifiedBadge\(lawyer\) : false;/);
    expect(code).toMatch(/let studio:[\s\S]*?= null;/);

    const open = code.indexOf("if (lawyer && eligible) {");
    expect(open).toBeGreaterThan(-1);
    let depth = 0;
    let close = -1;
    for (let i = code.indexOf("{", open); i < code.length; i++) {
      if (code[i] === "{") depth++;
      else if (code[i] === "}" && --depth === 0) {
        close = i;
        break;
      }
    }
    expect(close).toBeGreaterThan(open);

    for (const needle of ["buildVerifiedBadgeEmbedHtml(", "studio = {", "/badges/"]) {
      let at = code.indexOf(needle);
      expect({ needle, found: at > -1 }).toEqual({ needle, found: true });
      while (at > -1) {
        expect({ needle, inside: at > open && at < close }).toEqual({ needle, inside: true });
        at = code.indexOf(needle, at + 1);
      }
    }
  });

  test("badge preview and embed markup render only in the {studio ? ...} branch", () => {
    const full = stripComments(astroTemplate(file));
    const scriptAt = full.indexOf("<script");
    const template = scriptAt > -1 ? full.slice(0, scriptAt) : full;
    const marker = "{studio ? (";
    const branch = template.indexOf(marker);
    expect(branch).toBeGreaterThan(-1);
    expect(template.indexOf(marker, branch + 1)).toBe(-1);
    // Truthy branch = from the "(" after `studio ?` to its matching ")".
    const open = branch + marker.length - 1;
    let depth = 0;
    let close = -1;
    for (let i = open; i < template.length; i++) {
      if (template[i] === "(") depth++;
      else if (template[i] === ")" && --depth === 0) {
        close = i;
        break;
      }
    }
    expect(close).toBeGreaterThan(open);
    expect(template.slice(close).startsWith(") : (")).toBe(true);
    expect(template.slice(close).indexOf("Badge locked")).toBeGreaterThan(0); // locked state lives in the else branch
    const required = new Set(["data-badge-studio", "studio."]);
    // Badge assets/markup must only ever appear inside the truthy branch (if at all).
    for (const needle of ["data-badge-studio", "studio.", "/badges/", "data-badge-preview", "data-snippet"]) {
      let at = template.indexOf(needle);
      if (required.has(needle)) expect({ needle, found: at > -1 }).toEqual({ needle, found: true });
      while (at > -1) {
        expect({ needle, gated: at > open && at < close }).toEqual({ needle, gated: true });
        at = template.indexOf(needle, at + 1);
      }
    }
  });

  test("the public badge SVG endpoint applies the same eligibility gate", () => {
    expect(readCode("src/pages/badges/[slug].svg.ts")).toMatch(/!isEligibleForVerifiedBadge\(row\)/);
  });
});

// ---------------------------------------------------------------------------
// 4) No links to removed lean-core routes
// ---------------------------------------------------------------------------

describe("removed lean-core routes", () => {
  const REMOVED = ["/dashboard/analytics", "/dashboard/subscription", "/claim-firm", "/admin"];

  test("no source file links, redirects or fetches to a removed route", () => {
    const pattern = new RegExp(
      `["'\`(=]\\s*(?:\\$\\{[^}]*\\})?(${REMOVED.map((r) => r.replace(/[/-]/g, "\\$&")).join("|")})(?=[/"'\`?#)\\s]|$)`
    );
    const offenders: string[] = [];
    for (const file of sourceFiles()) {
      const code = stripComments(readFileSync(file, "utf8"));
      code.split("\n").forEach((line, i) => {
        if (pattern.test(line)) offenders.push(`${rel(file)}:${i + 1}: ${line.trim()}`);
      });
    }
    expect(offenders).toEqual([]);
  });

  test("no page exists for a removed route", () => {
    for (const route of REMOVED) {
      const base = join(PAGES, ...route.slice(1).split("/"));
      for (const candidate of [base, `${base}.astro`, `${base}.ts`, join(base, "index.astro")]) {
        expect({ candidate: rel(candidate), exists: existsSync(candidate) }).toEqual({ candidate: rel(candidate), exists: false });
      }
    }
  });

  test("no transactional email links to a removed route", () => {
    const all: EmailContent[] = [
      buildPasswordResetEmail("https://lawkita.com/api/auth/reset-password/x"),
      buildClaimVerificationEmail({ lawyerName: "A", verificationCode: "ABC123", claimId: "c" }),
      buildClaimSubmittedEmail({ lawyerName: "A", userEmail: "a@x.my", userName: "A", claimId: "c", verificationMethod: "email" }),
      buildClaimStatusEmail({ lawyerName: "A", userEmail: "a@x.my", userName: "A", status: "verified" }),
      buildClaimStatusEmail({ lawyerName: "A", userEmail: "a@x.my", userName: "A", status: "rejected", reason: "r" }),
      buildAdminNotificationEmail({ type: "claim", entityId: "c", summary: "s" }),
      buildAdminNotificationEmail({ type: "report", entityId: "c", summary: "s" }),
      buildContactFormNotificationEmail({ name: "A", email: "a@x.my", subject: "s", message: "m" }),
      buildContactFormConfirmationEmail({ name: "A", email: "a@x.my", subject: "s", message: "m" }),
      buildEnquiryNotificationEmail({
        lawyerName: "A",
        senderName: "B",
        senderEmail: "b@x.my",
        caseType: "Family law",
        urgency: "low",
        description: "d",
        enquiryId: "e",
      }),
    ];
    for (const { html, text } of all) {
      for (const route of REMOVED) {
        expect(html).not.toContain(`${route}"`);
        expect(html).not.toContain(`${route}/`);
        expect(text).not.toContain(`lawkita.com${route}`);
      }
    }
  });
});

// ---------------------------------------------------------------------------
// 5) No test files routed by Astro
// ---------------------------------------------------------------------------

describe("Astro route hygiene", () => {
  test("zero *.test.* / *.spec.* files exist under src/pages/ (Astro would emit them as routes)", () => {
    const offenders = walk(PAGES)
      .filter((f) => /\.(test|spec)\./.test(f))
      .map(rel);
    expect(offenders).toEqual([]);
  });

  test("auth, claim, dashboard, contact and enquiry API routes coexist with the expected methods", () => {
    const expected: Record<string, string[]> = {
      "src/pages/api/auth/[...all].ts": ["ALL"],
      "src/pages/api/contact.ts": ["POST"],
      "src/pages/api/enquiries/[id].ts": ["GET", "PATCH"],
      "src/pages/api/lawyers/[id]/index.ts": ["GET", "PATCH"],
      "src/pages/api/lawyers/[id]/claim.ts": ["GET", "POST", "PATCH"],
      "src/pages/api/lawyers/[id]/enquiry.ts": ["POST"],
    };
    for (const [path, methods] of Object.entries(expected)) {
      const exported = [...read(path).matchAll(/export const (GET|POST|PATCH|PUT|DELETE|ALL)\b/g)].map((m) => m[1]).sort();
      expect({ path, exported }).toEqual({ path, exported: [...methods].sort() });
    }
  });

  test("client islands call routes that exist with a matching method", () => {
    const calls: Array<[string, RegExp]> = [
      ["src/components/forms/ContactForm.astro", /postJson\("\/api\/contact"/],
      ["src/components/forms/EnquiryForm.astro", /postJson\(`\/api\/lawyers\/\$\{encodeURIComponent\(lawyerId\)\}\/enquiry`/],
      ["src/pages/dashboard/enquiries.astro", /fetch\(`\/api\/enquiries\/\$\{encodeURIComponent\(id\)\}`, \{\s*method: "PATCH"/],
      ["src/pages/dashboard/profile.astro", /fetch\(`\/api\/lawyers\/\$\{encodeURIComponent\(lawyerId\)\}`, \{\s*method: "PATCH"/],
      [
        "src/pages/dashboard/settings/case-associations.astro",
        /fetch\(`\/api\/lawyers\/\$\{encodeURIComponent\(lawyerId\)\}`, \{\s*method: "PATCH"/,
      ],
      ["src/pages/claim/[lawyerId].astro", /const endpoint = `\/api\/lawyers\/\$\{lawyerId\}\/claim`/],
      ["src/layouts/DashboardLayout.astro", /fetch\("\/api\/auth\/sign-out", \{\s*method: "POST"/],
    ];
    for (const [path, pattern] of calls) {
      expect({ path, wired: pattern.test(read(path)) }).toEqual({ path, wired: true });
    }
    // Claim island uses POST (submit/resend) and PATCH (redeem), both exported by claim.ts.
    expect(readCode("src/pages/claim/[lawyerId].astro")).toMatch(/call\(method: "POST" \| "PATCH"/);
  });

  test("claim success redirect lands on the dashboard flag the overview reads", () => {
    expect(readCode("src/pages/api/lawyers/[id]/claim.ts")).toContain('redirectTo: "/dashboard?claimed=1"');
    expect(readCode("src/pages/claim/[lawyerId].astro")).toContain('"/dashboard?claimed=1"');
    expect(readCode("src/pages/dashboard/index.astro")).toContain('searchParams.get("claimed") === "1"');
  });

  test("header, footer, /claim and /contact link to the live auth/claim/dashboard/contact routes", () => {
    const header = readCode("src/components/Header.astro");
    expect(header).toContain('href="/dashboard"');
    expect(header).toContain('href="/claim"');
    const footer = readCode("src/components/Footer.astro");
    expect(footer).toContain('href: "/claim"');
    expect(footer).toContain('href: "/contact"');
    expect(footer).toContain('href: "/auth/signin"');
    expect(readCode("src/pages/claim/index.astro")).toContain('href="/auth/signin"');
    expect(readCode("src/pages/contact.astro")).toMatch(/<ContactForm\s*\/>/);
    expect(readCode("src/pages/lawyers/[slug].astro")).toContain("href={`/claim/${lawyer.id}`}");
  });

  test("footer links the statutes, every calculator and the newer hubs, and every footer link has a route", () => {
    const footer = readCode("src/components/Footer.astro");
    for (const href of [
      "/statutes",
      "/tools/stamp-duty-calculator",
      "/tools/legal-fees-calculator",
      "/tools/tenancy-stamp-duty-calculator",
      "/tools/employment-act-calculator",
      "/tools/estate-distribution-calculator",
      "/tools/lad-calculator",
      "/tools/rpgt-calculator",
      "/firms/bank-panel",
      "/lawyers/language",
      "/firms/ranked",
    ]) {
      expect({ href, linked: footer.includes(`href: "${href}"`) }).toEqual({ href, linked: true });
    }
    const hrefs = [...footer.matchAll(/href: "(\/[^"]*)"/g)].map((m) => m[1]);
    expect(hrefs.length).toBeGreaterThan(20);
    for (const href of hrefs) {
      const base = join(PAGES, href === "/" ? "index" : href.slice(1));
      const exists = [`${base}.astro`, `${base}.ts`, join(base, "index.astro"), join(base, "index.ts")].some((p) =>
        existsSync(p),
      );
      expect({ href, exists }).toEqual({ href, exists: true });
    }
  });
});

// ---------------------------------------------------------------------------
// Safe callbackUrl handling across /auth, /claim and /dashboard
// ---------------------------------------------------------------------------

describe("callbackUrl handling", () => {
  test("no hand-built callbackUrl query strings outside auth-helpers", () => {
    const offenders = sourceFiles()
      .filter((f) => !f.endsWith(join("lib", "auth-helpers.ts")))
      .filter((f) => /callbackUrl=/.test(stripComments(readFileSync(f, "utf8"))))
      .map(rel);
    expect(offenders).toEqual([]);
  });

  test("every redirect/link into /auth from dashboard, claim and layouts goes through authLinkWithCallback", () => {
    const files = [...pagesUnder("dashboard"), ...pagesUnder("claim"), join(SRC, "layouts", "DashboardLayout.astro")];
    for (const file of files) {
      // Markup links to auth pages only through helper-built variables; the one
      // allowed literal is a bare "/auth/signin" (default /dashboard callback).
      const markup = stripComments(astroTemplate(file));
      const rawAuthHref = [...markup.matchAll(/href=["'{`]*(\/auth\/[^"'`}\s]*)/g)].some((m) => m[1] !== "/auth/signin");
      expect({ file: rel(file), rawAuthHref }).toEqual({
        file: rel(file),
        rawAuthHref: false,
      });
      const code = stripComments(serverCode(file));
      for (const m of code.matchAll(/["'`]\/auth\/(signin|signup)[^"'`]*["'`]/g)) {
        const before = code.slice(Math.max(0, (m.index ?? 0) - 30), m.index);
        expect({ file: rel(file), literal: m[0], helper: /authLinkWithCallback\(\s*$/.test(before) }).toEqual({
          file: rel(file),
          literal: m[0],
          helper: true,
        });
      }
    }
    for (const path of [
      "src/pages/dashboard/index.astro",
      "src/pages/dashboard/profile.astro",
      "src/pages/dashboard/enquiries.astro",
      "src/pages/dashboard/settings/case-associations.astro",
    ]) {
      expect(read(path)).toContain('return Astro.redirect(authLinkWithCallback("/auth/signin", Astro.url.pathname), 302);');
    }
    expect(readCode("src/layouts/DashboardLayout.astro")).toContain('authLinkWithCallback("/auth/signin", Astro.url.pathname)');
    const claimPage = readCode("src/pages/claim/[lawyerId].astro");
    expect(claimPage).toContain('authLinkWithCallback("/auth/signin", claimPath)');
    expect(claimPage).toContain('authLinkWithCallback("/auth/signup", claimPath)');
  });

  test("auth pages sanitise callbackUrl server-side and client-side before redirecting", () => {
    for (const page of ["signin", "signup", "forgot-password", "reset-password"]) {
      const path = `src/pages/auth/${page}.astro`;
      const code = serverCode(join(ROOT, path));
      expect(code).toMatch(/sanitizeCallbackUrl\((Astro\.url\.searchParams|params|rawCallback)/);
      expect(code).toContain("if (Astro.locals.user) return Astro.redirect(callbackUrl);");
      expect(code).not.toMatch(/Astro\.redirect\(\s*(Astro\.url\.searchParams|rawCallback|params\.get)/);
    }
    for (const page of ["signin", "signup"]) {
      const content = readCode(`src/pages/auth/${page}.astro`);
      expect(content).toContain("const callbackUrl = sanitizeCallbackUrl(form.dataset.callbackUrl);");
      for (const m of content.matchAll(/window\.location\.assign\(([^)]*)\)/g)) expect(m[1]).toBe("callbackUrl");
    }
  });

  test("sanitizeCallbackUrl rejects open-redirect vectors and auth loops", () => {
    for (const bad of [
      "https://evil.example",
      "//evil.example",
      "/\\evil.example",
      "\\\\evil.example",
      "/%2F%2Fevil.example",
      "/%5Cevil.example",
      "javascript:alert(1)",
      "/dashboard\r\nSet-Cookie: x=1",
      "/auth/signin",
      "/%61uth/signin",
      "/./auth/signup",
      // Dot segments that normalise into protocol-relative URLs.
      "/.//evil.example",
      "/a/..//evil.example",
      "/%2e//evil.example",
      "",
      null,
      undefined,
    ]) {
      expect(sanitizeCallbackUrl(bad)).toBe(DEFAULT_CALLBACK_URL);
    }
    expect(sanitizeCallbackUrl("/dashboard/enquiries?status=pending")).toBe("/dashboard/enquiries?status=pending");
  });

  test("claim and dashboard callbacks round-trip through authLinkWithCallback", () => {
    const claimPath = "/claim/11111111-1111-4111-8111-111111111111";
    for (const target of [claimPath, "/dashboard/profile", "/dashboard/settings/case-associations"]) {
      const link = authLinkWithCallback("/auth/signin", target);
      const parsed = new URL(link, "https://lawkita.com");
      expect(parsed.pathname).toBe("/auth/signin");
      expect(sanitizeCallbackUrl(parsed.searchParams.get("callbackUrl"))).toBe(target);
    }
    expect(authLinkWithCallback("/auth/signin", "/dashboard")).toBe("/auth/signin");
    expect(authLinkWithCallback("/auth/signin", "https://evil.example")).toBe("/auth/signin");
  });
});

// ---------------------------------------------------------------------------
// 6) Claims CLI safety and package wiring
// ---------------------------------------------------------------------------

describe("claims CLI", () => {
  const CLAIM_ID = "11111111-1111-4111-8111-111111111111";
  const TARGET = "localhost:5432/lawkita";

  test("approve and reject refuse to run without --confirm-db (unless --dry-run)", () => {
    expect(() => parseClaimsCliArgs(["approve", CLAIM_ID])).toThrow(/--confirm-db/);
    expect(() => parseClaimsCliArgs(["reject", CLAIM_ID, "--reason", "No match"])).toThrow(/--confirm-db/);
    expect(() => parseClaimsCliArgs(["approve", CLAIM_ID, "--confirm-db", ""])).toThrow(/--confirm-db/);

    expect(parseClaimsCliArgs(["approve", CLAIM_ID, "--confirm-db", TARGET])).toMatchObject({
      command: "approve",
      confirmDb: TARGET,
      dryRun: false,
    });
    expect(parseClaimsCliArgs(["reject", CLAIM_ID, "--reason", "No match", "--confirm-db", TARGET])).toMatchObject({
      command: "reject",
      confirmDb: TARGET,
      dryRun: false,
    });
    expect(parseClaimsCliArgs(["approve", CLAIM_ID, "--dry-run"])).toMatchObject({ dryRun: true, confirmDb: null });
    expect(parseClaimsCliArgs(["list"])).toMatchObject({ command: "list" });
  });

  test("the write path re-checks --confirm-db inside the transaction (defence in depth)", () => {
    const code = readCode("scripts/claims-cli.ts");
    expect(code).toContain('if (!dryRun && confirmDb === null) throw new ReviewError("Refusing to write without --confirm-db");');
    expect(code).toContain('else if (!cmd.dryRun) throw new Error("Refusing to write without --confirm-db");');
    expect(code).toMatch(/SET TRANSACTION READ ONLY/);
  });

  test("--dry-run never takes row locks (PostgreSQL rejects FOR SHARE/UPDATE in READ ONLY transactions)", () => {
    const calls: string[] = [];
    const query = {
      for(strength: "update") {
        calls.push(strength);
        return query;
      },
    };
    expect(lockForWrite(query, true)).toBe(query);
    expect(calls).toEqual([]);
    expect(lockForWrite(query, false)).toBe(query);
    expect(calls).toEqual(["update"]);

    const code = readCode("scripts/claims-cli.ts");
    expect(code).not.toMatch(/"share"/);
    // The only `.for(` call is inside lockForWrite; every locked read goes through it.
    expect(code.match(/\.for\(/g)?.length).toBe(1);
    expect(bodyOf(code, "lockForWrite")).toContain('query.for("update")');
    expect(code.match(/await lockForWrite\(/g)?.length).toBe(3);
  });

  test("package.json claim:* scripts exist and point at scripts/claims-cli.ts without a .env fallback", () => {
    const pkg = JSON.parse(read("package.json")) as { scripts: Record<string, string> };
    for (const sub of ["list", "approve", "reject"]) {
      expect(pkg.scripts[`claim:${sub}`]).toBe(`bun --no-env-file run scripts/claims-cli.ts ${sub}`);
    }
    expect(existsSync(join(ROOT, "scripts", "claims-cli.ts"))).toBe(true);
  });

  test("every CLI command printed in the admin claim email is accepted by the CLI parser", () => {
    const pkg = JSON.parse(read("package.json")) as { scripts: Record<string, string> };
    const { text } = buildAdminNotificationEmail({ type: "claim", entityId: CLAIM_ID, summary: "New claim" });
    const commands = text.split("\n").filter((line) => line.startsWith("bun run claim:"));
    expect(commands.length).toBeGreaterThanOrEqual(4);

    const tokenize = (line: string) => [...line.matchAll(/"([^"]*)"|(\S+)/g)].map((m) => m[1] ?? m[2]);
    for (const line of commands) {
      const [, , script, ...args] = tokenize(line.replace("<host:port>/<dbname>", TARGET));
      const scriptArgs = tokenize(pkg.scripts[script] ?? "").slice(4); // after "bun --no-env-file run scripts/claims-cli.ts"
      expect({ line, known: script in pkg.scripts }).toEqual({ line, known: true });
      expect(() => parseClaimsCliArgs([...scriptArgs, ...args])).not.toThrow();
    }
  });
});

// ---------------------------------------------------------------------------
// 7) Enquiry form gating
// ---------------------------------------------------------------------------

describe("enquiry form gating", () => {
  test("lawyers/[slug] renders <EnquiryForm> only when lawyer.isClaimed", () => {
    const template = stripComments(astroTemplate(join(PAGES, "lawyers", "[slug].astro")));
    const uses = template.match(/<EnquiryForm\b/g) ?? [];
    expect(uses.length).toBeGreaterThan(0);
    const gated = template.match(/\{\s*[^{}]*(?<!!)\blawyer\.isClaimed\s*&&\s*\(\s*(?:<section\b[^>{}]*>\s*)?<EnquiryForm\b/g) ?? [];
    expect(gated.length).toBe(uses.length);
  });

  test("the enquiry API rejects unclaimed lawyers too (server-side backstop)", () => {
    const code = readCode("src/pages/api/lawyers/[id]/enquiry.ts");
    expect(code).toMatch(/if \(!lawyer\.isClaimed\) \{/);
  });
});

// ---------------------------------------------------------------------------
// Email wiring: zero double-escaping, labels instead of slugs
// ---------------------------------------------------------------------------

describe("email wiring", () => {
  const AMP = "Tan & Lee <Partners>";

  test("templates escape exactly once (no &amp;amp; / &amp;lt;)", () => {
    const outputs = [
      buildClaimSubmittedEmail({
        lawyerName: AMP,
        userEmail: "a@x.my",
        userName: AMP,
        claimId: "c",
        verificationMethod: "bar_lookup",
        selfServiceCodeSent: true,
        lawyerId: "11111111-1111-4111-8111-111111111111",
      }).html,
      buildAdminNotificationEmail({ type: "claim", entityId: "c", summary: AMP }).html,
      buildEnquiryNotificationEmail({
        lawyerName: AMP,
        senderName: AMP,
        senderEmail: "b@x.my",
        caseType: "Wills, probate & estates",
        urgency: "low",
        description: AMP,
        enquiryId: "e",
      }).html,
      buildEnquiryReplyEmail({
        toEmail: "b@x.my",
        toName: AMP,
        lawyerName: AMP,
        lawyerSlug: "tan-lee",
        caseType: "Wills, probate & estates",
        replyText: AMP,
      }).html,
    ];
    for (const html of outputs) {
      expect(html).toContain("Tan &amp; Lee &lt;Partners&gt;");
      expect(html).not.toMatch(/&amp;(amp|lt|gt|quot|#39);/);
    }
  });

  test("enquiry case types reach the dashboard and the reply email as labels, not slugs", () => {
    for (const { value, label } of ENQUIRY_CASE_TYPES) expect(enquiryCaseTypeLabel(value)).toBe(label);
    expect(enquiryCaseTypeLabel("Legacy free text")).toBe("Legacy free text");
    expect(enquiryCaseTypeLabel(null)).toBeNull();
    expect(readCode("src/pages/api/enquiries/[id].ts")).toContain("caseType: enquiryCaseTypeLabel(enquiry.caseType)");
    expect(readCode("src/pages/dashboard/enquiries.astro")).toContain("enquiryCaseTypeLabel(e.caseType)");
    expect(readCode("src/components/forms/EnquiryForm.astro")).toContain('from "@/lib/enquiries/options"');
  });

  test("the claim-submitted email reflects the delivery outcome the API knows", () => {
    const code = stripComments(readCode("src/pages/api/lawyers/[id]/claim.ts"));
    const postStart = code.indexOf("export const POST");
    const patchStart = code.indexOf("export const PATCH");
    expect(postStart).toBeGreaterThan(-1);
    expect(patchStart).toBeGreaterThan(postStart);
    const post = code.slice(postStart, patchStart);
    // Exactly one receipt call site (no double send), sent AFTER the token write decided the outcome.
    expect(code.match(/sendClaimSubmittedNotification\(\{/g)?.length).toBe(1);
    const persisted = post.indexOf("verificationSent = rows.length > 0;");
    const receipt = post.indexOf("sendClaimSubmittedNotification({");
    expect(persisted).toBeGreaterThan(-1);
    expect(receipt).toBeGreaterThan(persisted);
    expect(post).toContain("selfServiceCodeSent: receiptCodeSent,");
    expect(post).toMatch(/receiptCodeSent = verificationSent;/);
    // A committed claim never turns into a 500 because the token write failed...
    expect(post).toMatch(
      /catch \(error\) \{\s*console\.error\("Error storing claim verification token:", error\);\s*receiptCodeSent = undefined;\s*\}/
    );
    // ...and a claim decided concurrently gets no stale "pending" receipt or admin notice.
    expect(post).toContain("claimLeftPending = rows.length === 0;");
    expect(post).toContain("if (user.email && !claimLeftPending) {");
    expect(post).toContain("if (!claimLeftPending) {\n      try {\n        await sendAdminNotification({");
  });

});

// ---------------------------------------------------------------------------
// Bar-verified name lock & claim eligibility (cross-track: dashboard <-> API <-> claim)
// ---------------------------------------------------------------------------

describe("Bar-verified name lock", () => {
  test("PATCH rejects verified renames before any write, from an owner lookup that projects name + isVerified", () => {
    const code = readCode("src/pages/api/lawyers/[id]/index.ts");
    const owned = bodyOf(code, "findOwnedLawyer");
    expect(owned).toContain("name: lawyers.name");
    expect(owned).toContain("isVerified: lawyers.isVerified");
    expect(owned).toMatch(/lawyerOwnerCondition\(userId\)/);

    const handler = bodyOf(code, "PATCH");
    const guard = handler.indexOf("if (isVerifiedNameChange(owned, data.name)) return jsonError(VERIFIED_NAME_LOCKED_ERROR, 400);");
    expect(guard).toBeGreaterThan(handler.indexOf("const owned = await deps.findOwnedLawyer(id, user.id);"));
    expect(guard).toBeLessThan(handler.indexOf("deps.transaction("));
    // The update set is built from the name-stripped payload for verified profiles.
    expect(handler).toContain("buildLawyerUpdateSet(writable, owned, now)");
  });

  test("dashboard profile form renders the verified name read-only with a Bar-record note and never sends it", () => {
    const file = join(PAGES, "dashboard", "profile.astro");
    expect(stripComments(serverCode(file))).toContain("const nameLocked = lawyer?.isVerified === true;");
    const template = astroTemplate(file);
    const [nameInput] = openingTags(template, "input").filter((tag) => /\sid="name"/.test(tag));
    expect(nameInput).toBeDefined();
    expect(nameInput).toContain("readonly={nameLocked}");
    expect(nameInput).toContain("required={!nameLocked}");
    expect(nameInput).toContain("value={lawyer.name}"); // raw stored value, so an unchanged save is a no-op
    expect(template).toContain("Locked to Bar record");
    expect(template).toMatch(/\{nameLocked && \([\s\S]*?href="\/contact"[\s\S]*?\)\}/);
    // Client payload skips read-only fields and only requires a name when it is editable.
    expect(template).toContain('if (form.querySelector<HTMLInputElement>(`[name="${field}"]`)?.readOnly) continue;');
    expect(template).toContain('if ("name" in current && !String(current.name).trim()) {');
  });
});

describe("claim eligibility", () => {
  test("claim API and /claim/[lawyerId] reject non-listable profiles with the shared listable rule", () => {
    const api = readCode("src/pages/api/lawyers/[id]/claim.ts");
    expect(bodyOf(api, "checkClaimEligibility")).toContain("isListableLawyer(lawyer)");
    expect(api.match(/const ineligible = checkClaimEligibility\(lawyer\);/g)?.length).toBe(2); // POST + PATCH
    const page = readCode("src/pages/claim/[lawyerId].astro");
    expect(page).toContain("} else if (!isListableLawyer(lawyer)) {");
    expect(page).toContain('state = "ineligible";');
  });
});
