/**
 * Web app manifest and touch icons: the manifest parses, every icon it lists
 * exists with the declared pixel size, and BaseLayout links both.
 */
import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { buildRobotsTxt } from "@/lib/seo/discovery";

const ROOT = join(import.meta.dir, "..");
const PUBLIC = join(ROOT, "public");

/** Width and height from a PNG's IHDR chunk. */
function pngSize(path: string): { width: number; height: number } {
  const bytes = readFileSync(path);
  expect(bytes.subarray(1, 4).toString("ascii")).toBe("PNG");
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

describe("web manifest and touch icons", () => {
  const manifest = JSON.parse(readFileSync(join(PUBLIC, "site.webmanifest"), "utf8")) as {
    name: string;
    short_name: string;
    start_url: string;
    display: string;
    theme_color: string;
    background_color: string;
    icons: { src: string; sizes: string; type: string }[];
  };

  test("manifest carries the brand, start URL and colours", () => {
    expect(manifest.name).toBe("LawKita");
    expect(manifest.short_name).toBe("LawKita");
    expect(manifest.start_url).toBe("/");
    expect(["browser", "minimal-ui"]).toContain(manifest.display);
    expect(manifest.theme_color).toMatch(/^#[0-9a-f]{6}$/);
    expect(manifest.background_color).toMatch(/^#[0-9a-f]{6}$/);
  });

  test("every manifest icon exists and PNG icons have the declared size", () => {
    expect(manifest.icons.some((icon) => icon.sizes === "192x192")).toBe(true);
    expect(manifest.icons.some((icon) => icon.sizes === "512x512")).toBe(true);
    for (const icon of manifest.icons) {
      const file = join(PUBLIC, icon.src.replace(/^\//, ""));
      expect({ src: icon.src, exists: existsSync(file) }).toEqual({ src: icon.src, exists: true });
      if (icon.type === "image/png") {
        const [w, h] = icon.sizes.split("x").map(Number);
        expect({ src: icon.src, ...pngSize(file) }).toEqual({ src: icon.src, width: w, height: h });
      }
    }
  });

  test("apple-touch-icon is a 180x180 PNG", () => {
    expect(pngSize(join(PUBLIC, "apple-touch-icon.png"))).toEqual({ width: 180, height: 180 });
  });

  test("BaseLayout links the manifest and the touch icon", () => {
    const layout = readFileSync(join(ROOT, "src/layouts/BaseLayout.astro"), "utf8");
    expect(layout).toContain('<link rel="manifest" href="/site.webmanifest" />');
    expect(layout).toMatch(/<link rel="apple-touch-icon" href="\/apple-touch-icon\.png"/);
  });

  test("robots.txt does not block the manifest or icons", () => {
    const disallows = buildRobotsTxt()
      .split("\n")
      .filter((line) => line.startsWith("Disallow:"))
      .map((line) => line.slice("Disallow:".length).trim());
    for (const path of ["/site.webmanifest", "/apple-touch-icon.png", "/icon-192.png", "/icon-512.png"]) {
      const blocked = disallows.some((rule) => rule !== "" && !rule.includes("*") && path.startsWith(rule));
      expect({ path, blocked }).toEqual({ path, blocked: false });
    }
  });
});
