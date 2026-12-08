/** The free calculators under /tools: used by the index page, embeds, cross-links and JSON-LD. */

export type ToolEmbedSlug =
  | "stamp-duty"
  | "legal-fees"
  | "tenancy-stamp-duty"
  | "employment-act"
  | "lad"
  | "rpgt"
  | "estate-distribution";

export interface ToolDefinition {
  slug: string;
  embedSlug: ToolEmbedSlug;
  path: string;
  embedPath: string;
  category: "Property & Conveyancing" | "Employment & Labour" | "Wills & Estates";
  /** H1, matching the search phrase. */
  name: string;
  /** Short label for breadcrumbs and cross-links. */
  shortName: string;
  /** Meta title (the root layout appends " | LawKita"). Keep <= 48 chars so full title <= 60 chars. */
  metaTitle: string;
  description: string;
  summary: string;
  /** Canonical practice area slug in src/lib/constants/practice-areas.ts for the directory funnel CTA. */
  practiceAreaSlug: string;
  practiceAreaLabel: string;
  /** Whether to also surface the Bank Panel Law Firms hub CTA. */
  showBankPanelCta?: boolean;
  /** Paired Bahasa Malaysia route for reciprocal hreflang tags, when localized. */
  msPath?: string;
}

export const TOOLS: ToolDefinition[] = [
  {
    slug: "stamp-duty-calculator",
    embedSlug: "stamp-duty",
    path: "/tools/stamp-duty-calculator",
    embedPath: "/embed/tools/stamp-duty",
    category: "Property & Conveyancing",
    name: "Stamp Duty & MOT Calculator Malaysia",
    shortName: "Stamp Duty & MOT Calculator",
    metaTitle: "Stamp Duty & MOT Calculator Malaysia (2026)",
    description:
      "Free Malaysia stamp duty & MOT calculator (2026): property transfer tiers, loan agreement duty, foreign buyer rates & first-time homebuyer exemption.",
    summary:
      "Calculate Memorandum of Transfer (MOT) and loan agreement stamp duty under the Stamp Act 1949, including first-time homebuyer exemption and foreign buyer rates.",
    practiceAreaSlug: "conveyancing",
    practiceAreaLabel: "Conveyancing Lawyers",
    showBankPanelCta: true,
    msPath: "/ms/kalkulator/duti-setem",
  },
  {
    slug: "legal-fees-calculator",
    embedSlug: "legal-fees",
    path: "/tools/legal-fees-calculator",
    embedPath: "/embed/tools/legal-fees",
    category: "Property & Conveyancing",
    name: "Legal Fees Calculator Malaysia (SRO 2023)",
    shortName: "Legal Fees Calculator (SRO 2023)",
    metaTitle: "Legal Fees Calculator Malaysia (SRO 2023)",
    description:
      "Free Malaysia conveyancing legal fees calculator under SRO 2023: SPA and loan agreement scale fees plus MOT & loan stamp duty breakdown.",
    summary:
      "Estimate SPA and loan agreement scale legal fees under the Solicitors' Remuneration Order 2023, combined with MOT and loan stamp duty.",
    practiceAreaSlug: "conveyancing",
    practiceAreaLabel: "Conveyancing Lawyers",
    showBankPanelCta: true,
    msPath: "/ms/kalkulator/yuran-guaman",
  },
  {
    slug: "tenancy-stamp-duty-calculator",
    embedSlug: "tenancy-stamp-duty",
    path: "/tools/tenancy-stamp-duty-calculator",
    embedPath: "/embed/tools/tenancy-stamp-duty",
    category: "Property & Conveyancing",
    name: "Tenancy Agreement Stamp Duty Calculator",
    shortName: "Tenancy Stamp Duty Calculator",
    metaTitle: "Tenancy Stamp Duty Calculator Malaysia (2026)",
    description:
      "Free Malaysia tenancy agreement stamp duty calculator (2026): LHDN STAMPS / e-Duti Setem rates from RM1 to RM7 per RM250 plus stamping checklist.",
    summary:
      "Calculate tenancy agreement stamp duty under current LHDN Item 49(a) rates (no RM2,400 exemption), plus an e-Duti Setem stamping checklist.",
    practiceAreaSlug: "tenancy-law",
    practiceAreaLabel: "Tenancy Lawyers",
    msPath: "/ms/kalkulator/duti-setem-sewa",
  },
  {
    slug: "employment-act-calculator",
    embedSlug: "employment-act",
    path: "/tools/employment-act-calculator",
    embedPath: "/embed/tools/employment-act",
    category: "Employment & Labour",
    name: "Employment Act 1955 Overtime & Termination Calculator",
    shortName: "Employment Act 1955 Calculator",
    metaTitle: "Employment Act 1955 OT & Termination Calc",
    description:
      "Calculate Malaysian Employment Act 1955 overtime (ORP/HRP 1.5x, 2x, 3x), statutory minimum notice period (s.12), and 1980 termination benefits.",
    summary:
      "Compute ORP/HRP overtime pay (1.5x/2x/3x), statutory notice periods under s.12, and termination or lay-off benefits under the 1980 Regulations.",
    practiceAreaSlug: "employment-law",
    practiceAreaLabel: "Employment Lawyers",
    msPath: "/ms/kalkulator/akta-kerja",
  },
  {
    slug: "lad-calculator",
    embedSlug: "lad",
    path: "/tools/lad-calculator",
    embedPath: "/embed/tools/lad",
    category: "Property & Conveyancing",
    name: "LAD Late Property Delivery Calculator Malaysia",
    shortName: "LAD Calculator (HDA 1966)",
    metaTitle: "LAD Calculator Malaysia (Late Delivery HDA)",
    description:
      "Free Malaysia LAD calculator under HDA 1966: calculate 10% p.a. daily late delivery compensation for Schedule G (24 mo) & Schedule H (36 mo) SPAs.",
    summary:
      "Calculate 10% per annum daily Liquidated Ascertained Damages (LAD) for late vacant possession and Schedule H common facilities under the HDA 1966.",
    practiceAreaSlug: "property-real-estate",
    practiceAreaLabel: "Property & Real Estate Lawyers",
    msPath: "/ms/kalkulator/lad",
  },
  {
    slug: "rpgt-calculator",
    embedSlug: "rpgt",
    path: "/tools/rpgt-calculator",
    embedPath: "/embed/tools/rpgt",
    category: "Property & Conveyancing",
    name: "RPGT Calculator Malaysia (Real Property Gains Tax)",
    shortName: "RPGT Calculator Malaysia",
    metaTitle: "RPGT Calculator Malaysia (Schedule 5 Rates)",
    description:
      "Free Malaysia RPGT calculator: Real Property Gains Tax Act 1976 Schedule 5 rates for citizens, PRs, companies & foreigners plus Schedule 4 exemption.",
    summary:
      "Estimate Real Property Gains Tax under Schedule 5 (citizen/PR, Malaysian company, foreign seller) with Schedule 4 RM10,000/10% exemption and s.21B retention sum.",
    practiceAreaSlug: "conveyancing",
    practiceAreaLabel: "Conveyancing Lawyers",
    msPath: "/ms/kalkulator/cukai-keuntungan-harta-tanah",
  },
  {
    slug: "estate-distribution-calculator",
    embedSlug: "estate-distribution",
    path: "/tools/estate-distribution-calculator",
    embedPath: "/embed/tools/estate-distribution",
    category: "Wills & Estates",
    name: "Distribution Act 1958 Intestate Estate Calculator",
    shortName: "Distribution Act 1958 Calculator",
    metaTitle: "Distribution Act 1958 Estate Split Calculator",
    description:
      "Calculate non-Muslim intestate estate shares in Malaysia under Distribution Act 1958 s.6 for surviving spouse, children (issue) and parents.",
    summary:
      "Work out exact fractional and RM estate shares for non-Muslims dying without a will in Peninsular Malaysia and Sarawak under Distribution Act 1958 s.6.",
    practiceAreaSlug: "wills-estate",
    practiceAreaLabel: "Wills & Probate Lawyers",
    msPath: "/ms/kalkulator/pembahagian-pusaka",
  },
];

export function getTool(slug: string): ToolDefinition {
  const tool = TOOLS.find((t) => t.slug === slug);
  if (!tool) throw new Error(`Unknown tool: ${slug}`);
  return tool;
}

export function getToolByEmbedSlug(embedSlug: string): ToolDefinition | undefined {
  return TOOLS.find((t) => t.embedSlug === embedSlug);
}
