/**
 * Concise, neutral, accurate Malaysian legal overviews, relevant statutes, and
 * 3–4 practical FAQs for all 55 user-facing practice areas (20 Level 1 + 35 Level 2).
 *
 * Serves as the companion/fallback to `practice_areas.seo_content` in Postgres.
 * Neutral legal information only — not legal advice, no fabricated fees or win/loss claims.
 */

export interface PracticeAreaFaq {
  question: string;
  answer: string;
}

export interface PracticeAreaRelatedLink {
  href: string;
  label: string;
}

export interface PracticeAreaGuide {
  slug: string;
  overview: readonly string[];
  statutes: readonly string[];
  faqs: readonly PracticeAreaFaq[];
  relatedLinks?: readonly PracticeAreaRelatedLink[];
}

export const PRACTICE_AREA_GUIDES: Readonly<Record<string, PracticeAreaGuide>> = {
  // ── 1. Criminal Law & Subspecialties ──────────────────────────────────────
  "criminal-law": {
    slug: "criminal-law",
    overview: [
      "Criminal law in Malaysia covers offences prosecuted by the Public Prosecutor (Attorney General's Chambers) before the Magistrates' Courts, Sessions Courts, and High Courts, with appeals to the Court of Appeal and Federal Court.",
      "Criminal defence lawyers advise suspects during police investigations and remand hearings, apply for bail, submit representations to the Attorney General's Chambers, and conduct trials and mitigation.",
    ],
    statutes: [
      "Penal Code (Act 574)",
      "Criminal Procedure Code (Act 593)",
      "Evidence Act 1950 (Act 56)",
    ],
    faqs: [
      {
        question: "Do I have the right to a lawyer after an arrest in Malaysia?",
        answer:
          "Yes. Under Article 5(3) of the Federal Constitution and Section 28A of the Criminal Procedure Code, an arrested person has the right to be informed of the grounds of arrest and to consult a legal practitioner of their choice.",
      },
      {
        question: "Which court hears a criminal charge in Malaysia?",
        answer:
          "Less serious offences are heard in the Magistrates' Court, mid-tier offences in the Sessions Court, and capital or major offences in the High Court, depending on the maximum penalty prescribed by statute.",
      },
      {
        question: "What if I cannot afford a private criminal defence lawyer?",
        answer:
          "Eligible Malaysian citizens arrested or charged with criminal offences may apply for representation through Yayasan Bantuan Guaman Kebangsaan (YBGK) at remand, bail, and trial stages.",
      },
    ],
    relatedLinks: [
      { href: "/lawyers/services/legal-aid", label: "YBGK Legal Aid Lawyers" },
    ],
  },
  "white-collar-crime": {
    slug: "white-collar-crime",
    overview: [
      "White-collar crime practice covers non-violent financial and regulatory offences investigated by agencies such as the Malaysian Anti-Corruption Commission (MACC), Police Commercial Crime Investigation Department (CCID), Bank Negara Malaysia, and the Securities Commission.",
      "Defence counsel represent directors, officers, and corporations during statement recordings, asset freezing or forfeiture applications, compounding negotiations, and complex documentary trials.",
    ],
    statutes: [
      "Penal Code (Act 574) — ss. 405–424 (CBT & Cheating)",
      "Malaysian Anti-Corruption Commission Act 2009 (Act 694)",
      "Anti-Money Laundering, Anti-Terrorism Financing and Proceeds of Unlawful Activities Act 2001 (AMLATFPUAA)",
      "Capital Markets and Services Act 2007",
    ],
    faqs: [
      {
        question: "What offences are commonly classified as white-collar crime in Malaysia?",
        answer:
          "Common charges include cheating under Section 420 and criminal breach of trust under Section 409 of the Penal Code, bribery under the MACC Act 2009, money laundering under AMLATFPUAA, and securities offences.",
      },
      {
        question: "Should I consult a lawyer before giving a statement to MACC or CCID?",
        answer:
          "Yes. Obtaining advice before attending an agency interview helps you understand your statutory obligations, document production notices, and rights regarding self-incrimination.",
      },
      {
        question: "Can authorities freeze bank accounts before a criminal charge is filed?",
        answer:
          "Yes. Under AMLATFPUAA, enforcement agencies can issue freezing orders on suspected accounts during investigations, subject to statutory time limits and applications to vary or set aside the order.",
      },
    ],
  },
  "drug-offenses": {
    slug: "drug-offenses",
    overview: [
      "Malaysian narcotics law imposes strict penalties for possession, consumption, and trafficking of dangerous drugs, with mandatory presumptions tied to statutory weight thresholds.",
      "Criminal defence lawyers scrutinise arrest procedures, chemist reports, chain of custody of exhibits, and statutory presumptions, and represent accused persons in bail applications, trials, and appeals.",
    ],
    statutes: [
      "Dangerous Drugs Act 1952 (Act 234)",
      "Dangerous Drugs (Special Preventive Measures) Act 1985",
      "Poisons Act 1952",
      "Criminal Procedure Code (Act 593)",
    ],
    faqs: [
      {
        question: "What is the difference between drug possession and drug trafficking in Malaysia?",
        answer:
          "Possession (e.g. Sections 6, 12, and 39A of the Dangerous Drugs Act 1952) carries lower penalties than trafficking under Section 39B, which is triggered by statutory weight presumptions or direct evidence of trafficking.",
      },
      {
        question: "Is the death penalty still mandatory for Section 39B offences?",
        answer:
          "Following the Abolition of Mandatory Death Penalty Act 2023, courts have judicial discretion to impose either the death penalty or imprisonment of 30 to 40 years with whipping for Section 39B convictions.",
      },
      {
        question: "Why is the Chemist Department report important in drug cases?",
        answer:
          "The Jabatan Kimia report establishes the exact chemical identity and net weight of the seized substance, which determines the applicable section of the Dangerous Drugs Act and whether a charge is bailable.",
      },
    ],
  },
  "violent-crimes": {
    slug: "violent-crimes",
    overview: [
      "Violent crime defence covers serious offences against the person and property, including murder, culpable homicide, voluntarily causing hurt or grievous hurt, robbery, extortion, and firearms offences.",
      "Representation involves bail hearings where permitted, challenging identification or forensic evidence, evaluating defences such as private defence or provocation, and conducting trials in the Sessions and High Courts.",
    ],
    statutes: [
      "Penal Code (Act 574) — Chapters XVI & XVII",
      "Criminal Procedure Code (Act 593)",
      "Firearms (Increased Penalties) Act 1971",
      "Corrosive and Explosive Substances and Offensive Weapons Act 1958",
    ],
    faqs: [
      {
        question: "Are all violent crime charges non-bailable in Malaysia?",
        answer:
          "No. Bail eligibility depends on the specific Penal Code section. Non-bailable offences (such as Section 302 murder) generally bar bail except in narrow statutory exceptions, while other offences allow judicial discretion on bail.",
      },
      {
        question: "What is the difference between murder and culpable homicide?",
        answer:
          "Both involve causing death, but murder under Section 300 of the Penal Code requires specific degrees of intention or knowledge, whereas culpable homicide not amounting to murder under Section 304 applies where statutory exceptions or lower mens rea apply.",
      },
      {
        question: "Can an accused person appeal a Sessions or High Court conviction?",
        answer:
          "Yes. Notices of appeal must generally be filed within 14 days of the decision under the Criminal Procedure Code, with appeals moving from Sessions Court to the High Court, or from High Court to the Court of Appeal.",
      },
    ],
  },

  // ── 2. Family Law & Subspecialties ────────────────────────────────────────
  "family-law": {
    slug: "family-law",
    overview: [
      "Malaysia operates a dual family law system: non-Muslim family matters are governed by civil statutes in the High Court (Family Division), while Muslim family matters fall under state Syariah enactments in the Syariah Courts.",
      "Family lawyers handle divorce petitions, child custody and guardianship, spousal and child maintenance, division of matrimonial assets, adoption, and domestic violence protection orders.",
    ],
    statutes: [
      "Law Reform (Marriage and Divorce) Act 1976 (Act 164)",
      "Guardianship of Infants Act 1961 (Act 351)",
      "Domestic Violence Act 1994 (Act 521)",
      "State Islamic Family Law Enactments",
    ],
    faqs: [
      {
        question: "Which court handles family law matters in Malaysia?",
        answer:
          "Non-Muslim marriages and related custody or asset disputes are heard in the civil High Court, whereas Muslim marriages, divorce (talaq, fasakh, taklik), hadhanah, and harta sepencarian are heard in the state Syariah Court.",
      },
      {
        question: "Can a civil lawyer represent me in the Syariah Court?",
        answer:
          "Only a lawyer separately admitted as a Peguam Syarie in the relevant state may appear in that state's Syariah Court. Many lawyers hold dual admission, while others practise exclusively in civil or Syariah courts.",
      },
      {
        question: "What protection is available in cases of domestic violence?",
        answer:
          "Under the Domestic Violence Act 1994, survivors can apply for an Emergency Protection Order (EPO) via the Social Welfare Department, an Interim Protection Order (IPO) during police investigations, or a Protection Order (PO) from the court.",
      },
    ],
    relatedLinks: [
      { href: "/lawyers/services/syariah-lawyers", label: "Peguam Syarie Directory" },
      { href: "/lawyers/services/mediators", label: "Accredited Mediators" },
    ],
  },
  "divorce-separation": {
    slug: "divorce-separation",
    overview: [
      "For non-Muslims in Malaysia, civil divorce is governed by the Law Reform (Marriage and Divorce) Act 1976 and proceeds either as a Joint Petition (mutual consent) or a Single Petition (unilateral filing after statutory marriage tribunal reconciliation).",
      "Divorce lawyers draft petitions and settlement terms covering child custody, visitation, maintenance, and matrimonial property division, and represent spouses in contested High Court proceedings.",
    ],
    statutes: [
      "Law Reform (Marriage and Divorce) Act 1976 (Act 164) — ss. 50–54, 76, 77",
      "Divorce and Matrimonial Proceedings Rules 1980",
    ],
    faqs: [
      {
        question: "What is the minimum marriage duration before filing a civil divorce?",
        answer:
          "Under Section 50 of the Law Reform (Marriage and Divorce) Act 1976, a divorce petition generally cannot be filed within the first two years of marriage unless the court grants leave on grounds of exceptional circumstances or hardship.",
      },
      {
        question: "How does a Joint Petition differ from a Single Petition?",
        answer:
          "In a Joint Petition (Section 52), both spouses agree to the divorce and all terms regarding children, maintenance, and assets. A Single Petition (Section 53) requires proof of irretrievable breakdown and usually prior referral to a JPN Marriage Tribunal.",
      },
      {
        question: "When does a civil divorce become legally final?",
        answer:
          "After the High Court grants a Decree Nisi, a standard waiting period of three months applies before applying for the Decree Nisi to be made Absolute (unless the court abridges the period).",
      },
    ],
  },
  "child-custody": {
    slug: "child-custody",
    overview: [
      "Child custody disputes in Malaysia address guardianship (major long-term decisions), custody (day-to-day care and control), and access (visitation rights for the non-custodial parent), as well as child maintenance.",
      "Under Malaysian law, the paramount consideration of the court in any custody application is the welfare of the child, weighed alongside the child's wishes where old enough to express an independent opinion.",
    ],
    statutes: [
      "Law Reform (Marriage and Divorce) Act 1976 — Part VIII (ss. 87–101)",
      "Guardianship of Infants Act 1961 (Act 351)",
      "Child Act 2001 (Act 611)",
    ],
    faqs: [
      {
        question: "Is there a presumption regarding young children in civil custody cases?",
        answer:
          "Section 88(3) of the Law Reform (Marriage and Divorce) Act 1976 contains a rebuttable presumption that it is for the good of a child below seven years old to be with the mother, though the court weighs the overall welfare of the child.",
      },
      {
        question: "Can parents share joint guardianship and custody in Malaysia?",
        answer:
          "Yes. Under the Guardianship of Infants Act 1961, both parents of a non-Muslim child have equal guardianship rights, and courts frequently order joint guardianship with care and control to one parent and structured access to the other.",
      },
      {
        question: "Can a custody or maintenance order be varied later?",
        answer:
          "Yes. Either parent may apply to the High Court to vary custody, access, or maintenance orders if there has been a material change in circumstances or the child's needs.",
      },
    ],
  },
  adoption: {
    slug: "adoption",
    overview: [
      "Malaysia provides two primary statutory pathways for legal adoption: judicial adoption through the High Court or Sessions Court under the Adoption Act 1952 (for non-Muslims), and administrative registration through the National Registration Department (JPN) under the Registration of Adoptions Act 1952.",
      "Adoption lawyers assist prospective adoptive parents with statutory eligibility checks, consents, Social Welfare Department (JKM) home assessments, court petitions, and updating birth certificates.",
    ],
    statutes: [
      "Adoption Act 1952 (Act 257) — Peninsular Malaysia (non-Muslims)",
      "Registration of Adoptions Act 1952 (Act 253)",
      "Adoption Ordinance 1960 (Sabah) & Adoption Ordinance (Sarawak Cap. 91)",
    ],
    faqs: [
      {
        question: "What is the difference between the Adoption Act 1952 and Registration of Adoptions Act 1952?",
        answer:
          "A court order under the Adoption Act 1952 (non-Muslims in Peninsular Malaysia) permanently transfers all parental and inheritance rights. Registration under the Registration of Adoptions Act 1952 (available to Muslims and non-Muslims after two years of de facto care) formalises custody without severing biological lineage.",
      },
      {
        question: "What age requirements apply to adoptive parents?",
        answer:
          "Under the Adoption Act 1952, an applicant must generally be at least 25 years old and at least 21 years older than the child, with statutory exceptions for close relatives or a spouse adopting a stepchild.",
      },
      {
        question: "Are adoption laws the same in Sabah and Sarawak?",
        answer:
          "No. Sabah and Sarawak each have their own Adoption Ordinances with distinct procedures and registries; engage a lawyer admitted in the relevant state.",
      },
    ],
  },
  "syariah-family-law": {
    slug: "syariah-family-law",
    overview: [
      "Syariah family law governs marriage, divorce (talaq, taklik, fasakh, khuluk), child custody (hadhanah), spousal and child maintenance (nafkah), mutaah, iddah, and division of jointly acquired property (harta sepencarian) for Muslims in Malaysia.",
      "Because Islamic law is a state matter under the Federal Constitution, proceedings are filed in the relevant state Syariah Subordinate Court or Syariah High Court by a Peguam Syarie admitted in that state.",
    ],
    statutes: [
      "Islamic Family Law (Federal Territories) Act 1984 (Act 303)",
      "Islamic Family Law (State of Selangor) Enactment 2003 (and corresponding State Enactments)",
      "Syariah Court Civil Procedure Enactments",
    ],
    faqs: [
      {
        question: "Does a Peguam Syarie need admission in my specific state?",
        answer:
          "Yes. Admission as a Peguam Syarie is granted separately by each state's Islamic Religious Council or Syariah judiciary, so confirm that your lawyer holds a valid practising certificate for the state where your case will be heard.",
      },
      {
        question: "What is harta sepencarian?",
        answer:
          "Harta sepencarian refers to property jointly acquired by husband and wife during the subsistence of a Muslim marriage through direct or indirect contributions, which may be divided by the Syariah Court upon divorce or death.",
      },
      {
        question: "What happens if a spouse refuses to pronounce talaq?",
        answer:
          "A wife may apply to the Syariah Court for dissolution of marriage through taklik (breach of marriage conditions), fasakh (statutory grounds such as failure to maintain or cruelty), or khuluk (redemption), or request hakam arbitration.",
      },
    ],
    relatedLinks: [
      { href: "/lawyers/services/syariah-lawyers", label: "Browse Peguam Syarie" },
    ],
  },

  // ── 3. Corporate & Commercial & Subspecialties ────────────────────────────
  "corporate-commercial": {
    slug: "corporate-commercial",
    overview: [
      "Corporate and commercial law in Malaysia covers business formation, shareholders' agreements, joint ventures, commercial contracts, regulatory licensing, capital raising, and mergers and acquisitions.",
      "Corporate lawyers advise startups, SMEs, and listed companies on compliance with the Companies Commission of Malaysia (SSM), Bursa Malaysia, and sector regulators.",
    ],
    statutes: [
      "Companies Act 2016 (Act 777)",
      "Contracts Act 1950 (Act 136)",
      "Limited Liability Partnerships Act 2012 (Act 743)",
      "Sale of Goods Act 1957",
    ],
    faqs: [
      {
        question: "Do I need a lawyer to incorporate a Sdn Bhd in Malaysia?",
        answer:
          "Company incorporation itself is typically filed with SSM through a licensed company secretary, while a corporate lawyer is engaged to draft tailored shareholders' agreements, constitutions, investment terms, and commercial contracts.",
      },
      {
        question: "Why is a shareholders' agreement important alongside a company constitution?",
        answer:
          "A shareholders' agreement privately governs reserved matters, share transfers, drag-along/tag-along rights, deadlock resolution, and founder vesting without being placed on the public SSM register.",
      },
      {
        question: "Can foreign investors own 100% of a Malaysian Sdn Bhd?",
        answer:
          "In many sectors yes, subject to specific equity guidelines or licensing conditions imposed by sector regulators such as MITI, KPDN (WRT licence), Bank Negara Malaysia, or the Construction Industry Development Board (CIDB).",
      },
    ],
  },
  "mergers-acquisitions": {
    slug: "mergers-acquisitions",
    overview: [
      "Mergers and acquisitions (M&A) lawyers structure and execute share acquisitions, business and asset transfers, joint ventures, management buyouts, and corporate restructurings across private and public Malaysian companies.",
      "Work spans legal due diligence, Share Sale Agreements (SSAs), disclosure letters, regulatory clearances, stamp duty adjudication, and post-completion integration.",
    ],
    statutes: [
      "Companies Act 2016 (Act 777)",
      "Capital Markets and Services Act 2007 & Malaysian Code on Take-Overs and Mergers",
      "Stamp Act 1949 (Act 378)",
      "Competition Act 2010 (Act 712)",
    ],
    faqs: [
      {
        question: "What is the difference between a share sale and an asset sale in Malaysia?",
        answer:
          "In a share sale, the buyer acquires shares in the existing company along with all its contracts and liabilities. In an asset sale, the buyer cherry-picks specific assets and contracts, though individual transfers and consents are required.",
      },
      {
        question: "What does legal due diligence review in an M&A deal?",
        answer:
          "Due diligence examines corporate records, material contracts, property titles, IP ownership, employment obligations, licences, tax compliance, financing encumbrances, and pending litigation.",
      },
      {
        question: "Is stamp duty payable on a transfer of shares in a Malaysian company?",
        answer:
          "Yes. Transfers of shares in a Malaysian company are generally subject to ad valorem stamp duty under the Stamp Act 1949 based on consideration or net asset value, subject to available statutory reliefs for qualifying group reconstructions.",
      },
    ],
  },
  "contract-law": {
    slug: "contract-law",
    overview: [
      "Malaysian contract law is codified primarily in the Contracts Act 1950, supplemented by common law principles on interpretation, implied terms, misrepresentation, and equitable remedies.",
      "Contract lawyers draft, negotiate, and review supply, distribution, franchising, service, agency, and licensing agreements, and advise on breach, termination, liquidated damages, and specific performance.",
    ],
    statutes: [
      "Contracts Act 1950 (Act 136)",
      "Specific Relief Act 1950 (Act 137)",
      "Limitation Act 1953 (Act 254)",
    ],
    faqs: [
      {
        question: "Are non-compete clauses enforceable in Malaysia?",
        answer:
          "Under Section 28 of the Contracts Act 1950, agreements in restraint of trade after termination are generally void, subject to narrow statutory exceptions such as the sale of business goodwill or partner agreements.",
      },
      {
        question: "What is the time limit to sue for breach of contract in Peninsular Malaysia?",
        answer:
          "Under Section 6(1)(a) of the Limitation Act 1953, an action founded on a contract in Peninsular Malaysia must generally be commenced within six years from the date the cause of action accrued.",
      },
      {
        question: "Does an unstamped contract become invalid in Malaysia?",
        answer:
          "An unstamped contract is generally still valid between the parties, but under Section 52 of the Stamp Act 1949 it is inadmissible in evidence in civil court unless stamped with any applicable late penalty.",
      },
    ],
  },
  "corporate-governance": {
    slug: "corporate-governance",
    overview: [
      "Corporate governance lawyers advise boards of directors, audit committees, and shareholders on fiduciary duties, statutory compliance, anti-bribery controls, shareholder disputes, and regulatory investigations.",
      "Practice includes Section 17A MACC Act adequate procedures frameworks, Bursa Malaysia Listing Requirements compliance, minority oppression remedies, and derivative actions.",
    ],
    statutes: [
      "Companies Act 2016 (Act 777) — ss. 213–228, 346",
      "Malaysian Anti-Corruption Commission Act 2009 — s. 17A (Corporate Liability)",
      "Bursa Malaysia Main & ACE Market Listing Requirements",
      "Malaysian Code on Corporate Governance (MCCG)",
    ],
    faqs: [
      {
        question: "What statutory duties do company directors owe under the Companies Act 2016?",
        answer:
          "Directors must exercise their powers for a proper purpose and in good faith in the best interest of the company, with reasonable care, skill, and diligence, and avoid conflicts of interest or improper use of company property.",
      },
      {
        question: "What is Section 17A corporate liability under the MACC Act?",
        answer:
          "Section 17A makes a commercial organisation strictly liable if an associated person commits bribery to obtain or retain business for the organisation, unless the organisation proves it had 'adequate procedures' in place.",
      },
      {
        question: "What remedies exist for minority shareholders facing unfair treatment?",
        answer:
          "Under Section 346 of the Companies Act 2016, a shareholder may petition the High Court for relief against oppressive conduct, including orders for a share buyout, regulation of company affairs, or winding up.",
      },
    ],
  },

  // ── 4. Property & Real Estate & Subspecialties ────────────────────────────
  "property-real-estate": {
    slug: "property-real-estate",
    overview: [
      "Property and real estate law in Malaysia covers residential and commercial conveyancing, strata management, housing development disputes, land acquisition, commercial leasing, and title disputes.",
      "Peninsular Malaysia operates under the Torrens system in the National Land Code, while Sabah and Sarawak are governed by the Sabah Land Ordinance and Sarawak Land Code respectively.",
    ],
    statutes: [
      "National Land Code (Act 828)",
      "Housing Development (Control and Licensing) Act 1966 (HDA)",
      "Strata Management Act 2013 (Act 757) & Strata Titles Act 1985",
      "Stamp Act 1949 & Real Property Gains Tax Act 1976",
    ],
    faqs: [
      {
        question: "How are legal fees regulated for property purchases in Malaysia?",
        answer:
          "In Peninsular Malaysia, conveyancing legal fees for Sale and Purchase Agreements and financing documents are regulated by the Solicitors' Remuneration Order 2023 (SRO 2023) on a tiered scale.",
      },
      {
        question: "What is the difference between a freehold and leasehold property?",
        answer:
          "Freehold land is held in perpetuity, while leasehold land is granted by the State Authority for a fixed term (commonly 99 years) and usually requires State Authority consent to transfer or charge.",
      },
      {
        question: "Where are developer late-delivery (LAD) claims filed?",
        answer:
          "Homebuyers claiming liquidated ascertained damages under statutory HDA agreements may file with the Tribunal for Homebuyer Claims (for claims up to RM50,000 within 12 months) or pursue civil court proceedings.",
      },
    ],
    relatedLinks: [
      { href: "/tools/stamp-duty-calculator", label: "Stamp Duty & MOT Calculator" },
      { href: "/tools/legal-fees-calculator", label: "SRO 2023 Legal Fees Calculator" },
      { href: "/firms/bank-panel", label: "Bank Panel Law Firms" },
    ],
  },
  conveyancing: {
    slug: "conveyancing",
    overview: [
      "Conveyancing lawyers manage the legal transfer of real property from seller to buyer, including land and bankruptcy searches, Sale and Purchase Agreements (SPAs), loan documentation for bank panels, Memorandum of Transfer (Form 14A), and stamp duty adjudication.",
      "They also handle Perfection of Transfer and Perfection of Charge once individual or strata titles are issued, as well as Real Property Gains Tax (RPGT) filings with LHDN.",
    ],
    statutes: [
      "National Land Code (Act 828)",
      "Solicitors' Remuneration Order 2023 (SRO 2023)",
      "Stamp Act 1949 (Act 378)",
      "Real Property Gains Tax Act 1976 (Act 169)",
    ],
    faqs: [
      {
        question: "Can the buyer and seller share the same conveyancing lawyer in Malaysia?",
        answer:
          "No. Under the Solicitors' Remuneration Order and Malaysian Bar rules, a solicitor cannot represent both vendor and purchaser in the same sale and purchase transaction due to conflict of interest.",
      },
      {
        question: "Does my loan lawyer need to be on my bank's panel?",
        answer:
          "Yes. To prepare the Facility Agreement and Charge for a mortgage or LPPSA financing, the law firm must normally be on the lending bank's approved panel of solicitors.",
      },
      {
        question: "How long does a sub-sale property conveyancing transaction typically take?",
        answer:
          "Freehold sub-sale transactions commonly follow a three-month completion period plus one-month extension under standard SPA terms, while leasehold properties requiring state consent take longer to obtain consent first.",
      },
    ],
    relatedLinks: [
      { href: "/firms/bank-panel", label: "Browse Bank Panel Firms" },
      { href: "/tools/stamp-duty-calculator", label: "Stamp Duty & MOT Calculator" },
      { href: "/tools/legal-fees-calculator", label: "SRO 2023 Legal Fees Calculator" },
    ],
  },
  "land-disputes": {
    slug: "land-disputes",
    overview: [
      "Land dispute lawyers represent landowners, developers, and purchasers in litigation involving fraudulent land transfers, caveats, boundary encroachments, compulsory land acquisition compensation, and specific performance of land contracts.",
      "Because Malaysia applies the Torrens principle of indefeasibility of title under Section 340 of the National Land Code, prompt action—such as lodging a private caveat or seeking an injunction—is often critical.",
    ],
    statutes: [
      "National Land Code (Act 828) — ss. 322–329 (Caveats), s. 340 (Indefeasibility)",
      "Land Acquisition Act 1960 (Act 486)",
      "Specific Relief Act 1950 (Act 137)",
    ],
    faqs: [
      {
        question: "What is a private caveat and who can lodge one?",
        answer:
          "A private caveat is a formal notice registered on a land title that temporarily prevents dealings with the land. Only a person with a legally recognised caveatable interest (such as a purchaser under an SPA) may lodge one.",
      },
      {
        question: "Can a registered land title be challenged if fraud occurred?",
        answer:
          "Yes. Under Section 340(2) of the National Land Code, a registered title or interest can be set aside if obtained through fraud, misrepresentation, forgery, or an insufficient or void instrument, subject to protections for subsequent bona fide purchasers for value.",
      },
      {
        question: "Can landowners challenge compulsory land acquisition awards?",
        answer:
          "Yes. Under the Land Acquisition Act 1960, an interested person dissatisfied with the Land Administrator's compensation award may file Form N within the statutory deadline to refer the objection to the High Court.",
      },
    ],
  },
  "tenancy-law": {
    slug: "tenancy-law",
    overview: [
      "Malaysia currently has no single comprehensive Residential Tenancy Act; residential and commercial leases are governed primarily by the tenancy agreement itself, the Contracts Act 1950, the Specific Relief Act 1950, and the Distress Act 1951.",
      "Tenancy lawyers draft commercial and residential tenancy agreements, handle LHDN stamping, resolve deposit and maintenance disputes, and conduct eviction or distress proceedings in court.",
    ],
    statutes: [
      "Contracts Act 1950 (Act 136)",
      "Specific Relief Act 1950 — s. 7(2) (Court order required for eviction)",
      "Distress Act 1951 (Act 255)",
      "Stamp Act 1949 — First Schedule Item 49(a)",
    ],
    faqs: [
      {
        question: "Can a landlord evict a defaulting tenant without a court order in Malaysia?",
        answer:
          "No. Under Section 7(2) of the Specific Relief Act 1950, a landlord cannot lawfully force out a tenant or change locks without obtaining a court order for vacant possession.",
      },
      {
        question: "Must a tenancy agreement be stamped with LHDN?",
        answer:
          "Yes. Stamping a tenancy agreement via LHDN STAMPS makes it admissible as evidence in court if a dispute arises over rent, deposits, or possession.",
      },
      {
        question: "What is a writ of distress?",
        answer:
          "Under the Distress Act 1951, a landlord owed rent arrears (up to 12 completed months) may apply to court for a writ of distress authorising the court bailiff to seize and sell movable property on the premises to recover unpaid rent.",
      },
    ],
    relatedLinks: [
      { href: "/tools/tenancy-stamp-duty-calculator", label: "Tenancy Stamp Duty Calculator" },
    ],
  },

  // ── 5. Intellectual Property & Subspecialties ─────────────────────────────
  "intellectual-property": {
    slug: "intellectual-property",
    overview: [
      "Intellectual property (IP) law in Malaysia protects brands, inventions, creative works, industrial designs, and confidential business information through registration with the Intellectual Property Corporation of Malaysia (MyIPO) and civil or administrative enforcement.",
      "IP lawyers advise on portfolio strategy, licensing and franchising, technology transfers, anti-counterfeiting, and IP infringement litigation in the Kuala Lumpur High Court (IP Division).",
    ],
    statutes: [
      "Trademarks Act 2019 (Act 815)",
      "Patents Act 1983 (Act 291)",
      "Copyright Act 1987 (Act 332)",
      "Industrial Designs Act 1996 (Act 552)",
    ],
    faqs: [
      {
        question: "Which body administers IP registrations in Malaysia?",
        answer:
          "The Intellectual Property Corporation of Malaysia (MyIPO) administers trademark, patent, industrial design, geographical indication, and voluntary copyright notification filings.",
      },
      {
        question: "Does registering a company name with SSM protect my trademark?",
        answer:
          "No. Registering a business or company name with SSM does not confer trademark ownership; brand protection requires a separate trademark registration with MyIPO.",
      },
      {
        question: "Where are IP infringement lawsuits heard in Malaysia?",
        answer:
          "Civil IP infringement, passing off, and invalidation actions are heard in the High Court, including the specialised Intellectual Property High Court in Kuala Lumpur.",
      },
    ],
  },
  trademarks: {
    slug: "trademarks",
    overview: [
      "Trademark lawyers and registered trademark agents assist businesses with clearance searches, MyIPO applications across Nice classification classes, office action responses, opposition proceedings, and international Madrid Protocol filings.",
      "They also enforce registered marks against counterfeiting and passing off, draft brand licensing agreements, and manage trademark renewals every 10 years.",
    ],
    statutes: [
      "Trademarks Act 2019 (Act 815)",
      "Trademarks Regulations 2019",
      "Trade Descriptions Act 2011 (Act 730)",
    ],
    faqs: [
      {
        question: "How long does trademark registration last in Malaysia?",
        answer:
          "A registered trademark in Malaysia is protected for 10 years from the filing date and may be renewed indefinitely for successive 10-year periods.",
      },
      {
        question: "Can I use a brand name while my MyIPO application is pending?",
        answer:
          "You may use the mark and display the ™ symbol after conducting clearance checks, but you may only use the ® symbol once the trademark is formally registered.",
      },
      {
        question: "Can Malaysian businesses protect trademarks overseas through one filing?",
        answer:
          "Yes. Malaysia acceded to the Madrid Protocol in 2019, enabling applicants with a Malaysian base application or registration to designate multiple member countries via WIPO.",
      },
    ],
  },
  patents: {
    slug: "patents",
    overview: [
      "Patent practice covers patentability searches, drafting technical specifications, prosecuting Malaysian and PCT international patent applications before MyIPO, utility innovations, freedom-to-operate opinions, and patent infringement or invalidation litigation.",
      "Filing and prosecution before MyIPO is carried out by registered Malaysian patent agents, often working alongside IP litigators for enforcement and commercial licensing.",
    ],
    statutes: [
      "Patents Act 1983 (Act 291)",
      "Patents Regulations 1986",
      "Patents (Amendment) Act 2022",
    ],
    faqs: [
      {
        question: "What criteria must an invention meet to be patented in Malaysia?",
        answer:
          "An invention must be new (worldwide novelty), involve an inventive step, and be industrially applicable, and must not fall within statutory exclusions under Section 13 of the Patents Act 1983.",
      },
      {
        question: "How long does patent protection last in Malaysia?",
        answer:
          "A granted patent lasts for 20 years from the filing date, subject to payment of annual renewal fees. A utility innovation lasts for 10 years initially and may be extended up to 20 years.",
      },
      {
        question: "Will public disclosure before filing ruin my patent rights?",
        answer:
          "Public disclosure before filing can destroy novelty, though Malaysia provides a limited 12-month grace period for disclosures made by or derived from the applicant. Consulting a patent lawyer before launching is strongly advisable.",
      },
    ],
  },
  copyright: {
    slug: "copyright",
    overview: [
      "Copyright in Malaysia arises automatically upon creation and fixation of original literary, musical, artistic works, films, sound recordings, and broadcasts—without mandatory registration.",
      "Copyright lawyers advise creators, media companies, and software businesses on ownership, assignment and licensing agreements, MyIPO voluntary notification, takedown notices, and infringement claims.",
    ],
    statutes: [
      "Copyright Act 1987 (Act 332)",
      "Copyright (Voluntary Notification) Regulations 2012",
      "Copyright (Amendment) Act 2022",
    ],
    faqs: [
      {
        question: "Do I need to register copyright in Malaysia to own it?",
        answer:
          "No. Copyright exists automatically once an eligible original work is reduced to material form, though MyIPO's Voluntary Notification system provides useful prima facie evidence of date and ownership.",
      },
      {
        question: "Who owns copyright in work created by an employee or freelancer?",
        answer:
          "Under Section 26(2) of the Copyright Act 1987, copyright in works created in the course of employment or under a commission generally vests in the employer or commissioning party unless agreed otherwise in writing.",
      },
      {
        question: "How long does copyright protection last in Malaysia?",
        answer:
          "For literary, musical, and artistic works, copyright generally lasts for the author's lifetime plus 50 years. For films, sound recordings, and published editions, protection runs for 50 years from publication.",
      },
    ],
  },

  // ── 6. Employment Law & Subspecialties ────────────────────────────────────
  "employment-law": {
    slug: "employment-law",
    overview: [
      "Employment and industrial relations law in Malaysia regulates workplace rights, statutory leave and overtime, termination procedures, retrenchment, trade unions, and unfair dismissal claims.",
      "Employment lawyers advise both employers and employees on contracts, handbooks, domestic inquiries, Labour Department (JTK) claims, and Industrial Court representation.",
    ],
    statutes: [
      "Employment Act 1955 (Act 265) — Peninsular Malaysia & Labuan",
      "Industrial Relations Act 1967 (Act 177)",
      "Sabah Labour Ordinance & Sarawak Labour Ordinance",
      "Employment (Termination and Lay-Off Benefits) Regulations 1980",
    ],
    faqs: [
      {
        question: "Who is covered by the Employment Act 1955 after the 2022 amendments?",
        answer:
          "Since 1 January 2023, the Employment Act 1955 applies to all employees in Peninsular Malaysia and Labuan regardless of salary, although overtime and statutory termination benefit provisions remain subject to the RM4,000 monthly wage threshold (with manual-work exceptions).",
      },
      {
        question: "What is the deadline to file an unfair dismissal representation?",
        answer:
          "Under Section 20(1A) of the Industrial Relations Act 1967, a dismissed employee must file a written representation with the Director General of Industrial Relations (JPPM) within 60 days of dismissal.",
      },
      {
        question: "Do Sabah and Sarawak use the Employment Act 1955?",
        answer:
          "No. Employment standards in Sabah and Sarawak are governed by the Sabah Labour Ordinance and Sarawak Labour Ordinance respectively, while the Industrial Relations Act 1967 applies nationwide.",
      },
    ],
    relatedLinks: [
      { href: "/tools/employment-act-calculator", label: "Employment Act 1955 Calculator" },
    ],
  },
  "wrongful-termination": {
    slug: "wrongful-termination",
    overview: [
      "Malaysian industrial law requires employers to show 'just cause or excuse' before terminating an employee—even where contractual notice is paid—making Malaysian dismissal protection significantly stronger than at-will jurisdictions.",
      "Lawyers represent employees and employers in JPPM conciliation, Industrial Court unfair dismissal hearings, constructive dismissal claims, retrenchment challenges, and High Court judicial review.",
    ],
    statutes: [
      "Industrial Relations Act 1967 (Act 177) — s. 20",
      "Employment Act 1955 (Act 265)",
      "Code of Conduct for Industrial Harmony",
    ],
    faqs: [
      {
        question: "Can an employer terminate a Malaysian employee simply by giving notice?",
        answer:
          "Giving notice complies with the contract, but under Section 20 of the Industrial Relations Act 1967 an employee can still challenge the termination as dismissal without just cause or excuse.",
      },
      {
        question: "What remedies can the Industrial Court award for unfair dismissal?",
        answer:
          "The Industrial Court may order reinstatement or compensation in lieu of reinstatement (commonly one month's salary per year of service) plus backwages capped at 24 months (12 months for probationers), subject to scaling.",
      },
      {
        question: "What is constructive dismissal?",
        answer:
          "Constructive dismissal occurs when an employer commits a fundamental breach of the employment contract (such as unilateral pay cuts or demotion) that entitles the employee to resign and claim they were forced out.",
      },
    ],
    relatedLinks: [
      { href: "/tools/employment-act-calculator", label: "Notice & Termination Benefits Calculator" },
    ],
  },
  "workplace-disputes": {
    slug: "workplace-disputes",
    overview: [
      "Workplace dispute lawyers handle disciplinary investigations, domestic inquiries, sexual harassment complaints, unpaid wage claims, workplace discrimination allegations, and whistleblower disputes.",
      "They advise employers on compliant internal investigations and represent employees before the Department of Labour (JTK), the Anti-Sexual Harassment Tribunal, or the civil courts.",
    ],
    statutes: [
      "Employment Act 1955 (Act 265) — Part XVA (Sexual Harassment), s. 69 (Labour Court)",
      "Anti-Sexual Harassment Act 2022 (Act 840)",
      "Industrial Relations Act 1967 (Act 177)",
      "Occupational Safety and Health Act 1994",
    ],
    faqs: [
      {
        question: "Where do I claim unpaid salary or overtime in Malaysia?",
        answer:
          "Employees in Peninsular Malaysia may file a complaint with the Department of Labour (Jabatan Tenaga Kerja / JTK) under Section 69 of the Employment Act 1955, or pursue a civil debt claim.",
      },
      {
        question: "What are an employer's duties regarding workplace sexual harassment?",
        answer:
          "Under the Employment Act 1955, employers must exhibit a notice raising awareness of sexual harassment and promptly inquire into complaints; victims may also lodge complaints with the Tribunal for Anti-Sexual Harassment.",
      },
      {
        question: "Is a domestic inquiry legally required before dismissing an employee for misconduct?",
        answer:
          "Section 14 of the Employment Act 1955 requires 'due inquiry' before dismissal for misconduct. While a defective inquiry can sometimes be cured during Industrial Court hearings, holding a fair inquiry is critical best practice.",
      },
    ],
  },
  "employment-contracts": {
    slug: "employment-contracts",
    overview: [
      "Employment contract lawyers draft and review offer letters, executive service agreements, fixed-term contracts, employee handbooks, confidentiality agreements, and mutual separation agreements (MSAs).",
      "Proper drafting ensures compliance with statutory minimums under Malaysian labour legislation while clearly addressing probation, IP ownership, confidentiality, and post-employment obligations.",
    ],
    statutes: [
      "Employment Act 1955 (Act 265) — ss. 10–12, 60A–60F",
      "Contracts Act 1950 (Act 136) — s. 28 (Restraint of Trade)",
      "Minimum Wages Order",
    ],
    faqs: [
      {
        question: "Can an employment contract provide less annual leave or notice than the Employment Act?",
        answer:
          "No. Under Section 7 of the Employment Act 1955, any term in a contract of service that is less favourable to an employee than statutory minimums is void and replaced by the statutory provision.",
      },
      {
        question: "Are post-employment non-compete clauses enforceable in Malaysia?",
        answer:
          "Post-termination non-compete clauses are generally unenforceable under Section 28 of the Contracts Act 1950, though confidentiality obligations and protection of trade secrets remain enforceable.",
      },
      {
        question: "What should be reviewed before signing a Mutual Separation Agreement (MSA)?",
        answer:
          "Employees should review the severance calculation, tax treatment (exemption rules for loss of employment), release of claims wording, notice pay, and payment schedule before signing.",
      },
    ],
  },

  // ── 7. Banking & Finance & Subspecialties ─────────────────────────────────
  "banking-finance": {
    slug: "banking-finance",
    overview: [
      "Banking and finance law in Malaysia encompasses retail and corporate lending, syndicated facilities, project finance, debt capital markets, fintech licensing, and regulatory compliance under Bank Negara Malaysia.",
      "Banking lawyers act for financial institutions, borrowers, and investors on facility agreements, security perfection, restructuring, and banking litigation.",
    ],
    statutes: [
      "Financial Services Act 2013 (Act 758)",
      "Islamic Financial Services Act 2013 (Act 759)",
      "Companies Act 2016 — Registration of Charges",
      "National Land Code (Act 828) — Charges & Foreclosure",
    ],
    faqs: [
      {
        question: "What is a bank panel law firm in Malaysia?",
        answer:
          "A bank panel law firm is approved by a financial institution to prepare loan facility and security documentation—such as property charges or debentures—for the bank's financing transactions.",
      },
      {
        question: "How does a company register a charge over its assets in Malaysia?",
        answer:
          "Under Section 352 of the Companies Act 2016, a charge created by a company must generally be lodged with SSM within 30 days of creation, failing which it may be void against a liquidator or creditor.",
      },
      {
        question: "Who regulates banks and e-money issuers in Malaysia?",
        answer:
          "Bank Negara Malaysia (BNM) regulates licensed banks, Islamic banks, insurers, and payment/e-money operators under the Financial Services Act 2013 and Islamic Financial Services Act 2013.",
      },
    ],
    relatedLinks: [
      { href: "/firms/bank-panel", label: "Bank Panel Law Firms" },
    ],
  },
  "islamic-finance": {
    slug: "islamic-finance",
    overview: [
      "Malaysia is a global hub for Islamic banking and sukuk, governed by a dual legal and Shariah compliance framework overseen by Bank Negara Malaysia's Shariah Advisory Council (SAC) and the Securities Commission.",
      "Islamic finance lawyers structure and document Shariah-compliant facilities—including Tawarruq, Murabahah, Musharakah Mutanaqisah, Ijarah, and Sukuk issuances—for Islamic banks, corporate issuers, and homebuyers.",
    ],
    statutes: [
      "Islamic Financial Services Act 2013 (Act 759)",
      "Central Bank of Malaysia Act 2009 (Act 701) — ss. 56–57 (SAC Rulings)",
      "Capital Markets and Services Act 2007",
    ],
    faqs: [
      {
        question: "Are Islamic banking disputes heard in civil courts or Syariah courts?",
        answer:
          "Islamic banking and finance disputes fall under federal jurisdiction and are heard in the civil courts (such as the Muamalat Bench of the Kuala Lumpur High Court), with Shariah questions referred to BNM's Shariah Advisory Council.",
      },
      {
        question: "Is stamp duty higher on Islamic home financing due to multiple contracts?",
        answer:
          "No. Malaysia provides statutory stamp duty neutrality reliefs under the Stamp Act 1949 so Shariah-compliant financing instruments do not incur extra stamp duty compared with equivalent conventional loans.",
      },
      {
        question: "What is the role of the Shariah Advisory Council (SAC)?",
        answer:
          "Under the Central Bank of Malaysia Act 2009, published rulings of BNM's SAC are binding on Islamic financial institutions, arbitrators, and civil courts deciding Shariah questions in Islamic finance disputes.",
      },
    ],
  },
  "loan-recovery": {
    slug: "loan-recovery",
    overview: [
      "Loan recovery, debt collection, and insolvency lawyers act for banks, creditors, guarantors, and debtors in recovering overdue debts, enforcing security, and managing bankruptcy or corporate winding-up proceedings.",
      "Work includes letters of demand, summary judgment applications, foreclosure (order for sale) of charged properties, judgment debtor summonses, bankruptcy notices, and schemes of arrangement.",
    ],
    statutes: [
      "Insolvency Act 1967 (Act 360)",
      "Companies Act 2016 — Part IV Division 8 (Winding Up & Rescue Mechanisms)",
      "National Land Code (Act 828) — ss. 253–269 (Foreclosure)",
      "Rules of Court 2012",
    ],
    faqs: [
      {
        question: "What is the minimum debt threshold to commence bankruptcy proceedings in Malaysia?",
        answer:
          "Under the Insolvency Act 1967 (as amended), a creditor may only present a bankruptcy petition against an individual if the debt owed is at least RM100,000.",
      },
      {
        question: "What is the minimum debt threshold for a corporate winding-up statutory demand?",
        answer:
          "Under the Companies Act 2016 and prevailing Ministerial prescription, the statutory threshold for a Section 466 notice of inability to pay debts is RM50,000.",
      },
      {
        question: "Are social guarantors protected from bankruptcy in Malaysia?",
        answer:
          "Yes. Under Section 5(3) of the Insolvency Act 1967, a creditor cannot commence bankruptcy proceedings against a social guarantor (such as a guarantor for an education loan, hire-purchase of a personal vehicle, or personal housing loan).",
      },
    ],
  },

  // ── 8. Litigation & Dispute Resolution & Subspecialties ───────────────────
  "litigation-dispute-resolution": {
    slug: "litigation-dispute-resolution",
    overview: [
      "Litigation and dispute resolution lawyers represent individuals and businesses in resolving commercial, contractual, tort, and statutory disputes through Malaysian courts, arbitration tribunals, or mediation.",
      "Counsel manage pre-action letters of demand, interim injunctions, trials, enforcement of judgments, and appeals across the Magistrates', Sessions, High Court, Court of Appeal, and Federal Court.",
    ],
    statutes: [
      "Rules of Court 2012",
      "Courts of Judicature Act 1964 (Act 91)",
      "Subordinate Courts Act 1948 (Act 92)",
      "Arbitration Act 2005 & Mediation Act 2012",
    ],
    faqs: [
      {
        question: "Which civil court hears a claim based on the amount claimed?",
        answer:
          "In Malaysia, Magistrates' Courts generally hear civil claims up to RM100,000, Sessions Courts hear claims up to RM1,000,000 (and unlimited motor accident/landlord-tenant claims), and the High Court hears claims exceeding RM1,000,000.",
      },
      {
        question: "What is the Small Claims procedure in Malaysia?",
        answer:
          "Under Order 93 of the Rules of Court 2012, individuals (not companies) may file claims of RM5,000 or less in the Magistrates' Court without legal representation.",
      },
      {
        question: "How long do I have to file a civil lawsuit in Peninsular Malaysia?",
        answer:
          "Under the Limitation Act 1953, most contract and tort claims must be filed within six years from when the cause of action accrued, with shorter statutory periods for certain claims against public authorities.",
      },
    ],
    relatedLinks: [
      { href: "/lawyers/services/mediators", label: "Accredited Mediators" },
    ],
  },
  "civil-litigation": {
    slug: "civil-litigation",
    overview: [
      "Civil litigation covers non-criminal court proceedings involving breach of contract, shareholder disputes, debt claims, negligence, injunctions, and enforcement of judgments.",
      "Litigators handle pleadings, interlocutory applications (such as summary judgment under Order 14 or Mareva freezing injunctions), witness preparation, trial advocacy, and appellate briefs.",
    ],
    statutes: [
      "Rules of Court 2012",
      "Evidence Act 1950 (Act 56)",
      "Limitation Act 1953 (Act 254)",
      "Specific Relief Act 1950 (Act 137)",
    ],
    faqs: [
      {
        question: "What is a Letter of Demand (LOD)?",
        answer:
          "A Letter of Demand is a formal pre-action notice setting out a legal claim, the amount or remedy demanded, and a deadline to comply before court proceedings are filed.",
      },
      {
        question: "How can a civil claim be resolved quickly if there is no real defence?",
        answer:
          "Under Order 14 of the Rules of Court 2012, a plaintiff may apply for Summary Judgment on documentary evidence without going through a full witness trial where the defendant raises no triable issue.",
      },
      {
        question: "How is a Malaysian court judgment enforced if the losing party does not pay?",
        answer:
          "Common enforcement methods include a Writ of Seizure and Sale (WSS), Garnishee Proceedings against bank accounts, Judgment Debtor Summons, Charging Orders, bankruptcy, or corporate winding-up.",
      },
    ],
  },
  arbitration: {
    slug: "arbitration",
    overview: [
      "Arbitration is a private, binding dispute resolution mechanism widely used in Malaysia for construction, energy, infrastructure, maritime, and cross-border commercial contracts, with Kuala Lumpur hosting the Asian International Arbitration Centre (AIAC).",
      "Arbitration counsel draft arbitration clauses, apply for court-ordered interim relief, conduct domestic and international arbitrations, and handle recognition or setting-aside applications in the High Court.",
    ],
    statutes: [
      "Arbitration Act 2005 (Act 646)",
      "AIAC Arbitration Rules",
      "Convention on the Recognition and Enforcement of Foreign Arbitral Awards (New York Convention 1958)",
    ],
    faqs: [
      {
        question: "Can a party go to court if their contract has an arbitration clause?",
        answer:
          "Under Section 10 of the Arbitration Act 2005, the court must generally stay court proceedings and refer the parties to arbitration unless the arbitration agreement is null and void, inoperative, or incapable of being performed.",
      },
      {
        question: "Are foreign arbitral awards enforceable in Malaysia?",
        answer:
          "Yes. Malaysia is a party to the New York Convention, and foreign arbitral awards from Convention states can be registered and enforced as a High Court judgment under Sections 38–39 of the Arbitration Act 2005.",
      },
      {
        question: "Can an arbitral award be appealed on the merits?",
        answer:
          "Following the 2018 amendments to the Arbitration Act 2005 (which repealed Section 42), arbitral awards cannot be appealed on questions of law; challenges are confined to narrow jurisdictional, procedural, or public policy grounds under Section 37.",
      },
    ],
  },
  mediation: {
    slug: "mediation",
    overview: [
      "Mediation is a voluntary, confidential process in which an independent neutral mediator helps disputing parties negotiate a mutually acceptable settlement without imposing a binding judgment.",
      "Malaysian courts actively encourage mediation before trial, and parties may use court-annexed mediation, Malaysian International Mediation Centre (MIMC) mediators, or AIAC mediators.",
    ],
    statutes: [
      "Mediation Act 2012 (Act 749)",
      "Practice Direction No. 4 of 2016 (Practice Direction on Mediation)",
      "Rules of Court 2012 — Order 34 (Pre-Trial Case Management)",
    ],
    faqs: [
      {
        question: "Is what I say during mediation kept confidential?",
        answer:
          "Yes. Under Sections 15 and 16 of the Mediation Act 2012, mediation communications are confidential and privileged, and generally cannot be disclosed or used as evidence in subsequent court proceedings if mediation does not settle.",
      },
      {
        question: "Is a mediated settlement agreement legally binding?",
        answer:
          "Yes. Once parties sign a written settlement agreement under Section 13 of the Mediation Act 2012, it is binding as a contract and—if court proceedings are pending—can be recorded as a Consent Judgment.",
      },
      {
        question: "Who decides the outcome in mediation?",
        answer:
          "The parties themselves decide. Unlike a judge or arbitrator, a mediator does not rule on who is right or wrong, and either party may withdraw if no acceptable terms are reached.",
      },
    ],
    relatedLinks: [
      { href: "/lawyers/services/mediators", label: "MIMC & AIAC Accredited Mediators" },
    ],
  },

  // ── 9. Personal Injury & Subspecialties ───────────────────────────────────
  "personal-injury": {
    slug: "personal-injury",
    overview: [
      "Personal injury lawyers represent injured claimants and dependants in seeking compensation for bodily injury, disability, loss of earnings, medical expenses, and fatal accident dependency claims caused by another party's negligence.",
      "Claims commonly arise from road traffic collisions, medical negligence, workplace accidents, and occupiers' liability incidents, and are assessed under statutory multipliers and judicial compendiums.",
    ],
    statutes: [
      "Civil Law Act 1956 (Act 67) — ss. 7, 8 & 28A",
      "Limitation Act 1953 (Act 254)",
      "Public Authorities Protection Act 1948 (Act 198)",
    ],
    faqs: [
      {
        question: "What damages can be claimed in a Malaysian personal injury lawsuit?",
        answer:
          "Claims generally cover special damages (documented medical bills, transport, past lost income) and general damages (pain and suffering, loss of amenities, and statutory loss of future earnings under Section 28A of the Civil Law Act 1956).",
      },
      {
        question: "Are contingency ('no win, no fee') agreements allowed in Malaysia?",
        answer:
          "No. Under Section 112 of the Legal Profession Act 1976, champertous contingency fee agreements taking a percentage of damages are prohibited for advocates and solicitors in Malaysia; always request a written fee basis.",
      },
      {
        question: "What is the time limit for filing a personal injury claim?",
        answer:
          "In Peninsular Malaysia, tort claims generally have a six-year limitation period, reduced to three years for fatal accident dependency claims under Section 7(5) of the Civil Law Act 1956 and 36 months for claims against public authorities.",
      },
    ],
  },
  "motor-vehicle-accidents": {
    slug: "motor-vehicle-accidents",
    overview: [
      "Motor vehicle accident lawyers handle third-party bodily injury and fatal accident claims against negligent drivers and their motor insurers, as well as uninsured motorist claims through the Motor Insurers' Bureau (MIB).",
      "Counsel assemble police investigation results, specialist medical reports, and income records to negotiate insurer settlements or litigate liability and quantum in the Sessions Court.",
    ],
    statutes: [
      "Road Transport Act 1987 (Act 333) — Part IV (Third-Party Risks)",
      "Civil Law Act 1956 (Act 67)",
      "Compendium of Personal Injury Awards",
    ],
    faqs: [
      {
        question: "What steps should I take after a road accident with injuries in Malaysia?",
        answer:
          "Lodge a police report within 24 hours, seek prompt medical treatment and keep all hospital records and receipts, record vehicle registration details, and avoid signing final discharge vouchers before receiving independent advice.",
      },
      {
        question: "Can I claim compensation if the other driver was uninsured or fled the scene?",
        answer:
          "In certain cases involving untraced or uninsured drivers, injured victims may submit an application to the Motor Insurers' Bureau of West Malaysia (MIB) subject to its rules and notice timelines.",
      },
      {
        question: "Which court hears motor vehicle accident injury claims?",
        answer:
          "Under Section 65(1)(a) of the Subordinate Courts Act 1948, the Sessions Court has unlimited monetary jurisdiction to try all actions and suits in respect of motor vehicle accidents.",
      },
    ],
  },
  "medical-negligence": {
    slug: "medical-negligence",
    overview: [
      "Medical negligence lawyers act in claims involving clinical errors, surgical complications, misdiagnosis, birth injuries, or failure to obtain informed consent at private or government healthcare facilities.",
      "Because Malaysian courts evaluate clinical standards and risk disclosure through independent expert medical testimony, lawyers first obtain complete medical records and specialist expert opinions before commencing proceedings.",
    ],
    statutes: [
      "Civil Law Act 1956 (Act 67)",
      "Private Healthcare Facilities and Services Act 1998",
      "Public Authorities Protection Act 1948 (for government hospitals)",
      "Limitation Act 1953 (Act 254)",
    ],
    faqs: [
      {
        question: "How is medical negligence proven in Malaysia?",
        answer:
          "A claimant must generally establish duty of care, breach of the standard of care (for diagnosis/treatment under the Bolam/Bolitho test, or failure to advise of material risks under the Foo Fio Na / Montgomery standard), causation, and resulting damage.",
      },
      {
        question: "Is there a shorter deadline to sue a Malaysian government hospital?",
        answer:
          "Yes. Claims against public hospitals and government doctors are subject to the 36-month limitation period under Section 2(a) of the Public Authorities Protection Act 1948.",
      },
      {
        question: "Can I request my full medical records from a Malaysian hospital?",
        answer:
          "Yes. Patients (or authorised next-of-kin) have a right to request medical reports and copies of clinical notes, and a lawyer can apply for pre-action discovery if records are withheld.",
      },
    ],
  },
  "workplace-injuries": {
    slug: "workplace-injuries",
    overview: [
      "Workplace injury lawyers advise employees and employers on industrial accident compensation, SOCSO (PERKESO) disability claims and appeals, Foreign Workers' Compensation Scheme claims, and civil negligence suits where statutory bars do not apply.",
      "They also advise employers on Department of Occupational Safety and Health (DOSH / JKKP) investigations and compliance prosecutions under the Occupational Safety and Health Act.",
    ],
    statutes: [
      "Employees' Social Security Act 1969 (Act 4) — SOCSO / PERKESO",
      "Occupational Safety and Health Act 1994 (Act 514, as amended 2022)",
      "Workmen's Compensation Act 1952 (Act 273)",
      "Self-Employment Social Security Act 2017",
    ],
    faqs: [
      {
        question: "Can an employee covered by SOCSO also sue their employer in civil court?",
        answer:
          "Under Section 31 of the Employees' Social Security Act 1969, an insured employee or their dependants generally cannot claim civil damages against the employer for an employment injury covered by SOCSO, though claims against negligent third parties remain possible.",
      },
      {
        question: "Are commuting accidents covered by SOCSO?",
        answer:
          "Yes. Injuries sustained while travelling on a direct route between home and work, during authorised work travel, or during an authorised meal break may qualify as employment injuries under SOCSO.",
      },
      {
        question: "What if a SOCSO claim is rejected or the disability assessment is disputed?",
        answer:
          "Claimants may appeal medical assessments to the Appellate Medical Board or dispute coverage decisions before the Social Security Appellate Board (JRKS).",
      },
    ],
  },

  // ── 10. Immigration & Subspecialties ──────────────────────────────────────
  immigration: {
    slug: "immigration",
    overview: [
      "Malaysian immigration law covers entry passes, expatriate employment passes, MM2H / PVIP long-term residency programmes, permanent residence, citizenship applications, and detention or deportation challenges.",
      "Immigration lawyers advise multinational employers, expatriates, and families on compliance with the Immigration Department of Malaysia (JIM), ESD, MDEC, and Sabah/Sarawak state immigration authorities.",
    ],
    statutes: [
      "Immigration Act 1959/63 (Act 155)",
      "Passports Act 1966 (Act 150)",
      "Federal Constitution — Part III (Citizenship)",
    ],
    faqs: [
      {
        question: "Do Sabah and Sarawak have separate immigration controls?",
        answer:
          "Yes. Under Part VII of the Immigration Act 1959/63, Sabah and Sarawak exercise autonomous immigration control, including separate work permit requirements even for Peninsular Malaysians.",
      },
      {
        question: "What happens if a foreign national overstays their pass in Malaysia?",
        answer:
          "Overstaying is an offence under Section 15 of the Immigration Act 1959/63 carrying fines, potential imprisonment, and blacklisting. Legal advice should be sought before surrendering or applying for a special pass.",
      },
      {
        question: "Can an immigration blacklist or refusal be challenged?",
        answer:
          "Depending on the statutory basis, lawyers may submit formal written appeals and representations to the Director General of Immigration or the Ministry of Home Affairs, or assess judicial review options.",
      },
    ],
  },
  "work-permits": {
    slug: "work-permits",
    overview: [
      "Work permit lawyers assist Malaysian employers and foreign professionals with Employment Passes (Categories I, II, and III), Professional Visit Passes (PVP), Residence Pass-Talent (RP-T), and digital nomad (DE Rantau) passes.",
      "They advise on company eligibility, minimum paid-up capital, sector approving agencies (such as ESD, MDEC, MIDA, or BNM), dependant passes, and employer compliance duties.",
    ],
    statutes: [
      "Immigration Act 1959/63 (Act 155)",
      "Immigration Regulations 1963",
      "Employment (Restriction) Act 1968",
    ],
    faqs: [
      {
        question: "What are the main Employment Pass categories in Malaysia?",
        answer:
          "Employment Passes are divided into Category I (senior/executive roles meeting higher salary thresholds), Category II (mid-level professionals), and Category III (shorter-term knowledge/technical roles), each with distinct salary and contract-duration rules.",
      },
      {
        question: "Can a foreign professional switch employers while on an Employment Pass?",
        answer:
          "An Employment Pass is tied to the sponsoring employer. Switching employers normally requires a release letter (or cancellation/cooling-off compliance) and a fresh Employment Pass approval from the new company.",
      },
      {
        question: "What is the Residence Pass-Talent (RP-T)?",
        answer:
          "Administered through TalentCorp and JIM, the RP-T is a 10-year renewable pass for eligible high-skilled expatriates who have worked in Malaysia and meet salary, tax, and experience criteria, allowing greater employer mobility.",
      },
    ],
  },
  "visa-applications": {
    slug: "visa-applications",
    overview: [
      "Visa application lawyers advise individuals and families on long-term social visit passes (including spouse visas for foreign spouses of Malaysian citizens), student passes, Malaysia My Second Home (MM2H), and Premium Visa Programme (PVIP) applications.",
      "Counsel assist with complex documentation, appeals against refusals, special passes, and compliance with conditions such as work endorsements on spouse passes.",
    ],
    statutes: [
      "Immigration Act 1959/63 (Act 155)",
      "Immigration Regulations 1963",
    ],
    faqs: [
      {
        question: "Can a foreign spouse of a Malaysian citizen work in Malaysia?",
        answer:
          "A foreign spouse holding a Long-Term Social Visit Pass (LTSVP) may apply to the Immigration Department for an endorsement permitting employment or business activity, subject to meeting JIM documentation requirements.",
      },
      {
        question: "What is the difference between a visa and a pass in Malaysia?",
        answer:
          "A visa grants permission to enter Malaysia at a port of entry (for nationalities requiring one), whereas a pass (such as a Social Visit Pass, Student Pass, or Employment Pass) governs your permitted stay and activities inside Malaysia.",
      },
      {
        question: "Do MM2H requirements differ in Sarawak and Sabah?",
        answer:
          "Yes. Sarawak (S-MM2H) and Sabah (SBH-MM2H) operate state-specific programmes with distinct fixed-deposit, stay, and age requirements compared with the federal MM2H programme.",
      },
    ],
  },
  citizenship: {
    slug: "citizenship",
    overview: [
      "Malaysian citizenship law is governed strictly by Part III of the Federal Constitution, covering citizenship by operation of law, registration (including spouses and children under Article 15 / 15A), and naturalisation (Article 19).",
      "Citizenship lawyers assist with National Registration Department (JPN) applications, late birth registration, statelessness documentation, and constitutional judicial review where legal entitlement is disputed.",
    ],
    statutes: [
      "Federal Constitution of Malaysia — Part III (Articles 14–31) & Second Schedule",
      "Citizenship Rules 1964",
      "Births and Deaths Registration Act 1957",
    ],
    faqs: [
      {
        question: "Does Malaysia permit dual citizenship?",
        answer:
          "No. Under Article 24 of the Federal Constitution, the Federal Government may deprive a Malaysian citizen of citizenship if they voluntarily acquire or exercise the rights of foreign citizenship.",
      },
      {
        question: "What is an Article 15A citizenship application?",
        answer:
          "Article 15A empowers the Federal Government, in special circumstances as it thinks fit, to cause any person under the age of 21 to be registered as a Malaysian citizen.",
      },
      {
        question: "Can a child born overseas to a Malaysian parent acquire Malaysian citizenship?",
        answer:
          "Eligibility depends on the constitutional provisions in force at birth, marital status, and timely registration at a Malaysian mission or JPN. Constitutional amendments on overseas-born children of Malaysian mothers were passed in 2024 subject to commencement.",
      },
    ],
  },

  // ── 11. Wills & Estate & Subspecialties ───────────────────────────────────
  "wills-estate": {
    slug: "wills-estate",
    overview: [
      "Wills and estate law in Malaysia covers succession planning, drafting wills and trusts, obtaining a Grant of Probate or Letters of Administration, Small Estates administration, and Muslim estate distribution (faraid and wasiat).",
      "Estate lawyers help families administer bank accounts, properties, EPF/insurance nominations, and shares efficiently while minimising inheritance delays and disputes.",
    ],
    statutes: [
      "Wills Act 1959 (Act 346) — non-Muslims (Peninsular Malaysia & Sarawak)",
      "Distribution Act 1958 (Act 300) — non-Muslim intestacy",
      "Probate and Administration Act 1959 (Act 97)",
      "Small Estates (Distribution) Act 1955 (Act 98)",
    ],
    faqs: [
      {
        question: "What happens if a non-Muslim in Peninsular Malaysia dies without a will?",
        answer:
          "Their net estate is distributed according to the statutory formula in Section 6 of the Distribution Act 1958 among surviving spouse, children (issue), and parents, rather than according to personal wishes.",
      },
      {
        question: "How does Muslim estate distribution differ in Malaysia?",
        answer:
          "For Muslims, estate distribution follows Islamic faraid rules certified by the Syariah Court; a Muslim may bequeath up to one-third of their net estate by wasiat to non-faraid heirs (or more with heirs' consent).",
      },
      {
        question: "When can an estate be administered through the Small Estates Distribution Unit?",
        answer:
          "Following the Small Estates (Distribution) (Amendment) Act 2022, intestate estates up to RM5 million in value may qualify for administration via the JKPTG Small Estates Unit, subject to statutory conditions.",
      },
    ],
    relatedLinks: [
      { href: "/tools/estate-distribution-calculator", label: "Distribution Act 1958 Estimator" },
    ],
  },
  "will-drafting": {
    slug: "will-drafting",
    overview: [
      "Will drafting lawyers prepare legally valid wills tailored to Malaysian succession law, appointing executors and testamentary guardians for minor children, structuring specific and residuary gifts, and creating testamentary trusts where needed.",
      "Proper execution under the Wills Act 1959—including attestation by two independent witnesses who are not beneficiaries—prevents technical invalidation during probate.",
    ],
    statutes: [
      "Wills Act 1959 (Act 346) — Peninsular Malaysia & Sarawak",
      "Wills Ordinance (Sabah Cap. 158)",
      "Trustee Act 1949 (Act 208)",
    ],
    faqs: [
      {
        question: "What makes a non-Muslim will legally valid in Peninsular Malaysia?",
        answer:
          "The testator must be at least 18 years old and of sound mind, the will must be in writing, signed by the testator, and witnessed by two witnesses present together who are neither beneficiaries nor spouses of beneficiaries.",
      },
      {
        question: "Does marriage automatically revoke an existing will in Malaysia?",
        answer:
          "Yes. Under Section 12 of the Wills Act 1959, marriage revokes an earlier will unless it was expressly made in contemplation of that marriage. Divorce, however, does not automatically revoke a will.",
      },
      {
        question: "Does a will override an EPF nomination?",
        answer:
          "No. For non-Muslims, a valid EPF nomination generally takes precedence over a will; EPF savings are paid directly to the named nominees rather than forming part of the probate estate.",
      },
    ],
    relatedLinks: [
      { href: "/tools/estate-distribution-calculator", label: "Distribution Act 1958 Estimator" },
    ],
  },
  probate: {
    slug: "probate",
    overview: [
      "Probate and estate administration lawyers apply to the High Court for a Grant of Probate (where the deceased left a valid will) or Letters of Administration (where there is no will or no acting executor).",
      "Once the grant is extracted, counsel assist executors and administrators with settling debts and taxes, transmitting land titles at the Land Office, and distributing assets to beneficiaries.",
    ],
    statutes: [
      "Probate and Administration Act 1959 (Act 97)",
      "Rules of Court 2012 — Order 71 & Order 72",
      "Small Estates (Distribution) Act 1955 (Act 98)",
    ],
    faqs: [
      {
        question: "What is the difference between a Grant of Probate and Letters of Administration?",
        answer:
          "A Grant of Probate is issued to the executor named in a valid will. Letters of Administration (LA) are issued to next-of-kin when a person dies without a will (intestate), and often require administration sureties unless waived by court.",
      },
      {
        question: "Is there estate duty (inheritance tax) in Malaysia?",
        answer:
          "No. Estate duty was abolished in Malaysia for deaths occurring on or after 1 November 1991, although outstanding income tax and RPGT rules upon later disposal still apply.",
      },
      {
        question: "Can a foreign Grant of Probate be used for Malaysian assets?",
        answer:
          "Grants from Commonwealth jurisdictions can often be resealed in the Malaysian High Court under the Probate and Administration Act 1959, while grants from other countries require a fresh Malaysian application.",
      },
    ],
    relatedLinks: [
      { href: "/tools/estate-distribution-calculator", label: "Distribution Act 1958 Estimator" },
    ],
  },
  "estate-disputes": {
    slug: "estate-disputes",
    overview: [
      "Estate dispute lawyers handle contentious probate litigation, including challenges to the validity of a will, claims of undue influence or lack of testamentary capacity, executor misconduct, and inheritance provision claims.",
      "Counsel also lodge probate caveats to halt non-contentious grants while disputes are investigated or resolved through mediation and High Court proceedings.",
    ],
    statutes: [
      "Wills Act 1959 (Act 346)",
      "Probate and Administration Act 1959 (Act 97)",
      "Inheritance (Family Provision) Act 1971 (Act 39)",
      "Rules of Court 2012 — Order 72 (Contentious Probate)",
    ],
    faqs: [
      {
        question: "On what grounds can a will be challenged in Malaysia?",
        answer:
          "Common grounds include improper execution under the Wills Act, lack of testamentary capacity, undue influence or coercion, fraud or forgery, and suspicious circumstances surrounding preparation of the will.",
      },
      {
        question: "Can a dependent spouse or child challenge being left out of a will?",
        answer:
          "Under the Inheritance (Family Provision) Act 1971, certain dependants of a non-Muslim testator (such as a spouse or unmarried/minor/disabled children) may apply to court within six months of probate for reasonable maintenance from the estate.",
      },
      {
        question: "What can beneficiaries do if an executor delays or mismanages an estate?",
        answer:
          "Beneficiaries may demand formal estate accounts and, if necessary, apply to the High Court for an order compelling administration, passing of accounts, or removal and replacement of the executor.",
      },
    ],
  },

  // ── 12. Public & Specialist Areas ─────────────────────────────────────────
  "constitutional-law": {
    slug: "constitutional-law",
    overview: [
      "Constitutional law in Malaysia centres on the Federal Constitution as the supreme law of the Federation, addressing fundamental liberties (Part II), federal-state legislative powers, citizenship, and separation of powers.",
      "Constitutional lawyers represent individuals, civil society groups, and public bodies in declarations, constitutional references, and appeals before the High Court, Court of Appeal, and Federal Court.",
    ],
    statutes: [
      "Federal Constitution of Malaysia",
      "Courts of Judicature Act 1964 — s. 84 (Reference of Constitutional Question)",
      "Malaysia Agreement 1963 (MA63) Constitutional Provisions",
    ],
    faqs: [
      {
        question: "What fundamental rights are guaranteed under the Federal Constitution?",
        answer:
          "Part II (Articles 5–13) guarantees liberty of the person, equality before the law, freedom of movement, speech, assembly, and association, freedom of religion, rights in education, and rights to property, subject to permitted constitutional restrictions.",
      },
      {
        question: "Which court decides whether a law is unconstitutional?",
        answer:
          "The High Court may declare laws invalid on constitutional grounds, while challenges that Parliament or a State Legislature lacked competence to enact a law fall within the Federal Court's exclusive original jurisdiction under Article 4(4) and Article 128(1).",
      },
      {
        question: "Can constitutional issues arise inside ordinary civil or criminal cases?",
        answer:
          "Yes. Constitutional arguments frequently arise in criminal trials, citizenship disputes, and administrative challenges, and may be referred to the Federal Court where appropriate.",
      },
    ],
  },
  "administrative-law": {
    slug: "administrative-law",
    overview: [
      "Administrative law governs judicial review of decisions made by ministries, local councils, tribunals, licensing bodies, statutory boards, and disciplinary committees.",
      "Administrative lawyers challenge unlawful, irrational, or procedurally unfair public decisions in the High Court through certiorari (quashing orders), mandamus, prohibition, and declaratory relief.",
    ],
    statutes: [
      "Rules of Court 2012 — Order 53 (Application for Judicial Review)",
      "Specific Relief Act 1950 (Act 137)",
      "Courts of Judicature Act 1964 — Schedule Paragraph 1",
    ],
    faqs: [
      {
        question: "What is the time limit to apply for judicial review in Malaysia?",
        answer:
          "Under Order 53 rule 3(6) of the Rules of Court 2012, an application for leave for judicial review must be made promptly and within three months from the date the grounds first arose or the decision was first communicated.",
      },
      {
        question: "On what grounds can a government or tribunal decision be challenged?",
        answer:
          "Courts review administrative decisions on grounds of illegality (acting beyond statutory power), irrationality (unreasonableness), procedural impropriety (breach of natural justice), and proportionality.",
      },
      {
        question: "Must I exhaust internal statutory appeals before seeking judicial review?",
        answer:
          "Courts generally expect applicants to exhaust available statutory appeal mechanisms first unless exceptional circumstances exist, such as clear lack of jurisdiction or breach of natural justice.",
      },
    ],
  },
  "tax-law": {
    slug: "tax-law",
    overview: [
      "Tax lawyers advise corporations and individuals on Malaysian income tax, Real Property Gains Tax (RPGT), stamp duty, Sales and Service Tax (SST), transfer pricing, cross-border treaties, and Inland Revenue Board (LHDN) audits and disputes.",
      "They represent taxpayers in LHDN settlement negotiations, appeals before the Special Commissioners of Income Tax (SCIT), customs appeals, and High Court judicial review.",
    ],
    statutes: [
      "Income Tax Act 1967 (Act 53)",
      "Real Property Gains Tax Act 1976 (Act 169)",
      "Stamp Act 1949 (Act 378)",
      "Sales Tax Act 2018 & Service Tax Act 2018",
    ],
    faqs: [
      {
        question: "How do I appeal an LHDN tax assessment?",
        answer:
          "A taxpayer disputing an assessment must generally file Form Q within 30 days of service of the Notice of Assessment to appeal to the Special Commissioners of Income Tax (SCIT).",
      },
      {
        question: "Does filing a tax appeal stop LHDN from collecting the assessed tax?",
        answer:
          "No. Under Malaysia's 'pay first, dispute later' rule (Section 103 of the Income Tax Act 1967), assessed tax remains payable pending appeal unless a stay is obtained from the High Court.",
      },
      {
        question: "When is a tax lawyer needed in addition to a tax agent or accountant?",
        answer:
          "Tax lawyers provide legal professional privilege, interpret statutory and case law in complex audits, conduct formal SCIT and Customs Tribunal hearings, and file High Court judicial review or stay applications.",
      },
    ],
    relatedLinks: [
      { href: "/tools/stamp-duty-calculator", label: "Stamp Duty Calculator" },
      { href: "/tools/rpgt-calculator", label: "RPGT Calculator" },
    ],
  },

  // ── 13. Cyberlaw & Technology & Subspecialties ────────────────────────────
  "cyberlaw-technology": {
    slug: "cyberlaw-technology",
    overview: [
      "Cyberlaw and technology practice covers software and SaaS contracts, digital commerce, personal data protection, cybersecurity compliance, telecommunications regulation, fintech, and online content or cybercrime disputes.",
      "Technology lawyers advise tech startups, enterprises, and platforms on compliance with MCMC, the Personal Data Protection Department (JPDP), NACSA, and statutory electronic transaction rules.",
    ],
    statutes: [
      "Personal Data Protection Act 2010 (Act 709, as amended 2024)",
      "Communications and Multimedia Act 1998 (Act 588)",
      "Cyber Security Act 2024 (Act 854)",
      "Computer Crimes Act 1997 & Electronic Commerce Act 2006",
    ],
    faqs: [
      {
        question: "Are electronic contracts and e-signatures legally valid in Malaysia?",
        answer:
          "Yes. Under the Electronic Commerce Act 2006, commercial contracts and signatures are generally valid in electronic form, excluding specific instruments such as wills, powers of attorney, negotiable instruments, and trusts.",
      },
      {
        question: "Which agency enforces online content and telecom rules in Malaysia?",
        answer:
          "The Malaysian Communications and Multimedia Commission (MCMC) regulates telecommunications, network facilities, and online content offences under the Communications and Multimedia Act 1998.",
      },
      {
        question: "Does Malaysia have dedicated cybersecurity legislation?",
        answer:
          "Yes. The Cyber Security Act 2024 establishes mandatory cybersecurity risk assessment, audit, and incident reporting obligations for designated National Critical Information Infrastructure (NCII) sectors.",
      },
    ],
  },
  "data-protection": {
    slug: "data-protection",
    overview: [
      "Data protection lawyers help businesses comply with Malaysia's Personal Data Protection Act 2010 (PDPA) and its 2024 amendments, covering privacy notices, consent mechanisms, data processor contracts, cross-border transfers, and breach response.",
      "They advise data controllers and processors on appointing Data Protection Officers (DPOs), mandatory data breach notification duties, and handling JPDP inspections or data subject access requests.",
    ],
    statutes: [
      "Personal Data Protection Act 2010 (Act 709)",
      "Personal Data Protection (Amendment) Act 2024",
      "Personal Data Protection Regulations 2013",
    ],
    faqs: [
      {
        question: "Who must comply with the Malaysian PDPA?",
        answer:
          "Any private organisation processing personal data in commercial transactions in Malaysia (including data processors under the 2024 amendments) must comply with the seven Personal Data Protection Principles. Federal and state governments are excluded.",
      },
      {
        question: "Does Malaysia require businesses to appoint a Data Protection Officer and report data breaches?",
        answer:
          "Yes. Under the Personal Data Protection (Amendment) Act 2024, qualifying data controllers must appoint a Data Protection Officer (DPO) and notify the Commissioner and affected individuals of qualifying personal data breaches.",
      },
      {
        question: "Can personal data be transferred outside Malaysia?",
        answer:
          "Cross-border transfers are permitted where the destination jurisdiction has substantially similar data protection laws, an equivalent level of protection, or where a statutory exception such as explicit consent or contractual necessity applies.",
      },
    ],
  },
  "e-commerce": {
    slug: "e-commerce",
    overview: [
      "E-commerce lawyers advise online marketplaces, D2C brands, payment facilitators, and SaaS platforms on terms of use, consumer protection compliance, digital advertising rules, payment licensing, and marketplace intellectual property takedowns.",
      "They ensure online checkout disclosures, refund policies, and electronic invoicing comply with Malaysian consumer and digital commerce regulations.",
    ],
    statutes: [
      "Electronic Commerce Act 2006 (Act 658)",
      "Consumer Protection Act 1999 (Act 599)",
      "Consumer Protection (Electronic Trade Transactions) Regulations 2024",
      "Personal Data Protection Act 2010 (Act 709)",
    ],
    faqs: [
      {
        question: "What disclosures must Malaysian online sellers display to buyers?",
        answer:
          "Under the Consumer Protection (Electronic Trade Transactions) Regulations, online sellers and marketplace operators must clearly display business identity, contact details, full prices including taxes/shipping, main product descriptions, and terms of sale.",
      },
      {
        question: "Can e-commerce terms exclude all consumer warranties in Malaysia?",
        answer:
          "No. Implied guarantees of acceptable quality and fitness for purpose under the Consumer Protection Act 1999 generally cannot be contracted out in business-to-consumer sales.",
      },
      {
        question: "Where are low-value e-commerce consumer disputes resolved?",
        answer:
          "Consumers may file claims up to RM50,000 with the Tribunal for Consumer Claims Malaysia (TTPM) under KPDN, which handles disputes without requiring legal representation.",
      },
    ],
  },

  // ── 14. Remaining Specialist Areas ────────────────────────────────────────
  "environmental-law": {
    slug: "environmental-law",
    overview: [
      "Environmental law in Malaysia regulates Environmental Impact Assessments (EIA), industrial emissions, scheduled waste management, water pollution, forestry, and ESG compliance across manufacturing, plantation, and infrastructure projects.",
      "Environmental lawyers advise corporations on Department of Environment (DOE) licensing, remediation orders, enforcement prosecutions, and environmental due diligence.",
    ],
    statutes: [
      "Environmental Quality Act 1974 (Act 127, as amended 2024)",
      "National Forestry Act 1984",
      "Water Services Industry Act 2006",
      "Wildlife Conservation Act 2010",
    ],
    faqs: [
      {
        question: "When is an Environmental Impact Assessment (EIA) required in Malaysia?",
        answer:
          "An EIA approved by the Director General of Environmental Quality is mandatory before commencing 'prescribed activities' listed in the Environmental Quality (Prescribed Activities) (Environmental Impact Assessment) Order 2015.",
      },
      {
        question: "What penalties apply for environmental pollution under Malaysian law?",
        answer:
          "The Environmental Quality (Amendment) Act 2024 substantially increased penalties, introducing higher minimum fines and maximum fines up to RM10 million alongside mandatory imprisonment for serious water and scheduled-waste pollution offences.",
      },
      {
        question: "Can directors be held personally liable for corporate environmental offences?",
        answer:
          "Yes. Under Section 43 of the Environmental Quality Act 1974, directors and officers may be deemed liable for offences committed by a body corporate unless they prove the offence occurred without their consent or connivance and they exercised due diligence.",
      },
    ],
  },
  "shipping-maritime": {
    slug: "shipping-maritime",
    overview: [
      "Shipping and maritime law covers vessel arrests, charterparty and bill of lading disputes, cargo loss and damage, marine collisions, salvage, ship financing and registration, and marine insurance.",
      "Malaysia maintains a dedicated Admiralty Court within the Kuala Lumpur High Court, serving domestic and international maritime trade passing through Port Klang, Tanjung Pelepas, Penang, and East Malaysia ports.",
    ],
    statutes: [
      "Merchant Shipping Ordinance 1952 (and Sabah/Sarawak Ordinances)",
      "Courts of Judicature Act 1964 — s. 24(b) (Admiralty Jurisdiction)",
      "Carriage of Goods by Sea Act 1950 (Act 527, as amended 2020)",
      "Rules of Court 2012 — Order 70 (Admiralty Proceedings)",
    ],
    faqs: [
      {
        question: "Can a vessel be arrested in Malaysian waters to secure a maritime claim?",
        answer:
          "Yes. The High Court exercises in rem admiralty jurisdiction allowing arrest of a ship (or qualifying sister ship) in Malaysian waters as security for recognised maritime claims.",
      },
      {
        question: "What international cargo rules apply to Malaysian carriage of goods by sea?",
        answer:
          "Following the Carriage of Goods by Sea (Amendment) Act 2020, Malaysia incorporates the Hague-Visby Rules for eligible bills of lading and sea carriage documents.",
      },
      {
        question: "Where are maritime claims usually filed in Malaysia?",
        answer:
          "Most admiralty and shipping disputes are filed in the specialised Admiralty Court of the High Court of Malaya in Kuala Lumpur, which operates expedited procedures for maritime matters.",
      },
    ],
  },
  insurance: {
    slug: "insurance",
    overview: [
      "Insurance and takaful lawyers act for policyholders, insurers, takaful operators, and brokers on policy coverage disputes, claim repudiations, subrogation recoveries, reinsurance, and regulatory licensing under Bank Negara Malaysia.",
      "Common disputes involve motor, fire, medical and life policies, professional indemnity, construction all-risks, and marine insurance.",
    ],
    statutes: [
      "Financial Services Act 2013 (Act 758) — Schedule 9 (Disclosure Duties)",
      "Islamic Financial Services Act 2013 (Act 759) — Takaful",
      "Road Transport Act 1987 (Act 333)",
    ],
    faqs: [
      {
        question: "What can I do if an insurer or takaful operator rejects my claim?",
        answer:
          "You may escalate through the insurer's internal complaints unit, lodge a free dispute with the Ombudsman for Financial Services (OFS) for eligible claims within its monetary limits, or consult an insurance lawyer to file court proceedings.",
      },
      {
        question: "What is the duty of disclosure for consumer insurance contracts?",
        answer:
          "Under Schedule 9 of the Financial Services Act 2013, consumer policyholders must take reasonable care not to make a misrepresentation when answering specific questions asked by the insurer.",
      },
      {
        question: "Are remedies proportional if an innocent or careless misrepresentation occurred?",
        answer:
          "Yes. Schedule 9 distinguishes between deliberate/reckless misrepresentations (allowing policy avoidance) and careless misrepresentations (where proportionate remedies such as reduced claim payouts may apply).",
      },
    ],
  },
  construction: {
    slug: "construction",
    overview: [
      "Construction law in Malaysia covers standard-form building contracts (PAM, PWD/JKR, IEM, CIDB, FIDIC), payment disputes, statutory adjudication under CIPAA, extension of time (EOT), variation claims, performance bonds, and building defects.",
      "Construction lawyers represent employers, main contractors, subcontractors, and consultants in AIAC adjudication, arbitration, and the specialised Construction Courts in Kuala Lumpur and Shah Alam.",
    ],
    statutes: [
      "Construction Industry Payment and Adjudication Act 2012 (CIPAA, Act 746)",
      "Arbitration Act 2005 (Act 646)",
      "Contracts Act 1950 (Act 136)",
      "Housing Development (Control and Licensing) Act 1966",
    ],
    faqs: [
      {
        question: "What is CIPAA adjudication in Malaysia?",
        answer:
          "CIPAA 2012 provides a fast-track statutory adjudication mechanism (administered via AIAC) for unpaid progress payments under written construction contracts performed in Malaysia, designed to protect contractor cash flow.",
      },
      {
        question: "Does CIPAA apply to a homeowner renovating their own house?",
        answer:
          "No. Section 3 of CIPAA excludes construction contracts entered into by a natural person for a building less than four storeys high intended wholly for their own occupation.",
      },
      {
        question: "Can a party challenge an adjudication decision?",
        answer:
          "An adjudication decision is temporarily binding until finally resolved by arbitration, court litigation, or settlement; it can only be set aside by the High Court on narrow grounds such as fraud, denial of natural justice, or excess of jurisdiction under Section 15.",
      },
    ],
  },
  defamation: {
    slug: "defamation",
    overview: [
      "Defamation law in Malaysia protects individuals and corporations against false statements that lower their reputation in the eyes of right-thinking members of society, covering print, broadcast, social media, messaging apps, and online reviews (libel) as well as spoken statements (slander).",
      "Defamation lawyers issue cease-and-desist notices, seek urgent interim injunctions, defend legitimate criticism using statutory and common law defences, and litigate damages in the Sessions and High Courts.",
    ],
    statutes: [
      "Defamation Act 1957 (Act 286)",
      "Evidence Act 1950 — s. 114A (Presumption of Publication)",
      "Communications and Multimedia Act 1998 — s. 233",
      "Limitation Act 1953 (Act 254)",
    ],
    faqs: [
      {
        question: "What must a plaintiff prove in a Malaysian defamation claim?",
        answer:
          "The claimant must establish three elements: the words are defamatory in nature, they refer to the claimant, and they were published to at least one third party.",
      },
      {
        question: "What are the main defences to a defamation claim in Malaysia?",
        answer:
          "Key defences include justification (truth), fair comment on a matter of public interest, absolute or qualified privilege, Reynolds / responsible journalism privilege, and statutory offer of amends.",
      },
      {
        question: "Can negative Google reviews or social media posts lead to a defamation lawsuit?",
        answer:
          "Yes. Online posts, comments, and reviews are treated as libel. Honest, factually accurate statements or fair opinion on verified experiences may attract defences, whereas false allegations of misconduct can incur liability.",
      },
    ],
  },
};

export function getPracticeAreaGuide(slug: string): PracticeAreaGuide | undefined {
  return Object.hasOwn(PRACTICE_AREA_GUIDES, slug) ? PRACTICE_AREA_GUIDES[slug] : undefined;
}
