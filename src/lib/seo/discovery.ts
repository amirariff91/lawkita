/**
 * Machine-readable discovery documents: `/robots.txt`, `/llms.txt`, and `/pricing.md`.
 * Every function evaluates `getAppUrl()` per call so runtime origin changes apply immediately.
 */

import { getAppUrl } from "@/lib/env";
import { VERIFIED_ON } from "@/lib/tools/rates";

export const DISCOVERY_CACHE_CONTROL =
  "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400";

/**
 * Hardened `robots.txt`:
 * - Default wildcard (`User-agent: *`) allows public crawling for search engines
 *   (Googlebot, Bingbot) and AI discovery bots (OAI-SearchBot, PerplexityBot,
 *   Claude-SearchBot, meta-webindexer).
 * - Blocks private/auth paths without trailing-slash bypasses (`/claim`,
 *   `/dashboard`, `/auth`, `/admin`, `/api`, `/embed/`).
 * - Blocks parameterized search/filter/sort crawl traps while leaving `?page=` crawlable.
 */
export function buildRobotsTxt(baseUrl = getAppUrl()): string {
  const origin = baseUrl.replace(/\/+$/, "");
  return [
    "# LawKita robots.txt",
    "# Wildcard policy allows search engines and AI search discovery crawlers.",
    "User-agent: *",
    "Allow: /",
    "Disallow: /api",
    "Disallow: /dashboard",
    "Disallow: /admin",
    "Disallow: /claim",
    "Disallow: /auth",
    "Disallow: /embed/",
    "Disallow: /*?*query=",
    "Disallow: /*?*search=",
    "Disallow: /*?*sort=",
    "Disallow: /*?*showInactive=",
    "Disallow: /*?*experienceLevel=",
    "Disallow: /*?*state=",
    "Disallow: /*?*city=",
    "Disallow: /*?*practiceArea=",
    "Disallow: /*?*verified=",
    "",
    `Sitemap: ${origin}/sitemap.xml`,
    "",
  ].join("\n");
}

export interface LlmsTxtStats {
  lawyerCount?: number;
  firmCount?: number;
}

function formatCoverageCount(count: number | undefined, fallback: string): string {
  if (typeof count === "number" && count >= 1000) {
    const rounded = Math.floor(count / 100) * 100;
    return `${rounded.toLocaleString("en-US")}+`;
  }
  return fallback;
}

/**
 * Structured `/llms.txt` following the llmstxt.org convention for AI search
 * engines and autonomous agents.
 */
