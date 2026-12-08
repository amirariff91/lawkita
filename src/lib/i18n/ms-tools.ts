/**
 * Bahasa Malaysia labels for the English strings returned by the calculation
 * modules in `src/lib/tools/` (statutory clauses, tier and scenario labels,
 * disposer categories, legal bases and source names).
 *
 * The modules stay unchanged and remain the single source of every rate,
 * threshold and figure; this file only maps their English labels to Malay.
 * It imports nothing at runtime so the BM calculator pages can use it both in
 * the server frontmatter and in their client `<script>`.
 */

import type { BeneficiaryShare } from "@/lib/tools/estate-distribution";
import type { HoldingBandKey, RpgtDisposerType } from "@/lib/tools/rpgt";

const EA_TERMINATION_REGS = "Peraturan-Peraturan Kerja (Faedah Penamatan dan Pemberhentian Sementara) 1980";

/** Every statutory clause string the Employment Act and Distribution Act modules can return. */
export const MS_STATUTORY_CLAUSES: Readonly<Record<string, string>> = {
  "Employment Act 1955, s.12(2)(a)": "Akta Kerja 1955, s.12(2)(a)",
  "Employment Act 1955, s.12(2)(b)": "Akta Kerja 1955, s.12(2)(b)",
  "Employment Act 1955, s.12(2)(c)": "Akta Kerja 1955, s.12(2)(c)",
  "Employment (Termination and Lay-Off Benefits) Regulations 1980, Reg. 3(1)": `${EA_TERMINATION_REGS}, peraturan 3(1)`,
  "Employment (Termination and Lay-Off Benefits) Regulations 1980, Reg. 6(1)(a)": `${EA_TERMINATION_REGS}, peraturan 6(1)(a)`,
  "Employment (Termination and Lay-Off Benefits) Regulations 1980, Reg. 6(1)(b)": `${EA_TERMINATION_REGS}, peraturan 6(1)(b)`,
  "Employment (Termination and Lay-Off Benefits) Regulations 1980, Reg. 6(1)(c)": `${EA_TERMINATION_REGS}, peraturan 6(1)(c)`,
  "Distribution Act 1958, s.6(1)(a)": "Akta Pembahagian 1958, s.6(1)(a)",
  "Distribution Act 1958, s.6(1)(b)": "Akta Pembahagian 1958, s.6(1)(b)",
  "Distribution Act 1958, s.6(1)(c)": "Akta Pembahagian 1958, s.6(1)(c)",
  "Distribution Act 1958, s.6(1)(d)": "Akta Pembahagian 1958, s.6(1)(d)",
  "Distribution Act 1958, s.6(1)(e)": "Akta Pembahagian 1958, s.6(1)(e)",
  "Distribution Act 1958, s.6(1)(f)": "Akta Pembahagian 1958, s.6(1)(f)",
  "Distribution Act 1958, s.6(1)(g)": "Akta Pembahagian 1958, s.6(1)(g)",
  "Distribution Act 1958, s.6(1)(i) & (j)": "Akta Pembahagian 1958, s.6(1)(i) dan (j)",
};

export function msStatutoryClause(clause: string): string {
  return MS_STATUTORY_CLAUSES[clause] ?? clause;
}

// ============================================================================
// Employment Act 1955
// ============================================================================

/** s.12(2) service tiers, keyed by the statutory minimum notice in weeks. */
export const MS_EA_NOTICE_TIERS: Readonly<Record<4 | 6 | 8, string>> = {
  4: "Tempoh perkhidmatan kurang daripada 2 tahun",
  6: "Tempoh perkhidmatan 2 tahun atau lebih tetapi kurang daripada 5 tahun",
  8: "Tempoh perkhidmatan 5 tahun atau lebih",
};

// ============================================================================
// Real Property Gains Tax Act 1976
// ============================================================================

