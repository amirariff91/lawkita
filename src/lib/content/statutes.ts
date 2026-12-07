/**
 * Malaysian Statutes Reference Hub (/statutes/[slug]).
 *
 * Plain-English, citation-backed statutory guides for the 6 highest-demand
 * Malaysian Acts and Orders. Every entry cites the official AGC Laws of Malaysia
 * (lom.agc.gov.my) or Malaysian Bar source, includes a 40–60 word direct answer,
 * structured key-section tables, FAQs, and directory/calculator links.
 */

import type { FaqEntry } from "@/lib/tools/schema";
import type { ContentSection, ContentSource, InternalLinkRef } from "./guides";

export interface StatuteReference {
  slug: string;
  actNumber: string;
  title: string;
  /** Meta title without " | LawKita" (keep <= 48 chars). */
  metaTitle: string;
  description: string;
  /** 40–60 word direct summary for readers and AI search citation. */
  directAnswer: string;
  jurisdiction: string;
  datePublished: string;
  lastVerified: string;
  keywords: readonly string[];
  sections: readonly ContentSection[];
  faqs: readonly FaqEntry[];
  sources: readonly ContentSource[];
  practiceAreaSlug: string;
  practiceAreaLabel: string;
  relatedCalculators: readonly InternalLinkRef[];
  relatedLinks: readonly InternalLinkRef[];
}

export const STATUTES_VERIFIED_ON = "2026-12-06";