export function buildLlmsTxt(stats?: LlmsTxtStats, baseUrl = getAppUrl()): string {
  const origin = baseUrl.replace(/\/+$/, "");
  const lawyersLabel = formatCoverageCount(stats?.lawyerCount, "30,000+");
  const firmsLabel = formatCoverageCount(stats?.firmCount, "10,900+");

  return `# LawKita

> Malaysia's independent directory of Malaysian Bar registered lawyers and law firms, paired with free Malaysian statutory calculators, legal guides, and public legal research.

## Coverage & Editorial Standards

- Directory scope: ${lawyersLabel} Bar-registered Advocates & Solicitors and ${firmsLabel} law firms across all 16 Malaysian states and federal territories.
- Neutral facts only: LawKita publishes verifiable directory facts (Bar admission date, firm affiliation, location, practice areas, panel appointments such as Commissioner for Oaths, Notary Public, Peguam Syarie, YBGK Legal Aid, and MIMC/AIAC Mediators). LawKita does not publish star ratings, user reviews, or lawyer outcome ratios.
- Case records: High-profile Malaysian court cases list only verified lawyer associations for active practitioners who have not opted out.
- Statutory rates last verified: ${VERIFIED_ON} (sources: LHDN, Stamp Act 1949, Solicitors' Remuneration Order 2023, Malaysian Bar circulars).

## Core Directory Hubs

- [Find a Lawyer](${origin}/lawyers): Search Malaysian lawyers by name, practice area, state, city, and credentials.
- [Newly Admitted Lawyers](${origin}/lawyers/new): Recently admitted Malaysian Bar practitioners.
- [Law Firms Directory](${origin}/firms): Browse Malaysian law firms by state, city, practice area, and lawyer roster.
- [Lawyers by State & City](${origin}/lawyers/location): All 16 states and major Malaysian cities.
- [Lawyers by Practice Area](${origin}/lawyers/practice-area): 51 user-facing Malaysian legal practice areas (Family Law, Conveyancing, Criminal Law, Corporate, Employment, Wills & Probate, Syariah, and more).
- [Specialised Legal Services](${origin}/lawyers/services): Commissioner for Oaths (Pesuruhjaya Sumpah), Notary Public (Notari Awam), Peguam Syarie, YBGK Legal Aid, and Mediators.
- [Bank Panel Law Firms](${origin}/firms/bank-panel): Malaysian conveyancing firms by bank panel (Maybank, CIMB, Public Bank, RHB, Hong Leong, LPPSA, and more).
- [Lawyers by Language](${origin}/lawyers/language): Find practitioners listing Bahasa Melayu, English, Mandarin, Tamil, Cantonese, and Hokkien.
- [Ranked & Network Law Firms](${origin}/firms/ranked): Firms with Chambers, Legal 500, Asialaw, or international legal network listings.
- [Famous Malaysian Court Cases](${origin}/cases): Neutral timelines and verified counsel records for public-interest Malaysian cases.

## Free Malaysian Legal Calculators

- [All Legal Calculators](${origin}/tools): Index of free Malaysian legal & property calculators.
- [Stamp Duty & MOT Calculator Malaysia](${origin}/tools/stamp-duty-calculator): Memorandum of Transfer (Stamp Act 1949 First Schedule item 32) and loan agreement duty, including local, first-time buyer, and foreign-buyer rates.
- [Legal Fees Calculator Malaysia (SRO 2023)](${origin}/tools/legal-fees-calculator): Sale & Purchase Agreement (SPA) and Loan Agreement scale fees under the Solicitors' Remuneration Order 2023.
- [Tenancy Agreement Stamp Duty Calculator](${origin}/tools/tenancy-stamp-duty-calculator): Stamp Act 1949 item 49(a) calculation under 2025/2026 LHDN rules.
- [Employment Act 1955 Calculator](${origin}/tools/employment-act-calculator): Overtime (ORD/HRP), statutory notice period (s.12), and termination/lay-off benefits.
- [LAD Late Property Delivery Calculator](${origin}/tools/lad-calculator): Housing Development (Control and Licensing) Act 1966 10% p.a. liquidated ascertained damages estimator.
- [RPGT Calculator Malaysia](${origin}/tools/rpgt-calculator): Real Property Gains Tax Act 1976 Schedule 5 rates and Schedule 4 exemption.
- [Estate Distribution Calculator](${origin}/tools/estate-distribution-calculator): Distribution Act 1958 s.6 non-Muslim intestate estate split estimator.

## Guides, Statutes & Research

- [Malaysian Legal Guides](${origin}/guides): Plain-language guides on verifying a Malaysian Bar lawyer, divorce procedure, tenancy stamping, probate, letter of demand, property conveyancing, legal fees, and legal aid.
- [Malaysian Statutes Reference](${origin}/statutes): Practical summaries of Employment Act 1955, Contracts Act 1950, Penal Code (Act 574), SRO 2023, Rules of Court 2012, and Wills/Distribution Acts.
- [State of the Malaysian Bar 2026 Report](${origin}/reports/malaysian-bar-2026): Live dataset study of lawyer density by state, firm size tiers, seniority cohorts, and credential distribution.

## Bahasa Malaysia (/ms)

- [Laman Utama Bahasa Malaysia](${origin}/ms): Direktori peguam dan firma guaman berdaftar di Malaysia.
- [Cari Peguam](${origin}/ms/peguam) | [Firma Guaman](${origin}/ms/firma)
- [Kalkulator Duti Setem & MOT](${origin}/ms/kalkulator/duti-setem)
- [Kalkulator Yuran Guaman SRO 2023](${origin}/ms/kalkulator/yuran-guaman)
- [Kalkulator Duti Setem Perjanjian Sewa](${origin}/ms/kalkulator/duti-setem-sewa)
- [Kalkulator Lebih Masa & Penamatan Akta Kerja 1955](${origin}/ms/kalkulator/akta-kerja)
- [Kalkulator LAD Kelewatan Penyerahan Hartanah](${origin}/ms/kalkulator/lad)
- [Kalkulator Cukai Keuntungan Harta Tanah (CKHT)](${origin}/ms/kalkulator/cukai-keuntungan-harta-tanah)
- [Kalkulator Pembahagian Harta Pusaka (Akta Pembahagian 1958)](${origin}/ms/kalkulator/pembahagian-pusaka)

## Machine-Readable & Pricing

- [Pricing (Markdown)](${origin}/pricing.md): Structured plans for Malaysian lawyers claiming and upgrading profiles.
- [Pricing Page](${origin}/pricing)
- [XML Sitemap Index](${origin}/sitemap.xml)
- [About LawKita](${origin}/about) | [Contact](${origin}/contact) (support@lawkita.com)
`;
}

