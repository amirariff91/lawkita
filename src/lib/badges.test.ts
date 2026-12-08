import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import {
  buildVerifiedBadgeEmbedHtml,
  escapeXml,
  isEligibleForVerifiedBadge,
  renderVerifiedLawyerBadgeSvg,
} from "./badges";

describe("Bar-Verified on LawKita SVG badges", () => {
  let prevAppUrl: string | undefined;
  let prevNextAppUrl: string | undefined;

  beforeEach(() => {
    prevAppUrl = process.env.APP_URL;
    prevNextAppUrl = process.env.NEXT_PUBLIC_APP_URL;
    delete process.env.APP_URL;
    delete process.env.NEXT_PUBLIC_APP_URL;
  });

  afterEach(() => {
    if (prevAppUrl !== undefined) process.env.APP_URL = prevAppUrl;
    else delete process.env.APP_URL;
    if (prevNextAppUrl !== undefined) process.env.NEXT_PUBLIC_APP_URL = prevNextAppUrl;
    else delete process.env.NEXT_PUBLIC_APP_URL;
  });
  test("strictly gates eligibility on isVerified=true, isActive=true, and active barStatus", () => {
    expect(isEligibleForVerifiedBadge({ isVerified: true, isActive: true, barStatus: "active" })).toBe(true);
    expect(isEligibleForVerifiedBadge({ isVerified: true, isActive: true, barStatus: null })).toBe(true);

    // Unverified or claimed-only lawyers MUST be rejected
    expect(isEligibleForVerifiedBadge({ isVerified: false, isActive: true, barStatus: "active" })).toBe(false);
    // Inactive or non-good-standing lawyers MUST be rejected even if previously verified
    expect(isEligibleForVerifiedBadge({ isVerified: true, isActive: false, barStatus: "active" })).toBe(false);
    expect(isEligibleForVerifiedBadge({ isVerified: true, isActive: true, barStatus: "suspended" })).toBe(false);
    expect(isEligibleForVerifiedBadge({ isVerified: true, isActive: true, barStatus: "struck_off" })).toBe(false);
    expect(isEligibleForVerifiedBadge({ isVerified: true, isActive: true, barStatus: "deceased" })).toBe(false);
    expect(isEligibleForVerifiedBadge({ isVerified: true, isActive: true, barStatus: "inactive" })).toBe(false);
  });

  test("escapes XML special characters to prevent SVG/XSS injection", () => {
    expect(escapeXml(`<script>"&'</script>`)).toBe("&lt;script&gt;&quot;&amp;&apos;&lt;/script&gt;");

    const svg = renderVerifiedLawyerBadgeSvg({
      name: `Ahmad <script>alert(1)</script> & Co`,
      barMembershipNumber: `BC/"1234"`,
    });
    expect(svg).toContain("<svg");
    expect(svg).toContain("BAR-VERIFIED ON LAWKITA");
    expect(svg).not.toContain("<script>");
    expect(svg).toContain("&lt;script&gt;");
    expect(svg).toContain("BC/&quot;1234&quot;");
  });

  test("supports light and dark badge themes", () => {
    const light = renderVerifiedLawyerBadgeSvg({ name: "Nur Aina binti Ali", theme: "light" });
    const dark = renderVerifiedLawyerBadgeSvg({ name: "Nur Aina binti Ali", theme: "dark" });
    expect(light).toContain(`fill="#ffffff"`);
    expect(dark).toContain(`fill="#0f172a"`);
  });

  test("builds canonical lawkita.com HTML embed snippet", () => {
    const html = buildVerifiedBadgeEmbedHtml({
      slug: "tan-wei-ming",
      name: "Tan Wei Ming",
    });
    expect(html).toContain(`href="https://lawkita.com/lawyers/tan-wei-ming"`);
    expect(html).toContain(`src="https://lawkita.com/badges/tan-wei-ming.svg"`);
    expect(html).not.toMatch(/\.my\b/);

    const darkHtml = buildVerifiedBadgeEmbedHtml({
      slug: "tan-wei-ming",
      name: "Tan Wei Ming",
      theme: "dark",
    });
    expect(darkHtml).toContain(`src="https://lawkita.com/badges/tan-wei-ming.svg?theme=dark"`);
  });
});
