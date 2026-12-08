/**
 * Bahasa Malaysia (ms-MY) localization module for LawKita.
 *
 * Single source of truth for:
 * - Natural Bahasa Malaysia legal copy, UI labels, titles, meta descriptions,
 *   editorial paragraphs, and FAQs for all 16 Malaysian states, top 30 cities,
 *   all 20 Level-1 practice areas, all 5 credential services, and 7 calculators.
 * - Symmetric reciprocal `hreflang` alternates (`en-MY`, `ms-MY`, `x-default`).
 * - Indexable BM hub path catalog (`getMsStaticHubPaths()`) for the sitemap shard.
 * - Valid `ms-MY` Schema.org JSON-LD builders with null/undefined stripping.
 *
 * Integration note for BaseLayout.astro:
 * Once `seo-core`'s `BaseLayout.astro` accepts `lang="ms-MY"` and `hreflang`,
 * pages under `src/pages/ms/**` can pass `lang={MS_LOCALE}` and
 * `hreflang={alternates}` directly to `<BaseLayout>` instead of emitting them
 * in `MsHead.astro`. Until then, `MsHead.astro` emits
 * `<meta http-equiv="content-language" content="ms-MY">` and reciprocal
 * `<link rel="alternate" hreflang="...">` via `<Fragment slot="head">`.
 */

import { getAppUrl } from "@/lib/env";
import { notFound } from "@/lib/http";
import { CREDENTIAL_HUBS } from "@/lib/constants/credentials";
import { MALAYSIAN_STATES, getCityBySlug } from "@/lib/constants/locations";
import { PRACTICE_AREAS } from "@/lib/constants/practice-areas";
import { VERIFIED_ON } from "@/lib/tools/rates";
import { MAX_TITLE_LENGTH, TITLE_TEMPLATE_SUFFIX, truncateForDescription } from "@/lib/utils/seo";

export const MS_LOCALE = "ms-MY" as const;
export const EN_LOCALE = "en-MY" as const;

export const MS_TITLE_BUDGET = MAX_TITLE_LENGTH - TITLE_TEMPLATE_SUFFIX.length; // 50 chars
export const MS_DESCRIPTION_BUDGET = 155;

export interface HreflangAlternate {
  lang: "en-MY" | "ms-MY" | "x-default";
  href: string;
}

export interface MsFaqItem {
  question: string;
  answer: string;
}

export interface MsHubPathEntry {
  enPath: string;
  msPath: string;
  category: "core" | "state" | "city" | "practice" | "service" | "service-state" | "calculator";
  priority: number;
}

export interface MsStateInfo {
  slug: string;
  dbName: string;
  msName: string;
  region: "Semenanjung Malaysia" | "Wilayah Persekutuan" | "Malaysia Timur";
  barCommittee: string;
  courtSummary: string;
  intro: string;
  guideParagraphs: readonly string[];
  faqs: readonly MsFaqItem[];
}

export interface MsCityInfo {
  slug: string;
  stateSlug: string;
  dbName: string;
  msName: string;
  stateMsName: string;
  intro: string;
  localContext: string;
  faqs: readonly MsFaqItem[];
}

export interface MsPracticeAreaInfo {
  enSlug: string;
  /** Canonical URL slug under /ms/peguam/bidang/[area] (aligned with ms-hubs.xml). */
  msSlug: string;
  /** Natural Malay slug alias redirected 301 to the canonical msSlug. */
  msAliasSlug: string;
  enName: string;
  msName: string;
  shortDescription: string;
  directAnswer: string;
  overviewParagraphs: readonly string[];
  keyStatutes: readonly string[];
  faqs: readonly MsFaqItem[];
}

export interface MsServiceInfo {
  enSlug: string;
  /** Canonical URL slug under /ms/peguam/perkhidmatan/[service] (aligned with ms-hubs.xml). */
  msSlug: string;
  /** Natural Malay slug alias redirected 301 to the canonical msSlug. */
  msAliasSlug: string;
  enName: string;
  msName: string;
  /** Lead term for titles/headings (most searched BM phrase). */
  searchLead: string;
  credentials: readonly string[];
  summary: string;
  directAnswer: string;
  description: readonly string[];
  checklist: readonly string[];
  faqs: readonly MsFaqItem[];
}

export interface MsCalculatorInfo {
  enSlug: string;
  enPath: string;
  msSlug: string;
  msPath: string;
  name: string;
  metaTitle: string;
  description: string;
  summary: string;
  directAnswer: string;
  faqs: readonly MsFaqItem[];
}

// ============================================================================
// URL Normalization & Reciprocal Hreflang
// ============================================================================

/**
 * Normalize a site-relative path to match `trailingSlash: "never"` in Astro:
 * - Root "/" stays "/".
 * - All other paths have a single leading "/" and no trailing "/".
 * - Query strings (e.g., "?page=2") are preserved cleanly.
 */
export function normalizeSitePath(path: string): string {
  const trimmed = path.trim();
  const [rawPath, query] = trimmed.split("?");
  let cleanPath = rawPath.startsWith("/") ? rawPath : `/${rawPath}`;
  cleanPath = cleanPath.replace(/\/{2,}/g, "/");
  if (cleanPath.length > 1) {
    cleanPath = cleanPath.replace(/\/+$/, "");
  }
  return query ? `${cleanPath}?${query}` : cleanPath;
}

/** Build an absolute URL on the canonical origin evaluated at call time. */
export function toCanonicalAbsoluteUrl(path: string): string {
  const origin = getAppUrl();
  const normalized = normalizeSitePath(path);
  return `${origin}${normalized}`;
}

/**
 * Generate symmetric reciprocal `hreflang` alternates for an English / Malay pair.
 * Always emits `en-MY`, `ms-MY`, and `x-default` (pointing to `en-MY`), using
 * absolute URLs on `getAppUrl()` (default `https://lawkita.com`).
 */
export function buildHreflangAlternates(enPath: string, msPath: string): HreflangAlternate[] {
  const enUrl = toCanonicalAbsoluteUrl(enPath);
  const msUrl = toCanonicalAbsoluteUrl(msPath);
  return [
    { lang: EN_LOCALE, href: enUrl },
    { lang: MS_LOCALE, href: msUrl },
    { lang: "x-default", href: enUrl },
  ];
}

// ============================================================================
// Malay Formatting & Title/Description Budget Helpers
// ============================================================================

const MS_MONTHS = [
  "Januari",
  "Februari",
  "Mac",
  "April",
  "Mei",
  "Jun",
  "Julai",
  "Ogos",
  "September",
  "Oktober",
  "November",
  "Disember",
] as const;

/** Format ISO date ("2026-11-26") into natural Bahasa Malaysia ("26 November 2026"). */
export function formatMsIsoDate(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  const monthName = MS_MONTHS[(month ?? 1) - 1] ?? "";
  return `${day} ${monthName} ${year}`.trim();
}

/** Format whole numbers with Malaysian comma separators ("30,176"). */
export function formatMsNumber(n: number): string {
  return new Intl.NumberFormat("ms-MY").format(n);
}

/** Pick the first candidate that fits inside the 50-char page-title budget (60 chars with " | LawKita"). */
export function fitMsTitle(candidates: readonly string[], budget = MS_TITLE_BUDGET): string {
  const clean = candidates.map((c) => c.trim()).filter(Boolean);
  const hit = clean.find((c) => c.length <= budget);
  if (hit) return hit;
  const fallback = clean[clean.length - 1] ?? "Direktori Peguam Malaysia";
  if (fallback.length <= budget) return fallback;
  return `${fallback.slice(0, budget - 3).trim()}...`;
}

/** Fit a Malay meta description strictly within 155 characters. */
export function fitMsDescription(text: string, maxLength = MS_DESCRIPTION_BUDGET): string {
  return truncateForDescription(text.trim().replace(/\s+/g, " "), maxLength);
}

// ============================================================================
// Shared Bahasa Malaysia UI Labels
// ============================================================================

export const MS_UI = {
  brandTagline: "Direktori Peguam & Firma Guaman Malaysia",
  homeLabel: "Laman Utama",
  nav: [
    { label: "Laman Utama", href: "/ms" },
    { label: "Peguam", href: "/ms/peguam" },
    { label: "Firma Guaman", href: "/ms/firma" },
    { label: "Lokasi", href: "/ms/peguam/lokasi" },
    { label: "Bidang Undang-Undang", href: "/ms/peguam/bidang" },
    { label: "Perkhidmatan", href: "/ms/peguam/perkhidmatan" },
    { label: "Kalkulator", href: "/ms/kalkulator" },
  ] as const,
  switchToEnglish: "English Version",
  languageBadge: "Bahasa Malaysia",
  searchPlaceholderLawyers: "Cari nama peguam, firma guaman atau kata kunci...",
  searchPlaceholderFirms: "Cari nama firma guaman atau alamat...",
  searchButton: "Cari",
  resetFilters: "Set Semula",
  allStates: "Semua Negeri",
  allPracticeAreas: "Semua Bidang Undang-Undang",
  allExperience: "Semua Tahap Pengalaman",
  experienceOptions: [
    { value: "junior", label: "0–5 tahun di Majlis Peguam" },
    { value: "mid", label: "6–15 tahun di Majlis Peguam" },
    { value: "senior", label: "16+ tahun di Majlis Peguam" },
  ] as const,
  lawyerSortOptions: [
    { value: "relevance", label: "Paling Relevan" },
    { value: "experience", label: "Paling Berpengalaman" },
  ] as const,
  firmSortOptions: [
    { value: "lawyers", label: "Bilangan Peguam Terbanyak" },
    { value: "experience", label: "Purata Pengalaman Tertinggi" },
    { value: "name", label: "Susunan Abjad (A–Z)" },
  ] as const,
  verifiedBadge: "Disahkan",
  activeBarStatus: "Aktif di Majlis Peguam",
  yearsAtBar: (years: number) => `${years} tahun di Majlis Peguam`,
  lawyersCount: (count: number) => `${formatMsNumber(count)} peguam`,
  firmsCount: (count: number) => `${formatMsNumber(count)} firma guaman`,
  viewProfile: "Lihat Profil",
  viewFirm: "Lihat Firma",
  previousPage: "Sebelumnya",
  nextPage: "Seterusnya",
  pageOf: (page: number, totalPages: number) => `Halaman ${page} daripada ${totalPages}`,
  noResultsTitle: "Tiada rekod ditemui",
  noResultsBody:
    "Cuba ubah kata kunci carian, pilih negeri lain, atau layari senarai bidang undang-undang untuk mencari peguam berdaftar.",
  neutralDisclaimer:
    "Maklumat pada halaman ini bersifat rujukan umum berdasarkan rekod direktori awam dan bukannya nasihat undang-undang rasmi. Sahkan kelayakan serta status Sijil Amalan semasa dengan Majlis Peguam Malaysia atau pihak berkuasa negeri yang berkaitan sebelum melantik peguam.",
  calculatorDisclaimer:
    "Anggaran ini dijana berdasarkan jadual kadar berkanun Malaysia yang disahkan untuk tujuan perancangan awal sahaja dan bukan nasihat undang-undang atau cukai. Jumlah akhir mungkin berbeza mengikut pengecualian semasa, perbelanjaan luar jangka (disbursements), dan SST.",
  /** Translation of the English ToolShell notice, used by the BM pages of the four newer calculators. */
  calculatorGeneralNoticeLead: "Maklumat umum sahaja:",
  calculatorGeneralNotice:
    "Kalkulator ini memberikan anggaran berdasarkan jadual berkanun Malaysia yang diterbitkan untuk tujuan maklumat umum. Ia bukan nasihat undang-undang atau cukai, dan pengecualian, perbelanjaan (disbursements), SST atau fakta khusus sesuatu kes boleh mengubah jumlah sebenar. Dapatkan nasihat peguambela dan peguamcara yang berdaftar dengan Majlis Peguam Malaysia sebelum bertindak berdasarkan sebarang pengiraan.",
} as const;

// ============================================================================
// 16 Malaysian States (Bahasa Malaysia Copy)
// ============================================================================

