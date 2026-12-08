/**
 * Zero-PII analytics: every dataLayer event the site pushes is named here
 * with an allow-list of payload keys. Discovery-based: it scans src/ for
 * `{ event: "..." , ... }` literals and `track("...", { ... })` calls, so a
 * new event or key fails until it is reviewed and added below.
 */
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { TOOLS } from "@/lib/tools/registry";

const ROOT = join(import.meta.dir, "..");
const SRC = join(ROOT, "src");

/** Event name -> payload keys allowed besides `event`. None may carry personal data. */
const ALLOWED_EVENTS: Record<string, readonly string[]> = {
  contact_submitted: ["subject"],
  enquiry_submitted: ["case_type", "urgency"],
  claim_started: ["claim_method"],
  claim_completed: ["claim_flow"],
  badge_copied: ["badge_format", "badge_theme"],
  lawyer_contact_click: ["method"],
  firm_website_click: ["method"],
  calculator_submit: ["tool"],
};

const NEW_EVENTS = ["lawyer_contact_click", "firm_website_click", "calculator_submit", "claim_completed"];

/** Keys that would carry personal data or identify a person, whatever the event. */
const FORBIDDEN_KEYS = /^(name|email|phone|tel|url|href|link|destination|user_?id|lawyer_?id|firm_?id|id|slug|amount|value|price|code)$/i;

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
const sourceFiles = walk(SRC).filter((f) => /\.(ts|astro)$/.test(f) && !/\.test\.ts$/.test(f));

/** Text from `open` (a `{`) to its matching `}`, exclusive of the braces. */
function braceBody(code: string, open: number): string {
  let depth = 0;
  for (let i = open; i < code.length; i++) {
    if (code[i] === "{") depth++;
    else if (code[i] === "}" && --depth === 0) return code.slice(open + 1, i);
  }
  return "";
}

/** Top-level keys of an object literal body (`a: x, b, ...spread` -> a, b, ...spread). */
function objectKeys(body: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (const c of body) {
    if ("{[(".includes(c)) depth++;
    if ("}])".includes(c)) depth--;
    if (c === "," && depth === 0) {
      parts.push(current);
      current = "";
    } else current += c;
  }
  parts.push(current);
  return parts
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => (p.startsWith("...") ? p : p.split(":")[0].trim().replace(/^["']|["']$/g, "")));
}

interface Site {
  file: string;
  event: string;
  keys: string[];
}

function eventSites(): Site[] {
  const sites: Site[] = [];
  for (const file of sourceFiles) {
    const code = readFileSync(file, "utf8");
    for (const m of code.matchAll(/\{\s*event:\s*"([a-z_]+)"/g)) {
      const keys = objectKeys(braceBody(code, m.index ?? 0)).filter((k) => k !== "event");
      sites.push({ file: rel(file), event: m[1], keys });
    }
    for (const m of code.matchAll(/\btrack\(\s*"([a-z_]+)"\s*(?:,\s*\{)?/g)) {
      const open = m[0].endsWith("{") ? (m.index ?? 0) + m[0].length - 1 : -1;
      const keys = open === -1 ? [] : objectKeys(braceBody(code, open));
      sites.push({ file: rel(file), event: m[1], keys });
    }
  }
  return sites;
}

describe("analytics events are zero-PII and allow-listed", () => {
  const sites = eventSites();

  test("every pushed event is allow-listed and only uses allowed payload keys", () => {
    expect(sites.length).toBeGreaterThan(0);
    for (const site of sites) {
      const allowed = ALLOWED_EVENTS[site.event];
      expect({ ...site, known: Boolean(allowed) }).toEqual({ ...site, known: true });
      const bad = site.keys.filter((k) => !allowed?.includes(k));
      expect({ ...site, bad }).toEqual({ ...site, bad: [] });
      expect(site.keys.filter((k) => FORBIDDEN_KEYS.test(k))).toEqual([]);
    }
  });

  test("the allow-list itself names no personal-data keys", () => {
    for (const keys of Object.values(ALLOWED_EVENTS)) {
      expect(keys.filter((k) => FORBIDDEN_KEYS.test(k))).toEqual([]);
    }
  });

  test("lawyer_contact_click, firm_website_click, calculator_submit and claim_completed are wired", () => {
    for (const event of NEW_EVENTS) {
      expect({ event, wired: sites.some((s) => s.event === event) }).toEqual({ event, wired: true });
    }
  });

  test("raw dataLayer.push calls only appear in the reviewed places", () => {
    const pushers = sourceFiles
      .filter((f) => /dataLayer\.push\(|layer\.push\(/.test(readFileSync(f, "utf8")))
      .map(rel)
      .sort();
    expect(pushers).toEqual([
      "src/layouts/BaseLayout.astro",
      "src/lib/auth-helpers.ts",
      "src/pages/claim/[lawyerId].astro",
      "src/pages/dashboard/index.astro",
    ]);
  });

  test("the claim track() helper spreads only its typed string payload", () => {
    const claim = readFileSync(join(SRC, "pages/claim/[lawyerId].astro"), "utf8");
    expect(claim).toContain('function track(event: "claim_started" | "claim_completed", data: Record<string, string> = {})');
    expect(claim).toContain("layer.push({ event, ...data })");
    expect(claim).toMatch(/if \(status === 200\) \{\s*track\("claim_completed"/);
  });

  test("contact click methods are a fixed vocabulary, matched by the page's own allow-list", () => {
    const pages = {
      "src/pages/lawyers/[slug].astro": { event: "lawyer_contact_click", methods: ["phone", "email", "website", "linkedin"] },
      "src/pages/firms/[slug].astro": { event: "firm_website_click", methods: ["phone", "email", "website"] },
    };
    for (const [path, { event, methods }] of Object.entries(pages)) {
      const code = readFileSync(join(ROOT, path), "utf8");
      const used = [...code.matchAll(/data-contact-method="([^"]*)"/g)].map((m) => m[1]);
      expect(used.length).toBeGreaterThan(0);
      for (const method of used) expect({ path, method, ok: methods.includes(method) }).toEqual({ path, method, ok: true });
      expect(code).toContain(`pushDataLayerEvent({ event: "${event}", method })`);
      expect(code).toContain(`new Set(${JSON.stringify(methods).replace(/,/g, ", ")})`);
    }
  });

  test("calculator_submit carries only the calculator slug, from every calculator widget", () => {
    const helper = readFileSync(join(SRC, "lib/tools/analytics.ts"), "utf8");
    expect(helper).toContain('pushDataLayerEvent({ event: "calculator_submit", tool })');
    const slugs = new Set<string>();
    for (const file of walk(join(SRC, "components/tools")).filter((f) => f.endsWith("Widget.astro"))) {
      const code = readFileSync(file, "utf8");
      const calls = [...code.matchAll(/trackCalculatorSubmit\(([^)]*)\)/g)].map((m) => m[1].trim());
      expect({ file: rel(file), calls: calls.length > 0 }).toEqual({ file: rel(file), calls: true });
      for (const arg of calls) {
        // A string literal only: never a computed value that could include input.
        expect({ file: rel(file), arg, literal: /^"[a-z-]+"$/.test(arg) }).toEqual({ file: rel(file), arg, literal: true });
        slugs.add(arg.slice(1, -1));
      }
    }
    expect([...slugs].sort()).toEqual(TOOLS.map((t) => t.slug).sort());
  });
});
