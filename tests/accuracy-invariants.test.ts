import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = join(import.meta.dir, "..");

function walk(dir: string, exts: string[]): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full, exts));
    else if (exts.some((ext) => full.endsWith(ext))) out.push(full);
  }
  return out;
}

describe("accuracy invariants", () => {
  test("no template can render stored rating or review-count fields", () => {
    // The columns still exist in the database but hold unverified legacy
    // values. Nothing a visitor sees may be built from them.
    const offenders = walk(join(ROOT, "src"), [".astro"])
      .filter((file) => /averageRating|reviewCount|average_rating|review_count/.test(readFileSync(file, "utf8")))
      .map((file) => relative(ROOT, file));
    expect(offenders).toEqual([]);
  });

  test("hub pages whose facts can go stale show the data date note", () => {
    for (const file of [
      "src/components/hubs/BankPanelHubPage.astro",
      "src/components/hubs/LanguageHubPage.astro",
      "src/pages/firms/ranked.astro",
    ]) {
      expect(readFileSync(join(ROOT, file), "utf8"), file).toContain("<DataAsOfNote");
    }
  });

  test("copy that describes listed lawyers never calls them all Bar-registered", () => {
    // The directory also lists Sabah and Sarawak advocates and Peguam Syarie.
    // Allowed: general advice to "consult a Malaysian Bar-registered advocate and solicitor".
    const allowed = new Set(["src/components/tools/ToolShell.astro", "src/pages/guides/[slug].astro"]);
    const offenders = [...walk(join(ROOT, "src"), [".astro"]), ...walk(join(ROOT, "src", "lib"), [".ts"])]
      .filter((file) => !file.endsWith(".test.ts"))
      .filter((file) => /Bar[- ]registered/i.test(readFileSync(file, "utf8")))
      .map((file) => relative(ROOT, file))
      .filter((file) => !allowed.has(file));
    expect(offenders).toEqual([]);
  });

  test("the lawyer profile never hard-codes Malaysian Bar membership", () => {
    const helpers = readFileSync(join(ROOT, "src/lib/directory/helpers.ts"), "utf8");
    // memberOf and the Bar admission credential must sit behind the membership flag.
    expect(helpers).toContain("memberOf: isMember");
    expect(helpers).toContain("if (isMember && (lawyer.barMembershipNumber || lawyer.barAdmissionDate))");
    const page = readFileSync(join(ROOT, "src/pages/lawyers/[slug].astro"), "utf8");
    expect(page).not.toContain('|| "Advocate & Solicitor"');
  });
});