export const MS_STATES: readonly MsStateInfo[] = [
  {
    slug: "kuala-lumpur",
    dbName: "Kuala Lumpur",
    msName: "Kuala Lumpur",
    region: "Wilayah Persekutuan",
    barCommittee: "Jawatankuasa Peguam Kuala Lumpur (KL Bar)",
    courtSummary:
      "Kompleks Mahkamah Kuala Lumpur di Jalan Tuanku Abdul Halim (Mahkamah Tinggi, Sesyen dan Majistret) serta Mahkamah Syariah Wilayah Persekutuan.",
    intro:
      "Kuala Lumpur merupakan pusat perundangan dan korporat utama di Malaysia yang menempatkan ibu pejabat firma guaman terbesar negara, peguam litigasi komersial, serta pengamal hartanah dan perbankan.",
    guideParagraphs: [
      "Peguambela dan Peguamcara yang beramal di Kuala Lumpur tertakluk kepada Akta Profesion Undang-Undang 1976 dan diselia oleh Majlis Peguam Malaysia serta Jawatankuasa Peguam Kuala Lumpur (KL Bar). Kebanyakan firma tertumpu di Pusat Bandar Kuala Lumpur (KLCC), Jalan Ampang, Bangsar, Damansara Heights, Mont Kiara, dan Cheras.",
      "Apabila memilih peguam di Kuala Lumpur, pastikan bidang pengkhususan firma selari dengan keperluan anda—sama ada pemindahmilikan hartanah (conveyancing), pertikaian komersial, undang-undang pekerjaan, keluarga, atau pembelaan jenayah—serta semak nombor keahlian Majlis Peguam yang aktif.",
    ],
    faqs: [
      {
        question: "Bagaimanakah cara menyemak sama ada peguam di Kuala Lumpur berdaftar secara sah?",
        answer:
          "Anda boleh menyemak profil peguam di LawKita dan memadankannya dengan direktori rasmi Majlis Peguam Malaysia bagi mengesahkan status Sijil Amalan (Practising Certificate) semasa.",
      },
      {
        question: "Di manakah kes mahkamah sivil dan jenayah di Kuala Lumpur didengar?",
        answer:
          "Kebanyakan kes sivil dan jenayah di Kuala Lumpur didengar di Kompleks Mahkamah Kuala Lumpur, Jalan Tuanku Abdul Halim, manakala hal kekeluargaan Islam didengar di Mahkamah Syariah Wilayah Persekutuan.",
      },
      {
        question: "Adakah kadar yuran guaman hartanah di Kuala Lumpur dikawal selia?",
        answer:
          "Ya. Yuran guaman bagi urusan jual beli hartanah dan perjanjian pinjaman di Semenanjung Malaysia dikawal di bawah Perintah Saraan Peguamcara 2023 (SRO 2023).",
      },
    ],
  },
  {
    slug: "selangor",
    dbName: "Selangor",
    msName: "Selangor",
    region: "Semenanjung Malaysia",
    barCommittee: "Jawatankuasa Peguam Selangor (Selangor Bar)",
    courtSummary:
      "Mahkamah Tinggi Shah Alam serta Mahkamah Sesyen dan Majistret di Petaling Jaya, Klang, Kajang, Ampang, Selayang, Sepang dan Kuala Selangor, bersama Mahkamah Syariah Negeri Selangor.",
    intro:
      "Selangor memiliki salah satu rangkaian peguam dan firma guaman terbesar di Malaysia, merangkumi hab perniagaan dan kediaman utama seperti Petaling Jaya, Shah Alam, Subang Jaya, Klang, Kajang, Puchong, Ampang, dan Cyberjaya.",
    guideParagraphs: [
      "Permintaan perkhidmatan guaman di Selangor sangat tinggi dalam urusan jual beli hartanah kediaman dan komersial, perjanjian sewa, pertikaian pekerjaan, perceraian sivil serta Syariah, dan penubuhan syarikat PKS. Semua pengamal sivil di Selangor berdaftar dengan Majlis Peguam Malaysia dan diwakili oleh Jawatankuasa Peguam Selangor.",
      "Untuk kes yang melibatkan Mahkamah Syariah Negeri Selangor, pastikan peguam yang dilantik mempunyai tauliah Peguam Syarie yang sah khusus bagi Negeri Selangor.",
    ],
    faqs: [
      {
        question: "Bandar manakah di Selangor yang mempunyai bilangan firma guaman paling ramai?",
        answer:
          "Petaling Jaya, Shah Alam, Subang Jaya, Klang, Puchong, dan Kajang menempatkan jumlah firma guaman serta peguam berdaftar tertinggi di Selangor.",
      },
      {
        question: "Bolehkah peguam dari Kuala Lumpur mewakili saya di mahkamah Selangor?",
        answer:
          "Ya. Peguambela dan Peguamcara Mahkamah Tinggi Malaya yang memegang Sijil Amalan sah boleh beramal di seluruh Semenanjung Malaysia termasuk Selangor dan Kuala Lumpur. Bagi kes Syariah, tauliah Peguam Syarie Negeri Selangor diperlukan.",
      },
      {
        question: "Apakah perkhidmatan guaman yang paling kerap dicari di Selangor?",
        answer:
          "Urusan pemindahmilikan hartanah (SPA dan MOT), Pesuruhjaya Sumpah, undang-undang keluarga, pertikaian pekerjaan, serta wasiat dan harta pusaka.",
      },
    ],
  },
  {
    slug: "penang",
    dbName: "Penang",
    msName: "Pulau Pinang",
    region: "Semenanjung Malaysia",
    barCommittee: "Jawatankuasa Peguam Pulau Pinang (Penang Bar)",
    courtSummary:
      "Mahkamah Tinggi Pulau Pinang di George Town serta Mahkamah Sesyen dan Majistret di Butterworth, Bukit Mertajam dan Balik Pulau.",
    intro:
      "Pulau Pinang menjadi pusat perkhidmatan guaman utama di Wilayah Utara Malaysia, dengan firma guaman berpengalaman di George Town, Butterworth, Bukit Mertajam, dan Bayan Lepas.",
    guideParagraphs: [
      "Sebagai hab perindustrian elektronik, perdagangan maritim, dan pembangunan hartanah strata, peguam di Pulau Pinang kerap mengendalikan urusan hartanah, kontrak komersial, harta intelek, undang-undang pekerjaan, serta tuntutan sivil dan keluarga.",
      "Pengguna di bahagian pulau mahupun Seberang Perai boleh menapis direktori mengikut bandar seperti George Town, Butterworth, atau Bukit Mertajam untuk mencari firma yang mudah dikunjungi.",
    ],
    faqs: [
      {
        question: "Di manakah lokasi utama firma guaman di Pulau Pinang?",
        answer:
          "Majoriti firma guaman di Pulau Pinang terletak di sekitar George Town (Lebuh Pantai, Lebuh Bishop, Jalan Sultan Ahmad Shah) serta di Butterworth dan Bukit Mertajam di Seberang Perai.",
      },
      {
        question: "Adakah yuran guaman jual beli hartanah di Pulau Pinang mengikut SRO 2023?",
        answer:
          "Ya, Pulau Pinang terletak di Semenanjung Malaysia dan tertakluk kepada skala yuran Perintah Saraan Peguamcara 2023 (SRO 2023).",
      },
    ],
  },
  {
    slug: "johor",
    dbName: "Johor",
    msName: "Johor",
    region: "Semenanjung Malaysia",
    barCommittee: "Jawatankuasa Peguam Johor (Johore Bar)",
    courtSummary:
      "Mahkamah Tinggi Johor Bahru dan Muar serta Mahkamah Sesyen dan Majistret di Batu Pahat, Kluang, Segamat, Kulai dan Kota Tinggi.",
    intro:
      "Johor merupakan hab guaman utama di selatan Semenanjung Malaysia yang melayani keperluan penduduk tempatan, pelabur hartanah Iskandar Malaysia, dan perniagaan rentas sempadan Singapura–Malaysia.",
    guideParagraphs: [
      "Firma guaman di Johor Bahru, Iskandar Puteri, Batu Pahat, dan Muar aktif dalam urusan hartanah termasuk pembelian oleh warga asing, kontrak perniagaan rentas sempadan, litigasi sivil, pembelaan jenayah, serta hal kekeluargaan dan pusaka.",
      "Pastikan anda menyemak lokasi pejabat firma dan bidang pengkhususan peguam sebelum membuat janji temu rundingan.",
    ],
    faqs: [
      {
        question: "Adakah peguam di Johor Bahru mengendalikan urusan hartanah pembeli asing?",
        answer:
          "Ya. Banyak firma pemindahmilikan di Johor Bahru dan Iskandar Puteri mengendalikan permohonan kelulusan kerajaan negeri serta taksiran duti setem bagi pembeli asing.",
      },
      {
        question: "Di manakah Mahkamah Tinggi bagi negeri Johor terletak?",
        answer:
          "Johor mempunyai Mahkamah Tinggi di Johor Bahru dan di Muar bagi mengendalikan kes sivil dan jenayah berbidang kuasa tinggi.",
      },
    ],
  },
  {
    slug: "perak",
    dbName: "Perak",
    msName: "Perak",
    region: "Semenanjung Malaysia",
    barCommittee: "Jawatankuasa Peguam Perak (Perak Bar)",
    courtSummary:
      "Mahkamah Tinggi Ipoh dan Taiping serta Mahkamah Sesyen dan Majistret di Teluk Intan, Manjung, Kuala Kangsar dan Kampar.",
    intro:
      "Perak mempunyai tradisi perundangan yang kukuh dengan tumpuan utama firma guaman di Ipoh, Taiping, Teluk Intan, Sitiawan, dan Seri Manjung.",
    guideParagraphs: [
      "Peguam berdaftar di Perak menawarkan pelbagai perkhidmatan termasuk pemindahmilikan tanah dan hartanah, pentadbiran harta pusaka serta probet, litigasi sivil, tuntutan kemalangan jalan raya, undang-undang keluarga, dan pembelaan jenayah.",
      "Semua pengamal guaman sivil di Perak bernaung di bawah Majlis Peguam Malaysia dan Jawatankuasa Peguam Perak yang berpusat di Ipoh.",
    ],
    faqs: [
      {
        question: "Bagaimanakah cara mencari peguam hartanah atau pusaka di Ipoh?",
        answer:
          "Layari halaman lokasi Ipoh atau tapis mengikut bidang Hartanah & Pemindahmilikan serta Wasiat & Harta Pusaka untuk melihat senarai peguam berdaftar di Perak.",
      },
      {
        question: "Di manakah kes Mahkamah Tinggi di Perak dibicarakan?",
        answer:
          "Kes Mahkamah Tinggi di Perak dibicarakan di Mahkamah Tinggi Ipoh atau Mahkamah Tinggi Taiping mengikut daerah tuntutan.",
      },
    ],
  },
  {
    slug: "negeri-sembilan",
    dbName: "Negeri Sembilan",
    msName: "Negeri Sembilan",
    region: "Semenanjung Malaysia",
    barCommittee: "Jawatankuasa Peguam Negeri Sembilan (NS Bar)",
    courtSummary:
      "Mahkamah Tinggi Seremban serta Mahkamah Sesyen dan Majistret di Seremban, Port Dickson, Kuala Pilah, Rembau dan Tampin.",
    intro:
      "Cari peguam dan firma guaman berdaftar di Negeri Sembilan merangkumi Seremban, Nilai, Port Dickson, Bahau, dan Tampin.",
    guideParagraphs: [
      "Pertumbuhan pesat kawasan kediaman di Seremban, Sendayan, dan Nilai menjadikan perkhidmatan guaman hartanah, pinjaman perumahan, perjanjian sewa, dan pentadbiran harta pusaka antara keperluan utama penduduk Negeri Sembilan.",
      "Untuk tanah adat di Negeri Sembilan, rujuk peguam tempatan yang arif dengan Enakmen Pemegang Adat serta prosedur Pejabat Tanah daerah yang berkaitan.",
    ],
    faqs: [
      {
        question: "Di manakah kebanyakan firma guaman Negeri Sembilan beroperasi?",
        answer:
          "Sebahagian besar firma guaman beroperasi di pusat bandar Seremban, Seremban 2, Nilai, dan Port Dickson.",
      },
      {
        question: "Adakah terdapat Pesuruhjaya Sumpah berdaftar di Seremban?",
        answer:
          "Ya. Anda boleh menyemak senarai peguam yang dilantik sebagai Pesuruhjaya Sumpah di Negeri Sembilan melalui halaman perkhidmatan Pesuruhjaya Sumpah.",
      },
    ],
  },
  {
    slug: "melaka",
    dbName: "Melaka",
    msName: "Melaka",
    region: "Semenanjung Malaysia",
    barCommittee: "Jawatankuasa Peguam Melaka (Malacca Bar)",
    courtSummary:
      "Kompleks Mahkamah Melaka di Ayer Keroh (Mahkamah Tinggi, Sesyen dan Majistret) serta Mahkamah Syariah Negeri Melaka.",
    intro:
      "Direktori peguam dan firma guaman berdaftar di Melaka meliputi Bandaraya Melaka, Ayer Keroh, Alor Gajah, dan Jasin.",
    guideParagraphs: [
      "Peguam di Melaka membantu individu dan perniagaan dalam urusan hartanah, tanah adat Melaka (MCL), litigasi sivil, tuntutan kemalangan, perceraian, serta penyediaan wasiat dan geran probet.",
      "Kompleks Mahkamah Melaka terletak di Ayer Keroh dan menempatkan Mahkamah Tinggi, Mahkamah Sesyen, serta Mahkamah Majistret negeri.",
    ],
    faqs: [
      {
        question: "Apakah jenis kes hartanah khas yang sering dikendalikan di Melaka?",
        answer:
          "Selain jual beli hartanah biasa, peguam di Melaka berpengalaman mengendalikan pindah milik tanah Adat Melaka (Malacca Customary Land / MCL) dan hartanah warisan.",
      },
      {
        question: "Di manakah lokasi Kompleks Mahkamah Melaka?",
        answer:
          "Kompleks Mahkamah Melaka terletak di Ayer Keroh, kira-kira 15 hingga 20 minit dari pusat Bandaraya Melaka.",
      },
    ],
  },
  {
    slug: "pahang",
    dbName: "Pahang",
    msName: "Pahang",
    region: "Semenanjung Malaysia",
    barCommittee: "Jawatankuasa Peguam Pahang (Pahang Bar)",
    courtSummary:
      "Mahkamah Tinggi Kuantan dan Temerloh serta Mahkamah Sesyen dan Majistret di Bentong, Raub, Jerantut dan Pekan.",
    intro:
      "Senarai peguam dan firma guaman berdaftar di Pahang merangkumi Kuantan, Temerloh, Bentong, Raub, Mentakab, dan Cameron Highlands.",
    guideParagraphs: [
      "Sebagai negeri terbesar di Semenanjung Malaysia, perkhidmatan guaman di Pahang berpusat di Kuantan dan Temerloh bagi menampung keperluan urusan tanah pertanian dan kediaman, perjanjian komersial, kes jenayah, serta hal kekeluargaan.",
      "Jawatankuasa Peguam Pahang menyelaras hal ehwal pengamal undang-undang sivil di seluruh negeri di bawah Majlis Peguam Malaysia.",
    ],
    faqs: [
      {
        question: "Di manakah pusat utama perkhidmatan guaman di Pahang?",
        answer:
          "Kuantan dan Temerloh merupakan dua pusat guaman utama di Pahang yang turut menempatkan Mahkamah Tinggi negeri.",
      },
      {
        question: "Bolehkah peguam di Kuantan mengendalikan urusan tanah di daerah lain dalam Pahang?",
        answer:
          "Ya. Peguam hartanah di Kuantan dan Temerloh lazimnya mengendalikan urusan Pejabat Tanah di seluruh daerah Pahang.",
      },
    ],
  },
  {
    slug: "terengganu",
    dbName: "Terengganu",
    msName: "Terengganu",
    region: "Semenanjung Malaysia",
    barCommittee: "Jawatankuasa Peguam Terengganu (Terengganu Bar)",
    courtSummary:
      "Mahkamah Tinggi Kuala Terengganu serta Mahkamah Sesyen dan Majistret di Kemaman, Dungun dan Besut, bersama Mahkamah Syariah Terengganu.",
    intro:
      "Cari peguam sivil, firma guaman, dan Peguam Syarie berdaftar di Terengganu termasuk Kuala Terengganu, Kemaman, Dungun, dan Kuala Nerus.",
    guideParagraphs: [
      "Peguam di Terengganu menyediakan khidmat guaman dalam urusan hartanah dan tanah rizab Melayu, kontrak industri minyak dan gas di Kemaman, tuntutan sivil, pembelaan jenayah, serta guaman Syariah.",
      "Bagi prosiding di Mahkamah Syariah Terengganu, pastikan peguam memegang tauliah Peguam Syarie Negeri Terengganu.",
    ],
    faqs: [
      {
        question: "Bandar manakah di Terengganu yang mempunyai firma guaman?",
        answer:
          "Firma guaman di Terengganu tertumpu di Kuala Terengganu, Kemaman (Chukai), Dungun, dan Jerteh.",
      },
      {
        question: "Apakah perbezaan antara peguam sivil dan Peguam Syarie di Terengganu?",
        answer:
          "Peguam sivil mewakili kes di Mahkamah Majistret, Sesyen dan Tinggi, manakala Peguam Syarie ditauliahkan negeri untuk mengendalikan kes kekeluargaan dan mal Islam di Mahkamah Syariah.",
      },
    ],
  },
  {
    slug: "kelantan",
    dbName: "Kelantan",
    msName: "Kelantan",
    region: "Semenanjung Malaysia",
    barCommittee: "Jawatankuasa Peguam Kelantan (Kelantan Bar)",
    courtSummary:
      "Mahkamah Tinggi Kota Bharu serta Mahkamah Sesyen dan Majistret di Pasir Mas, Tanah Merah, Machang dan Gua Musang, bersama Mahkamah Syariah Kelantan.",
    intro:
      "Direktori peguam dan firma guaman berdaftar di Kelantan merangkumi Kota Bharu, Pasir Mas, Tanah Merah, Machang, Tumpat, dan Pasir Puteh.",
    guideParagraphs: [
      "Urusan tanah di Kelantan mempunyai peruntukan khas di bawah Enakmen Tanah Kelantan 1938, justeru melantik peguam hartanah tempatan yang berpengalaman amat membantu melancarkan proses pindah milik dan gadaian.",
      "Selain urusan hartanah, firma di Kota Bharu dan daerah sekitar turut mengendalikan kes sivil, jenayah, kemalangan jalan raya, wasiat, serta guaman Syariah.",
    ],
    faqs: [
      {
        question: "Mengapakah peguam tempatan digalakkan bagi urusan tanah di Kelantan?",
        answer:
          "Urusan pindah milik tanah di Kelantan melibatkan syarat khusus Enakmen Tanah Kelantan termasuk kelulusan pihak berkuasa negeri dalam keadaan tertentu.",
      },
      {
        question: "Bagaimanakah cara mencari Peguam Syarie di Kota Bharu?",
        answer:
          "Anda boleh melayari halaman perkhidmatan Peguam Syarie di Kelantan untuk melihat peguam berdaftar yang direkodkan sebagai Peguam Syarie.",
      },
    ],
  },
  {
    slug: "kedah",
    dbName: "Kedah",
    msName: "Kedah",
    region: "Semenanjung Malaysia",
    barCommittee: "Jawatankuasa Peguam Kedah (Kedah Bar)",
    courtSummary:
      "Mahkamah Tinggi Alor Setar dan Sungai Petani serta Mahkamah Sesyen dan Majistret di Kulim, Langkawi dan Baling.",
    intro:
      "Cari peguam dan firma guaman berdaftar di Kedah meliputi Alor Setar, Sungai Petani, Kulim, Langkawi, dan Jitra.",
    guideParagraphs: [
      "Firma guaman di Kedah beroperasi secara meluas di Alor Setar sebagai pusat pentadbiran negeri, Sungai Petani sebagai bandar komersial terbesar, Kulim di sekitar taman perindustrian berteknologi tinggi, serta Langkawi bagi urusan pelancongan dan hartanah.",
      "Pengamal undang-undang sivil di Kedah berdaftar dengan Majlis Peguam Malaysia dan tertakluk kepada piawaian etika serta skala yuran SRO 2023 bagi urusan pemindahmilikan.",
    ],
    faqs: [
      {
        question: "Di manakah lokasi utama peguam berdaftar di Kedah?",
        answer:
          "Kebanyakan peguam berdaftar di Kedah berpusat di Alor Setar, Sungai Petani, Kulim, dan Langkawi.",
      },
      {
        question: "Adakah terdapat Mahkamah Tinggi di Sungai Petani?",
        answer:
          "Ya. Negeri Kedah mempunyai Mahkamah Tinggi di Alor Setar dan juga di Sungai Petani.",
      },
    ],
  },
  {
    slug: "perlis",
    dbName: "Perlis",
    msName: "Perlis",
    region: "Semenanjung Malaysia",
    barCommittee: "Jawatankuasa Peguam Perlis (Perlis Bar)",
    courtSummary:
      "Kompleks Mahkamah Kangar (Mahkamah Tinggi, Sesyen dan Majistret) serta Mahkamah Syariah Negeri Perlis.",
    intro:
      "Direktori peguam dan firma guaman berdaftar di Perlis merangkumi Kangar, Arau, dan Padang Besar.",
    guideParagraphs: [
      "Walaupun bersaiz kecil, Perlis mempunyai pengamal guaman berdaftar di sekitar Kangar dan Arau yang mengendalikan urusan hartanah, tuntutan sivil, pembelaan jenayah, pentadbiran harta pusaka, dan hal kekeluargaan.",
      "Penduduk Perlis juga boleh mendapatkan khidmat peguam dari negeri berjiran di Kedah bagi kes mahkamah sivil kerana peguam Semenanjung Malaysia mempunyai hak hadir di semua negeri Malaya.",
    ],
    faqs: [
      {
        question: "Di manakah kes mahkamah di Perlis dibicarakan?",
        answer:
          "Kes sivil dan jenayah di Perlis dibicarakan di Kompleks Mahkamah Kangar yang merangkumi Mahkamah Tinggi, Mahkamah Sesyen, dan Mahkamah Majistret.",
      },
      {
        question: "Bolehkah peguam dari Kedah atau Pulau Pinang mengendalikan kes di Kangar?",
        answer:
          "Ya. Semua Peguambela dan Peguamcara Mahkamah Tinggi Malaya yang memegang Sijil Amalan aktif boleh hadir di mahkamah sivil di Perlis.",
      },
    ],
  },
  {
    slug: "sabah",
    dbName: "Sabah",
    msName: "Sabah",
    region: "Malaysia Timur",
    barCommittee: "Persatuan Undang-Undang Sabah (Sabah Law Society)",
    courtSummary:
      "Mahkamah Tinggi Sabah dan Sarawak di Kota Kinabalu, Sandakan dan Tawau serta Mahkamah Sesyen, Majistret dan Mahkamah Anak Negeri.",
    intro:
      "Cari peguam dan firma guaman di Sabah merangkumi Kota Kinabalu, Sandakan, Tawau, Lahad Datu, Keningau, dan Penampang.",
    guideParagraphs: [
      "Amalan guaman di Sabah dikawal selia secara berasingan di bawah Ordinan Peguambela Sabah (Advocates Ordinance, Cap. 2) dengan badan profesionalnya iaitu Persatuan Undang-Undang Sabah (Sabah Law Society). Hanya peguam yang diterima masuk ke Mahkamah Tinggi Sabah dan Sarawak di Sabah boleh beramal di negeri ini.",
      "Urusan tanah dan hartanah di Sabah tertakluk kepada Ordinan Tanah Sabah (Sabah Land Ordinance) serta skala yuran tempatan yang berbeza daripada Perintah Saraan Peguamcara Semenanjung Malaysia.",
    ],
    faqs: [
      {
        question: "Bolehkah peguam dari Semenanjung Malaysia beramal terus di Sabah?",
        answer:
          "Tidak secara automatik. Peguam yang ingin beramal di Sabah perlu diterima masuk di bawah Ordinan Peguambela Sabah dan menjadi ahli Persatuan Undang-Undang Sabah (Sabah Law Society), kecuali dengan kebenaran khas (ad hoc) mahkamah.",
      },
      {
        question: "Adakah SRO 2023 terpakai bagi yuran guaman hartanah di Sabah?",
        answer:
          "Tidak. SRO 2023 hanya terpakai di Semenanjung Malaysia; urusan pemindahmilikan di Sabah mengikut skala yuran yang ditetapkan di Sabah.",
      },
    ],
  },
  {
    slug: "sarawak",
    dbName: "Sarawak",
    msName: "Sarawak",
    region: "Malaysia Timur",
    barCommittee: "Persatuan Peguambela Sarawak (Advocates Association of Sarawak)",
    courtSummary:
      "Mahkamah Tinggi Sabah dan Sarawak di Kuching, Sibu, Miri dan Bintulu serta Mahkamah Sesyen, Majistret dan Mahkamah Bumiputera.",
    intro:
      "Senarai peguam dan firma guaman di Sarawak meliputi Kuching, Miri, Sibu, Bintulu, Samarahan, dan Sarikei.",
    guideParagraphs: [
      "Pengamal undang-undang di Sarawak tertakluk kepada Ordinan Peguambela Sarawak (Advocates Ordinance Sarawak) dan diwakili oleh Persatuan Peguambela Sarawak (Advocates Association of Sarawak).",
      "Urusan tanah, hartanah, dan harta pusaka di Sarawak mempunyai rangka kerja perundangan tersendiri termasuk Kanun Tanah Sarawak (Sarawak Land Code) serta skala yuran guaman Sarawak yang berasingan daripada Semenanjung Malaysia.",
    ],
    faqs: [
      {
        question: "Siapakah yang boleh beramal sebagai peguam di Sarawak?",
        answer:
          "Hanya peguam yang diterima masuk di Mahkamah Tinggi Sabah dan Sarawak bagi negeri Sarawak serta memegang Sijil Amalan Sarawak yang sah.",
      },
      {
        question: "Adakah SRO 2023 terpakai di Sarawak?",
        answer:
          "Tidak. SRO 2023 hanya meliputi Semenanjung Malaysia. Rujuk peguam pemindahmilikan di Sarawak untuk jadual yuran guaman tempatan.",
      },
    ],
  },
  {
    slug: "putrajaya",
    dbName: "Putrajaya",
    msName: "Putrajaya",
    region: "Wilayah Persekutuan",
    barCommittee: "Jawatankuasa Peguam Kuala Lumpur (KL Bar)",
    courtSummary:
      "Istana Kehakiman Putrajaya (Mahkamah Persekutuan Malaysia dan Mahkamah Rayuan Malaysia) serta Mahkamah Majistret dan Mahkamah Syariah Putrajaya.",
    intro:
      "Putrajaya merupakan pusat pentadbiran persekutuan dan lokasi Istana Kehakiman yang menempatkan Mahkamah Persekutuan serta Mahkamah Rayuan Malaysia.",
    guideParagraphs: [
      "Peguam yang beroperasi di Putrajaya dan kawasan berhampiran seperti Cyberjaya, Bangi, dan Kajang banyak mengendalikan kes rayuan, undang-undang pentadbiran dan semakan kehakiman, kontrak kerajaan, serta urusan hartanah di sekitar Lembah Klang selatan.",
      "Pengamal sivil di Putrajaya berdaftar di bawah Majlis Peguam Malaysia dengan hak hadir di semua mahkamah di Semenanjung Malaysia.",
    ],
    faqs: [
      {
        question: "Apakah mahkamah tertinggi yang terletak di Putrajaya?",
        answer:
          "Istana Kehakiman di Presint 3, Putrajaya menempatkan Mahkamah Persekutuan Malaysia dan Mahkamah Rayuan Malaysia.",
      },
      {
        question: "Bolehkah saya melantik peguam dari Selangor atau Kuala Lumpur untuk kes di Putrajaya?",
        answer:
          "Ya. Peguambela dan Peguamcara yang memegang Sijil Amalan sah di Semenanjung Malaysia boleh mewakili klien di Putrajaya.",
      },
    ],
  },
  {
    slug: "labuan",
    dbName: "Labuan",
    msName: "Labuan",
    region: "Wilayah Persekutuan",
    barCommittee: "Persatuan Undang-Undang Sabah (Sabah Law Society)",
    courtSummary:
      "Mahkamah Tinggi, Mahkamah Sesyen dan Mahkamah Majistret Wilayah Persekutuan Labuan.",
    intro:
      "Cari peguam dan firma guaman di Wilayah Persekutuan Labuan bagi urusan komersial, kewangan antarabangsa Labuan IBFC, hartanah, dan litigasi sivil.",
    guideParagraphs: [
      "Sebagai Pusat Perniagaan dan Kewangan Antarabangsa (Labuan IBFC), keperluan perundangan di Labuan turut merangkumi struktur syarikat Labuan, pematuhan kawal selia kewangan, amanah, dan transaksi rentas sempadan di samping perkhidmatan guaman sivil dan hartanah tempatan.",
      "Amalan mahkamah di Wilayah Persekutuan Labuan berada di bawah bidang kuasa Mahkamah Tinggi Sabah dan Sarawak.",
    ],
    faqs: [
      {
        question: "Apakah bidang guaman khusus yang menonjol di Labuan?",
        answer:
          "Selain urusan sivil dan hartanah, Labuan terkenal dengan khidmat guaman korporat dan kewangan berkaitan entiti Labuan IBFC.",
      },
      {
        question: "Mahkamah Tinggi manakah yang mempunyai bidang kuasa di Labuan?",
        answer: "Wilayah Persekutuan Labuan berada di bawah bidang kuasa Mahkamah Tinggi Sabah dan Sarawak.",
      },
    ],
  },
];

// ============================================================================
// Top 30 Malaysian Cities (Bahasa Malaysia Copy)
// ============================================================================

