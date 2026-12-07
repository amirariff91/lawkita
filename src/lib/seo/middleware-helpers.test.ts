import { describe, expect, test } from "bun:test";
import { extractHostname, isEmbedPath, resolveCanonicalRedirect } from "./middleware-helpers";

describe("resolveCanonicalRedirect", () => {
  test("redirects www.lawkita.com to https://lawkita.com preserving path and query", () => {
    expect(
      resolveCanonicalRedirect(new URL("https://www.lawkita.com/lawyers/tan-wei-ming?page=2"))
    ).toBe("https://lawkita.com/lawyers/tan-wei-ming?page=2");

    expect(
      resolveCanonicalRedirect(
        new URL("http://localhost:3000/firms/skrine?ref=1"),
        "www.lawkita.com"
      )
    ).toBe("https://lawkita.com/firms/skrine?ref=1");

    expect(
      resolveCanonicalRedirect(
        new URL("http://localhost:3000/tools"),
        "localhost:3000",
        "www.lawkita.com, proxy.internal"
      )
    ).toBe("https://lawkita.com/tools");
  });

  test("redirects /insights to /reports/malaysian-bar-2026 in a single hop", () => {
    expect(resolveCanonicalRedirect(new URL("https://lawkita.com/insights"))).toBe(
      "/reports/malaysian-bar-2026"
    );
    expect(resolveCanonicalRedirect(new URL("https://lawkita.com/insights/"))).toBe(
      "/reports/malaysian-bar-2026"
    );
    expect(resolveCanonicalRedirect(new URL("https://www.lawkita.com/insights"))).toBe(
      "https://lawkita.com/reports/malaysian-bar-2026"
    );
  });

  test("redirects /lawyers/[slug]/review to /lawyers/[slug] in a single hop", () => {
    expect(resolveCanonicalRedirect(new URL("https://lawkita.com/lawyers/tan-wei-ming/review"))).toBe(
      "/lawyers/tan-wei-ming"
    );
    expect(resolveCanonicalRedirect(new URL("https://lawkita.com/lawyers/tan-wei-ming/review/"))).toBe(
      "/lawyers/tan-wei-ming"
    );
    expect(resolveCanonicalRedirect(new URL("https://www.lawkita.com/lawyers/tan-wei-ming/review"))).toBe(
      "https://lawkita.com/lawyers/tan-wei-ming"
    );
  });

  test("returns null for canonical apex paths", () => {
    expect(resolveCanonicalRedirect(new URL("https://lawkita.com/"))).toBeNull();
    expect(resolveCanonicalRedirect(new URL("https://lawkita.com/lawyers/tan-wei-ming"))).toBeNull();
    expect(resolveCanonicalRedirect(new URL("https://lawkita.com/reports/malaysian-bar-2026"))).toBeNull();
  });
});

describe("isEmbedPath & extractHostname", () => {
  test("allows iframe embedding only on /embed/tools/*", () => {
    expect(isEmbedPath("/embed/tools/stamp-duty")).toBe(true);
    expect(isEmbedPath("/embed/tools/legal-fees")).toBe(true);
    expect(isEmbedPath("/embed/tools")).toBe(true);
    expect(isEmbedPath("/tools/stamp-duty-calculator")).toBe(false);
    expect(isEmbedPath("/embed/other")).toBe(false);
    expect(isEmbedPath("/")).toBe(false);
  });

  test("extracts normalized hostname without port", () => {
    expect(extractHostname(new URL("http://localhost:4321/"), "WWW.LawKita.com:443")).toBe(
      "www.lawkita.com"
    );
  });
});
