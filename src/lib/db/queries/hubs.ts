/**
 * Cached (15 min TTL) database queries and canonical taxonomy helpers for
 * LawKita's programmatic SEO hubs:
 *  - State & city Bar stats, top firms, top practice areas, top languages
 *  - KL & city-alias-aware location, practice-area, and credential listings
 *  - Bank panel law firm hubs (`firms.bank_panels`)
 *  - Language-spoken lawyer hubs (`lawyers.languages`)
 *  - Ranked & legal-network law firms (`firms.rankings`, `firms.legal_networks`)
 *  - Practice area `seo_content` DB fetcher
 *
 * Every query uses explicit public projections (never `db.select().from(...)`)
 * and enforces `listableLawyer` + `subscriptionTierOrderDesc()`.
 */

import { and, asc, count, eq, inArray, isNotNull, lt, sql, type SQL } from "drizzle-orm";
import { cached } from "@/lib/cache";
import { CREDENTIAL_HUBS } from "@/lib/constants/credentials";
import { resolveCanonicalCity } from "@/lib/constants/locations";
import { db } from "@/lib/db";
import { firms, lawyerPracticeAreas, lawyers, practiceAreas } from "@/lib/db/schema";
import { subscriptionTierOrderDesc } from "@/lib/db/visibility";
import { listableLawyer } from "@/lib/lawyers/listable";
import { hasAnyCredential } from "./credential-hubs";
import { getPracticeAreaMap } from "./lawyers";

export const HUB_CACHE_TTL_SECONDS = 900; // 15 minutes

// ---------------------------------------------------------------------------
// Public card projections & types (strictly no private columns, no ratings)

export interface HubLawyerItem {
  id: string;
  slug: string;
  name: string;
  photo: string | null;
  bio: string | null;
  state: string | null;
  city: string | null;
  firmName: string | null;
  designation: string | null;
  isVerified: boolean;
  isClaimed: boolean;
  subscriptionTier: "free" | "premium" | "featured";
  yearsAtBar: number | null;
  barStatus: "active" | "inactive" | "suspended" | "deceased" | "struck_off" | null;
  address: string | null;
  phone: string | null;
  languages: string[];
  credentials: string[];
  practiceAreas: string[];
}

export interface HubFirmItem {
  id: string;
  slug: string;
  name: string;
  logo: string | null;
  logoIsLight: boolean;
  address: string | null;
  state: string | null;
  city: string | null;
  phone: string | null;
  website: string | null;
  lawyerCount: number;
  avgYearsExperience: number | null;
  foundedYear: number | null;
  bankPanels: string[];
  legalNetworks: string[];
  rankings: string[];
  isClaimed: boolean;
}

export interface PaginatedLawyers {
  lawyers: HubLawyerItem[];
  total: number;
  page: number;
  totalPages: number;
}

export interface PaginatedFirms {
  firms: HubFirmItem[];
  total: number;
  page: number;
  totalPages: number;
}

export const HUB_LAWYER_SELECTION = {
  id: lawyers.id,
  slug: lawyers.slug,
  name: lawyers.name,
  photo: lawyers.photo,
  bio: lawyers.bio,
  state: lawyers.state,
  city: lawyers.city,
  firmName: lawyers.firmName,
  designation: lawyers.designation,
  isVerified: lawyers.isVerified,
  isClaimed: lawyers.isClaimed,
  subscriptionTier: lawyers.subscriptionTier,
  yearsAtBar: lawyers.yearsAtBar,
  barStatus: lawyers.barStatus,
  address: lawyers.address,
  phone: lawyers.phone,
  languages: lawyers.languages,
  credentials: lawyers.credentials,
} as const;

export const HUB_FIRM_SELECTION = {
  id: firms.id,
  slug: firms.slug,
  name: firms.name,
  logo: firms.logo,
  logoIsLight: firms.logoIsLight,
  address: firms.address,
  state: firms.state,
  city: firms.city,
  phone: firms.phone,
  website: firms.website,
  lawyerCount: firms.lawyerCount,
  avgYearsExperience: firms.avgYearsExperience,
  foundedYear: firms.foundedYear,
  bankPanels: firms.bankPanels,
  legalNetworks: firms.legalNetworks,
  rankings: firms.rankings,
  isClaimed: firms.isClaimed,
} as const;

function toNumberOrNull(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = typeof value === "number" ? value : Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function toHubFirmItem(row: {
  id: string;
  slug: string;
  name: string;
  logo: string | null;
  logoIsLight: boolean;
  address: string | null;
  state: string | null;
  city: string | null;
  phone: string | null;
  website: string | null;
  lawyerCount: number | null;
  avgYearsExperience: string | null;
  foundedYear: number | null;
  bankPanels: string[] | null;
  legalNetworks: string[] | null;
  rankings: string[] | null;
  isClaimed: boolean;
}): HubFirmItem {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    logo: row.logo,
    logoIsLight: row.logoIsLight,
    address: row.address,
    state: row.state,
    city: row.city,
    phone: row.phone,
    website: row.website,
    lawyerCount: row.lawyerCount ?? 0,
    avgYearsExperience: toNumberOrNull(row.avgYearsExperience),
    foundedYear: row.foundedYear,
    bankPanels: (row.bankPanels ?? []).filter(Boolean),
    legalNetworks: (row.legalNetworks ?? []).filter(Boolean),
    rankings: Array.isArray(row.rankings) ? row.rankings.filter((r): r is string => typeof r === "string" && r.length > 0) : [],
    isClaimed: row.isClaimed,
  };
}

export async function hydrateHubLawyers(
  rows: Array<{
    id: string;
    slug: string;
    name: string;
    photo: string | null;
    bio: string | null;
    state: string | null;
    city: string | null;
    firmName: string | null;
    designation: string | null;
    isVerified: boolean;
    isClaimed: boolean;
    subscriptionTier: "free" | "premium" | "featured";
    yearsAtBar: number | null;
    barStatus: "active" | "inactive" | "suspended" | "deceased" | "struck_off" | null;
    address: string | null;
    phone: string | null;
    languages: string[] | null;
    credentials: string[] | null;
  }>
): Promise<HubLawyerItem[]> {
  const practiceAreaMap = await getPracticeAreaMap(rows.map((r) => r.id));
  return rows.map((row) => ({
    ...row,
    languages: (row.languages ?? []).filter(Boolean),
    credentials: (row.credentials ?? []).filter(Boolean),
    practiceAreas: practiceAreaMap.get(row.id) ?? [],
  }));
}

// ---------------------------------------------------------------------------
// Bank Panel Canonical Definitions & Normalization

export interface BankPanelDefinition {
  slug: string;
  name: string;
  aliases: readonly string[];
  description: string;
}