export const MS_TOP_CITIES: readonly MsCityInfo[] = [
  {
    slug: "city-centre",
    stateSlug: "kuala-lumpur",
    dbName: "Kuala Lumpur City Centre",
    msName: "Pusat Bandar Kuala Lumpur",
    stateMsName: "Kuala Lumpur",
    intro:
      "Pusat Bandar Kuala Lumpur (KLCC, Jalan Ampang, Jalan Sultan Ismail dan Segitiga Emas) menempatkan firma guaman korporat, perbankan, litigasi komersial, dan hartanah terkemuka negara.",
    localContext:
      "Akses mudah ke Kompleks Mahkamah Kuala Lumpur, Bursa Malaysia, dan ibu pejabat bank utama menjadikan kawasan ini tumpuan utama urusan korporat dan komersial.",
    faqs: [
      {
        question: "Apakah bidang guaman utama firma di Pusat Bandar Kuala Lumpur?",
        answer:
          "Firma di KLCC dan pusat bandar banyak mengendalikan korporat dan M&A, perbankan dan kewangan Islam, litigasi komersial, timbang tara, serta hartanah komersial.",
      },
      {
        question: "Bagaimanakah cara menyemak nombor Majlis Peguam peguam di KL?",
        answer:
          "Buka profil peguam di LawKita untuk melihat maklumat keahlian Majlis Peguam, firma semasa, dan tahun kemasukan ke Majlis Peguam.",
      },
    ],
  },
  {
    slug: "bangsar",
    stateSlug: "kuala-lumpur",
    dbName: "Bangsar",
    msName: "Bangsar",
    stateMsName: "Kuala Lumpur",
    intro:
      "Bangsar dan Bangsar South menjadi hab firma guaman butik serta sederhana yang menawarkan khidmat hartanah, undang-undang keluarga, pekerjaan, harta intelek, dan komersial.",
    localContext:
      "Kedudukannya yang strategik antara Kuala Lumpur dan Petaling Jaya memudahkan klien dari seluruh Lembah Klang mendapatkan rundingan guaman.",
    faqs: [
      {
        question: "Adakah terdapat peguam keluarga dan hartanah di Bangsar?",
        answer:
          "Ya. Banyak firma guaman di Bangsar dan Bangsar South mengendalikan urusan jual beli hartanah, perceraian, hak penjagaan anak, serta pertikaian pekerjaan.",
      },
      {
        question: "Bolehkah saya mencari Pesuruhjaya Sumpah berhampiran Bangsar?",
        answer:
          "Ya, semak senarai Pesuruhjaya Sumpah di Kuala Lumpur untuk mencari peguam bertauliah berdekatan Bangsar.",
      },
    ],
  },
  {
    slug: "mont-kiara",
    stateSlug: "kuala-lumpur",
    dbName: "Mont Kiara",
    msName: "Mont Kiara",
    stateMsName: "Kuala Lumpur",
    intro:
      "Mont Kiara dan Solaris Dutamas terletak bersebelahan Kompleks Mahkamah Kuala Lumpur, menjadikannya lokasi pilihan firma litigasi, imigresen, hartanah, dan kekeluargaan.",
    localContext:
      "Berdekatan Kompleks Mahkamah Jalan Duta serta komuniti ekspatriat menjadikan firma di Mont Kiara berpengalaman dalam urusan hartanah strata, visa/imigresen, dan litigasi sivil.",
    faqs: [
      {
        question: "Mengapakah banyak firma litigasi memilih lokasi Mont Kiara dan Solaris Dutamas?",
        answer:
          "Lokasi ini berada hanya beberapa minit dari Kompleks Mahkamah Kuala Lumpur di Jalan Tuanku Abdul Halim.",
      },
      {
        question: "Adakah firma di Mont Kiara mengendalikan urusan imigresen dan hartanah warga asing?",
        answer:
          "Ya, banyak firma di kawasan ini mempunyai pengalaman dalam pas ekspatriat, pembelian hartanah oleh pembeli asing, dan perjanjian sewa.",
      },
    ],
  },
  {
    slug: "petaling-jaya",
    stateSlug: "selangor",
    dbName: "Petaling Jaya",
    msName: "Petaling Jaya",
    stateMsName: "Selangor",
    intro:
      "Petaling Jaya merupakan hab firma guaman terbesar di Selangor, meliputi Damansara Utama, Mutiara Damansara, Kota Damansara, Kelana Jaya, SS2, dan Bandar Utama.",
    localContext:
      "Menempatkan Mahkamah Sesyen dan Majistret Petaling Jaya serta ribuan syarikat komersial, menjadikannya pusat perkhidmatan guaman hartanah, korporat, keluarga, dan litigasi.",
    faqs: [
      {
        question: "Apakah perkhidmatan guaman paling dicari di Petaling Jaya?",
        answer:
          "Urusan pemindahmilikan hartanah (SPA & MOT), undang-undang pekerjaan, pertikaian kontrak PKS, undang-undang keluarga, dan wasiat.",
      },
      {
        question: "Di manakah lokasi mahkamah di Petaling Jaya?",
        answer:
          "Mahkamah Sesyen dan Majistret Petaling Jaya terletak di Jalan Yong Shook Lin, Seksyen 52, Petaling Jaya.",
      },
    ],
  },
  {
    slug: "shah-alam",
    stateSlug: "selangor",
    dbName: "Shah Alam",
    msName: "Shah Alam",
    stateMsName: "Selangor",
    intro:
      "Shah Alam ialah ibu negeri Selangor dan pusat kehakiman negeri yang menempatkan Mahkamah Tinggi Shah Alam serta Mahkamah Syariah Selangor.",
    localContext:
      "Kehadiran Mahkamah Tinggi, Pejabat Tanah dan Galian Selangor (PTGS), serta kawasan perindustrian menjadikan Shah Alam tumpuan peguam litigasi, hartanah, jenayah, dan Peguam Syarie.",
    faqs: [
      {
        question: "Mengapakah ramai melantik peguam yang berpejabat di Shah Alam?",
        answer:
          "Firma di Shah Alam berada berhampiran Mahkamah Tinggi Shah Alam, Mahkamah Syariah Selangor, dan Pejabat Tanah dan Galian Selangor.",
      },
      {
        question: "Adakah terdapat Peguam Syarie berdaftar di Shah Alam?",
        answer:
          "Ya. Shah Alam mempunyai ramai Peguam Syarie bertauliah Negeri Selangor bagi kes perceraian, nafkah, hadanah, dan faraid.",
      },
    ],
  },
  {
    slug: "subang-jaya",
    stateSlug: "selangor",
    dbName: "Subang Jaya",
    msName: "Subang Jaya",
    stateMsName: "Selangor",
    intro:
      "Subang Jaya, USJ, dan Bandar Sunway menempatkan puluhan firma guaman yang berkhidmat untuk pemilik rumah, usahawan PKS, serta komuniti perniagaan Lembah Klang.",
    localContext:
      "Firma di Subang Jaya aktif mengendalikan urusan jual beli hartanah sub-sale dan projek baharu, perjanjian sewa, undang-undang pekerjaan, dan pertikaian sivil.",
    faqs: [
      {
        question: "Bagaimanakah cara mencari peguam hartanah di Subang Jaya?",
        answer:
          "Layari senarai peguam berdaftar di Subang Jaya dan semak kepakaran mereka dalam Hartanah & Pemindahmilikan serta panel bank.",
      },
      {
        question: "Adakah kadar duti setem dan yuran guaman di Subang Jaya sama dengan KL?",
        answer:
          "Ya. Kedua-duanya tertakluk kepada Akta Setem 1949 dan Perintah Saraan Peguamcara 2023 (SRO 2023).",
      },
    ],
  },
  {
    slug: "klang",
    stateSlug: "selangor",
    dbName: "Klang",
    msName: "Klang",
    stateMsName: "Selangor",
    intro:
      "Klang merupakan bandar diraja Selangor dan hab pelabuhan terbesar Malaysia, dengan firma guaman berpengalaman dalam maritim, komersial, hartanah, jenayah, dan litigasi.",
    localContext:
      "Berdekatan Pelabuhan Klang serta Mahkamah Sesyen dan Majistret Klang, banyak firma tempatan turut mengendalikan urusan logistik, perkapalan, dan hartanah industri.",
    faqs: [
      {
        question: "Apakah jenis perkhidmatan guaman utama di Klang?",
        answer:
          "Selain hartanah kediaman dan kes jenayah/sivil, firma di Klang turut menangani urusan komersial, perkilangan, dan perkapalan.",
      },
      {
        question: "Adakah terdapat mahkamah di Klang?",
        answer: "Ya, Mahkamah Sesyen dan Majistret Klang beroperasi di pusat bandar Klang.",
      },
    ],
  },
  {
    slug: "kajang",
    stateSlug: "selangor",
    dbName: "Kajang",
    msName: "Kajang",
    stateMsName: "Selangor",
    intro:
      "Kajang dan kawasan sekitarnya seperti Bandar Baru Bangi dan Semenyih menawarkan akses kepada firma guaman hartanah, kekeluargaan, jenayah, dan Syariah.",
    localContext:
      "Mahkamah Sesyen dan Majistret Kajang serta pembangunan perumahan baharu di koridor selatan Selangor memacu permintaan peguam pemindahmilikan dan litigasi tempatan.",
    faqs: [
      {
        question: "Adakah peguam di Kajang mengendalikan urusan rumah pertama?",
        answer:
          "Ya. Firma pemindahmilikan di Kajang kerap mengendalikan SPA, pinjaman bank, dan tuntutan pengecualian duti setem pembeli rumah pertama yang layak.",
      },
      {
        question: "Bolehkah saya mendapatkan khidmat Peguam Syarie di Kajang?",
        answer:
          "Ya, anda boleh menyemak senarai Peguam Syarie di Selangor yang berkhidmat bagi kawasan Kajang dan Hulu Langat.",
      },
    ],
  },
  {
    slug: "puchong",
    stateSlug: "selangor",
    dbName: "Puchong",
    msName: "Puchong",
    stateMsName: "Selangor",
    intro:
      "Puchong menempatkan firma guaman komersial dan hartanah yang meluas di Bandar Puteri, Pusat Bandar Puchong, dan IOI Boulevard.",
    localContext:
      "Akses mudah dari Subang Jaya, Seri Kembangan, dan Cyberjaya menjadikan Puchong pilihan popular bagi urusan pemindahmilikan hartanah, kontrak perniagaan, dan kutipan hutang.",
    faqs: [
      {
        question: "Apakah kepakaran utama firma guaman di Puchong?",
        answer:
          "Majoriti firma di Puchong mengkhusus dalam pemindahmilikan hartanah, perjanjian pinjaman bank, kontrak PKS, undang-undang keluarga, dan litigasi sivil.",
      },
      {
        question: "Bagaimanakah cara mengira kos guaman membeli rumah di Puchong?",
        answer:
          "Gunakan Kalkulator Yuran Guaman SRO 2023 dan Kalkulator Duti Setem LawKita untuk anggaran awal kos pindah milik dan pinjaman.",
      },
    ],
  },
  {
    slug: "ampang",
    stateSlug: "selangor",
    dbName: "Ampang",
    msName: "Ampang",
    stateMsName: "Selangor",
    intro:
      "Ampang menawarkan pelbagai firma guaman berdaftar di kawasan Ampang Point, Pandan Indah, dan Taman Melawati untuk urusan sivil, hartanah, jenayah, serta kekeluargaan.",
    localContext:
      "Berhampiran Mahkamah Sesyen dan Majistret Ampang serta pusat bandar Kuala Lumpur, firma di sini melayani klien di sebelah timur Lembah Klang.",
    faqs: [
      {
        question: "Adakah terdapat mahkamah di Ampang?",
        answer: "Ya, Mahkamah Sesyen dan Majistret Ampang mengendalikan kes sivil dan jenayah bagi daerah berkenaan.",
      },
      {
        question: "Bolehkah peguam di Ampang menguruskan kes di Kuala Lumpur?",
        answer: "Ya. Peguam berdaftar di Semenanjung Malaysia boleh mewakili klien di Selangor mahupun Kuala Lumpur.",
      },
    ],
  },
  {
    slug: "cyberjaya",
    stateSlug: "selangor",
    dbName: "Cyberjaya",
    msName: "Cyberjaya",
    stateMsName: "Selangor",
    intro:
      "Cyberjaya merupakan hab teknologi dan digital Malaysia yang menempatkan firma guaman dengan tumpuan pada undang-undang siber, perlindungan data PDPA, korporat, dan hartanah.",
    localContext:
      "Berjiran dengan Putrajaya, peguam di Cyberjaya banyak membantu syarikat pemula (startup), syarikat teknologi, serta pemilik hartanah di daerah Sepang.",
    faqs: [
      {
        question: "Apakah bidang guaman khusus yang banyak diperlukan di Cyberjaya?",
        answer:
          "Undang-undang teknologi dan pematuhan Akta Perlindungan Data Peribadi (PDPA), kontrak perisian, harta intelek, dan pemindahmilikan hartanah.",
      },
      {
        question: "Adakah peguam di Cyberjaya juga mengendalikan kes di Putrajaya?",
        answer: "Ya, kedudukan Cyberjaya yang bersebelahan Putrajaya memudahkan urusan di Istana Kehakiman dan agensi persekutuan.",
      },
    ],
  },
  {
    slug: "george-town",
    stateSlug: "penang",
    dbName: "George Town",
    msName: "George Town",
    stateMsName: "Pulau Pinang",
    intro:
      "George Town ialah pusat perundangan bersejarah Pulau Pinang yang menempatkan Mahkamah Tinggi Pulau Pinang dan sebahagian besar firma guaman utama di bahagian pulau.",
    localContext:
      "Kawasan sekitar Lebuh Pantai, Lebuh Bishop, dan Jalan Sultan Ahmad Shah menjadi tumpuan firma litigasi, hartanah, korporat, wasiat, dan tuntutan kemalangan.",
    faqs: [
      {
        question: "Di manakah lokasi Mahkamah Tinggi di George Town?",
        answer: "Mahkamah Tinggi Pulau Pinang terletak di Lebuh Light, George Town.",
      },
      {
        question: "Apakah bidang kepakaran firma guaman di George Town?",
        answer:
          "Firma di George Town merangkumi spektrum penuh termasuk hartanah dan strata, litigasi sivil, korporat, jenayah, keluarga, serta probet dan pusaka.",
      },
    ],
  },
  {
    slug: "butterworth",
    stateSlug: "penang",
    dbName: "Butterworth",
    msName: "Butterworth",
    stateMsName: "Pulau Pinang",
    intro:
      "Butterworth menjadi pusat guaman utama di Seberang Perai yang menempatkan Mahkamah Sesyen dan Majistret Butterworth serta firma hartanah, sivil, dan jenayah.",
    localContext:
      "Terletak berhampiran Pelabuhan Pulau Pinang dan kawasan perindustrian Perai, firma di Butterworth melayani penduduk serta perniagaan di tanah besar Pulau Pinang.",
    faqs: [
      {
        question: "Adakah terdapat firma guaman hartanah dan komersial di Butterworth?",
        answer:
          "Ya. Firma di Butterworth aktif mengendalikan jual beli hartanah, pinjaman perumahan, tuntutan kemalangan, serta kontrak komersial.",
      },
      {
        question: "Bolehkah peguam Butterworth mengendalikan kes Mahkamah Tinggi di George Town?",
        answer: "Ya. Peguam berdaftar Pulau Pinang beramal di kedua-dua bahagian pulau dan Seberang Perai.",
      },
    ],
  },
  {
    slug: "bukit-mertajam",
    stateSlug: "penang",
    dbName: "Bukit Mertajam",
    msName: "Bukit Mertajam",
    stateMsName: "Pulau Pinang",
    intro:
      "Bukit Mertajam ialah pusat komersial utama Seberang Perai Tengah dengan rangkaian firma guaman bagi urusan hartanah, perniagaan PKS, keluarga, dan pusaka.",
    localContext:
      "Menempatkan Mahkamah Majistret Bukit Mertajam serta kawasan perniagaan Autocity dan Icon City yang pesat membangun.",
    faqs: [
      {
        question: "Apakah urusan guaman biasa di Bukit Mertajam?",
        answer:
          "Pemindahmilikan hartanah kediaman dan kilang, perjanjian sewa komersial, tuntutan sivil, wasiat, serta perceraian.",
      },
      {
        question: "Bagaimanakah cara mencari Pesuruhjaya Sumpah di Bukit Mertajam?",
        answer: "Semak halaman Pesuruhjaya Sumpah Pulau Pinang untuk menyemak peguam bertauliah berdekatan anda.",
      },
    ],
  },
  {
    slug: "johor-bahru",
    stateSlug: "johor",
    dbName: "Johor Bahru",
    msName: "Johor Bahru",
    stateMsName: "Johor",
    intro:
      "Johor Bahru ialah pusat perundangan terbesar di selatan Malaysia, menempatkan Mahkamah Tinggi Johor Bahru dan ratusan firma guaman komersial, hartanah, serta litigasi.",
    localContext:
      "Aktiviti pelaburan rentas sempadan Johor–Singapura dan pembangunan hartanah pesat mewujudkan permintaan tinggi bagi peguam hartanah, korporat, pekerjaan, dan keluarga.",
    faqs: [
      {
        question: "Apakah perkhidmatan guaman utama di Johor Bahru?",
        answer:
          "Pemindahmilikan hartanah tempatan dan pembeli asing, penubuhan syarikat, litigasi komersial, undang-undang keluarga, pembelaan jenayah, dan wasiat.",
      },
      {
        question: "Di manakah lokasi Mahkamah Tinggi Johor Bahru?",
        answer: "Kompleks Mahkamah Johor Bahru terletak di Menara Cyberport / Jalan Ayer Molek di pusat bandar Johor Bahru.",
      },
    ],
  },
  {
    slug: "iskandar-puteri",
    stateSlug: "johor",
    dbName: "Iskandar Puteri",
    msName: "Iskandar Puteri",
    stateMsName: "Johor",
    intro:
      "Iskandar Puteri (termasuk Bukit Indah, Medini dan Nusajaya) menempatkan firma guaman moden yang memberi tumpuan pada hartanah, komersial, dan pelaburan rentas sempadan.",
    localContext:
      "Pembangunan pesat perbandaran kediaman dan taman perindustrian di koridor barat Johor Bahru menjadikan firma tempatan mahir dalam transaksi SPA, MOT, dan pajakan komersial.",
    faqs: [
      {
        question: "Adakah peguam di Iskandar Puteri mengendalikan transaksi hartanah di Medini dan Bukit Indah?",
        answer:
          "Ya. Firma di Iskandar Puteri berpengalaman mengendalikan perjanjian jual beli, pajakan, dan kelulusan pihak berkuasa negeri di zon Iskandar Malaysia.",
      },
      {
        question: "Bolehkah peguam Iskandar Puteri hadir di Mahkamah Johor Bahru?",
        answer: "Ya, semua peguam berdaftar di Johor boleh mewakili klien di mahkamah seluruh Semenanjung Malaysia.",
      },
    ],
  },
  {
    slug: "batu-pahat",
    stateSlug: "johor",
    dbName: "Batu Pahat",
    msName: "Batu Pahat",
    stateMsName: "Johor",
    intro:
      "Batu Pahat merupakan pusat komersial dan perindustrian utama di Johor barat dengan firma guaman berpengalaman dalam hartanah, perniagaan, pusaka, dan litigasi.",
    localContext:
      "Menempatkan Mahkamah Sesyen dan Majistret Batu Pahat bagi memudahkan urusan pendakwaan, tuntutan sivil, dan pentadbiran harta pusaka penduduk setempat.",
    faqs: [
      {
        question: "Apakah bidang guaman yang lazim ditawarkan di Batu Pahat?",
        answer:
          "Urusan pemindahmilikan hartanah dan tanah pertanian, perjanjian pinjaman bank, wasiat dan probet, tuntutan kemalangan, serta kes sivil dan jenayah.",
      },
      {
        question: "Adakah terdapat mahkamah di Batu Pahat?",
        answer: "Ya, Batu Pahat mempunyai Mahkamah Sesyen dan Mahkamah Majistret sendiri.",
      },
    ],
  },
  {
    slug: "muar",
    stateSlug: "johor",
    dbName: "Muar",
    msName: "Muar",
    stateMsName: "Johor",
    intro:
      "Muar menempatkan Mahkamah Tinggi Muar yang melayani utara Johor, bersama firma guaman berpengalaman dalam litigasi sivil, jenayah, hartanah, dan harta pusaka.",
    localContext:
      "Sebagai pusat kehakiman bagi daerah Muar, Tangkak, Batu Pahat dan Segamat, banyak kes Mahkamah Tinggi dibicarakan di bandar diraja ini.",
    faqs: [
      {
        question: "Mengapakah Muar penting dari sudut kehakiman di Johor?",
        answer: "Muar menempatkan salah satu daripada dua Mahkamah Tinggi di negeri Johor selain Johor Bahru.",
      },
      {
        question: "Bagaimanakah cara mencari peguam jenayah atau sivil di Muar?",
        answer: "Lihat senarai peguam berdaftar di Muar dan semak bidang pengkhususan serta tempoh pengalaman di Majlis Peguam.",
      },
    ],
  },
  {
    slug: "ipoh",
    stateSlug: "perak",
    dbName: "Ipoh",
    msName: "Ipoh",
    stateMsName: "Perak",
    intro:
      "Ipoh ialah ibu negeri Perak dan pusat utama komuniti guaman negeri yang menempatkan Mahkamah Tinggi Ipoh serta pejabat Jawatankuasa Peguam Perak.",
    localContext:
      "Firma guaman di sekitar Greentown, Jalan Panglima Bukit Gantang Wahab, dan Ipoh Garden mengendalikan hartanah, probet, litigasi sivil, kemalangan jalan raya, dan kes jenayah.",
    faqs: [
      {
        question: "Di manakah kawasan tumpuan firma guaman di Ipoh?",
        answer:
          "Banyak firma guaman di Ipoh terletak di kawasan Greentown Business Centre, pusat bandar lama, dan sepanjang Jalan Sultan Idris Shah.",
      },
      {
        question: "Adakah terdapat peguam berbahasa Melayu, Inggeris, Mandarin dan Tamil di Ipoh?",
        answer:
          "Ya. Peguam berdaftar di Ipoh melayani masyarakat berbilang kaum di Perak dalam pelbagai bahasa utama Malaysia.",
      },
    ],
  },
  {
    slug: "taiping",
    stateSlug: "perak",
    dbName: "Taiping",
    msName: "Taiping",
    stateMsName: "Perak",
    intro:
      "Taiping menempatkan Mahkamah Tinggi Taiping serta firma guaman mapan yang berkhidmat untuk penduduk utara Perak termasuk Kamunting, Kuala Kangsar, dan Parit Buntar.",
    localContext:
      "Firma di Taiping berpengalaman dalam urusan hartanah, tuntutan sivil, pembelaan jenayah, undang-undang keluarga, serta permohonan probet dan surat kuasa mentadbir.",
    faqs: [
      {
        question: "Adakah Taiping mempunyai Mahkamah Tinggi sendiri?",
        answer: "Ya. Mahkamah Tinggi Taiping mengendalikan kes berbidang kuasa tinggi bagi utara Perak.",
      },
      {
        question: "Apakah perkhidmatan utama peguam di Taiping?",
        answer: "Pemindahmilikan hartanah, pentadbiran harta pusaka, litigasi sivil, tuntutan kemalangan, dan kes jenayah.",
      },
    ],
  },
  {
    slug: "seremban",
    stateSlug: "negeri-sembilan",
    dbName: "Seremban",
    msName: "Seremban",
    stateMsName: "Negeri Sembilan",
    intro:
      "Seremban ialah ibu negeri Negeri Sembilan yang menempatkan Kompleks Mahkamah Seremban dan majoriti firma guaman berdaftar di negeri ini.",
    localContext:
      "Kawasan Seremban 2 dan pusat bandar Seremban menempatkan firma pemindahmilikan hartanah, litigasi, guaman keluarga, dan Peguam Syarie.",
    faqs: [
      {
        question: "Di manakah Kompleks Mahkamah Seremban terletak?",
        answer: "Kompleks Mahkamah Seremban terletak di Seremban 2 dan menempatkan Mahkamah Tinggi, Sesyen, serta Majistret.",
      },
      {
        question: "Bolehkah peguam Seremban mengendalikan urusan hartanah di Nilai dan Sendayan?",
        answer: "Ya. Firma guaman di Seremban secara rutin mengendalikan transaksi hartanah di seluruh Negeri Sembilan.",
      },
    ],
  },
  {
    slug: "melaka-city",
    stateSlug: "melaka",
    dbName: "Melaka City",
    msName: "Bandaraya Melaka",
    stateMsName: "Melaka",
    intro:
      "Bandaraya Melaka menempatkan majoriti firma guaman negeri termasuk di kawasan Melaka Raya, Kota Laksamana, dan pusat bandar bersejarah.",
    localContext:
      "Firma di Bandaraya Melaka aktif dalam pemindahmilikan hartanah, perjanjian sewa komersial, tuntutan sivil, wasiat, dan litigasi di Kompleks Mahkamah Ayer Keroh.",
    faqs: [
      {
        question: "Di manakah lokasi tumpuan pejabat guaman di Bandaraya Melaka?",
        answer: "Kebanyakan pejabat firma guaman terletak di Taman Melaka Raya, Kota Laksamana, dan sekitar pusat bandar Melaka.",
      },
      {
        question: "Adakah peguam di Bandaraya Melaka mengendalikan pindah milik tanah MCL?",
        answer: "Ya, firma tempatan Melaka arif dengan syarat pindah milik dan gadaian tanah Adat Melaka (MCL).",
      },
    ],
  },
  {
    slug: "kuantan",
    stateSlug: "pahang",
    dbName: "Kuantan",
    msName: "Kuantan",
    stateMsName: "Pahang",
    intro:
      "Kuantan ialah ibu negeri Pahang dan pusat perundangan utama Pantai Timur yang menempatkan Kompleks Mahkamah Kuantan serta firma guaman pelbagai bidang.",
    localContext:
      "Firma guaman di Kuantan mengendalikan urusan tanah dan hartanah, kontrak komersial serta pelabuhan, litigasi sivil, jenayah, dan kes Mahkamah Syariah.",
    faqs: [
      {
        question: "Apakah jenis kes utama yang dikendalikan firma guaman di Kuantan?",
        answer:
          "Urusan hartanah dan pindah milik tanah, litigasi sivil, pembelaan jenayah, tuntutan kemalangan, serta hal kekeluargaan sivil dan Syariah.",
      },
      {
        question: "Di manakah Kompleks Mahkamah Kuantan terletak?",
        answer: "Kompleks Mahkamah Kuantan terletak di Bandar Indera Mahkota, Kuantan.",
      },
    ],
  },
  {
    slug: "kuala-terengganu",
    stateSlug: "terengganu",
    dbName: "Kuala Terengganu",
    msName: "Kuala Terengganu",
    stateMsName: "Terengganu",
    intro:
      "Kuala Terengganu merupakan pusat pentadbiran dan kehakiman negeri Terengganu yang menempatkan Mahkamah Tinggi Kuala Terengganu dan Mahkamah Syariah negeri.",
    localContext:
      "Firma guaman di pusat bandar Kuala Terengganu menyediakan khidmat pemindahmilikan tanah, kes sivil dan jenayah, serta khidmat Peguam Syarie bertauliah.",
    faqs: [
      {
        question: "Bolehkah saya mencari Peguam Syarie di Kuala Terengganu?",
        answer: "Ya, rujuk direktori Peguam Syarie Terengganu untuk senarai peguam yang direkodkan sebagai Peguam Syarie.",
      },
      {
        question: "Adakah firma di Kuala Terengganu mengendalikan urusan hartanah di Kuala Nerus?",
        answer: "Ya, firma di Kuala Terengganu lazimnya meliputi Kuala Nerus, Marang, dan seluruh daerah Terengganu.",
      },
    ],
  },
  {
    slug: "kota-bharu",
    stateSlug: "kelantan",
    dbName: "Kota Bharu",
    msName: "Kota Bharu",
    stateMsName: "Kelantan",
    intro:
      "Kota Bharu ialah pusat utama firma guaman di Kelantan yang menempatkan Mahkamah Tinggi Kota Bharu serta ibu pejabat Mahkamah Syariah Negeri Kelantan.",
    localContext:
      "Peguam di Kota Bharu berpengalaman luas dalam Enakmen Tanah Kelantan, tuntutan kemalangan dan sivil, pembelaan jenayah, serta kes mal dan kekeluargaan Syariah.",
    faqs: [
      {
        question: "Apakah kepakaran utama peguam di Kota Bharu?",
        answer:
          "Pindah milik tanah Kelantan, litigasi sivil dan jenayah, tuntutan insurans kemalangan, pentadbiran pusaka, dan guaman Syariah.",
      },
      {
        question: "Di manakah Mahkamah Tinggi Kota Bharu terletak?",
        answer: "Mahkamah Tinggi Kota Bharu terletak di pusat bandar Kota Bharu, Kelantan.",
      },
    ],
  },
  {
    slug: "alor-setar",
    stateSlug: "kedah",
    dbName: "Alor Setar",
    msName: "Alor Setar",
    stateMsName: "Kedah",
    intro:
      "Alor Setar ialah ibu negeri Kedah yang menempatkan Kompleks Mahkamah Alor Setar serta firma guaman berpengalaman untuk penduduk utara Kedah dan Perlis.",
    localContext:
      "Meliputi urusan pemindahmilikan tanah pertanian dan kediaman, litigasi sivil, jenayah, wasiat, serta perkhidmatan Peguam Syarie Kedah.",
    faqs: [
      {
        question: "Di manakah lokasi mahkamah utama di Alor Setar?",
        answer: "Kompleks Mahkamah Alor Setar terletak di Jalan Suka Menanti, Alor Setar.",
      },
      {
        question: "Adakah peguam di Alor Setar mengendalikan kes di Jitra dan Langkawi?",
        answer: "Ya, firma di Alor Setar kerap mengendalikan urusan dan perbicaraan bagi daerah Kubang Pasu (Jitra) dan Langkawi.",
      },
    ],
  },
  {
    slug: "sungai-petani",
    stateSlug: "kedah",
    dbName: "Sungai Petani",
    msName: "Sungai Petani",
    stateMsName: "Kedah",
    intro:
      "Sungai Petani ialah bandar terbesar dan hab komersial Kedah yang mempunyai Mahkamah Tinggi sendiri serta rangkaian luas firma guaman hartanah dan litigasi.",
    localContext:
      "Pertumbuhan pesat perumahan dan perindustrian di Sungai Petani memacu permintaan tinggi untuk peguam pemindahmilikan, perjanjian pinjaman, dan pertikaian komersial.",
    faqs: [
      {
        question: "Adakah Sungai Petani mempunyai Mahkamah Tinggi?",
        answer: "Ya, Mahkamah Tinggi Sungai Petani mengendalikan kes bagi selatan Kedah termasuk Kuala Muda dan Kulim.",
      },
      {
        question: "Apakah perkhidmatan guaman paling dicari di Sungai Petani?",
        answer: "Jual beli hartanah, pinjaman perumahan, tuntutan kemalangan jalan raya, undang-undang keluarga, dan kes jenayah.",
      },
    ],
  },
  {
    slug: "kangar",
    stateSlug: "perlis",
    dbName: "Kangar",
    msName: "Kangar",
    stateMsName: "Perlis",
    intro:
      "Kangar ialah ibu negeri Perlis dan lokasi Kompleks Mahkamah Kangar yang menjadi tumpuan utama perkhidmatan guaman bagi seluruh negeri Perlis.",
    localContext:
      "Peguam di Kangar membantu penduduk tempatan dalam urusan tanah dan hartanah, pentadbiran harta pusaka, tuntutan sivil, jenayah, serta hal kekeluargaan.",
    faqs: [
      {
        question: "Di manakah pejabat firma guaman di Perlis tertumpu?",
        answer: "Hampir kesemua firma guaman di Perlis beroperasi di sekitar bandar Kangar berhampiran Kompleks Mahkamah Kangar.",
      },
      {
        question: "Adakah Pesuruhjaya Sumpah boleh didapati di Kangar?",
        answer: "Ya, anda boleh menyemak peguam yang memegang lantikan Pesuruhjaya Sumpah di Perlis melalui direktori kami.",
      },
    ],
  },
  {
    slug: "kota-kinabalu",
    stateSlug: "sabah",
    dbName: "Kota Kinabalu",
    msName: "Kota Kinabalu",
    stateMsName: "Sabah",
    intro:
      "Kota Kinabalu ialah ibu negeri Sabah dan pusat perundangan utama negeri yang menempatkan Kompleks Mahkamah Kota Kinabalu serta ibu pejabat Persatuan Undang-Undang Sabah.",
    localContext:
      "Firma guaman di Kota Kinabalu mengendalikan urusan di bawah Ordinan Tanah Sabah, kontrak korporat dan pelancongan, litigasi sivil, jenayah, serta keluarga.",
    faqs: [
      {
        question: "Siapakah badan kawal selia peguam di Kota Kinabalu?",
        answer: "Peguam di Sabah tertakluk kepada Ordinan Peguambela Sabah dan bernaung di bawah Persatuan Undang-Undang Sabah (Sabah Law Society).",
      },
      {
        question: "Apakah bidang guaman utama di Kota Kinabalu?",
        answer: "Hartanah dan tanah Sabah, korporat dan komersial, litigasi sivil, undang-undang pekerjaan Sabah, serta kekeluargaan dan pusaka.",
      },
    ],
  },
  {
    slug: "kuching",
    stateSlug: "sarawak",
    dbName: "Kuching",
    msName: "Kuching",
    stateMsName: "Sarawak",
    intro:
      "Kuching ialah ibu negeri Sarawak dan pusat kehakiman utama negeri yang menempatkan Kompleks Mahkamah Kuching serta firma guaman terkemuka di Malaysia Timur.",
    localContext:
      "Pengamal undang-undang di Kuching beramal di bawah Ordinan Peguambela Sarawak dan Kanun Tanah Sarawak meliputi urusan hartanah, korporat, pembinaan, litigasi, dan pusaka.",
    faqs: [
      {
        question: "Siapakah badan profesional bagi peguam di Kuching?",
        answer: "Peguam di Kuching diwakili oleh Persatuan Peguambela Sarawak (Advocates Association of Sarawak).",
      },
      {
        question: "Adakah undang-undang tanah di Kuching sama dengan Semenanjung Malaysia?",
        answer: "Tidak. Urusan tanah di Kuching dan seluruh Sarawak dikawal di bawah Kanun Tanah Sarawak (Sarawak Land Code).",
      },
    ],
  },
];