export const MS_RPGT_DISPOSER_LABELS: Readonly<Record<RpgtDisposerType, string>> = {
  "citizen-pr": "Warganegara Malaysia atau Pemastautin Tetap (Individu)",
  company: "Syarikat yang diperbadankan di Malaysia",
  "foreign-individual": "Bukan Warganegara / Individu Asing",
  "foreign-company": "Syarikat Asing (diperbadankan di luar Malaysia)",
};

export const MS_RPGT_HOLDING_LABELS: Readonly<Record<HoldingBandKey, string>> = {
  "years-1-3": "Dalam tempoh 3 tahun (Tahun 1–3)",
  "year-4": "Dalam tahun ke-4",
  "year-5": "Dalam tahun ke-5",
  "year-6-plus": "Dalam tahun ke-6 dan tahun-tahun berikutnya",
};

// ============================================================================
// Distribution Act 1958
// ============================================================================

/** Scenario labels keyed by the English statutory clause returned by the module. */
export const MS_ESTATE_SCENARIOS: Readonly<Record<string, string>> = {
  "Distribution Act 1958, s.6(1)(g)": "Pasangan, zuriat (anak) dan ibu bapa yang masih hidup",
  "Distribution Act 1958, s.6(1)(e)": "Pasangan dan zuriat yang masih hidup (tiada ibu bapa yang masih hidup)",
  "Distribution Act 1958, s.6(1)(b)": "Pasangan dan ibu bapa yang masih hidup (tiada zuriat)",
  "Distribution Act 1958, s.6(1)(f)": "Zuriat dan ibu bapa yang masih hidup (tiada pasangan)",
  "Distribution Act 1958, s.6(1)(a)": "Pasangan yang masih hidup sahaja (tiada zuriat, tiada ibu bapa yang masih hidup)",
  "Distribution Act 1958, s.6(1)(c)": "Zuriat yang masih hidup sahaja (tiada pasangan, tiada ibu bapa yang masih hidup)",
  "Distribution Act 1958, s.6(1)(d)": "Ibu bapa yang masih hidup sahaja (tiada pasangan, tiada zuriat)",
  "Distribution Act 1958, s.6(1)(i) & (j)": "Tiada pasangan, zuriat atau ibu bapa yang masih hidup",
};

export function msEstateScenario(statutoryClause: string, fallback: string): string {
  return MS_ESTATE_SCENARIOS[statutoryClause] ?? fallback;
}

/** Every explanatory note the Distribution Act module can attach to a share. */
export const MS_ESTATE_NOTES: Readonly<Record<string, string>> = {
  "Divided equally among children (per stirpes).": "Dibahagikan sama rata antara anak-anak (per stirpes).",
  "Divided equally between both parents (1/8 each).": "Dibahagikan sama rata antara kedua-dua ibu bapa (1/8 setiap seorang).",
  "Divided equally between both parents (1/4 each).": "Dibahagikan sama rata antara kedua-dua ibu bapa (1/4 setiap seorang).",
  "Divided equally between both parents (1/6 each).": "Dibahagikan sama rata antara kedua-dua ibu bapa (1/6 setiap seorang).",
  "Divided equally between both parents (1/2 each).": "Dibahagikan sama rata antara kedua-dua ibu bapa (1/2 setiap seorang).",
  "Passes in strict priority order: (1) brothers and sisters, (2) grandparents, (3) uncles and aunts, (4) great-grandparents, (5) great-uncles and great-aunts, and failing all kin, to the Government of Malaysia.":
    "Diwarisi mengikut susunan keutamaan yang ketat: (1) adik-beradik lelaki dan perempuan, (2) datuk dan nenek, (3) bapa saudara dan ibu saudara, (4) moyang, (5) datuk saudara dan nenek saudara, dan sekiranya kesemua waris tersebut tiada, kepada Kerajaan Malaysia.",
};