/**
 * Machine-readable `/pricing.md` for autonomous agents comparing directory plans.
 */
export function buildPricingMd(baseUrl = getAppUrl()): string {
  const origin = baseUrl.replace(/\/+$/, "");
  return `# Pricing — LawKita

> Currency: Malaysian Ringgit (MYR / RM). Public directory browsing and all Malaysian legal calculators are 100% free for members of the public with no account required. Paid plans are for Malaysian Bar verified lawyers who have claimed their profile.

- Canonical pricing page: ${origin}/pricing
- Claim a lawyer profile: ${origin}/claim
- Contact support: support@lawkita.com
- Last verified: ${VERIFIED_ON}

## Public Visitors & Legal Calculators

- Price: RM0 (Free)
- Account required: No
- Included: Full search across all listed Malaysian Bar lawyers and law firms, practice area and location hubs, bank panel and language directories, legal guides, statute references, and all 7 Malaysian legal calculators.

## Free Lawyer Profile

- Price: RM0 / month
- Eligibility: Any active Advocate & Solicitor listed in the LawKita directory who claims and verifies their profile.
- Limits: 1 individual lawyer profile.
- Features:
  - Public directory listing with Bar admission details and firm affiliation
  - Basic profile updates (bio, contact details, practice areas, languages, education)
  - Direct client enquiries
  - Embeddable "Bar-Verified on LawKita" profile badge (once Bar verification is approved)

## Premium Lawyer Plan

- Price: RM299 / month (monthly billing) | RM2,990 / year (annual billing, ~17% savings)
- Eligibility: Claimed and verified lawyer profiles.
- Limits: 1 individual lawyer profile.
- Features:
  - Everything in Free Lawyer Profile
  - Priority placement in directory search and hub listings (above Free tier)
  - Enhanced profile presentation and featured badge
  - Enquiry management and response tools

## Featured Lawyer Plan

- Price: RM1,499 / month (monthly billing) | RM14,990 / year (annual billing, ~17% savings)
- Eligibility: Claimed and verified lawyer profiles.
- Limits: 1 individual lawyer profile.
- Features:
  - Everything in Premium Lawyer Plan
  - Top-tier directory placement (above Premium and Free tiers)
  - Homepage and category spotlight eligibility
  - Expanded case portfolio and profile media presentation
  - Priority support

## Billing & Policies

- Profile verification requirement: A lawyer must claim and verify their profile via Malaysian Bar credentials before activating a paid plan.
- Onboarding: There is no self-service online checkout. After claiming your profile, email lawyers@lawkita.com (or use ${origin}/contact) and the LawKita team activates your plan manually.
- Invoicing: Paid plans are invoiced manually by the LawKita team via lawyers@lawkita.com; payment instructions are included on each invoice.
- Plan changes: Email lawyers@lawkita.com to upgrade, downgrade or cancel; changes apply from the next invoiced billing period.
- Refund policy: 14-day money-back guarantee for new subscribers on first payment (contact support@lawkita.com).
`;
}