// ============================================================================
// All 20 Level-1 Practice Areas (Bahasa Malaysia Copy + L2 Name Translations)
// ============================================================================

export const MS_PRACTICE_AREAS: readonly MsPracticeAreaInfo[] = [
  {
    enSlug: "criminal-law",
    msSlug: "criminal-law",
    msAliasSlug: "undang-undang-jenayah",
    enName: "Criminal Law",
    msName: "Undang-Undang Jenayah",
    shortDescription:
      "Pembelaan jenayah, jaminan mahkamah, representasi siasatan polis/SPRM, dan perbicaraan di bawah Kanun Keseksaan serta Akta Dadah Berbahaya.",
    directAnswer:
      "Peguam jenayah di Malaysia mewakili tertuduh dan suspek bermula dari peringkat reman dan siasatan polis atau SPRM sehinggalah permohonan ikat jamin, perbicaraan di Mahkamah Majistret, Sesyen atau Tinggi, serta rayuan di bawah Kanun Tatacara Jenayah.",
    overviewParagraphs: [
      "Kes jenayah di Malaysia lazimnya didakwa di bawah Kanun Keseksaan (Akta 574)—termasuk Seksyen 420 (tipu), Seksyen 379 (curi), Seksyen 323/324 (mencederakan), dan Seksyen 302 (bunuh)—serta statut khusus seperti Akta Dadah Berbahaya 1952 dan Akta Suruhanjaya Pencegahan Rasuah Malaysia 2009.",
      "Melantik peguam jenayah sejak awal proses reman atau siasatan membantu melindungi hak perlembagaan anda di bawah Perkara 5 Perlembagaan Persekutuan, termasuk hak untuk berunding dan dibela oleh pengamal undang-undang pilihan sendiri. Bagi individu berpendapatan rendah yang layak, bantuan guaman jenayah turut disediakan melalui Yayasan Bantuan Guaman Kebangsaan (YBGK).",
    ],
    keyStatutes: [
      "Kanun Keseksaan (Akta 574)",
      "Kanun Tatacara Jenayah (Akta 593)",
      "Akta Dadah Berbahaya 1952 (Akta 234)",
      "Akta SPRM 2009 (Akta 694)",
    ],
    faqs: [
      {
        question: "Bilakah masa terbaik untuk menghubungi peguam jenayah?",
        answer:
          "Sebaik sahaja seseorang ditahan, dipanggil memberi keterangan di bawah Seksyen 112 Kanun Tatacara Jenayah, atau dibawa untuk prosiding reman di hadapan Majistret.",
      },
      {
        question: "Bolehkah tertuduh mendapatkan bantuan guaman percuma bagi kes jenayah?",
        answer:
          "Warganegara Malaysia yang memenuhi syarat kelayakan boleh memohon khidmat peguam panel Yayasan Bantuan Guaman Kebangsaan (YBGK) bagi reman, ikat jamin, mitigasi, dan perbicaraan tertentu.",
      },
      {
        question: "Apakah perbezaan antara kesalahan boleh dijamin dan tidak boleh dijamin?",
        answer:
          "Kesalahan boleh dijamin membolehkan tertuduh ditawarkan ikat jamin sebagai hak, manakala kesalahan tidak boleh dijamin tertakluk kepada budi bicara mahkamah berdasarkan peruntukan undang-undang.",
      },
    ],
  },
  {
    enSlug: "family-law",
    msSlug: "family-law",
    msAliasSlug: "undang-undang-keluarga",
    enName: "Family Law",
    msName: "Undang-Undang Keluarga & Perceraian",
    shortDescription:
      "Perceraian petisyen bersama dan tunggal, hak penjagaan anak (hadanah), nafkah pasangan dan anak, pembahagian harta sepencarian, serta pengangkatan.",
    directAnswer:
      "Undang-undang keluarga di Malaysia terbahagi kepada dua sistem: Mahkamah Tinggi Sivil di bawah Akta Membaharui Undang-Undang (Perkahwinan dan Perceraian) 1976 bagi bukan Islam, dan Mahkamah Syariah di bawah Enakmen Undang-Undang Keluarga Islam negeri bagi umat Islam.",
    overviewParagraphs: [
      "Bagi perkahwinan sivil (bukan Islam), perceraian boleh difailkan melalui Petisyen Bersama apabila kedua-dua pihak bersetuju mengenai hak penjagaan anak, nafkah, dan pembahagian harta perkahwinan, atau melalui Petisyen Tunggal selepas rujukan kepada Tribunal Perkahwinan JPN apabila wujud perpecahan yang tidak dapat dipulihkan.",
      "Bagi pasangan beragama Islam, hal perceraian (talaq, fasakh, taklik, khuluk), hadanah, nafkah iddah dan mut'ah, serta harta sepencarian didengar di Mahkamah Syariah negeri yang berkenaan dan memerlukan khidmat Peguam Syarie bertauliah negeri tersebut.",
    ],
    keyStatutes: [
      "Akta Membaharui Undang-Undang (Perkahwinan dan Perceraian) 1976 (Akta 164)",
      "Akta Penjagaan Kanak-Kanak 1961 (Akta 351)",
      "Akta Pengangkatan 1952 (Akta 257)",
      "Enakmen Undang-Undang Keluarga Islam Negeri",
    ],
    faqs: [
      {
        question: "Berapa lamakah tempoh perceraian petisyen bersama di Mahkamah Sivil?",
        answer:
          "Secara umum, petisyen bersama mengambil masa lebih singkat berbanding petisyen tunggal kerana kedua-dua pihak telah bersetuju atas terma penjagaan anak, nafkah, dan harta, namun tempoh sebenar bergantung pada jadual mahkamah.",
      },
      {
        question: "Adakah peguam sivil boleh mewakili kes perceraian Islam di Mahkamah Syariah?",
        answer:
          "Tidak, melainkan peguam tersebut turut memegang tauliah sebagai Peguam Syarie bagi negeri tempat kes difailkan.",
      },
      {
        question: "Apakah faktor utama mahkamah menentukan hak penjagaan anak?",
        answer:
          "Kebajikan dan kepentingan terbaik kanak-kanak menjadi pertimbangan paling utama bagi Mahkamah Sivil mahupun Mahkamah Syariah.",
      },
    ],
  },
  {
    enSlug: "corporate-commercial",
    msSlug: "corporate-commercial",
    msAliasSlug: "korporat-komersial",
    enName: "Corporate & Commercial",
    msName: "Korporat & Komersial",
    shortDescription:
      "Perjanjian pemegang saham, penggabungan dan pengambilalihan (M&A), draf kontrak perniagaan, tadbir urus korporat, dan pematuhan Akta Syarikat 2016.",
    directAnswer:
      "Peguam korporat dan komersial di Malaysia membantu syarikat Sdn Bhd, perkongsian, dan korporat tersenarai dalam penyediaan kontrak perniagaan, perjanjian pemegang saham, pelaburan ekuiti, M&A, serta pematuhan di bawah Akta Syarikat 2016 dan Akta Kontrak 1950.",
    overviewParagraphs: [
      "Daripada fasa penubuhan perniagaan hingga pusingan pelaburan dan penstrukturan semula syarikat, dokumentasi kontrak yang jelas dapat mengurangkan risiko pertikaian antara pengarah, pemegang saham, pembekal, dan pelanggan.",
      "Bidang ini merangkumi semakan usaha wajar (due diligence), perjanjian usaha sama (joint venture), francais, pelesenan komersial, serta nasihat tanggungjawab fidusiari pengarah di bawah Akta Syarikat 2016.",
    ],
    keyStatutes: [
      "Akta Syarikat 2016 (Akta 777)",
      "Akta Kontrak 1950 (Akta 136)",
      "Akta Perkongsian Liabiliti Terhad 2012 (Akta 743)",
      "Akta Francais 1998 (Akta 590)",
    ],
    faqs: [
      {
        question: "Mengapakah syarikat Sdn Bhd memerlukan Perjanjian Pemegang Saham?",
        answer:
          "Perjanjian Pemegang Saham menetapkan hak mengundi, sekatan pindah milik saham, pelantikan pengarah, dan mekanisme penyelesaian sekiranya berlaku kebuntuan antara rakan kongsi.",
      },
      {
        question: "Apakah perbezaan antara setiausaha syarikat dan peguam korporat?",
        answer:
          "Setiausaha syarikat mengurus pemfailan berkanun dengan SSM, manakala peguam korporat menggubal kontrak komersial, menasihati struktur transaksi, dan mengendalikan usaha wajar undang-undang.",
      },
    ],
  },
  {
    enSlug: "property-real-estate",
    msSlug: "property-real-estate",
    msAliasSlug: "hartanah-pemindahmilikan",
    enName: "Property & Real Estate",
    msName: "Hartanah & Pemindahmilikan",
    shortDescription:
      "Perjanjian Jual Beli (SPA), pindah milik MOT, perjanjian pinjaman bank/LPPSA, penyempurnaan hakmilik strata, perjanjian sewa, dan pertikaian tanah.",
    directAnswer:
      "Peguam hartanah dan pemindahmilikan (conveyancing) di Malaysia menguruskan Perjanjian Jual Beli (SPA), carian hakmilik di Pejabat Tanah, penyediaan Surat Cara Pindah Milik (MOT), dokumen pinjaman perumahan, penyeteman LHDN, serta penyelesaian pertikaian tanah atau sewaan.",
    overviewParagraphs: [
      "Di Semenanjung Malaysia, urusan jual beli hartanah dikawal oleh Kanun Tanah Negara (Akta 828), Akta Pemajuan Perumahan (Kawalan dan Pelesenan) 1966 bagi projek pemaju, dan skala yuran guaman di bawah Perintah Saraan Peguamcara 2023 (SRO 2023).",
      "Bagi pembelian menggunakan pembiayaan bank atau LPPSA, peguam dokumen pinjaman mestilah daripada panel bank atau panel LPPSA yang diluluskan. Anda juga boleh menganggar kos awal menggunakan Kalkulator Duti Setem dan Kalkulator Yuran Guaman SRO 2023 di LawKita.",
    ],
    keyStatutes: [
      "Kanun Tanah Negara (Akta 828)",
      "Akta Pemajuan Perumahan (Kawalan dan Pelesenan) 1966 (Akta 118)",
      "Akta Hakmilik Strata 1985 (Akta 318)",
      "Perintah Saraan Peguamcara 2023 (SRO 2023)",
    ],
    faqs: [
      {
        question: "Apakah kos utama guaman semasa membeli rumah di Malaysia?",
        answer:
          "Kos utama terdiri daripada yuran guaman SPA dan perjanjian pinjaman (mengikut SRO 2023 di Semenanjung Malaysia), duti setem MOT dan pinjaman kepada LHDN, SST atas yuran guaman, serta perbelanjaan carian dan pendaftaran.",
      },
      {
        question: "Bolehkah pembeli memilih peguam SPA sendiri apabila membeli rumah daripada pemaju?",
        answer:
          "Ya. Pembeli berhak melantik peguam sendiri bagi menyemak SPA, walaupun pemaju sering menawarkan peguam panel mereka sendiri.",
      },
      {
        question: "Adakah perjanjian sewa rumah perlu dimatikan setem di LHDN?",
        answer:
          "Ya. Penyeteman melalui sistem STAMPS LHDN membolehkan perjanjian sewa diterima sebagai bukti sah di mahkamah sekiranya berlaku pertikaian.",
      },
    ],
  },
  {
    enSlug: "intellectual-property",
    msSlug: "intellectual-property",
    msAliasSlug: "harta-intelek",
    enName: "Intellectual Property",
    msName: "Harta Intelek",
    shortDescription:
      "Pendaftaran dan penguatkuasaan cap dagangan (trademark), paten, hak cipta, reka bentuk perindustrian, serta pertikaian pelanggaran jenama dengan MyIPO.",
    directAnswer:
      "Peguam harta intelek di Malaysia menasihati perniagaan dan pencipta tentang pendaftaran cap dagangan, paten, reka bentuk perindustrian di MyIPO, pelesenan hak cipta, serta tindakan undang-undang terhadap pemalsuan dan kelirupaan (passing off).",
    overviewParagraphs: [
      "Perlindungan harta intelek yang kukuh membantu melindungi nama jenama, logo, ciptaan teknologi, kandungan kreatif, dan rahsia dagangan daripada penyalahgunaan pesaing.",
      "Pendaftaran rasmi di Perbadanan Harta Intelek Malaysia (MyIPO) memberikan hak eksklusif berkanun dan memudahkan tindakan penguatkuasaan di mahkamah sivil mahupun melalui pihak berkuasa.",
    ],
    keyStatutes: [
      "Akta Cap Dagangan 2019 (Akta 815)",
      "Akta Paten 1983 (Akta 291)",
      "Akta Hak Cipta 1987 (Akta 332)",
      "Akta Reka Bentuk Perindustrian 1996 (Akta 552)",
    ],
    faqs: [
      {
        question: "Perlukah hak cipta didaftarkan di Malaysia?",
        answer:
          "Hak cipta di Malaysia wujud secara automatik apabila karya asli dihasilkan, namun pemberitahuan sukarela hak cipta di MyIPO membantu membuktikan pemilikan jika berlaku pertikaian.",
      },
      {
        question: "Berapa lamakah tempoh perlindungan cap dagangan berdaftar di Malaysia?",
        answer:
          "Cap dagangan yang berdaftar di bawah Akta Cap Dagangan 2019 sah selama 10 tahun dari tarikh pemfailan dan boleh diperbaharui setiap 10 tahun.",
      },
    ],
  },
  {
    enSlug: "employment-law",
    msSlug: "employment-law",
    msAliasSlug: "undang-undang-pekerjaan",
    enName: "Employment Law",
    msName: "Undang-Undang Pekerjaan & Buruh",
    shortDescription:
      "Pemecatan tidak adil, pertikaian Mahkamah Perusahaan, kontrak pekerjaan, pembuangan kerja (VSS/MSS), gangguan di tempat kerja, dan pematuhan Akta Kerja 1955.",
    directAnswer:
      "Peguam pekerjaan di Malaysia mewakili pekerja dan majikan dalam tuntutan pemecatan tidak adil di Jabatan Perhubungan Perusahaan dan Mahkamah Perusahaan, tuntutan gaji di Jabatan Tenaga Kerja, serta penggubalan kontrak dan buku panduan pekerja di bawah Akta Kerja 1955.",
    overviewParagraphs: [
      "Sejak pindaan Akta Kerja 1955 yang berkuat kuasa pada 1 Januari 2023, perlindungan asas Akta Kerja meliputi semua pekerja di Semenanjung Malaysia tanpa mengira had gaji, manakala peruntukan tertentu seperti bayaran kerja lebih masa (OT) dan faedah penamatan tertakluk kepada ambang gaji RM4,000 atau kategori kerja manual.",
      "Pekerja yang merasakan mereka dipecat tanpa sebab atau alasan yang adil mempunyai tempoh ketat **60 hari** dari tarikh pemecatan untuk memfailkan representasi di bawah Seksyen 20 Akta Perhubungan Perusahaan 1967.",
    ],
    keyStatutes: [
      "Akta Kerja 1955 (Akta 265)",
      "Akta Perhubungan Perusahaan 1967 (Akta 177)",
      "Ordinan Buruh Sabah & Ordinan Buruh Sarawak",
      "Peraturan-Peraturan Kerja (Faedah Penamatan dan Rentikerja Sentara) 1980",
    ],
    faqs: [
      {
        question: "Berapa lamakah tempoh untuk memfailkan tuntutan pemecatan tidak adil?",
        answer:
          "Di bawah Seksyen 20 Akta Perhubungan Perusahaan 1967, pekerja mesti memfailkan representasi bertulis kepada Ketua Pengarah Perhubungan Perusahaan dalam tempoh 60 hari dari tarikh pemecatan.",
      },
      {
        question: "Apakah perbezaan antara Mahkamah Buruh (JTK) dan Mahkamah Perusahaan?",
        answer:
          "Jabatan Tenaga Kerja (JTK) mengendalikan tuntutan gaji, kerja lebih masa, cuti, dan faedah penamatan berkanun, manakala Mahkamah Perusahaan membicarakan tuntutan pemecatan tidak adil dan pemecatan konstruktif.",
      },
    ],
  },
  {
    enSlug: "banking-finance",
    msSlug: "banking-finance",
    msAliasSlug: "perbankan-kewangan",
    enName: "Banking & Finance",
    msName: "Perbankan & Kewangan",
    shortDescription:
      "Dokumentasi pembiayaan konvensional dan kewangan Islam, sekuriti pinjaman, lelongan dan pemulihan hutang, serta pematuhan Bank Negara Malaysia.",
    directAnswer:
      "Peguam perbankan dan kewangan di Malaysia mengendalikan penyediaan dokumen pinjaman korporat dan runcit, struktur pembiayaan patuh Syariah (Murabahah, Musharakah, Sukuk), tindakan pemulihan pinjaman ingkar, serta nasihat kawal selia di bawah Akta Perkhidmatan Kewangan 2013.",
    overviewParagraphs: [
      "Malaysia merupakan antara peneraju global kewangan Islam. Firma dalam bidang ini kerap mempunyai pasukan khusus bagi kedua-dua perbankan konvensional (FSA 2013) dan perbankan Islam (IFSA 2013).",
      "Bagi peminjam individu atau syarikat yang menghadapi notis tuntutan bank, perintah jualan lelongan hartanah, atau kebankrapan, peguam perbankan juga boleh menasihati pilihan penstrukturan semula serta pembelaan yang sah di mahkamah.",
    ],
    keyStatutes: [
      "Akta Perkhidmatan Kewangan 2013 (Akta 758)",
      "Akta Perkhidmatan Kewangan Islam 2013 (Akta 759)",
      "Akta Insolvensi 1967 (Akta 360)",
    ],
    faqs: [
      {
        question: "Apakah peranan peguam dalam pembiayaan perbankan Islam?",
        answer:
          "Peguam memastikan dokumen pembiayaan mematuhi kontrak Syariah yang digunakan oleh bank (seperti Tawarruq atau Musharakah Mutanaqisah) serta kehendak undang-undang tanah dan kontrak Malaysia.",
      },
      {
        question: "Apakah yang perlu dilakukan jika menerima surat tuntutan bank (LOD)?",
        answer:
          "Semak baki tertunggak, hubungi bank atau AKPK bagi opsyen penjadualan semula, dan rujuk peguam dengan segera sebelum penghakiman ingkar atau lelongan difailkan.",
      },
    ],
  },
  {
    enSlug: "litigation-dispute-resolution",
    msSlug: "litigation-dispute-resolution",
    msAliasSlug: "litigasi-penyelesaian-pertikaian",
    enName: "Litigation & Dispute Resolution",
    msName: "Litigasi & Penyelesaian Pertikaian",
    shortDescription:
      "Tuntutan sivil di mahkamah, surat tuntutan (LOD), penghakiman terus, timbang tara (AIAC), mediasi, dan pelaksanaan penghakiman.",
    directAnswer:
      "Peguam litigasi dan penyelesaian pertikaian di Malaysia menguruskan tuntutan sivil dan komersial daripada pengeluaran Surat Tuntutan (LOD) sehinggalah perbicaraan di Mahkamah Majistret, Sesyen, Tinggi, Rayuan dan Persekutuan, serta penyelesaian alternatif melalui timbang tara dan mediasi.",
    overviewParagraphs: [
      "Di bawah Kaedah-Kaedah Mahkamah 2012, bidang kuasa monetari mahkamah sivil di Malaysia dibahagikan kepada Mahkamah Majistret (sehingga RM100,000), Mahkamah Sesyen (sehingga RM1,000,000), dan Mahkamah Tinggi (melebihi RM1,000,000 atau relif tertentu seperti injunksi dan tanah).",
      "Sebelum memulakan saman yang memakan kos dan masa, peguam lazimnya menilai kekuatan bukti, tempoh had masa di bawah Akta Had Masa 1953 (umumnya 6 tahun bagi kontrak dan tort di Semenanjung Malaysia), serta peluang penyelesaian melalui mediasi atau timbang tara.",
    ],
    keyStatutes: [
      "Kaedah-Kaedah Mahkamah 2012",
      "Akta Had Masa 1953 (Akta 254)",
      "Akta Timbang Tara 2005 (Akta 646)",
      "Akta Pengantaraan 2012 (Akta 749)",
    ],
    faqs: [
      {
        question: "Berapakah had tuntutan bagi Mahkamah Tuntutan Kecil di Malaysia?",
        answer:
          "Prosedur Tuntutan Kecil di Mahkamah Majistret meliputi tuntutan sivil sehingga RM5,000 tanpa memerlukan perwakilan peguam.",
      },
      {
        question: "Apakah tempoh had masa untuk memfailkan saman kontrak atau hutang?",
        answer:
          "Di Semenanjung Malaysia, Seksyen 6 Akta Had Masa 1953 umumnya menetapkan had masa 6 tahun dari tarikh kausa tindakan terakru.",
      },
    ],
  },
  {
    enSlug: "personal-injury",
    msSlug: "personal-injury",
    msAliasSlug: "kecederaan-diri",
    enName: "Personal Injury",
    msName: "Kecederaan Diri & Kemalangan",
    shortDescription:
      "Tuntutan pampasan kemalangan jalan raya, kecuaian perubatan, kecederaan di tempat kerja, dan tuntutan tanggungan maut.",
    directAnswer:
      "Peguam kecederaan diri di Malaysia membantu mangsa kemalangan jalan raya, kecuaian perubatan, atau kemalangan tempat kerja menuntut ganti rugi am (kesakitan dan penderitaan) serta ganti rugi khas (kos rawatan dan kehilangan pendapatan) di bawah Akta Undang-Undang Sivil 1956.",
    overviewParagraphs: [
      "Dalam kes kemalangan jalan raya, laporan polis, laporan perubatan rasmi, gambar lokasi, dan resit rawatan amat penting untuk membuktikan liabiliti serta menilai jumlah pampasan daripada penanggung insurans pihak yang cuai.",
      "Tuntutan kecuaian perubatan dan kemalangan industri pula sering memerlukan laporan pakar bebas bagi membuktikan pelanggaran piawaian penjagaan (standard of care) dan hubungan sebab-akibat dengan kecederaan.",
    ],
    keyStatutes: [
      "Akta Undang-Undang Sivil 1956 (Akta 67)",
      "Akta Pengangkutan Jalan 1987 (Akta 333)",
      "Akta Keselamatan Sosial Pekerja 1969 (PERKESO)",
    ],
    faqs: [
      {
        question: "Apakah dokumen penting selepas terlibat dalam kemalangan jalan raya?",
        answer:
          "Simpan laporan polis, nombor pendaftaran dan maklumat insurans kenderaan terlibat, laporan perubatan hospital, slip gaji, serta semua resit rawatan dan pembaikan.",
      },
      {
        question: "Berapa lamakah tempoh untuk memfailkan tuntutan kecederaan diri?",
        answer:
          "Umumnya 6 tahun di Semenanjung Malaysia di bawah Akta Had Masa 1953 (atau tempoh lebih singkat iaitu 36 bulan jika melibatkan pihak berkuasa awam di bawah Akta Perlindungan Pihak Berkuasa Awam 1948).",
      },
    ],
  },
  {
    enSlug: "immigration",
    msSlug: "immigration",
    msAliasSlug: "imigresen",
    enName: "Immigration",
    msName: "Undang-Undang Imigresen",
    shortDescription:
      "Pas penggajian ekspatriat, pas lawatan sosial jangka panjang pasangan, permohonan taraf penduduk tetap (PR), kewarganegaraan, dan rayuan imigresen.",
    directAnswer:
      "Peguam imigresen di Malaysia membantu majikan, ekspatriat, pasangan warga asing, dan keluarga dalam permohonan pas kerja, rayuan penolakan visa, isu tinggal lebih masa, serta permohonan kewarganegaraan dan semakan kehakiman di bawah Akta Imigresen 1959/63.",
    overviewParagraphs: [
      "Peraturan imigresen Malaysia dikuatkuasakan secara ketat oleh Jabatan Imigresen Malaysia (JIM). Kesalahan seperti bekerja tanpa pas sah atau tinggal lebih masa boleh membawa kepada kompaun, penahanan, pengusiran, serta senarai hitam masuk semula.",
      "Peguam imigresen turut membantu kes rumit termasuk permohonan kewarganegaraan kanak-kanak di bawah Perlembagaan Persekutuan, rayuan pembatalan pas, dan pematuhan pengambilan tenaga kerja asing oleh syarikat.",
    ],
    keyStatutes: [
      "Akta Imigresen 1959/63 (Akta 155)",
      "Akta Pasport 1966 (Akta 150)",
      "Perlembagaan Persekutuan (Bahagian III — Kewarganegaraan)",
    ],
    faqs: [
      {
        question: "Bilakah perlu melantik peguam bagi urusan imigresen Malaysia?",
        answer:
          "Khidmat peguam amat berguna apabila permohonan ditolak, berlaku penahanan atau isu senarai hitam, atau melibatkan tuntutan kewarganegaraan dan semakan kehakiman di Mahkamah Tinggi.",
      },
      {
        question: "Adakah peguam boleh menjamin kelulusan visa atau taraf PR?",
        answer:
          "Tidak. Keputusan kelulusan terletak sepenuhnya di bawah budi bicara Jabatan Imigresen Malaysia dan Kementerian Dalam Negeri; peguam memastikan dokumentasi dan hujah perundangan dikemukakan secara teratur.",
      },
    ],
  },
  {
    enSlug: "wills-estate",
    msSlug: "wills-estate",
    msAliasSlug: "wasiat-harta-pusaka",
    enName: "Wills & Estate",
    msName: "Wasiat & Harta Pusaka",
    shortDescription:
      "Penulisan wasiat, Geran Probet, Surat Kuasa Mentadbir (LA), pembahagian harta tanpa wasiat (Akta Pembahagian 1958), amanah, dan pertikaian pusaka.",
    directAnswer:
      "Peguam wasiat dan harta pusaka di Malaysia menguruskan penggubalan wasiat sah di bawah Akta Wasiat 1959, permohonan Geran Probet dan Surat Kuasa Mentadbir di Mahkamah Tinggi atau Pejabat Pusaka Kecil, serta nasihat perancangan harta pusaka dan faraid.",
    overviewParagraphs: [
      "Apabila seseorang bukan Islam meninggal dunia di Semenanjung Malaysia dengan meninggalkan wasiat sah, wasi memohon Geran Probet di Mahkamah Tinggi. Jika meninggal dunia tanpa wasiat, harta pusaka dibahagikan mengikut pecahan berkanun Seksyen 6 Akta Pembahagian 1958 melalui Surat Kuasa Mentadbir atau Unit Pembahagian Pusaka Kecil (bagi harta tertentu dalam had nilai yang ditetapkan).",
      "Bagi umat Islam, pembahagian harta pusaka tertakluk kepada hukum Faraid yang disahkan melalui Sijil Faraid daripada Mahkamah Syariah, manakala instrumen seperti wasiat (sehingga satu pertiga kepada bukan waris) dan hibah sering digunakan dalam perancangan awal.",
    ],
    keyStatutes: [
      "Akta Wasiat 1959 (Akta 346)",
      "Akta Pembahagian 1958 (Akta 300)",
      "Akta Probet dan Pentadbiran 1959 (Akta 97)",
      "Akta Harta Pusaka Kecil (Pembahagian) 1955 (Akta 98)",
    ],
    faqs: [
      {
        question: "Apakah perbezaan antara Geran Probet dan Surat Kuasa Mentadbir (LA)?",
        answer:
          "Geran Probet dimohon apabila si mati meninggalkan wasiat yang sah, manakala Surat Kuasa Mentadbir (Letters of Administration) dimohon apabila si mati meninggal dunia tanpa wasiat.",
      },
      {
        question: "Bolehkah harta pusaka diuruskan tanpa melalui peguam?",
        answer:
          "Bagi pusaka kecil yang memenuhi syarat di bawah Akta Harta Pusaka Kecil (Pembahagian) 1955, waris boleh memohon terus di Unit Pembahagian Pusaka (JKPTG). Namun kes melibatkan Mahkamah Tinggi, harta bernilai tinggi, atau pertikaian waris lazimnya memerlukan peguam.",
      },
    ],
  },
  {
    enSlug: "constitutional-law",
    msSlug: "constitutional-law",
    msAliasSlug: "undang-undang-perlembagaan",
    enName: "Constitutional Law",
    msName: "Undang-Undang Perlembagaan",
    shortDescription:
      "Kebebasan asasi, cabaran kesahan undang-undang di Mahkamah Persekutuan, bidang kuasa Persekutuan–Negeri, dan litigasi kepentingan awam.",
    directAnswer:
      "Peguam undang-undang perlembagaan di Malaysia mengendalikan kes melibatkan kebebasan asasi di bawah Bahagian II Perlembagaan Persekutuan, cabaran kesahan statut, serta pertikaian bidang kuasa antara badan perundangan, eksekutif, dan kehakiman.",
    overviewParagraphs: [
      "Perlembagaan Persekutuan ialah undang-undang tertinggi Malaysia. Sebarang undang-undang atau tindakan pihak berkuasa yang bercanggah dengannya boleh dicabar melalui permohonan pengisytiharan di Mahkamah Tinggi atau rujukan persoalan perlembagaan ke Mahkamah Persekutuan.",
      "Bidang ini sering bertindih dengan hak kebebasan diri (Perkara 5), kesamarataan di sisi undang-undang (Perkara 8), kebebasan bersuara dan berhimpun (Perkara 10), serta hak harta (Perkara 13).",
    ],
    keyStatutes: [
      "Perlembagaan Persekutuan Malaysia",
      "Akta Mahkamah Kehakiman 1964 (Akta 91)",
    ],
    faqs: [
      {
        question: "Mahkamah manakah yang mendengar cabaran keperlembagaan undang-undang?",
        answer:
          "Permohonan umumnya dimulakan di Mahkamah Tinggi, manakala cabaran khusus terhadap kompetensi Parlimen atau Dewan Undangan Negeri di bawah Perkara 4(3)–(4) memerlukan kebenaran Mahkamah Persekutuan.",
      },
    ],
  },
  {
    enSlug: "administrative-law",
    msSlug: "administrative-law",
    msAliasSlug: "undang-undang-pentadbiran",
    enName: "Administrative Law",
    msName: "Undang-Undang Pentadbiran",
    shortDescription:
      "Semakan kehakiman terhadap keputusan agensi kerajaan, tribunal berkanun, pihak berkuasa tempatan, dan badan kawal selia.",
    directAnswer:
      "Peguam undang-undang pentadbiran di Malaysia mewakili individu dan syarikat dalam permohonan semakan kehakiman (judicial review) di Mahkamah Tinggi di bawah Aturan 53 Kaedah-Kaedah Mahkamah 2012 untuk mencabar keputusan pihak berkuasa awam yang tidak sah, tidak munasabah, atau menyalahi keadilan asasi.",
    overviewParagraphs: [
      "Keputusan yang dibuat oleh kementerian, pihak berkuasa tempatan, tribunal (seperti Tribunal Tuntutan Pembeli Rumah atau Mahkamah Perusahaan), serta badan pelesenan tertakluk kepada semakan kehakiman jika dibuat di luar bidang kuasa (ultra vires) atau tanpa prosedur yang adil.",
      "Pemohon perlu bertindak pantas kerana permohonan kebenaran semakan kehakiman umumnya mesti difailkan dalam tempoh **3 bulan** dari tarikh alasan permohonan mula wujud atau keputusan dimaklumkan.",
    ],
    keyStatutes: [
      "Kaedah-Kaedah Mahkamah 2012 (Aturan 53)",
      "Akta Relief Spesifik 1950 (Akta 137)",
      "Akta Prosiding Kerajaan 1956 (Akta 359)",
    ],
    faqs: [
      {
        question: "Apakah had masa memfailkan semakan kehakiman di Malaysia?",
        answer:
          "Di bawah Aturan 53 Kaedah 3(6) Kaedah-Kaedah Mahkamah 2012, permohonan kebenaran semakan kehakiman mesti dibuat dalam tempoh 3 bulan dari tarikh keputusan dimaklumkan.",
      },
    ],
  },
  {
    enSlug: "tax-law",
    msSlug: "tax-law",
    msAliasSlug: "undang-undang-cukai",
    enName: "Tax Law",
    msName: "Undang-Undang Cukai",
    shortDescription:
      "Rayuan cukai pendapatan LHDN, audit dan siasatan cukai, CKHT (RPGT), duti setem, SST, dan prosiding di Pesuruhjaya Khas Cukai Pendapatan (PKCP).",
    directAnswer:
      "Peguam cukai di Malaysia mewakili pembayar cukai individu dan korporat dalam pertikaian taksiran LHDN atau Jabatan Kastam, rayuan di Pesuruhjaya Khas Cukai Pendapatan (PKCP), semakan kehakiman, serta penstrukturan pematuhan cukai di bawah Akta Cukai Pendapatan 1967 dan Akta Setem 1949.",
    overviewParagraphs: [
      "Pertikaian cukai lazimnya berpunca daripada audit LHDN, penalti cukai, pengelasan keuntungan modal berbanding pendapatan perniagaan, taksiran Cukai Keuntungan Harta Tanah (CKHT/RPGT), atau duti setem ke atas transaksi korporat dan hartanah.",
      "Tindakan segera penting apabila menerima Notis Taksiran (Borang J / JA) kerana rayuan berkanun (Borang Q) perlu difailkan dalam tempoh 30 hari dari tarikh notis disampaikan.",
    ],
    keyStatutes: [
      "Akta Cukai Pendapatan 1967 (Akta 53)",
      "Akta Cukai Keuntungan Harta Tanah 1976 (Akta 169)",
      "Akta Setem 1949 (Akta 378)",
      "Akta Cukai Jualan 2018 & Akta Cukai Perkhidmatan 2018",
    ],
    faqs: [
      {
        question: "Berapa lamakah tempoh untuk merayu Notis Taksiran LHDN?",
        answer:
          "Pembayar cukai umumnya mempunyai 30 hari dari tarikh penerimaan Notis Taksiran untuk memfailkan notis rayuan (Borang Q) di bawah Seksyen 99 Akta Cukai Pendapatan 1967.",
      },
    ],
  },
  {
    enSlug: "cyberlaw-technology",
    msSlug: "cyberlaw-technology",
    msAliasSlug: "undang-undang-siber-teknologi",
    enName: "Cyberlaw & Technology",
    msName: "Undang-Undang Siber & Teknologi",
    shortDescription:
      "Pematuhan PDPA (Akta Perlindungan Data Peribadi), kontrak IT dan SaaS, e-dagang, insiden pelanggaran data, serta kesalahan komunikasi digital.",
    directAnswer:
      "Peguam undang-undang siber dan teknologi di Malaysia membantu syarikat mematuhi Akta Perlindungan Data Peribadi 2010 (PDPA), merangka kontrak perisian dan e-dagang, mengurus tindak balas pelanggaran data, serta menangani kes di bawah Akta Komunikasi dan Multimedia 1998.",
    overviewParagraphs: [
      "Pertumbuhan ekonomi digital, perkhidmatan awan, dan e-dagang di Malaysia menjadikan pematuhan privasi data (termasuk pindaan PDPA 2024 mengenai pemberitahuan pelanggaran data dan pegawai perlindungan data) keperluan utama bagi perniagaan.",
      "Peguam dalam bidang ini turut mengendalikan kes penipuan dalam talian, capaian tanpa kebenaran di bawah Akta Jenayah Komputer 1997, dan pertikaian transaksi elektronik.",
    ],
    keyStatutes: [
      "Akta Perlindungan Data Peribadi 2010 (Akta 709)",
      "Akta Komunikasi dan Multimedia 1998 (Akta 588)",
      "Akta Jenayah Komputer 1997 (Akta 563)",
      "Akta Perdagangan Elektronik 2006 (Akta 658)",
    ],
    faqs: [
      {
        question: "Siapakah yang tertakluk kepada PDPA di Malaysia?",
        answer:
          "Mana-mana perniagaan atau individu yang memproses data peribadi dalam transaksi komersial di Malaysia tertakluk kepada prinsip pematuhan PDPA 2010 dan pindaannya.",
      },
    ],
  },
  {
    enSlug: "environmental-law",
    msSlug: "environmental-law",
    msAliasSlug: "undang-undang-alam-sekitar",
    enName: "Environmental Law",
    msName: "Undang-Undang Alam Sekitar",
    shortDescription:
      "Pematuhan Akta Kualiti Alam Sekeliling 1974, Penilaian Impak Alam Sekitar (EIA), pelesenan sisa berjadual, dan pembelaan pendakwaan JAS.",
    directAnswer:
      "Peguam undang-undang alam sekitar di Malaysia menasihati pemaju, pengilang, dan pengendali industri mengenai pematuhan Jabatan Alam Sekitar (JAS), kelulusan EIA, pengurusan sisa berjadual, serta pembelaan kes pencemaran di bawah Akta Kualiti Alam Sekeliling 1974.",
    overviewParagraphs: [
      "Pindaan terkini Akta Kualiti Alam Sekeliling 1974 memperuntukkan penalti denda dan hukuman penjara mandatori yang jauh lebih berat bagi kesalahan pencemaran air, udara, dan pelupusan haram buangan terjadual.",
      "Selain pematuhan kawal selia, peguam alam sekitar juga membantu dalam audit ESG korporat dan pertikaian kacau ganggu (nuisance) melibatkan projek pembangunan.",
    ],
    keyStatutes: [
      "Akta Kualiti Alam Sekeliling 1974 (Akta 127)",
      "Akta Perhutanan Negara 1984 (Akta 313)",
      "Akta Pengurusan Sisa Pepejal dan Pembersihan Awam 2007 (Akta 672)",
    ],
    faqs: [
      {
        question: "Bilakah kelulusan EIA diwajibkan di Malaysia?",
        answer:
          "Projek pembangunan atau industri yang tersenarai sebagai Aktiviti yang Ditetapkan di bawah Perintah Kualiti Alam Sekeliling (Aktiviti yang Ditetapkan) (Penilaian Kesan kepada Alam Sekeliling) 2015 wajib memperoleh kelulusan EIA sebelum kerja dimulakan.",
      },
    ],
  },
  {
    enSlug: "shipping-maritime",
    msSlug: "shipping-maritime",
    msAliasSlug: "perkapalan-maritim",
    enName: "Shipping & Maritime",
    msName: "Perkapalan & Maritim",
    shortDescription:
      "Tuntutan admiralti dan penahanan kapal, bil muatan, pertikaian carter kapal, kerosakan kargo, dan insurans marin.",
    directAnswer:
      "Peguam perkapalan dan maritim di Malaysia mengendalikan tindakan admiralti di Mahkamah Admiralti Kuala Lumpur (termasuk penahanan dan pelepasan kapal), pertikaian perjanjian carter, tuntutan kargo, pelanggaran kapal, serta pembiayaan dan pendaftaran kapal.",
    overviewParagraphs: [
      "Dengan kedudukan strategik Malaysia di sepanjang Selat Melaka dan Laut China Selatan serta pelabuhan utama seperti Pelabuhan Klang, Tanjung Pelepas, dan Pulau Pinang, bidang maritim memerlukan tindak balas pantas apabila berlaku kerosakan kargo atau penahanan kapal.",
      "Kes admiralti khusus di Semenanjung Malaysia dikendalikan di Mahkamah Admiralti di Mahkamah Tinggi Kuala Lumpur.",
    ],
    keyStatutes: [
      "Ordinan Perkapalan Saudagar 1952",
      "Akta Pengangkutan Barang-Barang Melalui Laut 1950 (COGSA)",
      "Akta Mahkamah Kehakiman 1964 (Seksyen 24(b) — Bidang Kuasa Admiralti)",
    ],
    faqs: [
      {
        question: "Di manakah kes admiralti dan penahanan kapal difailkan di Malaysia?",
        answer:
          "Di Semenanjung Malaysia, tindakan admiralti lazimnya difailkan di Mahkamah Admiralti, Mahkamah Tinggi Kuala Lumpur.",
      },
    ],
  },
  {
    enSlug: "insurance",
    msSlug: "insurance",
    msAliasSlug: "insurans",
    enName: "Insurance",
    msName: "Undang-Undang Insurans",
    shortDescription:
      "Tuntutan insurans dan takaful yang ditolak, pertikaian polisi perubatan, kebakaran, motor dan nyawa, serta subrogasi.",
    directAnswer:
      "Peguam insurans di Malaysia mewakili pemegang polisi, peserta takaful, dan penanggung insurans dalam pertikaian penolakan tuntutan, tafsiran klausa pengecualian polisi, isu pendedahan maklumat, serta rujukan ke Ombudsman Perkhidmatan Kewangan (OFS) dan mahkamah.",
    overviewParagraphs: [
      "Pertikaian insurans dan takaful kerap timbul berkaitan tuntutan kad perubatan, kerosakan harta benda atau kebakaran, kemalangan kenderaan, dan polisi nyawa apabila tuntutan ditolak atas alasan tidak mendedahkan fakta material atau tafsiran polisi.",
      "Peguam dapat menyemak terma polisi, menasihati saluran aduan percuma melalui Ombudsman Perkhidmatan Kewangan (bagi tuntutan dalam had kelayakan), atau memfailkan saman sivil di mahkamah.",
    ],
    keyStatutes: [
      "Akta Perkhidmatan Kewangan 2013 (Akta 758)",
      "Akta Perkhidmatan Kewangan Islam 2013 (Akta 759)",
    ],
    faqs: [
      {
        question: "Apakah saluran penyelesaian sebelum menyaman syarikat insurans?",
        answer:
          "Pemegang polisi boleh membuat aduan rasmi kepada unit aduan syarikat insurans dan seterusnya merujuk kepada Ombudsman Perkhidmatan Kewangan (OFS) jika memenuhi syarat had tuntutan.",
      },
    ],
  },
  {
    enSlug: "construction",
    msSlug: "construction",
    msAliasSlug: "pembinaan",
    enName: "Construction",
    msName: "Undang-Undang Pembinaan",
    shortDescription:
      "Adjudikasi bayaran CIPAA 2012, kontrak PAM/PWD/FIDIC, tuntutan lanjutan masa (EOT), kecacatan bangunan, dan timbang tara pembinaan.",
    directAnswer:
      "Peguam pembinaan di Malaysia mewakili kontraktor, subkontraktor, pemaju, dan perunding dalam tuntutan bayaran kemajuan pantas melalui adjudikasi di bawah CIPAA 2012, pertikaian kontrak PAM atau JKR, tuntutan kecacatan, dan timbang tara di AIAC.",
    overviewParagraphs: [
      "Akta Pembayaran dan Adjudikasi Industri Pembinaan 2012 (CIPAA 2012) menyediakan mekanisme adjudikasi berkanun yang pantas di bawah Pusat Timbang Tara Antarabangsa Asia (AIAC) bagi menyelesaikan masalah aliran tunai dan kelewatan bayaran dalam projek pembinaan.",
      "Selain adjudikasi, peguam pembinaan menggubal kontrak pembinaan, mengendalikan tuntutan ganti rugi ditentukan dan dipersetujui (LAD), serta menasihati kes penamatan kontrak projek.",
    ],
    keyStatutes: [
      "Akta Pembayaran dan Adjudikasi Industri Pembinaan 2012 (CIPAA 2012, Akta 746)",
      "Akta Timbang Tara 2005 (Akta 646)",
      "Akta Lembaga Pembangunan Industri Pembinaan Malaysia 1994 (CIDB)",
    ],
    faqs: [
      {
        question: "Apakah kegunaan utama CIPAA 2012 bagi kontraktor?",
        answer:
          "CIPAA 2012 membolehkan kontraktor atau subkontraktor mendapatkan keputusan adjudikasi yang mengikat bagi menuntut bayaran kerja pembinaan yang belum dijelaskan dengan lebih pantas berbanding saman mahkamah biasa.",
      },
    ],
  },
  {
    enSlug: "defamation",
    msSlug: "defamation",
    msAliasSlug: "fitnah",
    enName: "Defamation",
    msName: "Undang-Undang Fitnah",
    shortDescription:
      "Tindakan fitnah bertulis (libel) dan lisan (slander), fitnah media sosial dan ulasan dalam talian, notis tuntutan permohonan maaf, serta injunksi.",
    directAnswer:
      "Peguam undang-undang fitnah di Malaysia mengendalikan tuntutan fitnah sivil (libel dan slander) termasuk hantaran media sosial, artikel berita, dan ulasan palsu dalam talian di bawah Akta Fitnah 1957 untuk menuntut permohonan maaf, pemadaman kandungan, injunksi, dan ganti rugi reputasi.",
    overviewParagraphs: [
      "Untuk berjaya dalam tindakan fitnah di Malaysia, plaintif secara umumnya perlu membuktikan tiga unsur utama: kenyataan tersebut bersifat memfitnah, merujuk kepada plaintif, dan telah diterbitkan kepada pihak ketiga.",
      "Peguam juga menasihati pembelaan yang sah seperti justifikasi (kebenaran), komen adil (fair comment), dan keistimewaan (privilege) bagi pihak yang menerima surat tuntutan fitnah.",
    ],
    keyStatutes: [
      "Akta Fitnah 1957 (Akta 286)",
      "Akta Komunikasi dan Multimedia 1998 (Seksyen 233)",
    ],
    faqs: [
      {
        question: "Bolehkah hantaran Facebook, TikTok atau WhatsApp diambil tindakan fitnah?",
        answer:
          "Ya. Kenyataan fitnah yang diterbitkan secara bertulis, video, atau mesej kepada pihak ketiga di media sosial atau kumpulan WhatsApp boleh menjadi asas saman fitnah sivil di bawah Akta Fitnah 1957.",
      },
    ],
  },
];