export const BANK_PANEL_DEFINITIONS: readonly BankPanelDefinition[] = [
  {
    slug: "maybank",
    name: "Maybank",
    aliases: ["Maybank", "Malayan Banking Berhad", "Maybank Islamic", "Maybank Berhad", "MBB"],
    description:
      "Malayan Banking Berhad (Maybank) and Maybank Islamic residential and commercial property financing panels.",
  },
  {
    slug: "cimb",
    name: "CIMB Bank",
    aliases: ["CIMB", "CIMB Bank", "CIMB Islamic", "CIMB Bank Berhad", "CIMB Islamic Bank"],
    description:
      "CIMB Bank and CIMB Islamic home loan, refinancing, and commercial charge documentation panels.",
  },
  {
    slug: "public-bank",
    name: "Public Bank",
    aliases: ["Public Bank", "Public Bank Berhad", "Public Islamic Bank", "PBB"],
    description:
      "Public Bank Berhad and Public Islamic Bank conveyancing and mortgage financing solicitor panels.",
  },
  {
    slug: "rhb",
    name: "RHB Bank",
    aliases: ["RHB", "RHB Bank", "RHB Bank Berhad", "RHB Islamic", "RHB Islamic Bank"],
    description:
      "RHB Bank and RHB Islamic Bank housing loan and commercial financing solicitor panels.",
  },
  {
    slug: "hong-leong-bank",
    name: "Hong Leong Bank",
    aliases: ["Hong Leong", "Hong Leong Bank", "Hong Leong Bank Berhad", "Hong Leong Islamic Bank", "HLB"],
    description:
      "Hong Leong Bank and Hong Leong Islamic Bank property loan and security documentation panels.",
  },
  {
    slug: "ambank",
    name: "AmBank",
    aliases: ["AmBank", "AmBank (M) Berhad", "AmBank Islamic", "AmIslamic Bank"],
    description:
      "AmBank and AmBank Islamic mortgage, refinancing, and commercial facility documentation panels.",
  },
  {
    slug: "bank-islam",
    name: "Bank Islam",
    aliases: ["Bank Islam", "Bank Islam Malaysia Berhad", "BIMB"],
    description:
      "Bank Islam Malaysia Berhad Shariah-compliant home financing and property security panels.",
  },
  {
    slug: "bsn",
    name: "BSN",
    aliases: ["BSN", "Bank Simpanan Nasional", "Bank Simpanan Nasional (BSN)"],
    description:
      "Bank Simpanan Nasional (BSN) residential financing and affordable housing solicitor panels.",
  },
  {
    slug: "alliance-bank",
    name: "Alliance Bank",
    aliases: ["Alliance Bank", "Alliance", "Alliance Bank Malaysia Berhad", "Alliance Islamic Bank"],
    description:
      "Alliance Bank and Alliance Islamic Bank property and SME financing solicitor panels.",
  },
  {
    slug: "affin-bank",
    name: "Affin Bank",
    aliases: ["Affin Bank", "Affin", "Affin Bank Berhad", "Affin Islamic Bank", "Affin Islamic"],
    description:
      "Affin Bank and Affin Islamic Bank residential and commercial mortgage panels.",
  },
  {
    slug: "uob",
    name: "UOB Malaysia",
    aliases: ["UOB", "UOB Malaysia", "United Overseas Bank", "United Overseas Bank (Malaysia) Bhd"],
    description:
      "United Overseas Bank (Malaysia) Bhd home financing and commercial banking panels.",
  },
  {
    slug: "ocbc",
    name: "OCBC Bank",
    aliases: ["OCBC", "OCBC Bank", "OCBC Bank (Malaysia) Berhad", "OCBC Al-Amin", "OCBC Al-Amin Bank"],
    description:
      "OCBC Bank and OCBC Al-Amin property loan and commercial facility solicitor panels.",
  },
  {
    slug: "hsbc",
    name: "HSBC Malaysia",
    aliases: ["HSBC", "HSBC Bank", "HSBC Bank Malaysia", "HSBC Bank Malaysia Berhad", "HSBC Amanah"],
    description:
      "HSBC Bank Malaysia and HSBC Amanah residential and commercial financing panels.",
  },
  {
    slug: "standard-chartered",
    name: "Standard Chartered",
    aliases: [
      "Standard Chartered",
      "Standard Chartered Bank",
      "Standard Chartered Bank Malaysia",
      "Standard Chartered Saadiq",
      "SCB",
    ],
    description:
      "Standard Chartered Bank Malaysia and Standard Chartered Saadiq mortgage and banking panels.",
  },
  {
    slug: "lppsa",
    name: "LPPSA",
    aliases: [
      "LPPSA",
      "Lembaga Pembiayaan Perumahan Sektor Awam",
      "Public Sector Home Financing Board",
    ],
    description:
      "Lembaga Pembiayaan Perumahan Sektor Awam (LPPSA) government civil-servant housing loan panels.",
  },
  {
    slug: "bank-rakyat",
    name: "Bank Rakyat",
    aliases: ["Bank Rakyat", "Bank Kerjasama Rakyat Malaysia", "Bank Kerjasama Rakyat Malaysia Berhad"],
    description:
      "Bank Kerjasama Rakyat Malaysia Berhad Islamic home and personal financing panels.",
  },
  {
    slug: "bank-muamalat",
    name: "Bank Muamalat",
    aliases: ["Bank Muamalat", "Bank Muamalat Malaysia Berhad", "BMMB"],
    description:
      "Bank Muamalat Malaysia Berhad Shariah-compliant property and business financing panels.",
  },
  {
    slug: "mbsb-bank",
    name: "MBSB Bank",
    aliases: ["MBSB", "MBSB Bank", "MBSB Bank Berhad", "Malaysia Building Society Berhad"],
    description:
      "MBSB Bank Berhad Islamic mortgage and corporate financing solicitor panels.",
  },
  {
    slug: "agrobank",
    name: "Agrobank",
    aliases: ["Agrobank", "Bank Pertanian Malaysia", "Bank Pertanian Malaysia Berhad"],
    description: "Agrobank (Bank Pertanian Malaysia Berhad) agricultural and property financing panels.",
  },
  {
    slug: "kuwait-finance-house",
    name: "Kuwait Finance House",
    aliases: ["Kuwait Finance House", "Kuwait Finance House (Malaysia) Berhad", "KFH"],
    description: "Kuwait Finance House (Malaysia) Berhad Islamic financing solicitor panels.",
  },
];

const BANK_ALIAS_TO_DEF = new Map<string, BankPanelDefinition>();
const BANK_SLUG_ALIAS_TO_CANONICAL = new Map<string, string>();
for (const def of BANK_PANEL_DEFINITIONS) {
  BANK_ALIAS_TO_DEF.set(def.slug, def);
  BANK_ALIAS_TO_DEF.set(def.name.toLowerCase(), def);
  const nameSlug = slugifyLabel(def.name);
  if (nameSlug && nameSlug !== def.slug) BANK_SLUG_ALIAS_TO_CANONICAL.set(nameSlug, def.slug);
  for (const alias of def.aliases) {
    BANK_ALIAS_TO_DEF.set(alias.toLowerCase(), def);
    const aliasSlug = slugifyLabel(alias);
    if (aliasSlug && aliasSlug !== def.slug) {
      BANK_SLUG_ALIAS_TO_CANONICAL.set(aliasSlug, def.slug);
    }
  }
}

/**
 * If `slug` is a known alias slug for a curated bank panel (e.g. "hong-leong" ->
 * "hong-leong-bank", "alliance" -> "alliance-bank"), returns the canonical slug
 * so routes can issue a 301 redirect instead of 404. Returns null for canonical
 * or unknown slugs.
 */