export const MALAYSIAN_STATUTES: readonly StatuteReference[] = [
  {
    slug: "employment-act-1955",
    actNumber: "Act 265",
    title: "Employment Act 1955 (Act 265): Key Rights, Leave, Overtime & Notice in Malaysia",
    metaTitle: "Employment Act 1955 (Act 265) Malaysia Guide",
    description:
      "Plain-English guide to Malaysia's Employment Act 1955 (amended 2023): 45-hour week, annual/sick leave, s.24 wage deductions, s.60D holidays & s.12 notice.",
    directAnswer:
      "The Employment Act 1955 (Act 265), as amended effective 1 January 2023, sets minimum employment standards across Peninsular Malaysia and Labuan for all employees regardless of salary: a 45-hour work week, 98 days paid maternity leave, 7 days paternity leave, paid annual and sick leave, and lawful wage protection—while statutory overtime and termination benefits automatically cover employees earning RM4,000/month or less (and manual workers).",
    jurisdiction: "Peninsular Malaysia & Federal Territory of Labuan (Sabah & Sarawak have separate Labour Ordinances)",
    datePublished: "2026-11-26",
    lastVerified: STATUTES_VERIFIED_ON,
    keywords: [
      "employment act 1955",
      "employment act 1955 malaysia",
      "employment act 1955 overtime",
      "section 24 employment act",
      "section 60d public holidays",
    ],
    sections: [
      {
        id: "key-sections",
        heading: "Key Sections of the Employment Act 1955 (Post-2023 Amendments)",
        paragraphs: [
          "The Employment (Amendment) Act 2022 significantly modernised Act 265 from 1 January 2023, extending baseline coverage to every employee under a contract of service in Peninsular Malaysia and Labuan, introducing flexible working arrangement requests (Part XIIc), and raising the First Schedule overtime threshold to RM4,000/month.",
        ],
        table: {
          caption: "Core statutory entitlements under the Employment Act 1955 (Act 265)",
          headers: ["Provision", "Topic", "Statutory Rule"],
          rows: [
            ["Section 12(2)", "Minimum Notice Period (if unstated in contract)", "4 weeks (<2 yrs), 6 weeks (2–<5 yrs), 8 weeks (5+ yrs); equal notice for both sides"],
            ["Section 19 & 24", "Payment & Lawful Deductions of Wages", "Wages paid within 7 days of wage period; deductions strictly limited to statutory/permitted items capped at 50% of wages"],
            ["Section 37 & 60FA", "Maternity & Paternity Leave", "98 consecutive days paid maternity leave; 7 consecutive days paid paternity leave (married male employees, up to 5 confinements)"],
            ["Section 60A(1)", "Working Hours & Overtime", "Max 8 hours/day and 45 hours/week; normal-day OT at 1.5× HRP (auto-covered ≤ RM4,000 or manual)"],
            ["Section 60D", "Public Holidays", "Minimum 11 gazetted public holidays/year (including 5 compulsory days: National Day, Agong's Birthday, State Ruler/FT Day, Labour Day, Malaysia Day); PH OT at 3.0× HRP"],
            ["Section 60E", "Paid Annual Leave", "8 days (<2 yrs), 12 days (2–<5 yrs), 16 days (5+ yrs)"],
            ["Section 60F", "Paid Sick & Hospitalisation Leave", "14 days (<2 yrs), 18 days (2–<5 yrs), 22 days (5+ yrs) outpatient + separate 60 days hospitalisation leave"],
            ["Section 60P & 60Q", "Flexible Working Arrangements (FWA)", "Employees may apply in writing to vary hours, days, or place of work; employer must respond in writing within 60 days"],
          ],
        },
      },
      {
        id: "disputes-enforcement",
        heading: "Where Employment Disputes Are Heard: Labour Court (JTK) vs Industrial Court",
        paragraphs: [
          "Under Section 69 of the Employment Act 1955 (as amended 2023), the Director General of Labour (JTKSM / Labour Court) may hear wage, overtime, notice pay, and statutory entitlement claims for employees regardless of salary level.",
          "Separately, claims for unfair dismissal / constructive dismissal are governed by Section 20 of the Industrial Relations Act 1967 and MUST be filed at the Department of Industrial Relations (JPP) within strict 60 calendar days of dismissal.",
        ],
      },
    ],
    faqs: [
      {
        question: "Does the Employment Act 1955 cover employees earning above RM4,000 per month?",
        answer:
          "Yes, since 1 January 2023 all employees in Peninsular Malaysia and Labuan are covered for core rights such as annual leave, sick leave, maternity/paternity leave, 45-hour work week, and Labour Court claims. However, statutory overtime rates, rest-day/public-holiday work multipliers, and 1980 termination benefits automatically apply only to employees earning RM4,000/month or less (and manual workers).",
      },
      {
        question: "What are the 5 compulsory public holidays under Section 60D?",
        answer:
          "Under Section 60D(1)(a), the 5 non-substitutable public holidays are National Day (31 August), Yang di-Pertuan Agong's Birthday, Birthday of the Ruler/Yang di-Pertua Negeri of the State (or Federal Territory Day), Workers' Day (1 May), and Malaysia Day (16 September).",
      },
      {
        question: "Can an employer deduct an employee's salary for lateness or damaged equipment?",
        answer:
          "Section 24 of the Employment Act 1955 strictly restricts wage deductions to specific lawful categories (such as EPF, SOCSO, EIS, PCB tax, overpayment recovery within 3 months, or employee-requested deductions) and caps total monthly deductions at 50% of wages (75% with housing loan deductions). Unauthorised fines or arbitrary penalties are unlawful.",
      },
      {
        question: "What is the deadline to file an unfair dismissal claim in Malaysia?",
        answer:
          "Under Section 20(1A) of the Industrial Relations Act 1967, a dismissed employee must file written representations with the Director General for Industrial Relations within 60 days from the date of dismissal.",
      },
    ],
    sources: [
      { label: "AGC, Employment Act 1955 (Act 265)", url: "https://lom.agc.gov.my/act-detail.php?act=265" },
      { label: "Jabatan Tenaga Kerja Semenanjung Malaysia (JTKSM)", url: "https://jtksm.mohr.gov.my/" },
    ],
    practiceAreaSlug: "employment-law",
    practiceAreaLabel: "Employment Lawyers",
    relatedCalculators: [
      { label: "Employment Act 1955 Overtime, Notice & Termination Calculator", href: "/tools/employment-act-calculator" },
    ],
    relatedLinks: [
      { label: "Wrongful Termination Lawyers in Malaysia", href: "/lawyers/practice-area/wrongful-termination" },
      { label: "Contracts Act 1950 Reference", href: "/statutes/contracts-act-1950" },
    ],
  },
  {
    slug: "contracts-act-1950",
    actNumber: "Act 136",
    title: "Contracts Act 1950 (Act 136): Formation, Restraint of Trade (s.28) & Breach Remedies",
    metaTitle: "Contracts Act 1950 (Act 136) Malaysia Guide",
    description:
      "Guide to Malaysia's Contracts Act 1950 (Act 136): contract formation (s.10), void non-compete clauses (s.28), frustration (s.57), and damages (s.74–75).",
    directAnswer:
      "The Contracts Act 1950 (Act 136) is the primary statute governing commercial and personal agreements across Malaysia. It codifies offer, acceptance, consideration, and free consent (s.10), renders post-employment non-compete clauses void as a restraint of trade under Section 28, discharges impossible contracts via frustration under Section 57, and governs breach damages under Sections 74 and 75.",
    jurisdiction: "All of Malaysia (Peninsular Malaysia, Sabah & Sarawak)",
    datePublished: "2026-11-26",
    lastVerified: STATUTES_VERIFIED_ON,
    keywords: [
      "contracts act 1950",
      "section 28 contracts act 1950",
      "section 74 contracts act malaysia",
      "section 75 liquidated damages malaysia",
      "non compete clause malaysia",
    ],
    sections: [
      {
        id: "key-provisions",
        heading: "Key Sections of the Contracts Act 1950 Frequently Cited in Malaysia",
        paragraphs: [
          "Modelled historically on the Indian Contract Act 1872 and English common law principles, Act 136 contains several distinctly Malaysian rules—most notably Section 28 on non-compete agreements and Section 75 on liquidated damages clauses.",
        ],
        table: {
          caption: "High-impact sections of the Contracts Act 1950 (Act 136)",
          headers: ["Section", "Principle", "Practical Impact in Malaysia"],
          rows: [
            ["Section 10 & 11", "Valid Contract & Capacity", "Requires free consent, lawful consideration & object, and capacity (age 18 under Age of Majority Act 1971)"],
            ["Section 14–20", "Coercion, Undue Influence, Fraud & Misrepresentation", "Renders affected agreements voidable at the innocent party's option (s.19–20)"],
            ["Section 24", "Unlawful Consideration or Object", "Agreements forbidden by law, fraudulent, or opposed to public policy are void"],
            ["Section 28", "Agreements in Restraint of Trade", "Post-employment non-compete clauses restricting lawful profession or business are generally VOID (narrow exceptions for sale of goodwill & partnership dissolution)"],
            ["Section 57", "Frustration of Contract", "Discharges both parties when performance becomes legally or physically impossible through no fault of either party"],
            ["Section 74", "Compensation for Breach of Contract", "Innocent party recovers losses arising naturally in the usual course of things or within reasonable contemplation of both parties"],
            ["Section 75", "Liquidated Damages (LAD) Clauses", "Party claiming agreed damages must prove reasonable compensation (subject to the Federal Court decision in Cubic Electronics [2019] 4 MLJ 15)"],
          ],
        },
      },
      {
        id: "non-compete-s28",
        heading: "Are Non-Compete Clauses Enforceable in Malaysia? (Section 28)",
        paragraphs: [
          "Unlike many Western jurisdictions that test whether a post-employment non-compete clause is 'reasonable', Malaysian courts strictly apply Section 28 of the Contracts Act 1950: an agreement restraining an employee from exercising a lawful trade or profession after leaving employment is void.",
          "However, employers may still enforce valid confidentiality / non-disclosure obligations (protecting genuine trade secrets) and, depending on drafting, certain non-solicitation or garden-leave obligations during active employment.",
        ],
      },
    ],
    faqs: [
      {
        question: "Is a verbal contract legally binding under Malaysia's Contracts Act 1950?",
        answer:
          "Yes. Section 10 does not require contracts to be in writing unless another statute specifically mandates writing (for example, land transfers under the National Land Code or hire-purchase agreements). However, oral contracts are much harder to prove in court if disputed.",
      },
      {
        question: "Does Section 75 require proving actual loss for liquidated damages clauses?",
        answer:
          "In the landmark Federal Court decision Cubic Electronics Sdn Bhd v Mars Telecommunications Sdn Bhd [2019] 4 MLJ 15, the court clarified that an innocent party need not always prove exact actual loss to enforce a liquidated damages or deposit forfeiture clause—provided the sum is shown to be reasonable compensation protecting a legitimate interest.",
      },
      {
        question: "Are WhatsApp messages or electronic signatures valid contracts in Malaysia?",
        answer:
          "Yes, provided offer, acceptance, intention to create legal relations, and consideration are established. The Electronic Commerce Act 2006 recognises electronic messages and electronic signatures for commercial contracts (excluding specific instruments like wills, powers of attorney, and negotiable instruments).",
      },
      {
        question: "What is the time limit to sue for breach of contract in Malaysia?",
        answer:
          "Under Section 6(1)(a) of the Limitation Act 1953 (Peninsular Malaysia), claims for breach of contract must be filed within 6 years from the date of breach.",
      },
    ],
    sources: [
      { label: "AGC, Contracts Act 1950 (Act 136)", url: "https://lom.agc.gov.my/act-detail.php?act=136" },
      { label: "AGC, Specific Relief Act 1950 (Act 137)", url: "https://lom.agc.gov.my/act-detail.php?act=137" },
    ],
    practiceAreaSlug: "contract-law",
    practiceAreaLabel: "Contract Lawyers",
    relatedCalculators: [
      { label: "LAD Late Property Delivery Calculator", href: "/tools/lad-calculator" },
      { label: "Tenancy Agreement Stamp Duty Calculator", href: "/tools/tenancy-stamp-duty-calculator" },
    ],
    relatedLinks: [
      { label: "Letter of Demand & Small Claims Court Guide", href: "/guides/letter-of-demand-small-claims-court-malaysia" },
      { label: "Corporate & Commercial Lawyers Malaysia", href: "/lawyers/practice-area/corporate-commercial" },
    ],
  },
  {
    slug: "penal-code-act-574",
    actNumber: "Act 574",
    title: "Penal Code Malaysia (Act 574): Section 420, Section 302, Section 323 & Key Offences",
    metaTitle: "Penal Code Malaysia (Act 574): s.420 & s.302",
    description:
      "Reference to Malaysia's Penal Code (Act 574): cheating (Section 420), murder (Section 302 post-2023 sentencing reform), CBT (Section 409) & hurt (s.323).",
    directAnswer:
      "Malaysia's Penal Code (Act 574) is the principal criminal statute defining offences and penalties nationwide. Among its most frequently referenced provisions are Section 420 (cheating/fraud: 1–10 years' imprisonment, whipping, and fine), Section 302 (murder: death or 30–40 years' imprisonment plus whipping following the 2023 Abolition of Mandatory Death Penalty Act), and Section 323 (voluntarily causing hurt).",
    jurisdiction: "All of Malaysia (Peninsular Malaysia, Sabah & Sarawak)",
    datePublished: "2026-11-26",
    lastVerified: STATUTES_VERIFIED_ON,
    keywords: [
      "penal code malaysia",
      "seksyen 420 kanun keseksaan",
      "section 302 penal code malaysia",
      "section 323 penal code malaysia",
      "kanun keseksaan act 574",
    ],
    sections: [
      {
        id: "major-sections",
        heading: "Frequently Referenced Sections of the Penal Code (Act 574)",
        paragraphs: [
          "Criminal prosecutions in Malaysia are instituted exclusively by the Public Prosecutor (Attorney General's Chambers) under Article 145(3) of the Federal Constitution, with police investigations conducted under the Criminal Procedure Code (Act 593).",
        ],
        table: {
          caption: "Selected offences and statutory penalties under the Penal Code (Act 574)",
          headers: ["Section", "Offence", "Statutory Penalty (Overview)"],
          rows: [
            [
              "Section 302",
              "Murder (Membunuh)",
              "Death, OR imprisonment of 30–40 years and (if not sentenced to death) at least 12 strokes of whipping (Abolition of Mandatory Death Penalty Act 2023, Act 846)",
            ],
            [
              "Section 304",
              "Culpable Homicide Not Amounting to Murder",
              "Up to 30 years' imprisonment (s.304(a)) or up to 10 years' imprisonment / fine (s.304(b))",
            ],
            [
              "Section 323",
              "Voluntarily Causing Hurt",
              "Up to 1 year imprisonment, or fine up to RM2,000, or both (s.324/326 higher for weapons or grievous hurt)",
            ],
            [
              "Section 379 / 380",
              "Theft / Theft in a Dwelling or Building",
              "Up to 7 years' imprisonment or fine or both (s.379); up to 10 years and fine (s.380)",
            ],
            [
              "Section 405–409",
              "Criminal Breach of Trust (CBT)",
              "General CBT (s.406): up to 10 years + whipping + fine; CBT by public servant/agent/director (s.409): 2–20 years + whipping + fine",
            ],
            [
              "Section 420",
              "Cheating & Dishonestly Inducing Delivery of Property",
              "1 to 10 years' imprisonment, whipping, and fine (non-bailable offence, though court retains bail discretion)",
            ],
            [
              "Section 499–500",
              "Criminal Defamation",
              "Up to 2 years' imprisonment, or fine, or both",
            ],
            [
              "Section 506",
              "Criminal Intimidation",
              "Up to 2 years' imprisonment or fine or both (up to 7 years if threat to cause death or grievous hurt)",
            ],
          ],
        },
      },
      {
        id: "section-420-302",
        heading: "Key Updates: Section 302 Mandatory Death Penalty Abolition & Section 420 Scams",
        paragraphs: [
          "On 4 July 2023, the Abolition of Mandatory Death Penalty Act 2023 (Act 846) came into force across Malaysia, replacing mandatory capital punishment under Section 302 (murder) with judicial discretion to impose either the death penalty or 30 to 40 years' imprisonment (with at least 12 strokes of whipping where eligible).",
          "Section 420 (cheating) is the primary Penal Code charge used for investment scams, e-commerce fraud, and commercial deception, alongside newer 2024 Penal Code amendments (Sections 424A–424D) targeting mule bank accounts and payment instrument misuse.",
        ],
      },
    ],
    faqs: [
      {
        question: "Is Section 420 Penal Code a bailable offence in Malaysia?",
        answer:
          "Under the First Schedule of the Criminal Procedure Code, Section 420 is classified as a non-bailable offence. However, 'non-bailable' does not mean bail is impossible—the Magistrate's or Sessions Court retains judicial discretion under Section 388 CPC to grant bail on conditions (such as sureties and passport surrender).",
      },
      {
        question: "Does Section 302 still carry a mandatory death sentence in Malaysia?",
        answer:
          "No. Since 4 July 2023 under Act 846, judges have discretion under Section 302 to sentence an offender either to death or to imprisonment for 30 to 40 years (and not less than 12 strokes of whipping for eligible offenders).",
      },
      {
        question: "Can a victim withdraw a police report to stop a Penal Code prosecution?",
        answer:
          "Not automatically. While a victim may lodge a withdrawal report, only compoundable offences listed under Section 260 of the Criminal Procedure Code can be compounded by the complainant (some with court leave). Non-compoundable offences remain solely under the Attorney General's prosecutorial discretion.",
      },
      {
        question: "What rights does an arrested person have during police remand?",
        answer:
          "Under Section 28A of the Criminal Procedure Code and Article 5(3) of the Federal Constitution, an arrested person has the right to be informed of the grounds of arrest, to contact a relative/friend and a lawyer, and to be brought before a Magistrate within 24 hours for any remand application under Section 117 CPC.",
      },
    ],
    sources: [
      { label: "AGC, Penal Code (Act 574)", url: "https://lom.agc.gov.my/act-detail.php?act=574" },
      { label: "AGC, Criminal Procedure Code (Act 593)", url: "https://lom.agc.gov.my/act-detail.php?act=593" },
      { label: "AGC, Abolition of Mandatory Death Penalty Act 2023 (Act 846)", url: "https://lom.agc.gov.my/act-detail.php?act=846" },
    ],
    practiceAreaSlug: "criminal-law",
    practiceAreaLabel: "Criminal Lawyers",
    relatedCalculators: [],
    relatedLinks: [
      { label: "Free Legal Aid in Malaysia (YBGK Criminal Duty Counsel)", href: "/guides/free-legal-aid-malaysia-ybgk-jbg" },
      { label: "YBGK Legal Aid Panel Lawyers Directory", href: "/lawyers/services/legal-aid" },
      { label: "White Collar Crime Lawyers Malaysia", href: "/lawyers/practice-area/white-collar-crime" },
    ],
  },
  {
    slug: "solicitors-remuneration-order-2023",
    actNumber: "P.U.(A) 206/2023",
    title: "Solicitors' Remuneration Order 2023 (SRO 2023): Peninsular Malaysia Conveyancing Scale",
    metaTitle: "Solicitors' Remuneration Order 2023 (SRO)",
    description:
      "Official scale guide to Malaysia's Solicitors' Remuneration Order 2023 (P.U.(A) 206/2023): Table A subsale scale, Table B HDA scale & Order 6 discounts.",
    directAnswer:
      "The Solicitors' Remuneration Order 2023 (P.U.(A) 206/2023, effective 15 July 2023) regulates conveyancing and financing legal fees in Peninsular Malaysia under the Legal Profession Act 1976. It replaced the 2005/2017 scale with a simplified two-tier Table A rate—1.25% on the first RM500,000 (minimum RM500) and 1.0% on the next RM7,000,000—and allows lawful discounts of up to 25% under Order 6.",
    jurisdiction: "Peninsular Malaysia (Sabah, Sarawak & Labuan follow separate state orders)",
    datePublished: "2026-11-26",
    lastVerified: STATUTES_VERIFIED_ON,
    keywords: [
      "sro 2023",
      "solicitors remuneration order 2023",
      "conveyancing legal fee scale malaysia",
      "sro 2023 table a table b",
    ],
    sections: [
      {
        id: "scale-comparison",
        heading: "SRO 2023 First & Third Schedule Scale Fees (Table A vs Table B)",
        paragraphs: [
          "The First Schedule governs Sale and Purchase Agreements (SPAs) and Transfers, while the Third Schedule governs Loan / Islamic Financing Agreements and Charges. Both schedules use the same tiered percentages, with Table A applying to non-HDA/subsale transactions and Table B prescribing mandatory lower scales for residential purchases under the Housing Development (Control and Licensing) Act 1966.",
        ],
        table: {
          caption: "SRO 2023 Table A (Subsale / Non-HDA) vs Former SRO 2005 (Amended 2017)",
          headers: ["Consideration / Loan Value", "SRO 2023 Table A (from 15 Jul 2023)", "Former SRO 2017 Scale"],
          rows: [
            ["First RM500,000", "1.25% (minimum RM500)", "1.0% (minimum RM500)"],
            ["Next RM500,000 (RM500k–RM1m)", "1.0%", "0.8%"],
            ["Next RM2,000,000 (RM1m–RM3m)", "1.0%", "0.7%"],
            ["Next RM2,000,000 (RM3m–RM5m)", "1.0%", "0.6%"],
            ["Next RM2,500,000 (RM5m–RM7.5m)", "1.0%", "0.5%"],
            ["Above RM7,500,000", "Negotiable, capped at 1.0%", "Negotiable, capped at 0.5%"],
          ],
        },
      },
      {
        id: "discounts-rules",
        heading: "Lawful Discounts (Order 6) & HDA Table B Scale",
        paragraphs: [
          "Under Order 6 of SRO 2023, a solicitor may grant a discount of up to 25% on scale fees under the First and Third Schedules for non-HDA transactions. No discount may be given on transactions governed by the Housing Development Act 1966 because Table B already builds in a statutory discount (e.g. 75% of Table A for RM50k–RM250k, 70% for RM250k–RM500k, and 65% above RM500k).",
          "Scale fees under SRO 2023 are exclusive of 8% Service Tax (SST) and third-party disbursements.",
        ],
      },
    ],
    faqs: [
      {
        question: "When did the Solicitors' Remuneration Order 2023 take effect?",
        answer:
          "SRO 2023 (P.U.(A) 206/2023) came into operation on 15 July 2023 across Peninsular Malaysia, superseding the Solicitors' Remuneration Order 2005 (as amended in 2017).",
      },
      {
        question: "Does SRO 2023 apply to tenancy agreements?",
        answer:
          "Yes—the Second Schedule of SRO 2023 sets scale fees for leases and tenancy agreements prepared by a solicitor (minimum RM500). However, many residential landlords and tenants use standard agreements without instructing a solicitor.",
      },
      {
        question: "Are solicitors allowed to waive legal fees completely under SRO 2023?",
        answer:
          "No. Under the Legal Profession Act 1976 and SRO 2023, solicitors must adhere to the prescribed scale and may only give up to the permitted 25% discount on non-HDA transactions. Offering zero-fee 'free SPA' promotions by solicitors directly violates Bar rules (in developer 'free legal fee' packages, the developer pays the solicitor's Table B fee).",
      },
      {
        question: "How do I calculate exact SRO 2023 fees for my home purchase?",
        answer:
          "Use LawKita's Legal Fees Calculator Malaysia (SRO 2023) to calculate exact SPA and loan legal fees band-by-band alongside MOT and loan stamp duty.",
      },
    ],
    sources: [
      { label: "Malaysian Bar, Circular No 185/2023 (SRO 2023)", url: "https://www.malaysianbar.org.my/cms/upload_files/document/Circular%20No%20185-2023.pdf" },
      { label: "AGC, Federal Legislation Portal (e-Federal Gazette)", url: "https://lom.agc.gov.my/" },
    ],
    practiceAreaSlug: "conveyancing",
    practiceAreaLabel: "Conveyancing Lawyers",
    relatedCalculators: [
      { label: "Legal Fees Calculator Malaysia (SRO 2023)", href: "/tools/legal-fees-calculator" },
      { label: "Stamp Duty & MOT Calculator Malaysia", href: "/tools/stamp-duty-calculator" },
    ],
    relatedLinks: [
      { label: "How Much Does a Lawyer Cost in Malaysia?", href: "/guides/lawyer-fees-costs-malaysia-sro-2023" },
      { label: "Browse Bank Panel Law Firms in Malaysia", href: "/firms/bank-panel" },
    ],
  },
  {
    slug: "rules-of-court-2012",
    actNumber: "P.U.(A) 205/2012",
    title: "Rules of Court 2012 (ROC 2012): Civil Litigation Procedure, Orders & Court Tiers in Malaysia",
    metaTitle: "Rules of Court 2012 (ROC 2012) Malaysia",
    description:
      "Overview of Malaysia's Rules of Court 2012: Writ vs Originating Summons, Summary Judgment (Order 14), Striking Out (Order 18 r.19) & Small Claims (Order 93).",
    directAnswer:
      "The Rules of Court 2012 (P.U.(A) 205/2012) is the unified procedural code governing civil litigation in Malaysia's High Court, Sessions Court, and Magistrate's Court. It regulates how lawsuits begin (Writ of Summons or Originating Summons), service of papers, Summary Judgment (Order 14), Striking Out (Order 18 r.19), Discovery (Order 24), Small Claims up to RM5,000 (Order 93), and enforcement.",
    jurisdiction: "All Civil Courts in Malaysia (High Court, Sessions Court & Magistrate's Court)",
    datePublished: "2026-11-26",
    lastVerified: STATUTES_VERIFIED_ON,
    keywords: [
      "rules of court 2012",
      "order 14 summary judgment malaysia",
      "order 18 rule 19 striking out",
      "order 93 small claims malaysia",
      "civil procedure malaysia",
    ],
    sections: [
      {
        id: "key-orders",
        heading: "Key Orders in the Rules of Court 2012",
        paragraphs: [
          "Prior to 1 August 2012, the High Court and Subordinate Courts operated under separate procedural rules. ROC 2012 unified civil procedure across all trial courts in Peninsular Malaysia, Sabah, and Sarawak (with e-Filing via the e-Kehakiman system).",
        ],
        table: {
          caption: "Most frequently cited Orders under the Rules of Court 2012",
          headers: ["Order", "Procedure", "What It Does"],
          rows: [
            ["Order 5 & 6", "Writ of Summons vs Originating Summons (OS)", "Writ used where substantial disputes of fact exist (trials); OS used for statutory/document construction resolved by affidavits"],
            ["Order 12 & 13", "Memorandum of Appearance & Judgment in Default", "Defendant has 14 days from service (Peninsular MY) to enter appearance, failing which Plaintiff may enter Judgment in Default (JID)"],
            ["Order 14", "Summary Judgment", "Fast-track judgment without full trial where Defendant has no triable defence to a clear debt/claim"],
            ["Order 18 Rule 19", "Striking Out Pleadings", "Allows early dismissal of claims/defences that disclose no reasonable cause of action or are scandalous, frivolous, or abuse of process"],
            ["Order 24", "Discovery & Inspection of Documents", "Compels disclosure of relevant documentary evidence held by either party"],
            ["Order 29", "Interlocutory Injunctions", "Urgent court orders preserving assets (Mareva) or preventing ongoing breach pending trial"],
            ["Order 45–52", "Enforcement of Judgments", "Writ of Seizure & Sale, Garnishee proceedings, Charging Orders, Judgment Debtor Summons, and Committal"],
            ["Order 93", "Small Claims Procedure", "Simplified lawyer-free Magistrate's Court claims up to RM5,000 for individual plaintiffs"],
          ],
        },
      },
      {
        id: "civil-timeline",
        heading: "Standard Civil Writ Timeline under ROC 2012",
        paragraphs: [
          "Once a Writ of Summons and Statement of Claim are filed and served, the defendant generally has 14 days to file a Memorandum of Appearance (Order 12) and a further 14 days to file a Defence (Order 18). The court then conducts Pre-Trial Case Management (Order 34) to direct mediation, witness statements, bundles of documents, and trial dates.",
        ],
      },
    ],
    faqs: [
      {
        question: "How many days do I have to respond after receiving a Malaysian Writ of Summons?",
        answer:
          "Under Order 12 Rule 4 of the Rules of Court 2012, a defendant served within Peninsular Malaysia (or within Sabah/Sarawak for local suits) generally has 14 calendar days from the date of service to file a Memorandum of Appearance. Missing this deadline risks Judgment in Default.",
      },
      {
        question: "What is the monetary jurisdiction of Magistrate's, Sessions, and High Courts in Malaysia?",
        answer:
          "Under the Subordinate Courts Act 1948 and Courts of Judicature Act 1964: Magistrate's Court hears civil claims up to RM100,000; Sessions Court hears claims above RM100,000 up to RM1,000,000 (plus motor vehicle accidents, landlord-tenant, and distress without monetary limit); High Court has unlimited civil jurisdiction.",
      },
      {
        question: "What is Order 14 Summary Judgment?",
        answer:
          "Order 14 allows a plaintiff to obtain final judgment quickly on affidavit evidence—without waiting for a full witness trial—when the defendant has entered appearance but cannot raise any bona fide triable issue of fact or law.",
      },
      {
        question: "Does the Rules of Court 2012 govern criminal trials or Syariah courts?",
        answer:
          "No. Criminal proceedings are governed by the Criminal Procedure Code (Act 593), while Syariah courts follow state Syariah Court Civil Procedure Enactments.",
      },
    ],
    sources: [
      { label: "Office of the Chief Registrar, Federal Court of Malaysia (Kehakiman)", url: "https://www.kehakiman.gov.my/" },
      { label: "AGC, Courts of Judicature Act 1964 (Act 91)", url: "https://lom.agc.gov.my/act-detail.php?act=91" },
    ],
    practiceAreaSlug: "litigation-dispute-resolution",
    practiceAreaLabel: "Litigation & Dispute Resolution Lawyers",
    relatedCalculators: [
      { label: "LAD Late Delivery Calculator", href: "/tools/lad-calculator" },
    ],
    relatedLinks: [
      { label: "Letter of Demand & Small Claims Court Guide", href: "/guides/letter-of-demand-small-claims-court-malaysia" },
      { label: "Civil Litigation Lawyers Malaysia", href: "/lawyers/practice-area/civil-litigation" },
    ],
  },
  {
    slug: "wills-act-1959-distribution-act-1958",
    actNumber: "Act 346 & Act 300",
    title: "Wills Act 1959 (Act 346) & Distribution Act 1958 (Act 300): Malaysian Inheritance Law",
    metaTitle: "Wills Act 1959 & Distribution Act 1958 MY",
    description:
      "Guide to Malaysia's Wills Act 1959 (witnesses s.5/s.9, marriage revocation s.12) and Distribution Act 1958 (s.6 intestate estate shares for non-Muslims).",
    directAnswer:
      "Together, the Wills Act 1959 (Act 346) and Distribution Act 1958 (Act 300) govern non-Muslim succession in Peninsular Malaysia and Sarawak. Act 346 defines how a valid will is executed (in writing, signed before two non-beneficiary witnesses under ss.5 & 9) and revoked by marriage (s.12), while Act 300 Section 6 fixes exact fractional inheritance shares whenever a non-Muslim dies without a valid will.",
    jurisdiction: "Non-Muslims domiciled in Peninsular Malaysia & Sarawak (Sabah uses Wills Ordinance Cap. 158 & Intestate Succession Ordinance 1960; Muslims follow Islamic Faraid law)",
    datePublished: "2026-11-26",
    lastVerified: STATUTES_VERIFIED_ON,
    keywords: [
      "wills act 1959",
      "distribution act 1958",
      "section 6 distribution act 1958",
      "malaysia intestate succession",
      "non muslim inheritance malaysia",
    ],
    sections: [
      {
        id: "wills-act-rules",
        heading: "Key Sections of the Wills Act 1959 (Act 346)",
        paragraphs: [
          "The Wills Act 1959 protects testamentary freedom for non-Muslims in Peninsular Malaysia and Sarawak, subject to strict formal witnessing safeguards and the Inheritance (Family Provision) Act 1971 (which permits excluded dependants to apply for reasonable maintenance from an estate).",
        ],
        table: {
          caption: "Essential provisions of the Wills Act 1959 (Act 346)",
          headers: ["Section", "Rule", "Why It Matters"],
          rows: [
            ["Section 4", "Minimum Age", "Testator must be at least 18 years old in Peninsular Malaysia & Sarawak (21 in Sabah)"],
            ["Section 5", "Mode of Execution", "Must be in writing, signed at the foot/end by testator, and attested by at least 2 witnesses present at the same time"],
            ["Section 9", "Gifts to Witnesses Void", "Any gift to an attesting witness or the witness's spouse is automatically void (though the rest of the will remains valid)"],
            ["Section 12", "Revocation by Marriage", "Marriage automatically revokes any existing will unless expressly made in contemplation of that marriage"],
            ["Section 14", "Modes of Revocation", "Revoked by a later valid will, written revocation executed like a will, or intentional physical destruction by testator"],
          ],
        },
      },
      {
        id: "distribution-act-s6",
        heading: "Distribution Act 1958 Section 6(1) Intestate Share Matrix",
        paragraphs: [
          "Where a non-Muslim dies without a valid will (or where a will fails to dispose of all assets), Section 6(1) of the Distribution Act 1958 mandates fixed statutory shares without judicial discretion:",
        ],
        table: {
          caption: "Distribution Act 1958, Section 6(1) statutory shares (non-Muslims)",
          headers: ["Surviving Beneficiaries", "Spouse", "Issue (Children)", "Parent(s)"],
          rows: [
            ["Spouse only — s.6(1)(a)", "100% (1/1)", "—", "—"],
            ["Spouse + Parent(s) — s.6(1)(b)", "50% (1/2)", "—", "50% (1/2)"],
            ["Issue only — s.6(1)(c)", "—", "100% (1/1)", "—"],
            ["Parent(s) only — s.6(1)(d)", "—", "—", "100% (1/1)"],
            ["Spouse + Issue — s.6(1)(e)", "33.3% (1/3)", "66.7% (2/3)", "—"],
            ["Issue + Parent(s) — s.6(1)(f)", "—", "66.7% (2/3)", "33.3% (1/3)"],
            ["Spouse + Issue + Parent(s) — s.6(1)(g)", "25% (1/4)", "50% (1/2)", "25% (1/4)"],
          ],
        },
      },
    ],
    faqs: [
      {
        question: "Does divorce automatically revoke a will under the Wills Act 1959?",
        answer:
          "No. Under Section 12 of the Wills Act 1959, marriage revokes an existing will, but divorce does NOT automatically revoke a will. After a divorce, you should execute a fresh will if you wish to change your executor or beneficiaries.",
      },
      {
        question: "Do unmarried partners inherit under the Distribution Act 1958?",
        answer:
          "No. Only a legally registered spouse under the Law Reform (Marriage and Divorce) Act 1976 qualifies as a 'spouse' under Section 6. Unmarried partners receive nothing on intestacy unless provided for in a valid will.",
      },
      {
        question: "Are legally adopted children treated as 'issue' under the Distribution Act 1958?",
        answer:
          "Yes. Children legally adopted under the Adoption Act 1952 (Peninsular Malaysia) or state adoption laws are treated as lawful issue for intestate succession.",
      },
      {
        question: "Where do Sabah non-Muslim estates look for intestate distribution rules?",
        answer:
          "Sabah is governed by the Intestate Succession Ordinance 1960 (Sabah), which uses different statutory fractions from Peninsular Malaysia's Distribution Act 1958 (for example, different spouse/issue splits). Consult a Sabah advocate for Sabah-domiciled estates.",
      },
    ],
    sources: [
      { label: "AGC, Wills Act 1959 (Act 346)", url: "https://lom.agc.gov.my/act-detail.php?act=346" },
      { label: "AGC, Distribution Act 1958 (Act 300)", url: "https://lom.agc.gov.my/act-detail.php?act=300" },
    ],
    practiceAreaSlug: "wills-estate",
    practiceAreaLabel: "Wills & Estate Lawyers",
    relatedCalculators: [
      { label: "Distribution Act 1958 Intestate Estate Calculator", href: "/tools/estate-distribution-calculator" },
    ],
    relatedLinks: [
      { label: "Will Writing, Grant of Probate & Letter of Administration Guide", href: "/guides/will-writing-grant-of-probate-malaysia" },
      { label: "Probate Lawyers in Malaysia", href: "/lawyers/practice-area/probate" },
    ],
  },
];

export function getStatuteBySlug(slug: string): StatuteReference | undefined {
  return MALAYSIAN_STATUTES.find((s) => s.slug === slug);
}