/** Map English DB practice area names (Level 1 + Level 2) to natural Bahasa Malaysia labels for cards. */
const EN_TO_MS_PRACTICE_NAME: Record<string, string> = {
  "Criminal Law": "Undang-Undang Jenayah",
  "White Collar Crime": "Jenayah Kolar Putih",
  "Drug Offenses": "Kesalahan Dadah",
  "Violent Crimes": "Jenayah Kekerasan",
  "Family Law": "Undang-Undang Keluarga",
  "Divorce & Separation": "Perceraian & Perpisahan",
  "Child Custody": "Hak Penjagaan Anak",
  Adoption: "Pengangkatan",
  "Syariah Family Law": "Undang-Undang Keluarga Syariah",
  "Corporate & Commercial": "Korporat & Komersial",
  "Mergers & Acquisitions": "Penggabungan & Pengambilalihan",
  "Contract Law": "Undang-Undang Kontrak",
  "Corporate Governance": "Tadbir Urus Korporat",
  "Property & Real Estate": "Hartanah & Pemindahmilikan",
  Conveyancing: "Pemindahmilikan Hartanah",
  "Land Disputes": "Pertikaian Tanah",
  "Tenancy Law": "Undang-Undang Sewaan",
  "Intellectual Property": "Harta Intelek",
  Trademarks: "Cap Dagangan",
  Patents: "Paten",
  Copyright: "Hak Cipta",
  "Employment Law": "Undang-Undang Pekerjaan",
  "Wrongful Termination": "Pemecatan Tidak Adil",
  "Workplace Disputes": "Pertikaian Tempat Kerja",
  "Employment Contracts": "Kontrak Pekerjaan",
  "Banking & Finance": "Perbankan & Kewangan",
  "Islamic Finance": "Kewangan Islam",
  "Loan Recovery": "Pemulihan Pinjaman",
  "Litigation & Dispute Resolution": "Litigasi & Pertikaian",
  "Civil Litigation": "Litigasi Sivil",
  Arbitration: "Timbang Tara",
  Mediation: "Pengantaraan (Mediasi)",
  "Personal Injury": "Kecederaan Diri",
  "Motor Vehicle Accidents": "Kemalangan Jalan Raya",
  "Medical Negligence": "Kecuaian Perubatan",
  "Workplace Injuries": "Kecederaan Tempat Kerja",
  Immigration: "Imigresen",
  "Work Permits": "Permit Kerja",
  "Visa Applications": "Permohonan Visa",
  Citizenship: "Kewarganegaraan",
  "Wills & Estate": "Wasiat & Harta Pusaka",
  "Will Drafting": "Penulisan Wasiat",
  Probate: "Probet",
  "Estate Disputes": "Pertikaian Harta Pusaka",
  "Constitutional Law": "Undang-Undang Perlembagaan",
  "Administrative Law": "Undang-Undang Pentadbiran",
  "Tax Law": "Undang-Undang Cukai",
  "Cyberlaw & Technology": "Undang-Undang Siber",
  "Data Protection": "Perlindungan Data (PDPA)",
  "E-Commerce": "E-Dagang",
  "Environmental Law": "Undang-Undang Alam Sekitar",
  "Shipping & Maritime": "Perkapalan & Maritim",
  Insurance: "Insurans",
  Construction: "Pembinaan",
  Defamation: "Fitnah",
};

