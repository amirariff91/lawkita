/**
 * Evergreen Malaysian Legal Pillar Guides (/guides/[slug]).
 *
 * Every guide follows AI-extractable structure: a 40–60 word direct-answer
 * summary, structured sections, HTML comparison/process tables, official
 * Malaysian sources (AGC, LHDN, Malaysian Bar, Kehakiman, YBGK, JBG),
 * FAQs, and contextual LawKita directory/calculator funnels.
 */

import type { FaqEntry } from "@/lib/tools/schema";

export interface ContentSource {
  label: string;
  url: string;
}

export interface ComparisonTable {
  caption: string;
  headers: readonly string[];
  rows: readonly (readonly string[])[];
}

export interface ContentSection {
  id: string;
  heading: string;
  paragraphs: readonly string[];
  bullets?: readonly string[];
  table?: ComparisonTable;
}

export interface InternalLinkRef {
  label: string;
  href: string;
}

export interface LegalGuide {
  slug: string;
  category: string;
  title: string;
  /** Meta title without " | LawKita" (keep <= 48 chars). */
  metaTitle: string;
  description: string;
  /** 40–60 word standalone direct answer for readers and AI search citation. */
  directAnswer: string;
  datePublished: string;
  lastVerified: string;
  keywords: readonly string[];
  sections: readonly ContentSection[];
  faqs: readonly FaqEntry[];
  sources: readonly ContentSource[];
  /** Canonical practice area slug from src/lib/constants/practice-areas.ts. */
  practiceAreaSlug: string;
  practiceAreaLabel: string;
  relatedCalculators: readonly InternalLinkRef[];
  relatedLinks: readonly InternalLinkRef[];
}

export const GUIDES_VERIFIED_ON = "2026-12-06";