/** Malay label and note for one beneficiary share; the figures stay those of the module. */
export function msEstateShareText(share: BeneficiaryShare): { label: string; note?: string } {
  let label: string;
  switch (share.group) {
    case "spouse":
      label = "Pasangan yang Masih Hidup";
      break;
    case "issue":
      label = `Zuriat (${share.beneficiaryCount} orang anak)`;
      break;
    case "parents":
      label = share.beneficiaryCount === 1 ? "Ibu atau Bapa yang Masih Hidup" : "Ibu dan Bapa yang Masih Hidup (2)";
      break;
    case "extended-kin":
      label = "Waris Terdekat Mengikut Keutamaan Berkanun (atau Kerajaan di bawah s.6(1)(j))";
      break;
  }
  const note = share.note ? (MS_ESTATE_NOTES[share.note] ?? share.note) : undefined;
  return { label, note };
}

// ============================================================================
// Legal Bases & Official Sources (module METADATA)
// ============================================================================

/** Malay legal-basis lines keyed by the English `legalBasis` of each module. */
export const MS_LEGAL_BASIS: Readonly<Record<string, string>> = {
  "Employment Act 1955 (Act 265), ss.12, 60, 60A, 60D, 60I (as amended by Employment (Amendment) Act 2022) & Employment (Termination and Lay-Off Benefits) Regulations 1980":
    `Akta Kerja 1955 (Akta 265), s.12, 60, 60A, 60D dan 60I (sebagaimana dipinda oleh Akta Kerja (Pindaan) 2022) & ${EA_TERMINATION_REGS}`,
  "Housing Development (Control and Licensing) Act 1966 (Act 118) & Housing Development (Control and Licensing) Regulations 1989 (Schedules G & H)":
    "Akta Pemajuan Perumahan (Kawalan dan Pelesenan) 1966 (Akta 118) & Peraturan-Peraturan Pemajuan Perumahan (Kawalan dan Pelesenan) 1989 (Jadual G & H)",
  "Real Property Gains Tax Act 1976 (Act 169), Schedule 4, Schedule 5 (Finance Act 2021) & Section 21B":
    "Akta Cukai Keuntungan Harta Tanah 1976 (Akta 169), Jadual 4, Jadual 5 (Akta Kewangan 2021) & Seksyen 21B",
  "Distribution Act 1958 (Act 300), Section 6(1) (as amended by Distribution (Amendment) Act 1997)":
    "Akta Pembahagian 1958 (Akta 300), Seksyen 6(1) (sebagaimana dipinda oleh Akta Pembahagian (Pindaan) 1997)",
};

/** Malay names for the official sources cited by each module, keyed by the English label. */
export const MS_SOURCE_LABELS: Readonly<Record<string, string>> = {
  "AGC, Employment Act 1955 (Act 265)": "Jabatan Peguam Negara (AGC), Akta Kerja 1955 (Akta 265)",
  "Jabatan Tenaga Kerja Semenanjung Malaysia (JTKSM)": "Jabatan Tenaga Kerja Semenanjung Malaysia (JTKSM)",
  "AGC, Housing Development (Control and Licensing) Act 1966 (Act 118)":
    "Jabatan Peguam Negara (AGC), Akta Pemajuan Perumahan (Kawalan dan Pelesenan) 1966 (Akta 118)",
  "KPKT, Tribunal for Homebuyer Claims (TTPR)": "KPKT, Tribunal Tuntutan Pembeli Rumah (TTPR)",
  "LHDN, Real Property Gains Tax (RPGT) Rates": "LHDN, Kadar Cukai Keuntungan Harta Tanah (CKHT)",
  "AGC, Real Property Gains Tax Act 1976 (Act 169)":
    "Jabatan Peguam Negara (AGC), Akta Cukai Keuntungan Harta Tanah 1976 (Akta 169)",
  "AGC, Distribution Act 1958 (Act 300)": "Jabatan Peguam Negara (AGC), Akta Pembahagian 1958 (Akta 300)",
  "AmanahRaya, Estate Administration Reference": "Amanah Raya Berhad, Rujukan Pentadbiran Harta Pusaka",
};

export function msLegalBasis(enLegalBasis: string): string {
  return MS_LEGAL_BASIS[enLegalBasis] ?? enLegalBasis;
}

export function msSourceLabel(enLabel: string): string {
  return MS_SOURCE_LABELS[enLabel] ?? enLabel;
}