export function translatePracticeAreaName(enName: string): string {
  return EN_TO_MS_PRACTICE_NAME[enName] ?? enName;
}

// ============================================================================
// All 5 Credential Services (Bahasa Malaysia Copy)
// ============================================================================

export const MS_SERVICES: readonly MsServiceInfo[] = [
  {
    enSlug: "commissioner-for-oaths",
    msSlug: "commissioner-for-oaths",
    msAliasSlug: "pesuruhjaya-sumpah",
    enName: "Commissioner for Oaths",
    msName: "Pesuruhjaya Sumpah",
    searchLead: "Pesuruhjaya Sumpah",
    credentials: ["Commissioner for Oaths"],
    summary:
      "Pesuruhjaya Sumpah mentadbir sumpah dan ikrar serta menyaksikan penandatanganan akuan berkanun (surat akuan) dan afidavit di Malaysia.",
    directAnswer:
      "Pesuruhjaya Sumpah (Commissioner for Oaths) di Malaysia dilantik oleh Ketua Hakim Negara untuk mentadbir sumpah, mengesahkan ikrar, serta menyaksikan penandatanganan Akuan Berkanun (Statutory Declaration) dan afidavit mahkamah. Anda mesti hadir sendiri bersama MyKad atau pasport asal dan dokumen yang belum ditandatangani.",
    description: [
      "Pesuruhjaya Sumpah mentadbir sumpah dan ikrar serta menyaksikan penandatanganan afidavit mahkamah dan akuan berkanun di bawah Akta Akuan Berkanun 1960. Anda perlu menandatangani dokumen tersebut di hadapan Pesuruhjaya Sumpah yang mengesahkan identiti serta pengakuan anda.",
      "Orang awam lazimnya memerlukan Pesuruhjaya Sumpah bagi akuan berkanun seperti kehilangan dokumen, pengesahan pendapatan atau alamat, pertukaran maklumat peribadi, serta pemfailan afidavit mahkamah. Bawa kad pengenalan asal dan dokumen yang masih belum ditandatangani.",
      "Tidak semua Pesuruhjaya Sumpah di Malaysia merupakan peguam. Halaman ini menyenaraikan peguam berdaftar dalam direktori LawKita yang direkodkan sebagai Pesuruhjaya Sumpah.",
    ],
    checklist: [
      "Bawa MyKad asal (atau pasport asal bagi bukan warganegara).",
      "Jangan tandatangani dokumen terlebih dahulu — tandatangan mesti dibuat di hadapan Pesuruhjaya Sumpah.",
      "Sediakan salinan dokumen sokongan jika dirujuk sebagai eksibit dalam akuan berkanun atau afidavit.",
      "Hubungi pejabat firma terlebih dahulu untuk mengesahkan waktu operasi dan kehadiran Pesuruhjaya Sumpah.",
    ],
    faqs: [
      {
        question: "Apakah perbezaan antara Pesuruhjaya Sumpah dan Notari Awam?",
        answer:
          "Pesuruhjaya Sumpah mengesahkan akuan berkanun dan afidavit untuk kegunaan di dalam Malaysia, manakala Notari Awam lazimnya diperlukan apabila dokumen hendak digunakan di luar negara (kedutaan, universiti atau bank asing).",
      },
      {
        question: "Bolehkah orang lain hadir mewakili saya di hadapan Pesuruhjaya Sumpah?",
        answer:
          "Tidak boleh. Pembuat akuan atau deponen mesti hadir sendiri secara fizikal di hadapan Pesuruhjaya Sumpah untuk pengesahan identiti dan tandatangan.",
      },
      {
        question: "Adakah Pesuruhjaya Sumpah menyediakan draf surat akuan?",
        answer:
          "Peranan utama Pesuruhjaya Sumpah ialah mentadbir sumpah dan menyaksikan tandatangan. Bawa borang rasmi atau draf akuan yang lengkap sebelum hadir.",
      },
    ],
  },
  {
    enSlug: "notary-public",
    msSlug: "notary-public",
    msAliasSlug: "notari-awam",
    enName: "Notary Public",
    msName: "Notari Awam",
    searchLead: "Notari Awam",
    credentials: ["Notary Public"],
    summary:
      "Notari Awam menyaksi tandatangan, mengesahkan salinan dokumen, dan mengeluarkan sijil notari bagi dokumen yang akan digunakan di luar negara.",
    directAnswer:
      "Notari Awam (Notary Public) di Malaysia dilantik oleh Peguam Negara di bawah Akta Notari Awam 1959 untuk menyaksikan tandatangan, mengesahkan salinan benar dokumen, dan menyediakan sijil notari terutamanya bagi kegunaan kedutaan, institusi pendidikan, atau agensi di luar negara.",
    description: [
      "Notari Awam mengesahkan tandatangan, mengesahkan salinan dokumen rasmi, dan menyediakan sijil notari. Pengesahan notari paling kerap diperlukan apabila sesuatu dokumen dari Malaysia hendak dikemukakan kepada pihak berkuasa atau institusi di luar negara.",
      "Permintaan pengesahan notari biasanya datang daripada kedutaan asing, universiti atau majikan luar negara, bank antarabangsa, serta urusan surat kuasa wakil (Power of Attorney) rentas sempadan. Semak keperluan khusus pihak penerima terlebih dahulu termasuk sama ada pengesahan lanjut di Wisma Putra diperlukan.",
      "Halaman ini menyenaraikan peguam berdaftar dalam direktori LawKita yang direkodkan sebagai Notari Awam.",
    ],
    checklist: [
      "Bawa dokumen asal berserta salinan yang hendak disahkan.",
      "Bawa pasport atau MyKad asal untuk pengesahan identiti.",
      "Sahkan dengan pihak penerima luar negara sama ada pengesahan lanjut di Kementerian Luar Negeri (Wisma Putra) diperlukan.",
      "Buat janji temu awal bersama pejabat peguam Notari Awam.",
    ],
    faqs: [
      {
        question: "Bilakah saya memerlukan Notari Awam berbanding Pesuruhjaya Sumpah?",
        answer:
          "Gunakan Notari Awam jika dokumen akan digunakan di luar Malaysia seperti surat kuasa wakil luar negara, sijil akademik untuk permohonan visa, atau dokumen syarikat antarabangsa.",
      },
      {
        question: "Adakah semua peguam di Malaysia merupakan Notari Awam?",
        answer:
          "Tidak. Hanya peguam kanan yang memenuhi syarat pengalaman dan dilantik oleh Peguam Negara di bawah Akta Notari Awam 1959 dibenarkan bertindak sebagai Notari Awam.",
      },
    ],
  },
  {
    enSlug: "syariah-lawyers",
    msSlug: "syariah-lawyers",
    msAliasSlug: "peguam-syarie",
    enName: "Syariah Lawyers",
    msName: "Peguam Syarie",
    searchLead: "Peguam Syarie",
    credentials: ["Peguam Syarie"],
    summary:
      "Peguam Syarie ditauliahkan untuk mewakili pihak-pihak di Mahkamah Syariah bagi kes undang-undang keluarga Islam, harta sepencarian, hadanah, dan faraid.",
    directAnswer:
      "Peguam Syarie ialah pengamal undang-undang yang diterima masuk dan ditauliahkan oleh pihak berkuasa agama negeri untuk mewakili pihak-pihak di Mahkamah Syariah dalam kes perceraian, fasakh, nafkah, hadanah (penjagaan anak), harta sepencarian, hibah, dan faraid.",
    description: [
      "Peguam Syarie ditauliahkan secara khusus untuk hadir dan berhujah di Mahkamah Syariah. Mahkamah Syariah mendengar kes kekeluargaan dan undang-undang diri umat Islam termasuk perkahwinan, perceraian, nafkah pasangan dan anak, hak penjagaan anak (hadanah), tuntutan harta sepencarian, hibah, dan pengesahan faraid.",
      "Tauliah Peguam Syarie dikeluarkan secara berasingan oleh setiap negeri di Malaysia. Oleh itu, pastikan peguam yang anda pilih memiliki tauliah yang sah bagi negeri tempat kes Mahkamah Syariah anda difailkan.",
      "Halaman ini menyenaraikan peguam dalam direktori LawKita yang direkodkan sebagai Peguam Syarie.",
    ],
    checklist: [
      "Pastikan Peguam Syarie mempunyai tauliah sah bagi negeri tempat kes anda didengar.",
      "Sediakan salinan sijil nikah, kad pengenalan, sijil kelahiran anak, dan dokumen berkaitan tuntutan.",
      "Jika layak bantuan guaman Syariah, anda juga boleh menyemak kelayakan dengan Jabatan Bantuan Guaman (JBG) atau Majlis Agama Islam negeri.",
    ],
    faqs: [
      {
        question: "Bolehkah Peguam Syarie yang bertauliah di Selangor mewakili kes di Kuala Lumpur?",
        answer:
          "Hanya jika peguam tersebut turut memegang tauliah Peguam Syarie bagi Wilayah Persekutuan. Semak negeri tauliah peguam sebelum melantik mereka.",
      },
      {
        question: "Adakah terdapat bantuan Peguam Syarie percuma bagi golongan berpendapatan rendah?",
        answer:
          "Ya. Jabatan Bantuan Guaman (JBG) dan beberapa Majlis Agama Islam negeri menyediakan khidmat guaman Syariah bersubsidi atau percuma bagi pemohon yang memenuhi ujian kemampuan (means test).",
      },
    ],
  },
  {
    enSlug: "legal-aid",
    msSlug: "legal-aid",
    msAliasSlug: "bantuan-guaman",
    enName: "YBGK Legal Aid Lawyers",
    msName: "Bantuan Guaman (YBGK & JBG)",
    searchLead: "Peguam Bantuan Guaman (YBGK)",
    credentials: ["YBGK Legal Aid"],
    summary:
      "Peguam swasta pada panel Yayasan Bantuan Guaman Kebangsaan (YBGK) yang menerima penugasan bantuan guaman terutamanya bagi kes jenayah.",
    directAnswer:
      "Bantuan guaman di Malaysia disalurkan melalui Yayasan Bantuan Guaman Kebangsaan (YBGK) bagi kes jenayah warganegara Malaysia, serta secara berasingan oleh Jabatan Bantuan Guaman (JBG) bagi kes sivil dan Syariah terpilih. Halaman ini menyenaraikan peguam swasta yang direkodkan dalam panel YBGK.",
    description: [
      "Yayasan Bantuan Guaman Kebangsaan (YBGK) menyediakan bantuan guaman terutamanya dalam prosiding jenayah (tangkapan, reman, ikat jamin, rayuan meringankan hukuman, dan perbicaraan terpilih). Peguam yang disenaraikan di sini beramal secara persendirian dan berada dalam panel YBGK.",
      "YBGK adalah berbeza daripada Jabatan Bantuan Guaman (JBG), iaitu jabatan kerajaan dengan pegawai dan peraturan kelayakan tersendiri yang meliputi kes sivil dan Syariah tertentu. Peguam pada halaman ini tidak berkhidmat sebagai pegawai Jabatan Bantuan Guaman.",
      "Kelayakan untuk menerima bantuan guaman ditentukan secara langsung oleh YBGK atau Jabatan Bantuan Guaman, bukannya oleh peguam atau LawKita. Hubungi YBGK atau JBG secara terus bagi semakan kelayakan.",
    ],
    checklist: [
      "Bagi kes tangkapan, reman atau jenayah: hubungi pusat YBGK negeri terdekat atau maklumkan kepada mahkamah bahawa anda memohon peguam YBGK.",
      "Bagi kes keluarga sivil atau Syariah: semak syarat ujian kemampuan terus di Jabatan Bantuan Guaman (JBG).",
      "Sediakan maklumat pendapatan isi rumah dan dokumen kes semasa memohon bantuan guaman.",
    ],
    faqs: [
      {
        question: "Apakah perbezaan antara YBGK dan Jabatan Bantuan Guaman (JBG)?",
        answer:
          "YBGK memfokuskan bantuan guaman kes jenayah (reman, ikat jamin, mitigasi dan perbicaraan terpilih) melalui peguam panel, manakala JBG ialah jabatan kerajaan yang turut mengendalikan kes kekeluargaan sivil dan Syariah bagi pemohon layak.",
      },
      {
        question: "Siapakah yang menentukan kelayakan bantuan guaman?",
        answer:
          "Kelayakan ditentukan oleh YBGK atau JBG mengikut kriteria kewarganegaraan, jenis kes, dan ujian kemampuan semasa, bukan oleh LawKita.",
      },
    ],
  },
  {
    enSlug: "mediators",
    msSlug: "mediators",
    msAliasSlug: "pengantara",
    enName: "Mediators",
    msName: "Pengantara / Mediator",
    searchLead: "Pengantara Bertauliah (Mediator)",
    credentials: ["MIMC Accredited Mediator", "AIAC Mediator"],
    summary:
      "Pengantara bertauliah ialah pihak berkecuali yang membantu pihak-pihak bertikai mencapai persetujuan penyelesaian secara sukarela di luar mahkamah.",
    directAnswer:
      "Pengantara bertauliah (Mediator) ialah pihak ketiga yang bebas dan berkecuali—diakreditasi oleh Pusat Mediasi Antarabangsa Malaysia (MIMC) atau Pusat Timbang Tara Antarabangsa Asia (AIAC)—untuk membantu pihak bertikai merundingkan penyelesaian sukarela tanpa melalui perbicaraan penuh mahkamah.",
    description: [
      "Pengantara (mediator) ialah pihak berkecuali yang memudah cara perbincangan antara pihak yang bertikai bagi membantu mereka mencapai penyelesaian yang dipersetujui bersama. Pengantara tidak membuat penghakiman tentang siapa benar atau salah, dan mana-mana pihak boleh menamatkan proses tanpa persetujuan.",
      "Pengantaraan di bawah Akta Pengantaraan 2012 sesuai untuk pertikaian yang ingin diselesaikan secara sulit, lebih cepat, dan berhemah seperti isu keluarga, rakan kongsi perniagaan, tuan rumah dan penyewa, atau kontraktor dan pemilik.",
      "Halaman ini menyenaraikan peguam dalam direktori LawKita yang direkodkan sebagai pengantara bertauliah Pusat Mediasi Antarabangsa Malaysia (MIMC) atau panel pengantara Pusat Timbang Tara Antarabangsa Asia (AIAC).",
    ],
    checklist: [
      "Pastikan semua pihak yang bertikai bersetuju secara sukarela untuk menyertai sesi pengantaraan.",
      "Sediakan ringkasan isu utama dan dokumen asas bagi memudahkan perbincangan.",
      "Jika persetujuan dicapai, terma penyelesaian boleh direkodkan secara bertulis dalam Perjanjian Penyelesaian yang mengikat.",
    ],
    faqs: [
      {
        question: "Adakah perbincangan dalam sesi mediasi bersifat sulit?",
        answer:
          "Ya. Di bawah Akta Pengantaraan 2012, komunikasi pengantaraan adalah sulit dan tidak boleh didedahkan sebagai bukti di mahkamah kecuali dalam pengecualian undang-undang tertentu.",
      },
      {
        question: "Apakah yang berlaku jika mediasi tidak mencapai kata sepakat?",
        answer:
          "Pihak-pihak masih mengekalkan hak penuh untuk meneruskan tuntutan melalui timbang tara atau perbicaraan mahkamah.",
      },
    ],
  },
];

