export const PRACTICE_AREA_MAP: Readonly<Record<string, readonly string[] | null>> = {
  "Conveyancing & Real Estate": ["property-real-estate", "conveyancing"],
  "Dispute Resolution & Arbitration": ["litigation-dispute-resolution", "arbitration"],
  "Criminal Law": ["criminal-law"],
  "Civil Litigation": ["litigation-dispute-resolution", "civil-litigation"],
  "Corporate & Commercial": ["corporate-commercial"],
  "Banking & Finance": ["banking-finance"],
  "Intellectual Property": ["intellectual-property"],
  "Employment & Labour": ["employment-law"],
  "Corporate & M&A": ["corporate-commercial", "mergers-acquisitions"],
  "Wills, Probate & Estate": ["wills-estate"],
  "Family & Divorce": ["family-law", "divorce-separation"],
  "Construction Law": ["construction"],
  "Technology, Media & Telecoms": ["cyberlaw-technology"],
  "Islamic Finance": ["banking-finance", "islamic-finance"],
  "Debt Recovery": ["banking-finance", "loan-recovery"],
  "Shipping & Admiralty": ["shipping-maritime"],
  "Tax Law": ["tax-law"],
  "Constitutional & Administrative": ["constitutional-law", "administrative-law"],
  "Personal Injury": ["personal-injury"],
  "Insurance Law": ["insurance"],
  "Medical Negligence": ["personal-injury", "medical-negligence"],
  "Mediation": ["litigation-dispute-resolution", "mediation"],
  "Immigration Law": ["immigration"],
  // Credentials (stored in lawyers.credentials rather than practice_areas)
  "Legal Aid (YBGK)": null,
  "Commissioner for Oaths": null,
  "Notary Public": null,
  // Recovered mappings aligned with LawKita's canonical taxonomy
  "Syariah Law": ["family-law", "syariah-family-law"],
  "Bankruptcy & Insolvency": ["banking-finance", "loan-recovery"],
  "Projects & Energy": ["corporate-commercial", "construction"],
  "Competition & Antitrust": ["corporate-commercial", "corporate-governance"],
  "Defamation & Media": ["defamation"],
  "Disciplinary & Regulatory": ["administrative-law"],
  "Consumer Protection": ["litigation-dispute-resolution", "civil-litigation"],
  "Fraud & Asset Recovery": ["criminal-law", "white-collar-crime", "civil-litigation"],
  // Deliberately unmapped (too generic or distinct non-taxonomy niche)
  "General Practice": null,
  "Sports Law & Arbitration": null,
  "Native Court Law": null,
};

export function practiceSlugs(label: string): readonly string[] | null {
  return Object.hasOwn(PRACTICE_AREA_MAP, label) ? PRACTICE_AREA_MAP[label] : null;
}