export const LEGAL_GUIDES: readonly LegalGuide[] = [
  {
    slug: "verify-malaysian-bar-lawyer",
    category: "Hiring a Lawyer",
    title: "How to Verify a Lawyer on the Malaysian Bar Roll (and Check Practising Certificate Status)",
    metaTitle: "Verify a Malaysian Bar Lawyer & PC Status",
    description:
      "How to verify an Advocate & Solicitor in Peninsular Malaysia, Sabah & Sarawak, check Practising Certificates, and avoid unauthorised practice.",
    directAnswer:
      "To verify a lawyer in Peninsular Malaysia, confirm their name, Bar membership status, and current-year Sijil Annual & Practising Certificate (PC) on the official Malaysian Bar Directory (malaysianbar.org.my) or LawKita. In Sabah and Sarawak, verify separately with the Sabah Law Society or the Advocates Association of Sarawak, as each jurisdiction maintains its own Roll.",
    datePublished: "2026-11-26",
    lastVerified: GUIDES_VERIFIED_ON,
    keywords: [
      "verify lawyer malaysia",
      "malaysian bar legal directory",
      "check practising certificate malaysia",
      "advocate and solicitor malaysia",
    ],
    sections: [
      {
        id: "three-bars",
        heading: "Malaysia's Three Separate Legal Jurisdictions",
        paragraphs: [
          "Malaysia does not have a single national roll of lawyers. Under the Legal Profession Act 1976, the Advocates Ordinance (Sabah Cap. 2), and the Advocates Ordinance (Sarawak Cap. 110), admission and annual practising certificates are issued separately for Peninsular Malaysia, Sabah, and Sarawak.",
          "A lawyer admitted to the High Court of Malaya (Peninsular Malaysia) cannot automatically appear in Sabah or Sarawak courts without ad hoc admission, and vice versa. Always check the correct professional body for the state where your matter is located.",
        ],
        table: {
          caption: "Official verification registries across Malaysia",
          headers: ["Jurisdiction", "Governing Statute", "Regulatory Body", "What to Check"],
          rows: [
            [
              "Peninsular Malaysia & Labuan (High Court of Malaya)",
              "Legal Profession Act 1976 (Act 166)",
              "Malaysian Bar (Bar Council Malaysia)",
              "Active status, firm name, and current-year Practising Certificate (PC)",
            ],
            [
              "Sabah (High Court of Sabah & Sarawak)",
              "Advocates Ordinance (Sabah Cap. 2)",
              "Sabah Law Society (SLS)",
              "Current-year Practising Certificate & firm registration",
            ],
            [
              "Sarawak (High Court of Sabah & Sarawak)",
              "Advocates Ordinance (Sarawak Cap. 110)",
              "Advocates Association of Sarawak (AAS)",
              "Active Roll entry & current Practising Certificate",
            ],
            [
              "Syariah Courts (all 14 states & FTs)",
              "State Islamic Administration Enactments",
              "State Islamic Religious Councils (MAIPk, MAIWP, MAIS, etc.)",
              "Separate Peguam Syarie admission per state",
            ],
          ],
        },
      },
      {
        id: "verification-steps",
        heading: "Five-Step Verification Checklist Before Paying Legal Fees",
        paragraphs: [
          "Under Section 36 of the Legal Profession Act 1976, an Advocate and Solicitor in Peninsular Malaysia must hold a valid annual Practising Certificate (PC) issued by the Registrar of the High Court of Malaya (after obtaining the Bar Council's Sijil Annual) to practise law or collect legal fees.",
        ],
        bullets: [
          "Search the lawyer's full name on the Malaysian Bar directory (or LawKita's Bar-synced directory) and confirm the status is Active rather than Inactive, Suspended, or Struck Off.",
          "Match the law firm name and office address on the quotation or letterhead against the official firm record.",
          "Verify that bank transfers for deposits or stakeholder funds go strictly into the law firm's Client Account (Akaun Klien), never a personal bank account.",
          "For Syariah court representation, separately verify the lawyer's state-specific Peguam Syarie certificate.",
          "Request a written Letter of Engagement or fee quotation detailing legal fees, 8% SST, and estimated disbursements.",
        ],
      },
      {
        id: "disciplinary-checks",
        heading: "Checking Disciplinary Orders and Reporting Unauthorised Practice",
        paragraphs: [
          "Disciplinary complaints against Peninsular Malaysian lawyers are handled independently by the Advocates and Solicitors Disciplinary Board (ASDB) under Part VII of the Legal Profession Act 1976. Orders of suspension or striking off are published by the Bar Council and reflected in standing notes on LawKita.",
          "Acting as an advocate and solicitor without a valid Practising Certificate is a criminal offence under Section 37 of the Legal Profession Act 1976. Suspected bogus lawyers or touts can be reported directly to the Bar Council Secretariat or the Royal Malaysia Police (PDRM).",
        ],
      },
    ],
    faqs: [
      {
        question: "What is the difference between being admitted to the Bar and holding a Practising Certificate?",
        answer:
          "Admission to the Roll of Advocates and Solicitors is a one-time event after pupillage (chambering). However, to actively advise clients, sign legal instruments, or appear in court, a lawyer must renew their Sijil Annual and Practising Certificate every calendar year.",
      },
      {
        question: "Can an in-house legal counsel represent me in court?",
        answer:
          "No. In-house legal counsel employed by corporations do not hold an active Practising Certificate under the Legal Profession Act 1976 and cannot act for members of the public or appear in court as counsel.",
      },
      {
        question: "How do I check if a lawyer is a genuine Commissioner for Oaths or Notary Public?",
        answer:
          "Commissioners for Oaths (Pesuruhjaya Sumpah) are appointed by the Chief Justice of Malaysia and listed on the Office of the Chief Registrar (Kehakiman) directory, while Notaries Public are appointed by the Attorney General under the Notaries Public Act 1959.",
      },
      {
        question: "Should I ever transfer property purchase deposits to a lawyer's personal account?",
        answer:
          "Never. Under the Solicitors' Account Rules 1990, client monies and stakeholder sums must be held in a designated Client Account in the name of the law firm. Always verify the firm's bank account details by calling the firm's published office number.",
      },
    ],
    sources: [
      { label: "Malaysian Bar Official Legal Directory", url: "https://www.malaysianbar.org.my/" },
      { label: "AGC, Legal Profession Act 1976 (Act 166)", url: "https://lom.agc.gov.my/act-detail.php?act=166" },
      { label: "Advocates & Solicitors Disciplinary Board (ASDB)", url: "https://www.asdb.org.my/" },
    ],
    practiceAreaSlug: "civil-litigation",
    practiceAreaLabel: "Civil Litigation Lawyers",
    relatedCalculators: [
      { label: "Legal Fees Calculator Malaysia (SRO 2023)", href: "/tools/legal-fees-calculator" },
      { label: "Stamp Duty & MOT Calculator", href: "/tools/stamp-duty-calculator" },
    ],
    relatedLinks: [
      { label: "Commissioner for Oaths (Pesuruhjaya Sumpah) Directory", href: "/lawyers/services/commissioner-for-oaths" },
      { label: "State of the Malaysian Legal Profession 2026 Report", href: "/reports/malaysian-bar-2026" },
    ],
  },
  {
    slug: "divorce-procedure-malaysia",
    category: "Family Law",
    title: "Divorce Procedure & Costs in Malaysia (Joint vs Single Petition, Civil vs Syariah)",
    metaTitle: "Divorce Procedure & Costs Malaysia (2026)",
    description:
      "Guide to non-Muslim civil divorce (LRA 1976) and Syariah divorce in Malaysia: Joint vs Single Petition timelines, costs, child custody, and assets.",
    directAnswer:
      "In Malaysia, non-Muslim civil divorces are governed by the Law Reform (Marriage and Divorce) Act 1976 (Act 164) in the High Court via either a Joint Petition (mutual consent, typically 3–6 months) or a Single Petition (contested, requiring JPN Marriage Tribunal reconciliation first, typically 9–18+ months). Muslim divorces are handled separately in the State Syariah Court.",
    datePublished: "2026-11-26",
    lastVerified: GUIDES_VERIFIED_ON,
    keywords: [
      "divorce in malaysia",
      "joint petition divorce malaysia",
      "single petition divorce malaysia",
      "syariah divorce malaysia",
    ],
    sections: [
      {
        id: "civil-vs-syariah",
        heading: "Civil Divorce (Non-Muslim) vs Syariah Divorce (Muslim)",
        paragraphs: [
          "Malaysia operates a dual family law system. Non-Muslim marriages registered under the Law Reform (Marriage and Divorce) Act 1976 (LRA 1976) can only be dissolved by an order of the High Court. Muslim marriages are dissolved in the Syariah Court of the relevant state under the state's Islamic Family Law Enactment (for example, through talaq, fasakh, taklik, or khuluk / tebus talaq).",
          "For non-Muslim couples, Section 50 of the LRA 1976 generally requires the marriage to have lasted at least 2 years before filing a divorce petition, unless the petitioner proves exceptional circumstances or hardship.",
        ],
        table: {
          caption: "Joint Petition vs Single Petition (Non-Muslim Civil Divorce under LRA 1976)",
          headers: ["Feature", "Joint Petition (s.52 LRA)", "Single Petition (s.53 LRA)"],
          rows: [
            ["Agreement required", "Both spouses agree on divorce, custody, maintenance & asset split", "One spouse files without mutual agreement"],
            ["JPN Marriage Tribunal (s.106)", "Not required", "Mandatory before filing (exemptions apply for desertion/imprisonment/etc.)"],
            ["Grounds needed", "Mutual consent", "Irretrievable breakdown: adultery, unreasonable behaviour, 2-yr desertion, or 2-yr separation"],
            ["Typical timeline", "3 to 6 months (plus 3-month Decree Nisi to Decree Absolute)", "9 to 24+ months depending on contested issues"],
            ["Typical legal fee range", "Lower fixed/agreed fee (often RM3,000–RM8,000+ depending on complexity)", "Higher stage-based fees (often RM10,000–RM30,000+ if tried in court)"],
          ],
        },
      },
      {
        id: "step-by-step",
        heading: "Step-by-Step Civil Divorce Process in Malaysia",
        paragraphs: [
          "Both joint and single petitions are filed in the High Court with jurisdiction where either spouse resides or is domiciled. The High Court issues a Decree Nisi first, which becomes final (Decree Absolute) after 3 months unless abridged by court order.",
        ],
        bullets: [
          "Step 1 — Check the 2-year rule (s.50 LRA) and gather marriage certificate, NRICs, children's birth certificates, and property/income records.",
          "Step 2 — For Single Petitions, apply to the National Registration Department (JPN) Marriage Tribunal for reconciliation sessions (up to 6 months) to obtain a Tribunal certificate.",
          "Step 3 — Instruct a family lawyer to draft and file the Petition, Statement of Arrangements for Children, and supporting affidavits in the High Court.",
          "Step 4 — Attend the High Court hearing (brief for Joint Petitions; full trial/mediation for contested Single Petitions).",
          "Step 5 — Obtain Decree Nisi, wait 3 months for Decree Absolute, and update marital status with JPN.",
        ],
      },
      {
        id: "custody-assets",
        heading: "Child Custody, Maintenance, and Matrimonial Property (s.76 & s.88 LRA)",
        paragraphs: [
          "Under Section 88(2) of the LRA 1976, the paramount consideration in child custody is always the welfare of the child, with a rebuttable presumption under s.88(3) that a child below 7 years of age is best placed with the mother.",
          "Under Section 76 of the LRA 1976 (as amended in 2017), the High Court has power to divide matrimonial assets having regard to each spouse's financial and non-financial contributions (such as looking after the home and family), debts incurred for joint benefit, and the needs of minor children.",
        ],
      },
    ],
    faqs: [
      {
        question: "How long does a mutual consent (Joint Petition) divorce take in Malaysia?",
        answer:
          "A straightforward Joint Petition in the High Court typically takes 3 to 6 months from filing to the Decree Nisi hearing, followed by a mandatory 3-month waiting period before applying for the Decree Absolute.",
      },
      {
        question: "Do both spouses need separate lawyers for a Joint Petition?",
        answer:
          "No. Because a Joint Petition is by mutual consent on all terms, both spouses may instruct one family law firm jointly to prepare and file the petition, keeping legal costs significantly lower.",
      },
      {
        question: "Can I divorce in Malaysia if my marriage is less than 2 years old?",
        answer:
          "Section 50 of the LRA 1976 restricts petitions within the first 2 years of marriage unless the High Court grants leave based on exceptional circumstances or hardship (or where a spouse converts to Islam under s.51).",
      },
      {
        question: "Where do Muslims file for divorce in Malaysia?",
        answer:
          "Muslim couples file in the Syariah Subordinate or High Court of the state where they reside, represented by a state-admitted Peguam Syarie. Legal aid is also available through Jabatan Bantuan Guaman (JBG) for eligible applicants.",
      },
    ],
    sources: [
      { label: "AGC, Law Reform (Marriage and Divorce) Act 1976 (Act 164)", url: "https://lom.agc.gov.my/act-detail.php?act=164" },
      { label: "Jabatan Pendaftaran Negara (JPN) Marriage & Divorce", url: "https://www.jpn.gov.my/" },
      { label: "Jabatan Kehakiman Syariah Malaysia (JKSM)", url: "https://www.jksm.gov.my/" },
    ],
    practiceAreaSlug: "divorce-separation",
    practiceAreaLabel: "Divorce & Family Lawyers",
    relatedCalculators: [
      { label: "Distribution Act 1958 Estate Calculator", href: "/tools/estate-distribution-calculator" },
    ],
    relatedLinks: [
      { label: "Find Family Law Lawyers in Malaysia", href: "/lawyers/practice-area/family-law" },
      { label: "Find Peguam Syarie (Syariah Lawyers)", href: "/lawyers/services/syariah-lawyers" },
      { label: "Free Legal Aid in Malaysia (YBGK & JBG)", href: "/guides/free-legal-aid-malaysia-ybgk-jbg" },
    ],
  },
  {
    slug: "tenancy-agreement-lhdn-stamping-malaysia",
    category: "Property & Tenancy",
    title: "Tenancy Agreement & LHDN Stamping Guide Malaysia (2026)",
    metaTitle: "Tenancy Agreement & LHDN Stamping Guide MY",
    description:
      "Malaysian tenancy agreements in 2026: LHDN e-Duti Setem rates without the RM2,400 exemption, essential clauses, deposits, and lawful eviction.",
    directAnswer:
      "Malaysia does not have a dedicated Residential Tenancy Act; landlord-tenant rights are governed by the signed Tenancy Agreement, the Contracts Act 1950, the Specific Relief Act 1950, and the Distress Act 1951. Since 1 January 2025, tenancy stamp duty starts from RM1 per RM250 of annual rent (RM10 minimum, no RM2,400 exemption) and must be stamped via LHDN MyTax e-Duti Setem within 30 days.",
    datePublished: "2026-11-26",
    lastVerified: GUIDES_VERIFIED_ON,
    keywords: [
      "tenancy agreement malaysia",
      "lhdn tenancy stamping",
      "e-duti setem tenancy",
      "landlord tenant law malaysia",
    ],
    sections: [
      {
        id: "lhdn-stamping-2026",
        heading: "Current LHDN Tenancy Stamp Duty Rates (Post-Finance Act 2024)",
        paragraphs: [
          "From 1 January 2025 under the Finance Act 2024, LHDN abolished the longstanding RM2,400 annual-rent exemption and introduced a RM10 minimum stamp duty per instrument under Section 36CB of the Stamp Act 1949. From 1 January 2026, tenancy agreements also fall under LHDN's Stamp Duty Self-Assessment System (STSDS) via MyTax e-Duti Setem.",
        ],
        table: {
          caption: "Stamp Act 1949 Item 49(a) tenancy duty schedule (effective 1 Jan 2025)",
          headers: ["Tenancy Term", "Rate per RM250 (or part) of Annual Rent", "Example: RM2,000/mo (RM24,000/yr)"],
          rows: [
            ["Up to 1 year (including <12 months annualised)", "RM1", "RM96"],
            ["More than 1 year up to 3 years", "RM3", "RM288"],
            ["More than 3 years up to 5 years", "RM5", "RM480"],
            ["More than 5 years", "RM7", "RM672"],
            ["Duplicate / extra stamped copy (Item 38)", "RM10 flat per copy", "RM10"],
          ],
        },
      },
      {
        id: "essential-clauses",
        heading: "Essential Clauses Every Malaysian Tenancy Agreement Should Contain",
        paragraphs: [
          "Because Malaysia relies primarily on contract law rather than a statutory residential tenancy code, any ambiguity in the written agreement creates costly disputes over deposits or repairs.",
        ],
        bullets: [
          "Deposit structure: Standard Malaysian practice is 1 month advance rent, 2 months refundable security deposit, and 0.5 month utility deposit, with an explicit refund timeframe (e.g. 14–30 days after handover and utility settlement).",
          "Inventory list & joint inspection checklist signed at move-in with dated photographs.",
          "Repair allocation: Structural and major piping/wiring repairs by landlord; minor wear-and-tear consumables by tenant.",
          "Termination, renewal option, and diplomatic/early-break notice clauses (typically 2 months' written notice).",
          "Default & remedies clause noting that under Section 7(2) of the Specific Relief Act 1950, a landlord cannot forcibly lock out a tenant or cut utilities without a court order.",
        ],
      },
      {
        id: "disputes-eviction",
        heading: "Handling Deposit Disputes and Overstaying Tenants Lawfully",
        paragraphs: [
          "If a landlord wrongfully withholds a security deposit of RM5,000 or less, the tenant can file a Small Claims procedure in the Magistrate's Court (Form 198) without hiring a lawyer. Larger disputes proceed via a formal Letter of Demand and civil claim.",
          "Where a tenant defaults on rent or refuses to vacate, Malaysian law prohibits self-help eviction. Landlords must pursue a Writ of Distress (Distress Act 1951, for arrears up to 12 months) or a court order for vacant possession and double rental under Section 28(4)(a) of the Civil Law Act 1956.",
        ],
      },
    ],
    faqs: [
      {
        question: "Can a landlord lock out a tenant or cut electricity if rent is unpaid in Malaysia?",
        answer:
          "No. Under Section 7(2) of the Specific Relief Act 1950, a landlord cannot recover possession of immovable property without a court order. Self-help lockouts or cutting utilities expose the landlord to civil liability for trespass and damages.",
      },
      {
        question: "Is an unstamped tenancy agreement void in Malaysia?",
        answer:
          "An unstamped tenancy agreement is still a valid contract, but under Section 52 of the Stamp Act 1949 it is generally inadmissible as evidence in civil court until stamped along with late-stamping penalties.",
      },
      {
        question: "Do I need a lawyer to stamp a residential tenancy agreement?",
        answer:
          "No. Either the landlord, tenant, or real estate agent can stamp a signed tenancy agreement online through LHDN MyTax e-Duti Setem (STAMPS) within 30 days of execution. However, commercial leases or terms exceeding 3 years (which require Land Office Form 15A registration) should be drafted by a tenancy lawyer.",
      },
      {
        question: "How much is the late stamping penalty for tenancy agreements?",
        answer:
          "Within 3 months after the 30-day deadline: RM50 or 10% of the deficient duty, whichever is higher. Beyond 3 months: RM100 or 20% of the deficient duty, whichever is higher.",
      },
    ],
    sources: [
      { label: "LHDN, Stamp Act 1949 First Schedule Guidelines", url: "https://www.hasil.gov.my/" },
      { label: "AGC, Specific Relief Act 1950 (Act 137)", url: "https://lom.agc.gov.my/act-detail.php?act=137" },
      { label: "AGC, Distress Act 1951 (Act 255)", url: "https://lom.agc.gov.my/act-detail.php?act=255" },
    ],
    practiceAreaSlug: "tenancy-law",
    practiceAreaLabel: "Tenancy Lawyers",
    relatedCalculators: [
      { label: "Tenancy Agreement Stamp Duty Calculator", href: "/tools/tenancy-stamp-duty-calculator" },
    ],
    relatedLinks: [
      { label: "Letter of Demand & Small Claims Court Guide", href: "/guides/letter-of-demand-small-claims-court-malaysia" },
      { label: "Contracts Act 1950 Statute Reference", href: "/statutes/contracts-act-1950" },
    ],
  },
  {
    slug: "will-writing-grant-of-probate-malaysia",
    category: "Wills & Estates",
    title: "Will Writing, Grant of Probate & Letter of Administration Guide Malaysia",
    metaTitle: "Will Writing & Grant of Probate Guide MY",
    description:
      "How to write a valid Malaysian will under the Wills Act 1959, plus Grant of Probate vs Letter of Administration, RM5m Small Estate limit, and costs.",
    directAnswer:
      "In Peninsular Malaysia and Sarawak, a non-Muslim will is legally valid under Section 5 of the Wills Act 1959 if the testator is at least 18 (21 in Sabah), of sound mind, signs in writing, and has two independent non-beneficiary witnesses sign together. After death, an executor applies to the High Court for a Grant of Probate; without a will, family members must apply for a Letter of Administration.",
    datePublished: "2026-11-26",
    lastVerified: GUIDES_VERIFIED_ON,
    keywords: [
      "will writing malaysia",
      "grant of probate malaysia",
      "letter of administration malaysia",
      "small estate distribution act malaysia",
    ],
    sections: [
      {
        id: "valid-will-requirements",
        heading: "Legal Requirements for a Valid Non-Muslim Will (Wills Act 1959)",
        paragraphs: [
          "Contrary to popular myth, a Malaysian will does not need to be stamped or registered with any government body to be valid. However, failure to satisfy the strict witnessing formalities under Section 5 of the Wills Act 1959 renders the entire will void.",
        ],
        bullets: [
          "Age & capacity: Testator must be at least 18 years old in Peninsular Malaysia and Sarawak (21 in Sabah) and of sound mind.",
          "In writing and signed at the foot or end by the testator.",
          "Two witnesses present at the exact same time when the testator signs (or acknowledges the signature), who then sign in the testator's presence.",
          "Witnesses (and their spouses) MUST NOT be beneficiaries under Section 9 of the Wills Act 1959—otherwise their gift is void.",
          "Marriage automatically revokes an earlier will under Section 12 unless the will was expressly made in contemplation of that specific marriage (divorce does not revoke a will).",
        ],
      },
      {
        id: "probate-vs-la",
        heading: "Grant of Probate vs Letter of Administration vs Small Estate Order",
        paragraphs: [
          "When a person passes away in Malaysia, bank accounts, ASB/unit trusts, shares, and sole-name properties are frozen until the court or Land Office issues a formal grant of representation.",
        ],
        table: {
          caption: "Comparing Malaysian estate administration pathways (non-Muslim estates)",
          headers: ["Pathway", "When Used", "Authority", "Key Requirements & Typical Timeline"],
          rows: [
            [
              "Grant of Probate (GP)",
              "Deceased left a valid will",
              "High Court (Probate & Administration Act 1959)",
              "Executor applies via lawyer; no sureties required; typically 3–6 months",
            ],
            [
              "Letter of Administration (LA)",
              "No valid will (intestate) & estate > RM5 million (or non-small estate)",
              "High Court",
              "Administrator appointed; requires 2 sureties (unless dispensed); distribution per Distribution Act 1958; typically 6–18+ months",
            ],
            [
              "Small Estate Distribution Order",
              "Intestate estate consisting wholly or partly of immovable property (or movable property under amended Act) up to RM5,000,000 (Small Estates (Distribution) (Amendment) Act 2022, effective 15 July 2024)",
              "JKPTG Small Estate Distribution Unit (Land Office)",
              "Lower administrative fees; can be filed directly or with legal assistance; typically 4–12 months",
            ],
            [
              "AmanahRaya Summary Administration",
              "Movable assets only up to RM600,000",
              "Amanah Raya Berhad (Public Trust Corporation Act 1995)",
              "Statutory administration fee scale; no real property allowed",
            ],
          ],
        },
      },
      {
        id: "muslim-wasiat",
        heading: "Note on Muslim Estates (Faraid & Wasiat)",
        paragraphs: [
          "The Wills Act 1959 and Distribution Act 1958 do not apply to Muslims in Malaysia. Muslim estates are distributed according to Islamic Faraid shares verified by a Faraid Certificate from the Syariah Court, while a Muslim Wasiat (will) is generally limited to up to one-third (1/3) of the net estate for non-heirs unless all Faraid heirs consent.",
        ],
      },
    ],
    faqs: [
      {
        question: "Does Malaysia have estate duty or inheritance tax?",
        answer:
          "No. Malaysia abolished estate duty on 1 November 1991. However, transferring real property to beneficiaries still involves nominal Land Office registration fees and legal/disbursement costs for obtaining the Grant of Probate or Letter of Administration.",
      },
      {
        question: "What happens if a non-Muslim dies without a will in Malaysia?",
        answer:
          "In Peninsular Malaysia and Sarawak, the estate is distributed strictly according to the statutory fractions in Section 6 of the Distribution Act 1958 (for example, 1/4 spouse, 1/2 children, 1/4 parents if all survive). Use LawKita's Distribution Act 1958 Calculator to check your family's exact split.",
      },
      {
        question: "Is the Small Estate limit in Malaysia RM2 million or RM5 million?",
        answer:
          "Following the Small Estates (Distribution) (Amendment) Act 2022, which came into force on 15 July 2024, the monetary threshold for Small Estates handled by JKPTG was raised from RM2 million to RM5 million, and expanded to cover estates consisting solely of movable property as well.",
      },
      {
        question: "Do EPF nominations override a will in Malaysia?",
        answer:
          "Yes, for non-Muslims. Under the Employees Provident Fund Act 1991, a valid EPF nomination passes EPF savings directly to the named nominee outside the will. For Muslims, the EPF nominee acts strictly as a Wasi (administrator) to distribute funds under Faraid.",
      },
    ],
    sources: [
      { label: "AGC, Wills Act 1959 (Act 346)", url: "https://lom.agc.gov.my/act-detail.php?act=346" },
      { label: "AGC, Probate and Administration Act 1959 (Act 97)", url: "https://lom.agc.gov.my/act-detail.php?act=97" },
      { label: "JKPTG, Small Estates Distribution Division", url: "https://www.jkptg.gov.my/" },
    ],
    practiceAreaSlug: "wills-estate",
    practiceAreaLabel: "Wills & Probate Lawyers",
    relatedCalculators: [
      { label: "Distribution Act 1958 Estate Split Calculator", href: "/tools/estate-distribution-calculator" },
    ],
    relatedLinks: [
      { label: "Find Probate Lawyers in Malaysia", href: "/lawyers/practice-area/probate" },
      { label: "Wills Act 1959 & Distribution Act 1958 Statute Reference", href: "/statutes/wills-act-1959-distribution-act-1958" },
    ],
  },
  {
    slug: "letter-of-demand-small-claims-court-malaysia",
    category: "Disputes & Litigation",
    title: "Letter of Demand (LOD) & Small Claims Court (Under RM5,000) Guide Malaysia",
    metaTitle: "Letter of Demand & Small Claims Court MY",
    description:
      "How to send a Letter of Demand (LOD) and file a Small Claims Court case under Order 93 Rules of Court 2012 for claims up to RM5,000 in Malaysia.",
    directAnswer:
      "A Letter of Demand (LOD) is a formal written notice giving a debtor a fixed deadline (typically 7 or 14 days) to pay a debt or remedy a breach before legal action begins. For individual claims of RM5,000 or less, Order 93 of the Rules of Court 2012 lets you sue directly in the Magistrate's Small Claims Court without a lawyer for a RM20 filing fee.",
    datePublished: "2026-11-26",
    lastVerified: GUIDES_VERIFIED_ON,
    keywords: [
      "letter of demand malaysia",
      "small claims court malaysia",
      "order 93 rules of court 2012",
      "debt recovery malaysia",
    ],
    sections: [
      {
        id: "letter-of-demand",
        heading: "What a Malaysian Letter of Demand (LOD) Should Include",
        paragraphs: [
          "While an individual may write their own demand letter, an LOD issued on a law firm's letterhead signals readiness to litigate and often triggers prompt settlement. Under the Limitation Act 1953 (s.6), most contractual debt claims in Peninsular Malaysia must be filed in court within 6 years from the date the breach occurred.",
        ],
        bullets: [
          "Exact amount claimed, invoice/contract references, and dates of breach or unpaid due dates.",
          "Clear factual basis (unpaid goods/services, dishonoured cheque, withheld tenancy deposit, or breach of agreement).",
          "A reasonable compliance deadline (commonly 7 or 14 days from receipt) and payment instructions.",
          "Statement that failure to comply will result in civil legal proceedings without further reference, with interest and legal costs claimed.",
          "Sent via AR Registered Post, courier with proof of delivery, and email/WhatsApp where contractually permitted.",
        ],
      },
      {
        id: "small-claims-vs-civil",
        heading: "Small Claims Court (Order 93) vs Civil Courts & Tribunals",
        paragraphs: [
          "Order 93 of the Rules of Court 2012 provides a fast, low-cost Small Claims procedure in the Magistrate's Court strictly for individuals (companies cannot initiate Small Claims as plaintiffs, though companies may be sued as defendants). Neither side may be represented by a lawyer at the hearing (except where a defendant is a body corporate acting through an authorised employee).",
        ],
        table: {
          caption: "Choosing the right debt recovery or consumer forum in Malaysia",
          headers: ["Forum", "Monetary Cap", "Lawyers Allowed?", "Typical Disputes"],
          rows: [
            ["Small Claims Court (Order 93 ROC 2012)", "Up to RM5,000 (individuals only as plaintiff)", "No", "Unpaid personal loans, tenancy deposits, unpaid freelance invoices"],
            ["Tribunal for Consumer Claims (TTPM)", "Up to RM50,000", "No", "Defective goods, poor consumer services, renovation disputes"],
            ["Tribunal for Homebuyer Claims (TTPR)", "Up to RM50,000", "Only with leave (complex legal issues)", "HDA developer LAD late delivery & defect liability claims"],
            ["Magistrate's Court (Civil)", "Up to RM100,000", "Yes", "Commercial debt recovery, breach of contract, tenancy eviction"],
            ["Sessions Court (Civil)", "RM100,001 to RM1,000,000", "Yes", "Mid-size commercial litigation, motor accidents, landlord-tenant"],
            ["High Court (Civil)", "Above RM1,000,000 (or unlimited)", "Yes", "Major corporate disputes, winding-up petitions, injunctions"],
          ],
        },
      },
      {
        id: "filing-form-198",
        heading: "How to File a Small Claims Action (Form 198)",
        paragraphs: [
          "Obtain Form 198 (Writ of Summons — Small Claims Procedure) from the nearest Magistrate's Court registry or via the e-Filing / e-Kehakiman portal, complete your particulars and claim summary, pay the RM20 filing fee, and serve the sealed Form 198 on the defendant by personal service or prepaid AR Registered Post.",
          "If the defendant ignores the claim or fails to attend the hearing, you may apply for Judgment in Default (Form 201). Enforcing an unpaid judgment can be done via Form 208 (Judgment Debtor Summons) or a Writ of Seizure and Sale.",
        ],
      },
    ],
    faqs: [
      {
        question: "How much does a lawyer charge to send a Letter of Demand in Malaysia?",
        answer:
          "Because Letters of Demand are non-scale litigation work, fees vary by firm and claim complexity—straightforward debt recovery LODs typically range from a few hundred ringgit upwards, plus 8% SST and courier/postage disbursements. Always confirm a written quote before instructing a firm.",
      },
      {
        question: "Can a Sdn Bhd company file a Small Claims Court case under RM5,000?",
        answer:
          "No. Order 93 Rule 2 of the Rules of Court 2012 restricts the Small Claims Procedure to individual plaintiffs only. A Sdn Bhd must file a standard civil writ in the Magistrate's Court through an Advocate and Solicitor.",
      },
      {
        question: "What is the time limit to sue for an unpaid debt in Malaysia?",
        answer:
          "Under Section 6(1)(a) of the Limitation Act 1953 (Peninsular Malaysia), actions founded on contract or tort generally expire 6 years from the date the cause of action accrued (separate Limitation Ordinances apply in Sabah and Sarawak).",
      },
      {
        question: "Does ignoring a Letter of Demand automatically create a court judgment?",
        answer:
          "No. A Letter of Demand is a pre-action notice, not a court order. However, ignoring a valid LOD leaves you exposed to a filed Writ of Summons, statutory interest, and court-ordered legal costs.",
      },
    ],
    sources: [
      { label: "Office of the Chief Registrar, Federal Court of Malaysia (Kehakiman)", url: "https://www.kehakiman.gov.my/" },
      { label: "AGC, Limitation Act 1953 (Act 254)", url: "https://lom.agc.gov.my/act-detail.php?act=254" },
      { label: "KPDN, Tribunal for Consumer Claims (TTPM)", url: "https://ttpm.kpdn.gov.my/" },
    ],
    practiceAreaSlug: "civil-litigation",
    practiceAreaLabel: "Civil Litigation Lawyers",
    relatedCalculators: [
      { label: "LAD Late Property Delivery Calculator", href: "/tools/lad-calculator" },
      { label: "Tenancy Agreement Stamp Duty Calculator", href: "/tools/tenancy-stamp-duty-calculator" },
    ],
    relatedLinks: [
      { label: "Rules of Court 2012 Statute Reference", href: "/statutes/rules-of-court-2012" },
      { label: "Contracts Act 1950 Statute Reference", href: "/statutes/contracts-act-1950" },
    ],
  },
  {
    slug: "buying-property-spa-mot-bank-panel-malaysia",
    category: "Property & Conveyancing",
    title: "Buying Property in Malaysia: SPA, MOT, Perfection of Transfer & Bank Panel Lawyers Guide",
    metaTitle: "Buying Property Malaysia: SPA, MOT & Panel",
    description:
      "Legal guide to buying subsale or developer property in Malaysia: Letter of Offer, SPA, bank panel lawyers, MOT stamp duty, and Perfection of Transfer.",
    directAnswer:
      "Buying property in Malaysia follows five legal milestones: signing the Letter of Offer (2–3% earnest deposit), executing the Sale and Purchase Agreement (SPA) and Loan Agreement (completing 10% downpayment), LHDN stamp duty adjudication on the Memorandum of Transfer (MOT) and loan, bank loan disbursement within 3+1 months (subsale), and Land Office title registration.",
    datePublished: "2026-11-26",
    lastVerified: GUIDES_VERIFIED_ON,
    keywords: [
      "buying property malaysia legal process",
      "spa and mot malaysia",
      "bank panel lawyer malaysia",
      "perfection of transfer malaysia",
    ],
    sections: [
      {
        id: "subsale-vs-developer",
        heading: "Subsale (Secondary Market) vs New Developer Property (HDA)",
        paragraphs: [
          "The legal structure, completion timeline, and SRO 2023 fee scale differ depending on whether you buy an existing subsale property or a new residential project from a licensed housing developer under the Housing Development (Control and Licensing) Act 1966.",
        ],
        table: {
          caption: "Subsale vs HDA Developer Purchase in Malaysia",
          headers: ["Aspect", "Subsale Property", "New Developer Project (HDA 1966)"],
          rows: [
            ["Contract form", "Negotiated subsale SPA (typically 3 months + 1 month with interest)", "Statutory Schedule G (24 mo landed) or Schedule H (36 mo strata)"],
            ["SRO 2023 Legal Fee", "First Schedule Table A (1.25% first RM500k, 1% next RM7m)", "Discounted Table B HDA scale (often absorbed by developer promo)"],
            ["Title transfer document", "Form 14A MOT (individual/strata title) or Deed of Assignment (master title)", "Deed of Assignment initially, then Perfection of Transfer (MOT) once strata title issues"],
            ["RPGT / CKHT filing", "Seller files CKHT 1A/3; buyer files CKHT 2A within 60 days", "Not applicable on developer first sale"],
          ],
        },
      },
      {
        id: "bank-panel-lawyers",
        heading: "Why Bank Panel Law Firms Matter for Housing Loans",
        paragraphs: [
          "Every major Malaysian mortgage lender—including Maybank, CIMB, Public Bank, RHB, Hong Leong Bank, AmBank, Bank Islam, and government civil-servant financier LPPSA—maintains an approved panel of conveyancing law firms.",
          "While you can appoint any lawyer for your SPA, your bank will only allow a firm on its approved panel to prepare the Loan Agreement and Charge (Form 16A). Choosing a conveyancing firm that is already on your bank's panel allows one legal team to handle both SPA and loan documentation seamlessly.",
        ],
      },
      {
        id: "perfection-of-transfer",
        heading: "Understanding Perfection of Transfer (POT) & Perfection of Charge (POC)",
        paragraphs: [
          "If you bought a condominium or new township unit while the land was still under a Master Title, your ownership was initially secured by a Deed of Assignment (DOA). Once the Land Office issues your individual or strata title, you must instruct a conveyancing lawyer to execute the Memorandum of Transfer (Form 14A) and pay MOT stamp duty—this process is called Perfection of Transfer (and Perfection of Charge if the loan is still active).",
          "Delaying Perfection of Transfer can complicate future refinancing or resale, and risks developer liquidation complications where liquidators charge verification/consent fees.",
        ],
      },
    ],
    faqs: [
      {
        question: "How much upfront cash do I need for legal fees and stamp duty on a RM500,000 home?",
        answer:
          "For a RM500,000 subsale purchase with a 90% loan (RM450,000) and no exemption, full SRO 2023 legal fees total RM11,875 (RM6,250 SPA + RM5,625 loan) before 8% SST and disbursements, while standard stamp duty totals RM11,250 (RM9,000 MOT + RM2,250 loan). Eligible first-time Malaysian citizen buyers may qualify for 100% stamp duty exemption up to RM500,000.",
      },
      {
        question: "Should the buyer share the seller's lawyer in a subsale transaction?",
        answer:
          "No. Under Rule 84 of the Legal Profession (Practice and Etiquette) Rules 1978 and the Solicitors' Remuneration Order rules, a solicitor cannot act for both vendor and purchaser in a sale and purchase transaction due to conflict of interest. Each party should have independent representation.",
      },
      {
        question: "What is the '3+1 months' completion period in a subsale SPA?",
        answer:
          "Most Malaysian subsale SPAs give the buyer 3 months from the SPA date (or from receiving State Authority / developer consent for leasehold or Bumi lots) to pay the 90% balance purchase price, with an automatic 1-month extension subject to late-payment interest (commonly 8% per annum calculated daily).",
      },
      {
        question: "How do I find a conveyancing firm on Maybank, CIMB, Public Bank, or LPPSA's panel?",
        answer:
          "Browse LawKita's Bank Panel Law Firms directory (/firms/bank-panel) to filter Malaysian Bar law firms by lender panel and state, then confirm active panel status directly with the firm and your banker.",
      },
    ],
    sources: [
      { label: "LHDN, Stamp Act 1949 Property Transfer Guidelines", url: "https://www.hasil.gov.my/" },
      { label: "Malaysian Bar, Solicitors' Remuneration Order 2023", url: "https://www.malaysianbar.org.my/" },
      { label: "AGC, National Land Code (Act 828)", url: "https://lom.agc.gov.my/act-detail.php?act=828" },
    ],
    practiceAreaSlug: "conveyancing",
    practiceAreaLabel: "Conveyancing Lawyers",
    relatedCalculators: [
      { label: "Stamp Duty & MOT Calculator Malaysia", href: "/tools/stamp-duty-calculator" },
      { label: "Legal Fees Calculator Malaysia (SRO 2023)", href: "/tools/legal-fees-calculator" },
      { label: "RPGT Calculator Malaysia", href: "/tools/rpgt-calculator" },
      { label: "LAD Late Delivery Calculator", href: "/tools/lad-calculator" },
    ],
    relatedLinks: [
      { label: "Browse Bank Panel Law Firms in Malaysia", href: "/firms/bank-panel" },
      { label: "Solicitors' Remuneration Order 2023 Reference", href: "/statutes/solicitors-remuneration-order-2023" },
    ],
  },
  {
    slug: "lawyer-fees-costs-malaysia-sro-2023",
    category: "Hiring a Lawyer",
    title: "How Much Does a Lawyer Cost in Malaysia? (SRO 2023 & Litigation Fee Guide)",
    metaTitle: "Lawyer Fees & Costs Malaysia (SRO 2023)",
    description:
      "How Malaysian lawyers charge: SRO 2023 conveyancing scale fees, litigation retainers, 8% SST, disbursements, and statutory bans on contingency fees.",
    directAnswer:
      "In Malaysia, property conveyancing legal fees in Peninsular Malaysia are statutorily scaled under the Solicitors' Remuneration Order 2023 (1.25% on the first RM500,000, 1.0% on the next RM7,000,000, minimum RM500). Litigation, family, criminal, and corporate advisory fees are not fixed by scale and are agreed via fixed fees, staged retainers, or hourly rates, plus 8% SST and disbursements.",
    datePublished: "2026-11-26",
    lastVerified: GUIDES_VERIFIED_ON,
    keywords: [
      "lawyer fees malaysia",
      "how much does a lawyer cost malaysia",
      "sro 2023 legal fees",
      "kos upah peguam malaysia",
    ],
    sections: [
      {
        id: "fee-structures",
        heading: "Scale Fees vs Agreed Litigation & Advisory Fees",
        paragraphs: [
          "Under the Legal Profession Act 1976, Malaysian lawyers charge differently depending on whether your matter is non-contentious conveyancing (governed by SRO 2023 in Peninsular Malaysia) or contentious litigation / corporate advisory work.",
          "Importantly, Section 112 of the Legal Profession Act 1976 prohibits pure contingency fees ('no win, no fee' percentage-of-damages arrangements) in Malaysian litigation.",
        ],
        table: {
          caption: "Common Malaysian legal fee structures by matter type",
          headers: ["Legal Matter", "Fee Basis", "What Determines Total Cost"],
          rows: [
            ["Property SPA & Loan (Peninsular MY)", "Statutory Scale (SRO 2023 Table A / Table B)", "Property price & loan amount (1.25% / 1.0% bands, min RM500), plus 8% SST & disbursements"],
            ["Joint Petition Divorce", "Usually Fixed / Package Fee", "Whether property transfer, maintenance, or custody schedules require extra drafting"],
            ["Grant of Probate / Letter of Administration", "Fixed or Stage-Based Fee", "Asset count, Land Office transmission orders, surety dispensation applications"],
            ["Civil Litigation / Contested Divorce", "Deposit + Stage Fees or Hourly Rate", "Court tier (Magistrate/Sessions/High Court), interlocutory applications, number of trial days"],
            ["Criminal Defence", "Stage-Based (Remand / Bail / Mention / Trial)", "Seriousness of charge, court level, trial length, expert witnesses"],
            ["Corporate / Commercial Contracts", "Fixed Project Fee or Hourly Rate", "Contract complexity, negotiation rounds, regulatory filings"],
          ],
        },
      },
      {
        id: "sst-disbursements",
        heading: "Understanding 8% SST and Disbursements on Your Legal Bill",
        paragraphs: [
          "Every Malaysian legal quotation separates three distinct items: (1) Professional Legal Fees (the lawyer's remuneration), (2) Service Tax (8% SST charged on legal services by SST-registered firms), and (3) Disbursements (third-party out-of-pocket costs paid on your behalf).",
        ],
        bullets: [
          "Common conveyancing disbursements: Land title searches, Insolvency/CCM searches, Land Office registration fees, LHDN adjudication/stamping, affirming statutory declarations, courier and printing.",
          "Common litigation disbursements: Court e-Filing fees (Rules of Court Appendix B), Commissioner for Oaths affirmation fees, service of court papers, court transcripts, and expert witness reports.",
          "You have a statutory right under Part IX of the Legal Profession Act 1976 to request an itemised bill and, if genuinely disputed, apply to the High Court for taxation (assessment) of a solicitor's bill within the statutory window.",
        ],
      },
    ],
    faqs: [
      {
        question: "Are 'no win, no fee' lawyers legal in Malaysia?",
        answer:
          "No. Section 112(1)(b) of the Legal Profession Act 1976 strictly prohibits advocates and solicitors from entering into contingency fee agreements where payment depends on winning a percentage of court-awarded damages.",
      },
      {
        question: "Can a conveyancing lawyer give a discount on SRO 2023 fees?",
        answer:
          "Under Order 6 of the Solicitors' Remuneration Order 2023, a solicitor in Peninsular Malaysia may grant a discount of up to 25% on scale fees for transactions governed by the First and Third Schedules (excluding HDA developer transactions where statutory Table B discounts already apply).",
      },
      {
        question: "Do Malaysian lawyers charge for an initial consultation?",
        answer:
          "It varies by firm. Some conveyancing and family practices provide complimentary brief fee quotations, while litigation and specialist corporate lawyers typically charge a fixed consultation fee (often credited if you engage the firm). Always ask before booking.",
      },
      {
        question: "What if I cannot afford a private lawyer in Malaysia?",
        answer:
          "Low-income Malaysian citizens may qualify for free or subsidised legal representation through Yayasan Bantuan Guaman Kebangsaan (YBGK, criminal matters), Jabatan Bantuan Guaman (JBG, civil/Syariah/family matters), or Bar Council Legal Aid Centres.",
      },
    ],
    sources: [
      { label: "Malaysian Bar, Solicitors' Remuneration Order 2023 (Circular 185/2023)", url: "https://www.malaysianbar.org.my/" },
      { label: "AGC, Legal Profession Act 1976 (Act 166), Part IX", url: "https://lom.agc.gov.my/act-detail.php?act=166" },
    ],
    practiceAreaSlug: "conveyancing",
    practiceAreaLabel: "Conveyancing Lawyers",
    relatedCalculators: [
      { label: "Legal Fees Calculator Malaysia (SRO 2023)", href: "/tools/legal-fees-calculator" },
      { label: "Stamp Duty & MOT Calculator", href: "/tools/stamp-duty-calculator" },
    ],
    relatedLinks: [
      { label: "Solicitors' Remuneration Order 2023 Statute Reference", href: "/statutes/solicitors-remuneration-order-2023" },
      { label: "Free Legal Aid in Malaysia (YBGK & JBG)", href: "/guides/free-legal-aid-malaysia-ybgk-jbg" },
    ],
  },
  {
    slug: "free-legal-aid-malaysia-ybgk-jbg",
    category: "Access to Justice",
    title: "Free Legal Aid in Malaysia: YBGK, Bar Council Legal Aid & Jabatan Bantuan Guaman",
    metaTitle: "Free Legal Aid Malaysia: YBGK, JBG & Bar",
    description:
      "How to get free legal aid in Malaysia: eligibility, means tests, and differences between YBGK (criminal), Jabatan Bantuan Guaman (civil/Syariah) & Bar LAC.",
    directAnswer:
      "Malaysia provides free or subsidised legal aid through three distinct channels: Yayasan Bantuan Guaman Kebangsaan (YBGK) for Malaysian citizens arrested or charged with criminal offences, Jabatan Bantuan Guaman (JBG) for means-tested civil, family, and Syariah matters, and Bar Council Legal Aid Centres (LAC) across Peninsular Malaysia for eligible civil, employment, and criminal cases.",
    datePublished: "2026-11-26",
    lastVerified: GUIDES_VERIFIED_ON,
    keywords: [
      "free legal aid malaysia",
      "ybgk malaysia",
      "jabatan bantuan guaman",
      "bantuan guaman percuma",
      "bar council legal aid centre",
    ],
    sections: [
      {
        id: "three-providers",
        heading: "Comparing Malaysia's Three Legal Aid Providers",
        paragraphs: [
          "Many Malaysians confuse YBGK with Jabatan Bantuan Guaman (JBG, formerly Biro Bantuan Guaman). Each body has separate statutory authority, case coverage, and means-test thresholds—applying to the right one saves critical time, especially during arrest, remand, or urgent custody disputes.",
        ],
        table: {
          caption: "YBGK vs Jabatan Bantuan Guaman (JBG) vs Bar Council Legal Aid Centre",
          headers: ["Organisation", "Primary Scope", "Who Qualifies", "Cost to Applicant"],
          rows: [
            [
              "Yayasan Bantuan Guaman Kebangsaan (YBGK)",
              "Criminal matters: arrest, remand (s.117 CPC), bail, mitigation & trials (excluding capital offences carrying mandatory death penalty)",
              "Malaysian citizens (all citizens for arrest/remand/bail; means test for trials — generally annual income ≤ RM36,000)",
              "Free",
            ],
            [
              "Jabatan Bantuan Guaman (JBG)",
              "Civil family law, Syariah family law (divorce, nafkah, hadhanah), tenancy/consumer/accident civil claims, legal advice",
              "Malaysian citizens meeting statutory means test under the Legal Aid Act 1971 (generally annual financial resources ≤ RM50,000)",
              "Free or nominal statutory contribution (RM10 registration)",
            ],
            [
              "Bar Council Legal Aid Centres (LAC)",
              "Criminal, family, employment/industrial relations, public interest, and migrant/refugee clinics (varies by state LAC)",
              "Means-tested applicants (income & disposable capital thresholds assessed at state LAC)",
              "Free representation (client covers direct court disbursements where applicable)",
            ],
          ],
        },
      },
      {
        id: "arrest-rights",
        heading: "If You or a Family Member Are Arrested: Requesting YBGK Duty Counsel",
        paragraphs: [
          "Under Article 5(3) of the Federal Constitution and Section 28A of the Criminal Procedure Code, an arrested person has the right to be informed of the grounds of arrest and to consult a legal practitioner.",
          "YBGK duty lawyers are stationed at major Magistrate's Courts during remand hearings and operate through state YBGK hotlines. Tell the investigating officer or remand Magistrate directly that you request a YBGK lawyer.",
        ],
      },
      {
        id: "how-to-apply",
        heading: "Documents Needed to Apply for JBG or Bar Council Legal Aid",
        paragraphs: [
          "For non-urgent civil, divorce, Syariah, or employment disputes, visit the nearest state Jabatan Bantuan Guaman branch or Bar Council Legal Aid Centre with supporting financial and case documents.",
        ],
        bullets: [
          "Original and copy of MyKad (NRIC) and marriage/birth certificates (for family or Syariah matters).",
          "Latest 3 months' payslips, EPF statement, EA form, or a Statutory Declaration of income if self-employed or unemployed.",
          "All relevant court papers, police reports, employment letters, or demand letters.",
          "Note: Eligibility is assessed solely by YBGK, JBG, or the Bar Council LAC—not by private lawyers or LawKita.",
        ],
      },
    ],
    faqs: [
      {
        question: "Are YBGK panel lawyers government officers?",
        answer:
          "No. YBGK panel lawyers are private Malaysian Bar advocates and solicitors who accept assigned legal aid briefs from YBGK. By contrast, Jabatan Bantuan Guaman (JBG) is a federal government department under the Prime Minister's Department with its own legal officers and panel lawyers.",
      },
      {
        question: "Can Jabatan Bantuan Guaman handle Syariah divorce and nafkah claims?",
        answer:
          "Yes. JBG provides Syariah legal representation for eligible Malaysian Muslims across divorce (talaq, fasakh, taklik, khuluk), child custody (hadhanah), maintenance (nafkah), and matrimonial property (harta sepencarian).",
      },
      {
        question: "Can a non-citizen apply for YBGK legal aid?",
        answer:
          "YBGK representation is limited to Malaysian citizens. Non-citizens facing criminal charges or employment disputes may enquire with the nearest state Bar Council Legal Aid Centre or their embassy/consulate for assistance.",
      },
      {
        question: "Does YBGK cover murder (Section 302) or drug trafficking (Section 39B) trials?",
        answer:
          "Capital offence trials carrying the death penalty are generally outside YBGK's mandate; instead, the High Court itself appoints court-assigned defence counsel for unrepresented accused persons facing capital charges.",
      },
    ],
    sources: [
      { label: "Jabatan Bantuan Guaman (JBG) Official Portal", url: "https://www.jbg.gov.my/" },
      { label: "AGC, Legal Aid Act 1971 (Act 26)", url: "https://lom.agc.gov.my/act-detail.php?act=26" },
      { label: "Malaysian Bar Legal Aid Centres", url: "https://www.malaysianbar.org.my/" },
    ],
    practiceAreaSlug: "criminal-law",
    practiceAreaLabel: "Criminal Lawyers",
    relatedCalculators: [
      { label: "Employment Act 1955 Overtime & Termination Calculator", href: "/tools/employment-act-calculator" },
    ],
    relatedLinks: [
      { label: "YBGK Legal Aid Panel Lawyers Directory", href: "/lawyers/services/legal-aid" },
      { label: "Find Peguam Syarie (Syariah Lawyers)", href: "/lawyers/services/syariah-lawyers" },
      { label: "Divorce Procedure & Costs in Malaysia", href: "/guides/divorce-procedure-malaysia" },
    ],
  },
];

export function getGuideBySlug(slug: string): LegalGuide | undefined {
  return LEGAL_GUIDES.find((g) => g.slug === slug);
}