// ============================================================================
// All 7 Calculators (Bahasa Malaysia Copy)
// ============================================================================

export const MS_CALCULATORS: readonly MsCalculatorInfo[] = [
  {
    enSlug: "stamp-duty-calculator",
    enPath: "/tools/stamp-duty-calculator",
    msSlug: "duti-setem",
    msPath: "/ms/kalkulator/duti-setem",
    name: "Kalkulator Duti Setem & MOT Malaysia",
    metaTitle: "Kalkulator Duti Setem & MOT Malaysia (2026)",
    description:
      "Kira duti setem pindah milik hartanah (MOT) dan perjanjian pinjaman Malaysia mengikut jadual kadar LHDN terkini termasuk pembeli asing.",
    summary:
      "Kira anggaran duti setem bagi Surat Cara Pindah Milik (MOT) hartanah dan perjanjian pinjaman mengikut jalur kadar rasmi Akta Setem 1949.",
    directAnswer:
      "Duti setem pindah milik hartanah (MOT) bagi warganegara Malaysia, pemastautin tetap, dan syarikat tempatan dikira secara berperingkat di bawah Jadual Pertama Akta Setem 1949: 1% bagi RM100,000 pertama, 2% (RM100,001–RM500,000), 3% (RM500,001–RM1,000,000), dan 4% melebihi RM1,000,000. Perjanjian pinjaman dikenakan kadar rata 0.5%.",
    faqs: [
      {
        question: "Apakah asas kiraan duti setem MOT hartanah?",
        answer:
          "Duti setem MOT dikira atas harga belian atau nilai pasaran yang dinilai oleh Jabatan Penilaian dan Perkhidmatan Harta (JPPH), mengikut mana yang lebih tinggi.",
      },
      {
        question: "Berapakah kadar duti setem MOT bagi pembeli warga asing pada tahun 2026?",
        answer:
          "Mulai 1 Januari 2026 di bawah Akta Kewangan 2025 (butiran 32(ab)), pindah milik hartanah kediaman kepada pembeli asing dikenakan kadar rata 8% (RM8 bagi setiap RM100). Hartanah bukan kediaman kekal pada kadar rata 4%.",
      },
      {
        question: "Adakah kalkulator ini menolak pengecualian pembeli rumah pertama?",
        answer:
          "Tidak. Kalkulator memaparkan duti setem penuh berkanun tanpa sebarang pengecualian atau peremitan. Pembeli rumah pertama warganegara Malaysia yang layak boleh menyemak pengecualian semasa LHDN melalui peguam pemindahmilikan anda.",
      },
      {
        question: "Berapakah kadar duti setem bagi perjanjian pinjaman perumahan?",
        answer:
          "Perjanjian pinjaman dikenakan duti setem sebanyak RM5 bagi setiap RM1,000 atau sebahagian daripadanya (0.5%) daripada jumlah pinjaman, tertakluk kepada duti minimum RM10.",
      },
    ],
  },
  {
    enSlug: "legal-fees-calculator",
    enPath: "/tools/legal-fees-calculator",
    msSlug: "yuran-guaman",
    msPath: "/ms/kalkulator/yuran-guaman",
    name: "Kalkulator Yuran Guaman SRO 2023 (SPA & Pinjaman)",
    metaTitle: "Kalkulator Yuran Guaman SRO 2023 (SPA & Loan)",
    description:
      "Kira anggaran yuran guaman SPA dan perjanjian pinjaman di bawah Perintah Saraan Peguamcara 2023 (SRO 2023) bersama duti setem hartanah.",
    summary:
      "Anggaran skala yuran guaman Perjanjian Jual Beli (SPA) dan perjanjian pinjaman di bawah SRO 2023 (Semenanjung Malaysia) berserta duti setem.",
    directAnswer:
      "Di bawah Perintah Saraan Peguamcara 2023 (SRO 2023) bagi Semenanjung Malaysia, skala yuran guaman SPA dan perjanjian pinjaman ialah 1.25% bagi RM500,000 pertama (minimum RM500), 1.00% bagi RM7,000,000 seterusnya, dan sehingga 1.00% (boleh dirunding) bagi baki melebihi RM7,500,000.",
    faqs: [
      {
        question: "Di manakah Perintah Saraan Peguamcara 2023 (SRO 2023) terpakai?",
        answer:
          "SRO 2023 terpakai di seluruh Semenanjung Malaysia dan Wilayah Persekutuan Kuala Lumpur serta Putrajaya. Sabah dan Sarawak mempunyai jadual skala yuran berasingan.",
      },
      {
        question: "Adakah anggaran ini termasuk SST dan perbelanjaan luar jangka (disbursements)?",
        answer:
          "Tidak. Anggaran hanya menunjukkan skala yuran guaman berkanun dan duti setem. Cukai Perkhidmatan (SST) atas yuran guaman serta kos carian hakmilik, pendaftaran Pejabat Tanah, dan pengesahan akan ditambah secara berasingan dalam bil peguam.",
      },
      {
        question: "Bolehkah peguam memberikan diskaun ke atas skala yuran SRO 2023?",
        answer:
          "Di bawah SRO 2023, peguam dibenarkan memberi diskaun terhad mengikut peruntukan perintah tersebut bagi transaksi tertentu, tetapi tidak boleh mengenakan caj melebihi skala berkanun.",
      },
      {
        question: "Mengapakah terdapat dua set yuran guaman apabila membeli rumah dengan pinjaman?",
        answer:
          "Satu set yuran adalah untuk Perjanjian Jual Beli (SPA) dan pindah milik antara penjual dan pembeli, manakala set kedua adalah untuk penyediaan dokumen pinjaman/gadaian antara pembeli dan bank.",
      },
    ],
  },
  {
    enSlug: "tenancy-stamp-duty-calculator",
    enPath: "/tools/tenancy-stamp-duty-calculator",
    msSlug: "duti-setem-sewa",
    msPath: "/ms/kalkulator/duti-setem-sewa",
    name: "Kalkulator Duti Setem Perjanjian Sewa Malaysia",
    metaTitle: "Kalkulator Duti Setem Perjanjian Sewa (2026)",
    description:
      "Kira duti setem perjanjian sewa rumah atau premis Malaysia mengikut kadar LHDN terkini (Akta Kewangan 2024) dan panduan penyeteman STAMPS.",
    summary:
      "Kira duti setem perjanjian sewa berdasarkan sewa bulanan dan tempoh sewaan mengikut kadar semasa Akta Setem 1949 tanpa pengecualian RM2,400.",
    directAnswer:
      "Mulai 1 Januari 2025 di bawah Akta Kewangan 2024, pengecualian RM2,400 bagi perjanjian sewa telah dimansuhkan. Duti setem dikenakan ke atas keseluruhan sewa tahunan bagi setiap RM250 atau sebahagiannya: RM1 (sehingga 1 tahun), RM3 (melebihi 1–3 tahun), RM5 (melebihi 3–5 tahun), dan RM7 (melebihi 5 tahun), dengan duti minimum RM10.",
    faqs: [
      {
        question: "Adakah pengecualian RM2,400 pertama masih terpakai bagi duti setem perjanjian sewa?",
        answer:
          "Tidak. Bermula 1 Januari 2025 melalui Akta Kewangan 2024 (Jadual Pertama, butiran 49(a)), pengecualian RM2,400 telah dimansuhkan dan duti dikenakan bermula dari ringgit pertama, tertakluk kepada duti minimum RM10.",
      },
      {
        question: "Bagaimana jika tempoh sewaan kurang daripada 12 bulan?",
        answer:
          "LHDN mengenakan duti berdasarkan sewa yang disetahunkan (sewa bulanan × 12) pada kadar jalur sehingga 1 tahun (RM1 bagi setiap RM250 atau sebahagiannya).",
      },
      {
        question: "Siapakah yang biasanya membayar duti setem perjanjian sewa?",
        answer:
          "Secara amalan pasaran di Malaysia, penyewa lazimnya menanggung duti setem perjanjian sewa, namun perkara ini bergantung kepada persetujuan antara tuan rumah dan penyewa.",
      },
      {
        question: "Bagaimanakah cara mematikan setem perjanjian sewa secara dalam talian?",
        answer:
          "Anda atau peguam anda boleh memuat naik perjanjian yang telah ditandatangani melalui portal rasmi LHDN STAMPS dalam tempoh 30 hari dari tarikh tandatangan untuk mengelakkan penalti lewat setem.",
      },
    ],
  },
  {
    enSlug: "employment-act-calculator",
    enPath: "/tools/employment-act-calculator",
    msSlug: "akta-kerja",
    msPath: "/ms/kalkulator/akta-kerja",
    name: "Kalkulator Kerja Lebih Masa & Faedah Penamatan Akta Kerja 1955",
    metaTitle: "Kalkulator Lebih Masa & Penamatan Akta Kerja 1955",
    description:
      "Kira bayaran kerja lebih masa Akta Kerja 1955 (ORP/HRP 1.5x, 2x, 3x), tempoh notis minimum berkanun (s.12) dan faedah penamatan 1980.",
    summary:
      "Kira bayaran kerja lebih masa berdasarkan ORP/HRP (1.5x/2x/3x), tempoh notis berkanun di bawah s.12, dan faedah penamatan atau pemberhentian sementara di bawah Peraturan-Peraturan 1980.",
    directAnswer:
      "Di bawah Akta Kerja 1955 (dipinda 2023), Kadar Gaji Biasa (ORP) bagi pekerja bergaji bulanan ialah gaji bulanan dibahagi 26, manakala Kadar Gaji Sejam (HRP) ialah ORP dibahagi bilangan jam kerja biasa sehari (sehingga 8 jam). Bayaran kerja lebih masa berkanun ialah 1.5× HRP pada hari kerja biasa, 2.0× pada hari rehat dan 3.0× pada hari kelepasan am; tempoh notis minimum ialah 4–8 minggu (s.12) dan faedah penamatan ialah 10–20 hari bagi setiap tahun perkhidmatan.",
    faqs: [
      {
        question:
          "Siapakah yang layak menerima bayaran kerja lebih masa dan faedah penamatan berkanun di bawah Akta Kerja 1955?",
        answer:
          "Berikutan Akta Kerja (Pindaan) 2022 (berkuat kuasa 1 Januari 2023), Akta Kerja 1955 meliputi semua pekerja di Semenanjung Malaysia dan Labuan tanpa mengira gaji, KECUALI bayaran kerja lebih masa berkanun, kadar kerja pada hari rehat dan hari kelepasan am, elaun syif, serta faedah penamatan 1980, yang hanya terpakai secara automatik kepada pekerja bergaji RM4,000 sebulan atau kurang, atau pekerja yang melakukan kerja manual tanpa mengira gaji.",
      },
      {
        question: "Mengapakah gaji bulanan dibahagi 26 bagi Kadar Gaji Biasa (ORP)?",
        answer:
          "Seksyen 60I(1)(a) Akta Kerja 1955 menetapkan bahawa gaji bulanan dibahagi 26 hari untuk mengira ORP pekerja bergaji bulanan, mencerminkan 26 hari kerja standard sebulan (tidak termasuk hari rehat mingguan). HRP kemudiannya ialah ORP dibahagi bilangan jam kerja biasa sehari.",
      },
      {
        question: "Bagaimanakah faedah penamatan atau pemberhentian pekerja (retrenchment) berkanun dikira di Malaysia?",
        answer:
          "Di bawah Peraturan 6 Peraturan-Peraturan Kerja (Faedah Penamatan dan Pemberhentian Sementara) 1980, pekerja yang mempunyai sekurang-kurangnya 12 bulan perkhidmatan berterusan menerima gaji 10 hari bagi setiap tahun perkhidmatan (kurang daripada 2 tahun), 15 hari setahun (2 hingga kurang daripada 5 tahun), atau 20 hari setahun (5 tahun ke atas). Peraturan 6(2) mengira gaji sehari sebagai jumlah gaji bagi tempoh 12 bulan sebelumnya dibahagi 365.",
      },
      {
        question: "Bolehkah majikan memberikan tempoh notis yang lebih pendek daripada s.12 Akta Kerja?",
        answer:
          "Di bawah Seksyen 12(2) Akta Kerja 1955, jika kontrak pekerjaan tidak menyatakan tempoh notis, tempoh minimum berkanun terpakai: 4 minggu (kurang daripada 2 tahun), 6 minggu (2 hingga kurang daripada 5 tahun), atau 8 minggu (5 tahun ke atas). Jika kontrak menyatakan tempoh notis, tempoh tersebut mestilah sama panjang bagi majikan dan pekerja (s.12(1)).",
      },
      {
        question: "Adakah kalkulator ini terpakai di Sabah dan Sarawak?",
        answer:
          "Akta Kerja 1955 terpakai di Semenanjung Malaysia dan Wilayah Persekutuan Labuan. Sabah dan Sarawak tertakluk kepada Ordinan Buruh (Sabah Bab 67) dan Ordinan Buruh (Sarawak Bab 76), yang mempunyai struktur yang serupa tetapi dengan pindaan dan ambang yang diwartakan secara berasingan.",
      },
    ],
  },
  {
    enSlug: "lad-calculator",
    enPath: "/tools/lad-calculator",
    msSlug: "lad",
    msPath: "/ms/kalkulator/lad",
    name: "Kalkulator LAD Kelewatan Penyerahan Hartanah Malaysia",
    metaTitle: "Kalkulator LAD Malaysia (Kelewatan Penyerahan)",
    description:
      "Kalkulator LAD percuma di bawah Akta 118: kira pampasan lewat serah 10% setahun secara harian bagi SPA Jadual G (24 bulan) & Jadual H (36 bulan).",
    summary:
      "Kira Ganti Rugi Tertentu dan Ditetapkan (LAD) pada kadar 10% setahun secara harian bagi kelewatan penyerahan milikan kosong dan kemudahan bersama Jadual H di bawah Akta Pemajuan Perumahan (Kawalan dan Pelesenan) 1966.",
    directAnswer:
      "Di bawah Akta Pemajuan Perumahan (Kawalan dan Pelesenan) 1966 (Jadual G & H), pemaju yang lewat menyerahkan milikan kosong wajib membayar pembeli rumah Ganti Rugi Tertentu dan Ditetapkan (LAD) pada kadar 10% setahun yang dikira secara harian (harga SPA × 10% ÷ 365 × bilangan hari lewat), serta tambahan 10% setahun ke atas 20% terakhir harga bagi kelewatan kemudahan bersama strata.",
    faqs: [
      {
        question:
          "Berapa bulankah tempoh yang diberikan kepada pemaju untuk menyerahkan kunci di bawah Akta Pemajuan Perumahan 1966?",
        answer:
          "Di bawah Peraturan-Peraturan Pemajuan Perumahan (Kawalan dan Pelesenan) 1989, Jadual G (hartanah kediaman bertanah) menetapkan tempoh siap 24 bulan, manakala Jadual H (hartanah pecah bahagi atau strata seperti kondominium dan pangsapuri) menetapkan tempoh siap 36 bulan.",
      },
      {
        question: "Adakah tempoh siap bagi LAD bermula dari tarikh bayaran tempahan atau tarikh SPA?",
        answer:
          "Dalam keputusan penting Mahkamah Persekutuan PJD Regency Sdn Bhd v Tribunal Tuntutan Pembeli Rumah [2021] 2 MLJ 60, Mahkamah Persekutuan memutuskan bahawa sekiranya pemaju mengutip bayaran tempahan sebelum SPA berkanun dimeterai, tempoh siap 24 bulan atau 36 bulan bermula dari tarikh bayaran tempahan tersebut dibuat.",
      },
      {
        question: "Bagaimanakah cara menuntut pampasan LAD daripada pemaju perumahan di Malaysia?",
        answer:
          "Pembeli rumah boleh terlebih dahulu menghantar tuntutan bertulis secara rasmi kepada pemaju. Jika tidak dibayar atau dipertikaikan, tuntutan sehingga RM50,000 boleh difailkan di Tribunal Tuntutan Pembeli Rumah (TTPR) di bawah KPKT dengan fi pemfailan yang nominal tanpa memerlukan peguam, dalam tempoh 12 bulan dari tarikh CCC atau tamat tempoh liabiliti kecacatan. Tuntutan melebihi RM50,000 lazimnya diteruskan di mahkamah sivil.",
      },
      {
        question: "Adakah LAD dikira berdasarkan harga bersih (selepas rebat pemaju) atau harga kasar SPA?",
        answer:
          "Dalam kes PJD Regency [2021] dan keputusan mahkamah rayuan Malaysia yang berikutnya, mahkamah telah memutuskan bahawa LAD dikira berdasarkan harga belian yang dinyatakan dalam SPA (melainkan terdapat pengecualian kontraktual yang khusus), walaupun pemaju kerap mempertikaikan potongan rebat. Dapatkan nasihat peguam litigasi hartanah jika SPA anda melibatkan rebat yang besar.",
      },
      {
        question: "Bagaimana pula dengan lanjutan masa (EOT) Perintah Kawalan Pergerakan (PKP) COVID-19 ke atas tuntutan LAD?",
        answer:
          "Di bawah Akta Langkah-Langkah Sementara bagi Mengurangkan Kesan Penyakit Koronavirus 2019 (COVID-19) 2020, tempoh pengecualian berkanun tertentu (seperti 18 Mac 2020 hingga 31 Ogos 2020, dan lanjutan oleh Menteri sehingga 31 Disember 2020 jika diberikan) boleh dikecualikan daripada bilangan hari lewat LAD. Tolak sebarang tempoh pengecualian yang sah di sisi undang-undang semasa memasukkan bilangan hari lewat.",
      },
    ],
  },
  {
    enSlug: "rpgt-calculator",
    enPath: "/tools/rpgt-calculator",
    msSlug: "cukai-keuntungan-harta-tanah",
    msPath: "/ms/kalkulator/cukai-keuntungan-harta-tanah",
    name: "Kalkulator Cukai Keuntungan Harta Tanah (CKHT/RPGT) Malaysia",
    metaTitle: "Kalkulator CKHT (RPGT) Malaysia: Kadar Jadual 5",
    description:
      "Kalkulator CKHT percuma: kadar Jadual 5 Akta Cukai Keuntungan Harta Tanah 1976 bagi warganegara, PR, syarikat & warga asing serta pengecualian Jadual 4.",
    summary:
      "Anggarkan Cukai Keuntungan Harta Tanah di bawah Jadual 5 (warganegara/PR, syarikat Malaysia, penjual asing) dengan pengecualian Jadual 4 RM10,000/10% dan wang tahanan s.21B.",
    directAnswer:
      "Cukai Keuntungan Harta Tanah (CKHT/RPGT) di bawah Jadual 5 Akta Cukai Keuntungan Harta Tanah 1976 dikenakan ke atas keuntungan bersih pelupusan hartanah pada kadar 30% (Tahun 1–3), 20% (Tahun ke-4), 15% (Tahun ke-5) dan 0% mulai Tahun ke-6 dan seterusnya bagi warganegara Malaysia dan pemastautin tetap (10% bagi syarikat dan warga asing mulai Tahun ke-6 dan seterusnya). Penjual individu turut menerima pengecualian Jadual 4 sebanyak RM10,000 atau 10% daripada keuntungan boleh cukai, mengikut mana yang lebih tinggi.",
    faqs: [
      {
        question: "Adakah warganegara Malaysia perlu membayar CKHT jika menjual hartanah selepas 5 tahun?",
        answer:
          "Tidak. Di bawah Akta Kewangan 2021 (berkuat kuasa 1 Januari 2022), warganegara Malaysia dan pemastautin tetap dikenakan CKHT 0% bagi pelupusan dalam tahun ke-6 dan tahun-tahun berikutnya. Walau bagaimanapun, penjual masih perlu mengemukakan borang CKHT 1A dan CKHT 3 kepada LHDN dalam tempoh 60 hari dari tarikh pelupusan.",
      },
      {
        question: "Bagaimanakah pengecualian Jadual 4 sebanyak RM10,000 atau 10% berfungsi?",
        answer:
          "Di bawah Jadual 4 Akta Cukai Keuntungan Harta Tanah 1976, pelupus individu (warganegara, pemastautin tetap dan individu asing, tetapi bukan syarikat) boleh menolak RM10,000 atau 10% daripada keuntungan boleh cukai, mengikut mana yang lebih tinggi, sebelum kadar cukai Jadual 5 dikenakan.",
      },
      {
        question: "Apakah perbelanjaan yang boleh ditolak daripada keuntungan boleh cukai CKHT?",
        answer:
          "Di bawah perenggan 4 dan 5 Jadual 2 Akta Cukai Keuntungan Harta Tanah 1976, potongan yang dibenarkan termasuk kos peningkatan nilai modal (seperti pengubahsuaian struktur yang disokong resit), fi guaman, duti setem yang dibayar semasa pemerolehan, fi penilaian, komisen ejen hartanah dan kos pengiklanan yang dilakukan untuk menjual hartanah.",
      },
      {
        question: "Apakah wang tahanan Seksyen 21B yang ditolak oleh peguam pembeli?",
        answer:
          "Di bawah Seksyen 21B, peguamcara pemindahmilikan pembeli wajib menahan peratusan berkanun daripada harga belian (3% bagi warganegara/PR/syarikat dalam Tahun ke-4 dan seterusnya, 5% bagi syarikat dalam Tahun 1–3, atau 7% bagi bukan warganegara/syarikat asing) dan meremitkannya kepada LHDN dalam tempoh 60 hari sebagai jaminan bagi CKHT. Tiada wang tahanan diperlukan jika penjual mengemukakan CKHT 3 bagi pelupusan yang dikecualikan (seperti pelupusan oleh warganegara dalam Tahun ke-6 dan seterusnya atau pengecualian kediaman persendirian di bawah s.8).",
      },
      {
        question: "Bilakah borang CKHT (CKHT 1A / 2A / 3) perlu dikemukakan kepada LHDN?",
        answer:
          "Kedua-dua penjual (CKHT 1A, serta CKHT 3 jika menuntut pengecualian) dan pembeli (CKHT 2A) wajib mengemukakan borang dalam tempoh 60 hari dari tarikh SPA (atau tarikh semua syarat duluan dipenuhi bagi kontrak bersyarat) melalui e-CKHT di MyTax LHDN.",
      },
    ],
  },
  {
    enSlug: "estate-distribution-calculator",
    enPath: "/tools/estate-distribution-calculator",
    msSlug: "pembahagian-pusaka",
    msPath: "/ms/kalkulator/pembahagian-pusaka",
    name: "Kalkulator Pembahagian Harta Pusaka Tanpa Wasiat (Akta Pembahagian 1958)",
    metaTitle: "Kalkulator Pusaka Akta Pembahagian 1958",
    description:
      "Kira bahagian harta pusaka tanpa wasiat bagi bukan Islam di Malaysia di bawah s.6 Akta Pembahagian 1958 untuk pasangan, anak (zuriat) dan ibu bapa.",
    summary:
      "Kira bahagian pecahan dan nilai RM yang tepat bagi harta pusaka orang bukan Islam yang meninggal dunia tanpa wasiat di Semenanjung Malaysia dan Sarawak di bawah s.6 Akta Pembahagian 1958.",
    directAnswer:
      "Apabila seorang bukan Islam di Semenanjung Malaysia atau Sarawak meninggal dunia tanpa wasiat yang sah (tidak berwasiat), Seksyen 6(1) Akta Pembahagian 1958 membahagikan harta pusaka bersih mengikut pecahan berkanun yang tetap: jika pasangan, anak (zuriat) dan ibu bapa semuanya masih hidup, pasangan menerima 1/4, anak-anak berkongsi 1/2 sama rata, dan ibu bapa berkongsi 1/4.",
    faqs: [
      {
        question: "Siapakah yang tertakluk kepada Akta Pembahagian 1958 di Malaysia?",
        answer:
          "Akta Pembahagian 1958 (Akta 300) hanya terpakai kepada orang bukan Islam yang berdomisil di Semenanjung Malaysia dan Sarawak yang meninggal dunia tanpa wasiat yang sah, sama ada sepenuhnya atau sebahagiannya. Harta pusaka orang Islam tertakluk kepada hukum Faraid yang ditadbir di Mahkamah Syariah, manakala harta pusaka orang bukan Islam di Sabah tertakluk kepada Ordinan Pewarisan Tak Berwasiat 1960 (Intestate Succession Ordinance 1960).",
      },
      {
        question:
          "Bagaimanakah harta pusaka dibahagikan jika pasangan dan anak-anak masih hidup, tetapi kedua-dua ibu bapa telah meninggal dunia?",
        answer:
          "Di bawah Seksyen 6(1)(e) Akta Pembahagian 1958, pasangan yang masih hidup menerima 1/3 daripada harta pusaka bersih dan anak-anak (zuriat) yang masih hidup berkongsi baki 2/3 sama rata.",
      },
      {
        question: "Apakah yang berlaku jika seorang anak meninggal dunia lebih awal daripada si mati tetapi meninggalkan cucu?",
        answer:
          "Di bawah peraturan berkanun 'per stirpes' (Seksyen 7 Akta Pembahagian 1958), anak-anak yang masih hidup kepada anak yang telah meninggal dunia terlebih dahulu mengambil tempat ibu atau bapa mereka dan berkongsi sama rata bahagian yang sepatutnya diterima oleh ibu atau bapa mereka.",
      },
      {
        question:
          "Adakah simpanan KWSP dan polisi insurans hayat yang mempunyai penama tertakluk kepada Akta Pembahagian 1958?",
        answer:
          "Secara amnya tidak. Bagi orang bukan Islam, penamaan KWSP menamakan benefisiari secara langsung, dan penamaan amanah ke atas polisi insurans hayat (bagi pasangan, anak atau ibu bapa di bawah Jadual 10 Akta Perkhidmatan Kewangan 2013) berada di luar harta pusaka. Akaun tanpa penama, baki bank dan hartanah atas nama tunggal membentuk sebahagian daripada harta pusaka yang memerlukan Surat Kuasa Mentadbir.",
      },
      {
        question: "Apakah perbezaan antara Geran Probet dan Surat Kuasa Mentadbir?",
        answer:
          "Geran Probet dipohon di Mahkamah Tinggi apabila si mati meninggalkan wasiat yang sah yang menamakan wasi (lazimnya lebih cepat, 3–6 bulan). Surat Kuasa Mentadbir (LA) diperlukan apabila tiada wasiat; pemohon lazimnya memerlukan dua orang penjamin (melainkan dikecualikan atau harta pusaka adalah kecil di bawah Akta Harta Pusaka Kecil (Pembahagian) 1955) dan pembahagian mesti mematuhi Seksyen 6 dengan ketat.",
      },
    ],
  },
];