export function resolveCanonicalBankSlug(slug: string): string | null {
  const normalized = slug.trim().toLowerCase();
  if (!normalized) return null;
  if (BANK_PANEL_DEFINITIONS.some((d) => d.slug === normalized)) return null;
  return BANK_SLUG_ALIAS_TO_CANONICAL.get(normalized) ?? null;
}

export function slugifyLabel(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function resolveBankPanel(raw: string): { slug: string; name: string; description: string } {
  const cleaned = raw.trim();
  const lower = cleaned.toLowerCase();
  const exact = BANK_ALIAS_TO_DEF.get(lower);
  if (exact) return { slug: exact.slug, name: exact.name, description: exact.description };

  // Prefix/substring match for minor bank suffixes like "Maybank (M) Bhd"
  for (const def of BANK_PANEL_DEFINITIONS) {
    if (
      def.aliases.some((alias) => {
        const a = alias.toLowerCase();
        return a.length >= 4 && (lower.includes(a) || a.includes(lower));
      })
    ) {
      return { slug: def.slug, name: def.name, description: def.description };
    }
  }
  const slug = slugifyLabel(cleaned);
  return {
    slug,
    name: cleaned,
    description: `Malaysian law firms self-declared on the ${cleaned} conveyancing and financing panel.`,
  };
}

export function getBankPanelDefinitionBySlug(slug: string): BankPanelDefinition | undefined {
  return BANK_PANEL_DEFINITIONS.find((d) => d.slug === slug);
}

// ---------------------------------------------------------------------------
// Language Canonical Definitions & Normalization

export interface LanguageDefinition {
  slug: string;
  name: string;
  nativeLabel?: string;
  aliases: readonly string[];
  description: string;
}

export const LANGUAGE_DEFINITIONS: readonly LanguageDefinition[] = [
  {
    slug: "bahasa-malaysia",
    name: "Bahasa Malaysia",
    nativeLabel: "Bahasa Melayu",
    aliases: ["Bahasa Malaysia", "Bahasa Melayu", "Malay", "BM"],
    description:
      "Malaysian Bar-registered lawyers who advise and conduct legal proceedings in Bahasa Malaysia.",
  },
  {
    slug: "english",
    name: "English",
    aliases: ["English", "Eng"],
    description:
      "Malaysian Bar-registered lawyers who provide legal advice, drafting, and representation in English.",
  },
  {
    slug: "mandarin",
    name: "Mandarin",
    nativeLabel: "华语 / 中文",
    aliases: ["Mandarin", "Chinese", "Mandarin Chinese", "Putonghua", "中文", "华语"],
    description:
      "Malaysian lawyers fluent in Mandarin Chinese for consultations, conveyancing, family, and corporate matters.",
  },
  {
    slug: "tamil",
    name: "Tamil",
    nativeLabel: "தமிழ்",
    aliases: ["Tamil", "தமிழ்"],
    description:
      "Malaysian lawyers who consult and assist clients in Tamil across civil, family, property, and criminal law.",
  },
  {
    slug: "cantonese",
    name: "Cantonese",
    nativeLabel: "广东话",
    aliases: ["Cantonese", "广东话", "粵語"],
    description:
      "Malaysian lawyers fluent in Cantonese, widely spoken across Kuala Lumpur, Selangor, Perak, and Negeri Sembilan.",
  },
  {
    slug: "hokkien",
    name: "Hokkien",
    nativeLabel: "福建话",
    aliases: ["Hokkien", "Min Nan", "福建话"],
    description:
      "Malaysian lawyers fluent in Hokkien, widely spoken in Penang, Klang, Johor, and northern states.",
  },
  {
    slug: "hakka",
    name: "Hakka",
    nativeLabel: "客家话",
    aliases: ["Hakka", "客家话"],
    description: "Malaysian lawyers who communicate with clients in Hakka.",
  },
  {
    slug: "teochew",
    name: "Teochew",
    nativeLabel: "潮州话",
    aliases: ["Teochew", "潮州话"],
    description: "Malaysian lawyers who communicate with clients in Teochew.",
  },
  {
    slug: "malayalam",
    name: "Malayalam",
    aliases: ["Malayalam"],
    description: "Malaysian lawyers who consult with clients in Malayalam.",
  },
  {
    slug: "punjabi",
    name: "Punjabi",
    aliases: ["Punjabi"],
    description: "Malaysian lawyers who consult with clients in Punjabi.",
  },
  {
    slug: "hindi",
    name: "Hindi",
    aliases: ["Hindi"],
    description: "Malaysian lawyers who consult with clients in Hindi.",
  },
  {
    slug: "arabic",
    name: "Arabic",
    nativeLabel: "العربية",
    aliases: ["Arabic"],
    description: "Malaysian lawyers who consult in Arabic, including Islamic finance and Syariah matters.",
  },
  {
    slug: "japanese",
    name: "Japanese",
    nativeLabel: "日本語",
    aliases: ["Japanese"],
    description: "Malaysian lawyers who advise Japanese-speaking corporate and individual clients.",
  },
  {
    slug: "korean",
    name: "Korean",
    nativeLabel: "한국어",
    aliases: ["Korean"],
    description: "Malaysian lawyers who advise Korean-speaking clients and investors.",
  },
  {
    slug: "french",
    name: "French",
    aliases: ["French"],
    description: "Malaysian lawyers who consult in French.",
  },
  {
    slug: "iban",
    name: "Iban",
    aliases: ["Iban"],
    description: "Malaysian lawyers in Sarawak and beyond who consult in Iban.",
  },
  {
    slug: "kadazan-dusun",
    name: "Kadazan-Dusun",
    aliases: ["Kadazan-Dusun", "Kadazan", "Dusun"],
    description: "Malaysian lawyers in Sabah who consult in Kadazan-Dusun.",
  },
];

const LANG_ALIAS_TO_DEF = new Map<string, LanguageDefinition>();
const LANG_SLUG_ALIAS_TO_CANONICAL = new Map<string, string>();
for (const def of LANGUAGE_DEFINITIONS) {
  LANG_ALIAS_TO_DEF.set(def.slug, def);
  LANG_ALIAS_TO_DEF.set(def.name.toLowerCase(), def);
  const nameSlug = slugifyLabel(def.name);
  if (nameSlug && nameSlug !== def.slug) LANG_SLUG_ALIAS_TO_CANONICAL.set(nameSlug, def.slug);
  for (const alias of def.aliases) {
    LANG_ALIAS_TO_DEF.set(alias.toLowerCase(), def);
    const aliasSlug = slugifyLabel(alias);
    if (aliasSlug && aliasSlug !== def.slug) {
      LANG_SLUG_ALIAS_TO_CANONICAL.set(aliasSlug, def.slug);
    }
  }
}

/**
 * If `slug` is a known alias slug for a curated language hub (e.g. "bahasa-melayu",
 * "malay" -> "bahasa-malaysia", "chinese" -> "mandarin"), returns the canonical slug
 * so routes can issue a 301 redirect instead of 404. Returns null for canonical
 * or unknown slugs.
 */
export function resolveCanonicalLanguageSlug(slug: string): string | null {
  const normalized = slug.trim().toLowerCase();
  if (!normalized) return null;
  if (LANGUAGE_DEFINITIONS.some((d) => d.slug === normalized)) return null;
  return LANG_SLUG_ALIAS_TO_CANONICAL.get(normalized) ?? null;
}

export function resolveLanguage(raw: string): {
  slug: string;
  name: string;
  nativeLabel?: string;
  description: string;
} {
  const cleaned = raw.trim();
  const def = LANG_ALIAS_TO_DEF.get(cleaned.toLowerCase());
  if (def) {
    return {
      slug: def.slug,
      name: def.name,
      nativeLabel: def.nativeLabel,
      description: def.description,
    };
  }
  return {
    slug: slugifyLabel(cleaned),
    name: cleaned,
    description: `Malaysian Bar-registered lawyers who speak ${cleaned}.`,
  };
}

export function getLanguageDefinitionBySlug(slug: string): LanguageDefinition | undefined {
  return LANGUAGE_DEFINITIONS.find((d) => d.slug === slug);
}

// ---------------------------------------------------------------------------
// City Alias SQL Filter Helper

function cityFilter(column: typeof lawyers.city | typeof firms.city, cityMatchNames?: readonly string[]): SQL | undefined {
  if (!cityMatchNames || cityMatchNames.length === 0) return undefined;
  const cleaned = cityMatchNames.map((n) => n.trim()).filter(Boolean);
  if (cleaned.length === 0) return undefined;
  if (cleaned.length === 1) return eq(column, cleaned[0]);
  return inArray(column, cleaned);
}

// ---------------------------------------------------------------------------
// 1. State & City Aggregate Bar Stats (cached 15 min)

export interface LocationHubStats {
  lawyerCount: number;
  firmCount: number;
  medianYearsAtBar: number | null;
  newlyAdmittedCount: number;
  topPracticeAreas: { name: string; slug: string; count: number }[];
  topLanguages: { name: string; slug: string; count: number }[];
  topFirms: HubFirmItem[];
}

export async function getLocationHubStats(
  stateName: string,
  cityMatchNames?: readonly string[]
): Promise<LocationHubStats> {
  const cityKey = cityMatchNames?.length ? cityMatchNames.join(",") : "*";
  return cached(`hub:loc-stats:${stateName}:${cityKey}`, HUB_CACHE_TTL_SECONDS, async () => {
    const lawyerConds: SQL[] = [listableLawyer, eq(lawyers.state, stateName)];
    const cfLawyer = cityFilter(lawyers.city, cityMatchNames);
    if (cfLawyer) lawyerConds.push(cfLawyer);
    const lawyerWhere = and(...lawyerConds);

    const firmConds: SQL[] = [eq(firms.state, stateName)];
    const cfFirm = cityFilter(firms.city, cityMatchNames);
    if (cfFirm) firmConds.push(cfFirm);
    const firmWhere = and(...firmConds);

    const [[lawyerAgg], [firmAgg], areaRows, langRows, topFirmRows] = await Promise.all([
      db
        .select({
          total: count(),
          medianYears: sql<number | null>`percentile_cont(0.5) WITHIN GROUP (ORDER BY ${lawyers.yearsAtBar}) FILTER (WHERE ${lawyers.yearsAtBar} IS NOT NULL)`,
          newlyAdmitted: sql<number>`count(*) FILTER (WHERE ${lawyers.yearsAtBar} IS NOT NULL AND ${lawyers.yearsAtBar} < 1)`.mapWith(Number),
        })
        .from(lawyers)
        .where(lawyerWhere),
      db
        .select({ total: count() })
        .from(firms)
        .where(and(firmWhere, sql`coalesce(${firms.lawyerCount}, 0) >= 1`)),
      db
        .select({
          slug: practiceAreas.slug,
          name: practiceAreas.name,
          total: sql<number>`count(distinct ${lawyers.id})`.mapWith(Number),
        })
        .from(lawyerPracticeAreas)
        .innerJoin(practiceAreas, eq(lawyerPracticeAreas.practiceAreaId, practiceAreas.id))
        .innerJoin(lawyers, eq(lawyerPracticeAreas.lawyerId, lawyers.id))
        .where(and(lawyerWhere, eq(practiceAreas.isUserFacing, true)))
        .groupBy(practiceAreas.slug, practiceAreas.name)
        .orderBy(sql`count(distinct ${lawyers.id}) DESC`, asc(practiceAreas.name))
        .limit(8),
      db
        .select({
          rawLang: sql<string>`trim(lang)`,
          total: sql<number>`count(distinct ${lawyers.id})`.mapWith(Number),
        })
        .from(sql`${lawyers} CROSS JOIN LATERAL unnest(${lawyers.languages}) AS lang`)
        .where(and(lawyerWhere, isNotNull(lawyers.languages), sql`trim(lang) <> ''`))
        .groupBy(sql`trim(lang)`),
      db
        .select(HUB_FIRM_SELECTION)
        .from(firms)
        .where(and(firmWhere, sql`coalesce(${firms.lawyerCount}, 0) >= 1`))
        .orderBy(sql`${firms.lawyerCount} DESC NULLS LAST`, asc(firms.name), asc(firms.id))
        .limit(6),
    ]);

    // Roll up language aliases cleanly
    const langRollup = new Map<string, { name: string; slug: string; count: number }>();
    for (const row of langRows) {
      if (!row.rawLang) continue;
      const resolved = resolveLanguage(row.rawLang);
      if (!resolved.slug) continue;
      const existing = langRollup.get(resolved.slug) ?? {
        name: resolved.name,
        slug: resolved.slug,
        count: 0,
      };
      existing.count += Number(row.total) || 0;
      langRollup.set(resolved.slug, existing);
    }

    const medianRaw = lawyerAgg?.medianYears;
    const medianYearsAtBar =
      medianRaw !== null && medianRaw !== undefined && Number.isFinite(Number(medianRaw))
        ? Math.round(Number(medianRaw) * 10) / 10
        : null;

    return {
      lawyerCount: Number(lawyerAgg?.total ?? 0),
      firmCount: Number(firmAgg?.total ?? 0),
      medianYearsAtBar,
      newlyAdmittedCount: Number(lawyerAgg?.newlyAdmitted ?? 0),
      topPracticeAreas: areaRows.map((r) => ({
        name: r.name,
        slug: r.slug,
        count: Number(r.total) || 0,
      })),
      topLanguages: [...langRollup.values()]
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
        .slice(0, 6),
      topFirms: topFirmRows.map(toHubFirmItem),
    };
  });
}

/** Cached state-level lawyer and firm counts for `/lawyers/location`. */
export async function getAllStateDirectoryCounts(): Promise<
  Map<string, { lawyers: number; firms: number }>
> {
  return cached("hub:all-state-counts", HUB_CACHE_TTL_SECONDS, async () => {
    const [lawyerRows, firmRows] = await Promise.all([
      db
        .select({ state: lawyers.state, total: count() })
        .from(lawyers)
        .where(and(listableLawyer, isNotNull(lawyers.state)))
        .groupBy(lawyers.state),
      db
        .select({ state: firms.state, total: count() })
        .from(firms)
        .where(and(isNotNull(firms.state), sql`coalesce(${firms.lawyerCount}, 0) >= 1`))
        .groupBy(firms.state),
    ]);
    const map = new Map<string, { lawyers: number; firms: number }>();
    for (const row of lawyerRows) {
      if (!row.state) continue;
      map.set(row.state, { lawyers: Number(row.total) || 0, firms: 0 });
    }
    for (const row of firmRows) {
      if (!row.state) continue;
      const cur = map.get(row.state) ?? { lawyers: 0, firms: 0 };
      cur.firms = Number(row.total) || 0;
      map.set(row.state, cur);
    }
    return map;
  });
}

/**
 * Cached city lawyer counts within a state, mapped through `resolveCanonicalCity`
 * so Kuala Lumpur `"Kuala Lumpur"` rows roll cleanly into `"city-centre"`.
 */
export async function getCanonicalCityCountsForState(
  stateName: string,
  stateSlug: string
): Promise<Map<string, number>> {
  return cached(`hub:state-city-counts:${stateSlug}`, HUB_CACHE_TTL_SECONDS, async () => {
    const rows = await db
      .select({ city: lawyers.city, total: count() })
      .from(lawyers)
      .where(and(listableLawyer, eq(lawyers.state, stateName), isNotNull(lawyers.city)))
      .groupBy(lawyers.city);
    const bySlug = new Map<string, number>();
    for (const row of rows) {
      const canonical = resolveCanonicalCity(stateSlug, row.city);
      if (!canonical) continue;
      bySlug.set(canonical.slug, (bySlug.get(canonical.slug) ?? 0) + (Number(row.total) || 0));
    }
    return bySlug;
  });
}

/**
 * Paginated listable lawyers for location and practice-area × location hubs.
 * Supports `cityMatchNames` so KL `city-centre` matches both "Kuala Lumpur" and "Kuala Lumpur City Centre".
 */
export async function getLocationLawyersPage(params: {
  stateName?: string;
  cityMatchNames?: readonly string[];
  practiceAreaSlug?: string;
  page?: number;
  limit?: number;
}): Promise<PaginatedLawyers> {
  const page = Math.max(1, Math.floor(params.page ?? 1));
  const limit = Math.max(1, Math.min(50, Math.floor(params.limit ?? 20)));
  const conditions: SQL[] = [listableLawyer];

  if (params.practiceAreaSlug) {
    const areaId = await cached(
      `hub:pa-id:${params.practiceAreaSlug}`,
      HUB_CACHE_TTL_SECONDS,
      async () => {
        const [row] = await db
          .select({ id: practiceAreas.id })
          .from(practiceAreas)
          .where(eq(practiceAreas.slug, params.practiceAreaSlug!))
          .limit(1);
        return row?.id ?? null;
      }
    );
    if (!areaId) return { lawyers: [], total: 0, page, totalPages: 0 };
    conditions.push(
      sql`EXISTS (
        SELECT 1 FROM ${lawyerPracticeAreas}
        WHERE ${lawyerPracticeAreas.lawyerId} = ${lawyers.id}
          AND ${lawyerPracticeAreas.practiceAreaId} = ${areaId}
      )`
    );
  }

  if (params.stateName) conditions.push(eq(lawyers.state, params.stateName));
  const cf = cityFilter(lawyers.city, params.cityMatchNames);
  if (cf) conditions.push(cf);

  const where = and(...conditions);
  const [[{ total }], rows] = await Promise.all([
    db.select({ total: count() }).from(lawyers).where(where),
    db
      .select(HUB_LAWYER_SELECTION)
      .from(lawyers)
      .where(where)
      .orderBy(
        subscriptionTierOrderDesc(),
        sql`${lawyers.yearsAtBar} DESC NULLS LAST`,
        asc(lawyers.name),
        asc(lawyers.id)
      )
      .limit(limit)
      .offset((page - 1) * limit),
  ]);

  const numericTotal = Number(total) || 0;
  return {
    lawyers: await hydrateHubLawyers(rows),
    total: numericTotal,
    page,
    totalPages: Math.ceil(numericTotal / limit),
  };
}

/** Cached practice area counts for a place (supporting KL city alias list). */
export async function getPlacePracticeAreaCounts(
  stateName: string,
  cityMatchNames?: readonly string[]
): Promise<{ slug: string; name: string; count: number }[]> {
  const cityKey = cityMatchNames?.length ? cityMatchNames.join(",") : "*";
  return cached(`hub:place-pa:${stateName}:${cityKey}`, HUB_CACHE_TTL_SECONDS, async () => {
    const conditions: SQL[] = [
      listableLawyer,
      eq(lawyers.state, stateName),
      eq(practiceAreas.isUserFacing, true),
    ];
    const cf = cityFilter(lawyers.city, cityMatchNames);
    if (cf) conditions.push(cf);
    const rows = await db
      .select({
        slug: practiceAreas.slug,
        name: practiceAreas.name,
        total: sql<number>`count(distinct ${lawyers.id})`.mapWith(Number),
      })
      .from(lawyerPracticeAreas)
      .innerJoin(practiceAreas, eq(lawyerPracticeAreas.practiceAreaId, practiceAreas.id))
      .innerJoin(lawyers, eq(lawyerPracticeAreas.lawyerId, lawyers.id))
      .where(and(...conditions))
      .groupBy(practiceAreas.slug, practiceAreas.name)
      .orderBy(sql`count(distinct ${lawyers.id}) DESC`, asc(practiceAreas.name));
    return rows.map((r) => ({ slug: r.slug, name: r.name, count: Number(r.total) || 0 }));
  });
}

/** Cached city counts for a practice area inside one state (canonical slug keyed, KL alias aware). */
export async function getAreaCityCountsForState(
  areaSlug: string,
  stateName: string,
  stateSlug: string
): Promise<Map<string, number>> {
  return cached(`hub:area-city:${areaSlug}:${stateSlug}`, HUB_CACHE_TTL_SECONDS, async () => {
    const rows = await db
      .select({
        city: lawyers.city,
        total: sql<number>`count(distinct ${lawyers.id})`.mapWith(Number),
      })
      .from(lawyerPracticeAreas)
      .innerJoin(practiceAreas, eq(lawyerPracticeAreas.practiceAreaId, practiceAreas.id))
      .innerJoin(lawyers, eq(lawyerPracticeAreas.lawyerId, lawyers.id))
      .where(
        and(
          listableLawyer,
          eq(practiceAreas.slug, areaSlug),
          eq(lawyers.state, stateName),
          isNotNull(lawyers.city)
        )
      )
      .groupBy(lawyers.city);
    const bySlug = new Map<string, number>();
    for (const row of rows) {
      const canonical = resolveCanonicalCity(stateSlug, row.city);
      if (!canonical) continue;
      bySlug.set(canonical.slug, (bySlug.get(canonical.slug) ?? 0) + (Number(row.total) || 0));
    }
    return bySlug;
  });
}

/** Cached state counts for a practice area (state name keyed). */
export async function getAreaStateCounts(areaSlug: string): Promise<Map<string, number>> {
  return cached(`hub:area-states:${areaSlug}`, HUB_CACHE_TTL_SECONDS, async () => {
    const rows = await db
      .select({
        state: lawyers.state,
        total: sql<number>`count(distinct ${lawyers.id})`.mapWith(Number),
      })
      .from(lawyerPracticeAreas)
      .innerJoin(practiceAreas, eq(lawyerPracticeAreas.practiceAreaId, practiceAreas.id))
      .innerJoin(lawyers, eq(lawyerPracticeAreas.lawyerId, lawyers.id))
      .where(and(listableLawyer, eq(practiceAreas.slug, areaSlug), isNotNull(lawyers.state)))
      .groupBy(lawyers.state);
    const map = new Map<string, number>();
    for (const row of rows) {
      if (row.state) map.set(row.state, Number(row.total) || 0);
    }
    return map;
  });
}

// ---------------------------------------------------------------------------
// 2. Credential Hubs (cached counts + KL-alias-aware listing)

function allCredentialValues(): string[] {
  return CREDENTIAL_HUBS.flatMap((h) => [...h.credentials]);
}

function perCredentialCountColumns(): Record<string, SQL<number>> {
  return Object.fromEntries(
    CREDENTIAL_HUBS.map((hub) => [
      hub.slug,
      sql<number>`count(*) filter (where ${hasAnyCredential(hub.credentials)})`.mapWith(Number),
    ])
  );
}

export async function getCredentialCountsForPlaceCached(
  stateName?: string,
  cityMatchNames?: readonly string[]
): Promise<Record<string, number>> {
  const key = `hub:cred-place:${stateName ?? "*"}:${cityMatchNames?.join(",") ?? "*"}`;
  return cached(key, HUB_CACHE_TTL_SECONDS, async () => {
    const conditions: SQL[] = [listableLawyer, hasAnyCredential(allCredentialValues())];
    if (stateName) conditions.push(eq(lawyers.state, stateName));
    const cf = cityFilter(lawyers.city, cityMatchNames);
    if (cf) conditions.push(cf);
    const [row] = await db
      .select(perCredentialCountColumns())
      .from(lawyers)
      .where(and(...conditions));
    const counts: Record<string, number> = {};
    for (const hub of CREDENTIAL_HUBS) {
      counts[hub.slug] = Number((row as Record<string, unknown> | undefined)?.[hub.slug] ?? 0);
    }
    return counts;
  });
}

export async function getCredentialStateCountsCached(
  credentials: readonly string[]
): Promise<Map<string, number>> {
  const key = `hub:cred-states:${credentials.join("|")}`;
  return cached(key, HUB_CACHE_TTL_SECONDS, async () => {
    const rows = await db
      .select({ state: lawyers.state, total: count() })
      .from(lawyers)
      .where(and(listableLawyer, hasAnyCredential(credentials), isNotNull(lawyers.state)))
      .groupBy(lawyers.state);
    const map = new Map<string, number>();
    for (const row of rows) {
      if (row.state) map.set(row.state, Number(row.total) || 0);
    }
    return map;
  });
}

export async function getCredentialCityCountsCached(
  credentials: readonly string[],
  stateName: string,
  stateSlug: string
): Promise<Map<string, number>> {
  const key = `hub:cred-cities:${credentials.join("|")}:${stateSlug}`;
  return cached(key, HUB_CACHE_TTL_SECONDS, async () => {
    const rows = await db
      .select({ city: lawyers.city, total: count() })
      .from(lawyers)
      .where(
        and(
          listableLawyer,
          hasAnyCredential(credentials),
          eq(lawyers.state, stateName),
          isNotNull(lawyers.city)
        )
      )
      .groupBy(lawyers.city);
    const bySlug = new Map<string, number>();
    for (const row of rows) {
      const canonical = resolveCanonicalCity(stateSlug, row.city);
      if (!canonical) continue;
      bySlug.set(canonical.slug, (bySlug.get(canonical.slug) ?? 0) + (Number(row.total) || 0));
    }
    return bySlug;
  });
}

export async function getCredentialLawyersPage(params: {
  credentials: readonly string[];
  stateName?: string;
  cityMatchNames?: readonly string[];
  page?: number;
  limit?: number;
}): Promise<PaginatedLawyers> {
  const page = Math.max(1, Math.floor(params.page ?? 1));
  const limit = Math.max(1, Math.min(50, Math.floor(params.limit ?? 20)));
  const conditions: SQL[] = [listableLawyer, hasAnyCredential(params.credentials)];
  if (params.stateName) conditions.push(eq(lawyers.state, params.stateName));
  const cf = cityFilter(lawyers.city, params.cityMatchNames);
  if (cf) conditions.push(cf);
  const where = and(...conditions);

  const [[{ total }], rows] = await Promise.all([
    db.select({ total: count() }).from(lawyers).where(where),
    db
      .select(HUB_LAWYER_SELECTION)
      .from(lawyers)
      .where(where)
      .orderBy(
        subscriptionTierOrderDesc(),
        sql`${lawyers.yearsAtBar} DESC NULLS LAST`,
        asc(lawyers.name),
        asc(lawyers.id)
      )
      .limit(limit)
      .offset((page - 1) * limit),
  ]);

  const numericTotal = Number(total) || 0;
  return {
    lawyers: await hydrateHubLawyers(rows),
    total: numericTotal,
    page,
    totalPages: Math.ceil(numericTotal / limit),
  };
}

// ---------------------------------------------------------------------------
// 3. Bank Panel Firm Hubs (`firms.bank_panels`)

export interface BankPanelSummaryItem {
  slug: string;
  name: string;
  description: string;
  firmCount: number;
  rawLowerValues: string[];
}

export async function getBankPanelSummary(): Promise<BankPanelSummaryItem[]> {
  return cached("hub:bank-panels:summary", HUB_CACHE_TTL_SECONDS, async () => {
    const rows = await db
      .select({
        rawBank: sql<string>`trim(bp)`,
        firmCount: sql<number>`count(distinct ${firms.id})`.mapWith(Number),
      })
      .from(sql`${firms} CROSS JOIN LATERAL unnest(${firms.bankPanels}) AS bp`)
      .where(and(isNotNull(firms.bankPanels), sql`trim(bp) <> ''`))
      .groupBy(sql`trim(bp)`);

    const bySlug = new Map<
      string,
      { slug: string; name: string; description: string; rawLowerSet: Set<string>; approxCount: number }
    >();

    for (const row of rows) {
      if (!row.rawBank) continue;
      const resolved = resolveBankPanel(row.rawBank);
      if (!resolved.slug) continue;
      const entry = bySlug.get(resolved.slug) ?? {
        slug: resolved.slug,
        name: resolved.name,
        description: resolved.description,
        rawLowerSet: new Set<string>(),
        approxCount: 0,
      };
      entry.rawLowerSet.add(row.rawBank.trim().toLowerCase());
      entry.approxCount += Number(row.firmCount) || 0;
      bySlug.set(resolved.slug, entry);
    }

    // Ensure curated banks always have their canonical aliases registered for exact lookup
    for (const def of BANK_PANEL_DEFINITIONS) {
      const existing = bySlug.get(def.slug);
      if (existing) {
        for (const alias of def.aliases) existing.rawLowerSet.add(alias.toLowerCase());
      }
    }

    return [...bySlug.values()]
      .map((entry) => ({
        slug: entry.slug,
        name: entry.name,
        description: entry.description,
        firmCount: entry.approxCount,
        rawLowerValues: [...entry.rawLowerSet],
      }))
      .sort((a, b) => b.firmCount - a.firmCount || a.name.localeCompare(b.name));
  });
}

export async function resolveBankPanelEntry(slug: string): Promise<BankPanelSummaryItem | null> {
  const summary = await getBankPanelSummary().catch(() => [] as BankPanelSummaryItem[]);
  const found = summary.find((item) => item.slug === slug);
  if (found) return found;
  const curated = getBankPanelDefinitionBySlug(slug);
  if (!curated) return null;
  return {
    slug: curated.slug,
    name: curated.name,
    description: curated.description,
    firmCount: 0,
    rawLowerValues: curated.aliases.map((a) => a.toLowerCase()),
  };
}

function firmMatchesBankPanel(rawLowerValues: readonly string[]): SQL {
  if (rawLowerValues.length === 0) return sql`false`;
  const list = sql.join(
    rawLowerValues.map((v) => sql`${v}`),
    sql`, `
  );
  return sql`EXISTS (
    SELECT 1 FROM unnest(${firms.bankPanels}) AS bp
    WHERE lower(trim(bp)) IN (${list})
  )`;
}

export async function getBankPanelStateCounts(
  bankSlug: string,
  rawLowerValues: readonly string[]
): Promise<Map<string, number>> {
  return cached(`hub:bank-panel-states:${bankSlug}`, HUB_CACHE_TTL_SECONDS, async () => {
    if (rawLowerValues.length === 0) return new Map();
    const rows = await db
      .select({ state: firms.state, total: count() })
      .from(firms)
      .where(and(isNotNull(firms.bankPanels), isNotNull(firms.state), firmMatchesBankPanel(rawLowerValues)))
      .groupBy(firms.state);
    const map = new Map<string, number>();
    for (const row of rows) {
      if (row.state) map.set(row.state, Number(row.total) || 0);
    }
    return map;
  });
}

export async function listBankPanelFirms(params: {
  rawLowerValues: readonly string[];
  stateName?: string;
  page?: number;
  limit?: number;
}): Promise<PaginatedFirms> {
  const page = Math.max(1, Math.floor(params.page ?? 1));
  const limit = Math.max(1, Math.min(50, Math.floor(params.limit ?? 20)));
  if (params.rawLowerValues.length === 0) return { firms: [], total: 0, page, totalPages: 0 };

  const conditions: SQL[] = [isNotNull(firms.bankPanels), firmMatchesBankPanel(params.rawLowerValues)];
  if (params.stateName) conditions.push(eq(firms.state, params.stateName));
  const where = and(...conditions);

  const [[{ total }], rows] = await Promise.all([
    db.select({ total: count() }).from(firms).where(where),
    db
      .select(HUB_FIRM_SELECTION)
      .from(firms)
      .where(where)
      .orderBy(sql`${firms.lawyerCount} DESC NULLS LAST`, asc(firms.name), asc(firms.id))
      .limit(limit)
      .offset((page - 1) * limit),
  ]);

  const numericTotal = Number(total) || 0;
  return {
    firms: rows.map(toHubFirmItem),
    total: numericTotal,
    page,
    totalPages: Math.ceil(numericTotal / limit),
  };
}

// ---------------------------------------------------------------------------
// 4. Language-Spoken Lawyer Hubs (`lawyers.languages`)

export interface LanguageSummaryItem {
  slug: string;
  name: string;
  nativeLabel?: string;
  description: string;
  lawyerCount: number;
  rawLowerValues: string[];
}

export async function getLanguageSummary(): Promise<LanguageSummaryItem[]> {
  return cached("hub:languages:summary", HUB_CACHE_TTL_SECONDS, async () => {
    const rows = await db
      .select({
        rawLang: sql<string>`trim(lang)`,
        lawyerCount: sql<number>`count(distinct ${lawyers.id})`.mapWith(Number),
      })
      .from(sql`${lawyers} CROSS JOIN LATERAL unnest(${lawyers.languages}) AS lang`)
      .where(and(listableLawyer, isNotNull(lawyers.languages), sql`trim(lang) <> ''`))
      .groupBy(sql`trim(lang)`);

    const bySlug = new Map<
      string,
      {
        slug: string;
        name: string;
        nativeLabel?: string;
        description: string;
        rawLowerSet: Set<string>;
        lawyerCount: number;
      }
    >();

    for (const row of rows) {
      if (!row.rawLang) continue;
      const resolved = resolveLanguage(row.rawLang);
      if (!resolved.slug) continue;
      const entry = bySlug.get(resolved.slug) ?? {
        slug: resolved.slug,
        name: resolved.name,
        nativeLabel: resolved.nativeLabel,
        description: resolved.description,
        rawLowerSet: new Set<string>(),
        lawyerCount: 0,
      };
      entry.rawLowerSet.add(row.rawLang.trim().toLowerCase());
      entry.lawyerCount += Number(row.lawyerCount) || 0;
      bySlug.set(resolved.slug, entry);
    }

    for (const def of LANGUAGE_DEFINITIONS) {
      const existing = bySlug.get(def.slug);
      if (existing) {
        for (const alias of def.aliases) existing.rawLowerSet.add(alias.toLowerCase());
      }
    }

    return [...bySlug.values()]
      .map((entry) => ({
        slug: entry.slug,
        name: entry.name,
        nativeLabel: entry.nativeLabel,
        description: entry.description,
        lawyerCount: entry.lawyerCount,
        rawLowerValues: [...entry.rawLowerSet],
      }))
      .sort((a, b) => b.lawyerCount - a.lawyerCount || a.name.localeCompare(b.name));
  });
}

export async function resolveLanguageEntry(slug: string): Promise<LanguageSummaryItem | null> {
  const summary = await getLanguageSummary().catch(() => [] as LanguageSummaryItem[]);
  const found = summary.find((item) => item.slug === slug);
  if (found) return found;
  const curated = getLanguageDefinitionBySlug(slug);
  if (!curated) return null;
  return {
    slug: curated.slug,
    name: curated.name,
    nativeLabel: curated.nativeLabel,
    description: curated.description,
    lawyerCount: 0,
    rawLowerValues: curated.aliases.map((a) => a.toLowerCase()),
  };
}

function lawyerSpeaksLanguage(rawLowerValues: readonly string[]): SQL {
  if (rawLowerValues.length === 0) return sql`false`;
  const list = sql.join(
    rawLowerValues.map((v) => sql`${v}`),
    sql`, `
  );
  return sql`EXISTS (
    SELECT 1 FROM unnest(${lawyers.languages}) AS lang
    WHERE lower(trim(lang)) IN (${list})
  )`;
}

export async function getLanguageStateCounts(
  langSlug: string,
  rawLowerValues: readonly string[]
): Promise<Map<string, number>> {
  return cached(`hub:lang-states:${langSlug}`, HUB_CACHE_TTL_SECONDS, async () => {
    if (rawLowerValues.length === 0) return new Map();
    const rows = await db
      .select({ state: lawyers.state, total: count() })
      .from(lawyers)
      .where(
        and(
          listableLawyer,
          isNotNull(lawyers.languages),
          isNotNull(lawyers.state),
          lawyerSpeaksLanguage(rawLowerValues)
        )
      )
      .groupBy(lawyers.state);
    const map = new Map<string, number>();
    for (const row of rows) {
      if (row.state) map.set(row.state, Number(row.total) || 0);
    }
    return map;
  });
}

export async function listLanguageLawyers(params: {
  rawLowerValues: readonly string[];
  stateName?: string;
  page?: number;
  limit?: number;
}): Promise<PaginatedLawyers> {
  const page = Math.max(1, Math.floor(params.page ?? 1));
  const limit = Math.max(1, Math.min(50, Math.floor(params.limit ?? 20)));
  if (params.rawLowerValues.length === 0) return { lawyers: [], total: 0, page, totalPages: 0 };

  const conditions: SQL[] = [
    listableLawyer,
    isNotNull(lawyers.languages),
    lawyerSpeaksLanguage(params.rawLowerValues),
  ];
  if (params.stateName) conditions.push(eq(lawyers.state, params.stateName));
  const where = and(...conditions);

  const [[{ total }], rows] = await Promise.all([
    db.select({ total: count() }).from(lawyers).where(where),
    db
      .select(HUB_LAWYER_SELECTION)
      .from(lawyers)
      .where(where)
      .orderBy(
        subscriptionTierOrderDesc(),
        sql`${lawyers.yearsAtBar} DESC NULLS LAST`,
        asc(lawyers.name),
        asc(lawyers.id)
      )
      .limit(limit)
      .offset((page - 1) * limit),
  ]);

  const numericTotal = Number(total) || 0;
  return {
    lawyers: await hydrateHubLawyers(rows),
    total: numericTotal,
    page,
    totalPages: Math.ceil(numericTotal / limit),
  };
}

// ---------------------------------------------------------------------------
// 5. Ranked & Legal Network Firms (`firms.rankings`, `firms.legal_networks`)

const HAS_RANKING_OR_NETWORK: SQL = sql`(
  (jsonb_typeof(${firms.rankings}) = 'array' AND jsonb_array_length(${firms.rankings}) > 0)
  OR coalesce(array_length(${firms.legalNetworks}, 1), 0) > 0
)`;

export interface RankedFirmsSummary {
  totalFirms: number;
  rankedCount: number;
  networkCount: number;
  topStates: { state: string; count: number }[];
}

export async function getRankedFirmsSummary(): Promise<RankedFirmsSummary> {
  return cached("hub:ranked-firms:summary", HUB_CACHE_TTL_SECONDS, async () => {
    const [[totals], stateRows] = await Promise.all([
      db
        .select({
          totalFirms: count(),
          rankedCount: sql<number>`count(*) FILTER (WHERE jsonb_typeof(${firms.rankings}) = 'array' AND jsonb_array_length(${firms.rankings}) > 0)`.mapWith(Number),
          networkCount: sql<number>`count(*) FILTER (WHERE coalesce(array_length(${firms.legalNetworks}, 1), 0) > 0)`.mapWith(Number),
        })
        .from(firms)
        .where(HAS_RANKING_OR_NETWORK),
      db
        .select({ state: firms.state, total: count() })
        .from(firms)
        .where(and(HAS_RANKING_OR_NETWORK, isNotNull(firms.state)))
        .groupBy(firms.state)
        .orderBy(sql`count(*) DESC`, asc(firms.state))
        .limit(8),
    ]);

    return {
      totalFirms: Number(totals?.totalFirms ?? 0),
      rankedCount: Number(totals?.rankedCount ?? 0),
      networkCount: Number(totals?.networkCount ?? 0),
      topStates: stateRows.flatMap((r) => (r.state ? [{ state: r.state, count: Number(r.total) || 0 }] : [])),
    };
  });
}

export async function listRankedFirms(params: {
  page?: number;
  limit?: number;
} = {}): Promise<PaginatedFirms> {
  const page = Math.max(1, Math.floor(params.page ?? 1));
  const limit = Math.max(1, Math.min(50, Math.floor(params.limit ?? 20)));

  const [[{ total }], rows] = await Promise.all([
    db.select({ total: count() }).from(firms).where(HAS_RANKING_OR_NETWORK),
    db
      .select(HUB_FIRM_SELECTION)
      .from(firms)
      .where(HAS_RANKING_OR_NETWORK)
      .orderBy(
        sql`CASE WHEN jsonb_typeof(${firms.rankings}) = 'array' THEN jsonb_array_length(${firms.rankings}) ELSE 0 END DESC`,
        sql`${firms.lawyerCount} DESC NULLS LAST`,
        asc(firms.name),
        asc(firms.id)
      )
      .limit(limit)
      .offset((page - 1) * limit),
  ]);

  const numericTotal = Number(total) || 0;
  return {
    firms: rows.map(toHubFirmItem),
    total: numericTotal,
    page,
    totalPages: Math.ceil(numericTotal / limit),
  };
}

// ---------------------------------------------------------------------------
// 6. Practice Area DB `seo_content` & Cached Counts

export interface PracticeAreaSeoRecord {
  slug: string;
  name: string;
  description: string | null;
  seoContent: string | null;
}

export async function getPracticeAreaSeoContent(slug: string): Promise<PracticeAreaSeoRecord | null> {
  return cached(`hub:pa-seo:${slug}`, HUB_CACHE_TTL_SECONDS, async () => {
    const [row] = await db
      .select({
        slug: practiceAreas.slug,
        name: practiceAreas.name,
        description: practiceAreas.description,
        seoContent: practiceAreas.seoContent,
      })
      .from(practiceAreas)
      .where(eq(practiceAreas.slug, slug))
      .limit(1);
    return row ?? null;
  });
}

export async function getAllPracticeAreaCountsCached(): Promise<Map<string, number>> {
  return cached("hub:all-pa-counts", HUB_CACHE_TTL_SECONDS, async () => {
    const rows = await db
      .select({
        slug: practiceAreas.slug,
        total: sql<number>`count(distinct ${lawyers.id})`.mapWith(Number),
      })
      .from(lawyerPracticeAreas)
      .innerJoin(practiceAreas, eq(lawyerPracticeAreas.practiceAreaId, practiceAreas.id))
      .innerJoin(lawyers, eq(lawyerPracticeAreas.lawyerId, lawyers.id))
      .where(and(listableLawyer, eq(practiceAreas.isUserFacing, true)))
      .groupBy(practiceAreas.slug);
    const map = new Map<string, number>();
    for (const row of rows) {
      map.set(row.slug, Number(row.total) || 0);
    }
    return map;
  });
}

/** Newly admitted lawyers count nationally (cached 15 min) for location/hub cross-links. */
export async function getNewlyAdmittedCountCached(): Promise<number> {
  return cached("hub:newly-admitted-count", HUB_CACHE_TTL_SECONDS, async () => {
    const [{ total }] = await db
      .select({ total: count() })
      .from(lawyers)
      .where(and(listableLawyer, lt(lawyers.yearsAtBar, 1)));
    return Number(total) || 0;
  });
}