// ============================================================================
// Lookup Helpers
// ============================================================================

export function getMsStateBySlug(slug: string): MsStateInfo | undefined {
  return MS_STATES.find((s) => s.slug === slug);
}

export function getMsCityBySlug(stateSlug: string, citySlug: string): MsCityInfo | undefined {
  return MS_TOP_CITIES.find((c) => c.stateSlug === stateSlug && c.slug === citySlug);
}

/**
 * Resolves bespoke Malay copy for the top 30 cities, and also builds complete
 * natural Bahasa Malaysia copy for any other canonical city in `MALAYSIAN_STATES`
 * so every indexable city in `ms-hubs.xml` returns 200 OK with full Malay content.
 * Unknown slugs return `undefined` (caller returns 404).
 */
export function resolveMsCityInfo(stateSlug: string, citySlug: string): MsCityInfo | undefined {
  const topCity = getMsCityBySlug(stateSlug, citySlug);
  if (topCity) return topCity;

  const state = getMsStateBySlug(stateSlug);
  const canonicalCity = getCityBySlug(stateSlug, citySlug);
  if (!state || !canonicalCity) return undefined;

  return {
    slug: canonicalCity.slug,
    stateSlug: state.slug,
    dbName: canonicalCity.name,
    msName: canonicalCity.name,
    stateMsName: state.msName,
    intro: `Cari peguam berdaftar dan firma guaman di ${canonicalCity.name}, ${state.msName}. Semak bidang kepakaran, tempoh pengalaman di Majlis Peguam, dan maklumat pejabat firma di kawasan anda.`,
    localContext: `Pengamal undang-undang di ${canonicalCity.name} beroperasi di bawah bidang kuasa ${state.barCommittee}. ${state.courtSummary}`,
    faqs: [
      {
        question: `Bagaimanakah cara mencari peguam berdaftar di ${canonicalCity.name}, ${state.msName}?`,
        answer: `Layari senarai peguam dan firma guaman pada halaman ini untuk menyemak alamat pejabat, bidang amalan, dan status keahlian di ${canonicalCity.name} serta seluruh ${state.msName}.`,
      },
      {
        question: `Bolehkah peguam dari bandar lain di ${state.msName} mengendalikan kes saya di ${canonicalCity.name}?`,
        answer: `Ya. Peguam yang memegang Sijil Amalan aktif di ${state.msName} boleh mewakili klien bagi urusan guaman dan prosiding mahkamah di ${canonicalCity.name}.`,
      },
    ],
  };
}

export function getMsCitiesForState(stateSlug: string): MsCityInfo[] {
  return MS_TOP_CITIES.filter((c) => c.stateSlug === stateSlug);
}

export function getMsPracticeAreaByMsSlug(msSlug: string): MsPracticeAreaInfo | undefined {
  return MS_PRACTICE_AREAS.find((a) => a.msSlug === msSlug);
}

export function getMsPracticeAreaByAlias(aliasSlug: string): MsPracticeAreaInfo | undefined {
  return MS_PRACTICE_AREAS.find((a) => a.msAliasSlug === aliasSlug);
}

export function getMsPracticeAreaByEnSlug(enSlug: string): MsPracticeAreaInfo | undefined {
  return MS_PRACTICE_AREAS.find((a) => a.enSlug === enSlug);
}

export function getMsServiceByMsSlug(msSlug: string): MsServiceInfo | undefined {
  return MS_SERVICES.find((s) => s.msSlug === msSlug);
}

export function getMsServiceByAlias(aliasSlug: string): MsServiceInfo | undefined {
  return MS_SERVICES.find((s) => s.msAliasSlug === aliasSlug);
}

export function getMsServiceByEnSlug(enSlug: string): MsServiceInfo | undefined {
  return MS_SERVICES.find((s) => s.enSlug === enSlug);
}

export function getMsCalculatorByMsSlug(msSlug: string): MsCalculatorInfo | undefined {
  return MS_CALCULATORS.find((c) => c.msSlug === msSlug);
}

// ============================================================================
// Title & Meta Description Builders (Budget-Enforced)
// ============================================================================

export function buildMsStateTitle(state: MsStateInfo, count: number, page = 1): string {
  const base = fitMsTitle([
    count > 0 ? `${formatMsNumber(count)} Peguam di ${state.msName}` : `Peguam di ${state.msName}`,
    `Peguam di ${state.msName}`,
  ]);
  return page > 1 ? fitMsTitle([`${base} - Halaman ${page}`, base]) : base;
}

export function buildMsStateDescription(state: MsStateInfo, count: number): string {
  const prefix =
    count > 0
      ? `Cari ${formatMsNumber(count)} peguam berdaftar dan firma guaman di ${state.msName}, Malaysia.`
      : `Cari peguam berdaftar dan firma guaman di ${state.msName}, Malaysia.`;
  return fitMsDescription(`${prefix} Semak bidang kepakaran, alamat firma dan status keahlian di LawKita.`);
}

export function buildMsCityTitle(city: MsCityInfo, count: number, page = 1): string {
  const base = fitMsTitle([
    count > 0
      ? `${formatMsNumber(count)} Peguam di ${city.msName}, ${city.stateMsName}`
      : `Peguam di ${city.msName}, ${city.stateMsName}`,
    count > 0 ? `${formatMsNumber(count)} Peguam di ${city.msName}` : `Peguam di ${city.msName}`,
    `Peguam di ${city.msName}`,
  ]);
  return page > 1 ? fitMsTitle([`${base} - Hal ${page}`, base]) : base;
}

export function buildMsCityDescription(city: MsCityInfo, count: number): string {
  const prefix =
    count > 0
      ? `Senarai ${formatMsNumber(count)} peguam berdaftar di ${city.msName}, ${city.stateMsName}.`
      : `Cari peguam dan firma guaman berdaftar di ${city.msName}, ${city.stateMsName}.`;
  return fitMsDescription(`${prefix} Tapis mengikut bidang undang-undang, pengalaman dan lokasi pejabat.`);
}

export function buildMsPracticeAreaTitle(area: MsPracticeAreaInfo, count: number, page = 1): string {
  const base = fitMsTitle([
    count > 0 ? `${formatMsNumber(count)} Peguam ${area.msName} Malaysia` : `Peguam ${area.msName} Malaysia`,
    `Peguam ${area.msName}`,
    area.msName,
  ]);
  return page > 1 ? fitMsTitle([`${base} - Hal ${page}`, base]) : base;
}

export function buildMsPracticeAreaDescription(area: MsPracticeAreaInfo, count: number): string {
  const prefix =
    count > 0
      ? `Cari ${formatMsNumber(count)} peguam ${area.msName.toLowerCase()} berdaftar di Malaysia.`
      : `Cari peguam ${area.msName.toLowerCase()} berdaftar di Malaysia.`;
  return fitMsDescription(`${prefix} ${area.shortDescription}`);
}

export function buildMsServiceTitle(
  service: MsServiceInfo,
  state?: MsStateInfo,
  count?: number,
  page = 1
): string {
  const place = state ? state.msName : "Malaysia";
  const prefix = count && count > 0 ? `${formatMsNumber(count)} ` : "";
  const base = fitMsTitle([
    `${prefix}${service.searchLead} di ${place}`,
    `${service.searchLead} di ${place}`,
    `${service.msName} ${place}`,
    service.msName,
  ]);
  return page > 1 ? fitMsTitle([`${base} - Hal ${page}`, base]) : base;
}

export function buildMsServiceDescription(
  service: MsServiceInfo,
  state?: MsStateInfo,
  count?: number
): string {
  const place = state ? `${state.msName}, Malaysia` : "Malaysia";
  const lead =
    count && count > 0
      ? `Senarai ${formatMsNumber(count)} ${service.msName} berdaftar di ${place}.`
      : `Cari ${service.msName} berdaftar di ${place}.`;
  return fitMsDescription(`${lead} ${service.summary}`);
}

// ============================================================================
// Indexable BM Hub Path Catalog (for Sitemap Shard Integration)
// ============================================================================

/**
 * Returns every static/hub BM route paired with its canonical English counterpart.
 * Intended for `seo-core`'s `/sitemaps/ms-hubs.xml` shard to emit `<url>` entries
 * with symmetric `<xhtml:link>` alternates.
 */
export function getMsStaticHubPaths(): MsHubPathEntry[] {
  const entries: MsHubPathEntry[] = [
    { enPath: "/", msPath: "/ms", category: "core", priority: 0.9 },
    { enPath: "/lawyers", msPath: "/ms/peguam", category: "core", priority: 0.8 },
    { enPath: "/firms", msPath: "/ms/firma", category: "core", priority: 0.8 },
    { enPath: "/lawyers/location", msPath: "/ms/peguam/lokasi", category: "core", priority: 0.8 },
    { enPath: "/lawyers/practice-area", msPath: "/ms/peguam/bidang", category: "core", priority: 0.8 },
    { enPath: "/lawyers/services", msPath: "/ms/peguam/perkhidmatan", category: "core", priority: 0.8 },
    { enPath: "/tools", msPath: "/ms/kalkulator", category: "calculator", priority: 0.8 },
  ];

  for (const calc of MS_CALCULATORS) {
    entries.push({
      enPath: calc.enPath,
      msPath: calc.msPath,
      category: "calculator",
      priority: 0.8,
    });
  }

  for (const state of MS_STATES) {
    entries.push({
      enPath: `/lawyers/location/${state.slug}`,
      msPath: `/ms/peguam/lokasi/${state.slug}`,
      category: "state",
      priority: 0.7,
    });
  }

  for (const city of MS_TOP_CITIES) {
    entries.push({
      enPath: `/lawyers/location/${city.stateSlug}/${city.slug}`,
      msPath: `/ms/peguam/lokasi/${city.stateSlug}/${city.slug}`,
      category: "city",
      priority: 0.7,
    });
  }

  for (const area of MS_PRACTICE_AREAS) {
    entries.push({
      enPath: `/lawyers/practice-area/${area.enSlug}`,
      msPath: `/ms/peguam/bidang/${area.msSlug}`,
      category: "practice",
      priority: 0.7,
    });
  }

  for (const service of MS_SERVICES) {
    entries.push({
      enPath: `/lawyers/services/${service.enSlug}`,
      msPath: `/ms/peguam/perkhidmatan/${service.msSlug}`,
      category: "service",
      priority: 0.7,
    });
    for (const state of MS_STATES) {
      entries.push({
        enPath: `/lawyers/services/${service.enSlug}/${state.slug}`,
        msPath: `/ms/peguam/perkhidmatan/${service.msSlug}/${state.slug}`,
        category: "service-state",
        priority: 0.6,
      });
    }
  }

  return entries;
}

// ============================================================================
// Malay Calculator Breakdown Formatters (rates remain in src/lib/tools/rates.ts)
// ============================================================================

export function formatMsBandLabel(lower: number, upper: number | null, isFirst: boolean): string {
  const rm = (n: number) => `RM${new Intl.NumberFormat("en-MY", { maximumFractionDigits: 0 }).format(n)}`;
  if (upper === null) return isFirst ? "Keseluruhan jumlah" : `Melebihi ${rm(lower)}`;
  if (isFirst) return `${rm(upper)} pertama`;
  return `${rm(upper - lower)} seterusnya (${rm(lower + 1)} hingga ${rm(upper)})`;
}

export function formatMsAdValoremRateLabel(ratePerUnit: number, unit: number): string {
  const unitStr = `RM${new Intl.NumberFormat("en-MY", { maximumFractionDigits: 0 }).format(unit)}`;
  const pct = Number(((ratePerUnit / unit) * 100).toFixed(4));
  return `RM${ratePerUnit} bagi setiap ${unitStr} atau sebahagiannya (${pct}%)`;
}

export function formatMsPercentRateLabel(percent: number, negotiable?: boolean): string {
  const pct = `${Number(percent.toFixed(4))}%`;
  return negotiable ? `Sehingga ${pct} (boleh dirunding)` : pct;
}

export function formatMsTenancyTermLabel(lowerMonths: number, maxMonths: number | null): string {
  const years = (m: number) => (m % 12 === 0 ? `${m / 12} tahun` : `${m} bulan`);
  if (lowerMonths === 0 && maxMonths !== null) return `Sehingga ${years(maxMonths)}`;
  if (maxMonths === null) return `Melebihi ${years(lowerMonths)}`;
  return `Melebihi ${years(lowerMonths)} hingga ${years(maxMonths)}`;
}

// ============================================================================
// Valid Schema.org JSON-LD Builders (inLanguage: "ms-MY", zero nulls)
// ============================================================================

function stripNullish<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map(stripNullish).filter((item) => item !== null && item !== undefined) as unknown as T;
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (val === null || val === undefined) continue;
      out[key] = stripNullish(val);
    }
    return out as T;
  }
  return value;
}

export function buildMsBreadcrumbSchema(items: readonly { name: string; path: string }[]): Record<string, unknown> {
  return stripNullish({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: toCanonicalAbsoluteUrl(item.path),
    })),
  });
}

export function buildMsHomeGraphSchema(description: string): Record<string, unknown> {
  const origin = getAppUrl();
  const msHomeUrl = toCanonicalAbsoluteUrl("/ms");
  return stripNullish({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${origin}/#org`,
        name: "LawKita",
        url: origin,
        logo: `${origin}/og-default.png`,
        description:
          "Direktori peguam dan firma guaman Malaysia yang merangkumi peguam berdaftar, firma guaman, dan kalkulator undang-undang percuma.",
        areaServed: { "@type": "Country", name: "Malaysia" },
      },
      {
        "@type": "WebSite",
        "@id": `${msHomeUrl}#website`,
        name: "LawKita Malaysia (Bahasa Malaysia)",
        url: msHomeUrl,
        inLanguage: MS_LOCALE,
        publisher: { "@id": `${origin}/#org` },
      },
      {
        "@type": "WebPage",
        "@id": `${msHomeUrl}#webpage`,
        url: msHomeUrl,
        name: "Cari Peguam & Firma Guaman Malaysia | LawKita",
        description,
        inLanguage: MS_LOCALE,
        isPartOf: { "@id": `${msHomeUrl}#website` },
      },
    ],
  });
}

export function buildMsCollectionSchema(input: {
  name: string;
  description: string;
  path: string;
  total: number;
  items: readonly { name: string; path: string }[];
  startPosition?: number;
}): Record<string, unknown> {
  const start = input.startPosition ?? 1;
  const pageUrl = toCanonicalAbsoluteUrl(input.path);
  return stripNullish({
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: input.name,
    description: input.description,
    url: pageUrl,
    inLanguage: MS_LOCALE,
    mainEntity: {
      "@type": "ItemList",
      name: input.name,
      numberOfItems: Math.max(0, input.total),
      itemListElement: input.items.map((item, index) => ({
        "@type": "ListItem",
        position: start + index,
        name: item.name,
        url: toCanonicalAbsoluteUrl(item.path),
      })),
    },
  });
}

export function buildMsCalculatorSchema(calc: MsCalculatorInfo): Record<string, unknown> {
  const origin = getAppUrl();
  const pageUrl = toCanonicalAbsoluteUrl(calc.msPath);
  return stripNullish({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebApplication",
        "@id": `${pageUrl}#app`,
        name: calc.name,
        description: calc.description,
        url: pageUrl,
        inLanguage: MS_LOCALE,
        applicationCategory: "FinanceApplication",
        operatingSystem: "Any",
        isAccessibleForFree: true,
        dateModified: VERIFIED_ON,
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "MYR",
        },
        publisher: {
          "@type": "Organization",
          "@id": `${origin}/#org`,
          name: "LawKita",
          url: origin,
        },
      },
      {
        "@type": "FAQPage",
        "@id": `${pageUrl}#faq`,
        inLanguage: MS_LOCALE,
        mainEntity: calc.faqs.map((faq) => ({
          "@type": "Question",
          name: faq.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: faq.answer,
          },
        })),
      },
    ],
  });
}

export function buildMsFaqSchema(faqs: readonly MsFaqItem[]): Record<string, unknown> {
  return stripNullish({
    "@context": "https://schema.org",
    "@type": "FAQPage",
    inLanguage: MS_LOCALE,
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  });
}

// Re-export reference integrity checks used in tests
export const CANONICAL_COUNTS = {
  states: MALAYSIAN_STATES.length,
  practiceAreasL1: PRACTICE_AREAS.length,
  services: CREDENTIAL_HUBS.length,
} as const;

/**
 * Type-safe Astro 7 wrapper around `notFound()` from `@/lib/http`
 * (Astro 7 types `Astro.response.status` as `number | undefined`).
 */
export function msNotFound(astro: {
  response: { status?: number };
  rewrite: (path: string) => Promise<Response>;
}): Promise<Response> {
  return notFound(astro as Parameters<typeof notFound>[0]);
}
