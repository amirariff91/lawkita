import { describe, expect, test } from "bun:test";
import fc from "fast-check";
import { buildLawyerAbout, lawyerAboutText, type LawyerAboutInput } from "./lawyer-about";

const sparse: LawyerAboutInput = {
  name: "Lim Kok Wah",
  currentYear: 2026,
};

const rich: LawyerAboutInput = {
  name: "Siti Nurhaliza binti Ahmad",
  designation: "Partner",
  firmName: "Ahmad & Partners",
  firmSlug: "ahmad-partners",
  city: "Petaling Jaya",
  state: "Selangor",
  barStatus: "active",
  barAdmissionDate: new Date("2011-06-30T16:00:00.000Z"), // 1 Jul 2011 MYT
  yearsAtBar: 15,
  qualification: "LL.B (Hons) Universiti Malaya",
  practiceAreas: [
    "Family Law",
    "Conveyancing",
    "Wills & Estate",
    "Civil Litigation",
    "Employment Law",
  ],
  credentials: ["Commissioner for Oaths", "Peguam Syarie", "Panel Arbitrator"],
  languages: ["English", "Bahasa Melayu", "Mandarin"],
  previousFirms: ["Ahmad & Partners", "Zaid & Co", "Lee Tan Chambers"],
  currentYear: 2026,
};

describe("buildLawyerAbout", () => {
  test("sparse profile gets a short, factual sentence and invents nothing", () => {
    const text = lawyerAboutText(buildLawyerAbout(sparse));
    expect(text).toBe("Lim Kok Wah is an Advocate & Solicitor in Malaysia.");
  });

  test("rich profile includes all verified clauses in neutral order", () => {
    const parts = buildLawyerAbout(rich);
    const text = lawyerAboutText(parts);
    expect(text).toBe(
      "Siti Nurhaliza binti Ahmad is a Partner at Ahmad & Partners in Petaling Jaya, Selangor. " +
        "Admitted to the Malaysian Bar in 2011 (15 years at the Bar). " +
        "Recorded qualification: LL.B (Hons) Universiti Malaya. " +
        "Listed practice areas include Family Law, Conveyancing, Wills & Estate, Civil Litigation and 1 more. " +
        "Recorded appointments and panels include a commissioner for oaths, a syariah lawyer and Panel Arbitrator. " +
        "Languages listed on the profile: English, Bahasa Melayu and Mandarin. " +
        "Previously recorded at Zaid & Co and Lee Tan Chambers."
    );
  });

  test("links firm profile and localized credential hubs cleanly", () => {
    const links = buildLawyerAbout(rich).filter((p) => p.href);
    expect(links).toEqual([
      { text: "Ahmad & Partners", href: "/firms/ahmad-partners" },
      {
        text: "a commissioner for oaths",
        href: "/lawyers/services/commissioner-for-oaths/selangor/petaling-jaya",
      },
      {
        text: "a syariah lawyer",
        href: "/lawyers/services/syariah-lawyers/selangor/petaling-jaya",
      },
    ]);
  });

  test("handles non-active barStatus neutrally without implying active practice", () => {
    const text = lawyerAboutText(
      buildLawyerAbout({
        name: "Tan Ah Kow",
        firmName: "Old Firm & Co",
        state: "Perak",
        barStatus: "inactive",
        currentYear: 2026,
      })
    );
    expect(text).toBe(
      "Tan Ah Kow is recorded in the LawKita directory formerly associated with Old Firm & Co in Perak."
    );
  });

  test("drops implausible admission years and handles city matching state", () => {
    const text = lawyerAboutText(
      buildLawyerAbout({
        name: "Wong Wei",
        city: "Melaka",
        state: "Melaka",
        barAdmissionDate: new Date("2099-01-01T00:00:00Z"),
        yearsAtBar: 0,
        currentYear: 2026,
      })
    );
    expect(text).toBe("Wong Wei is an Advocate & Solicitor in Melaka.");
  });

  test("handles single practice area, single language, and yearsAtBar without admission date", () => {
    const text = lawyerAboutText(
      buildLawyerAbout({
        name: "Nurul Huda",
        state: "Johor",
        yearsAtBar: 1,
        practiceAreas: ["Conveyancing"],
        languages: ["Bahasa Melayu"],
        currentYear: 2026,
      })
    );
    expect(text).toBe(
      "Nurul Huda is an Advocate & Solicitor in Johor. " +
        "Recorded with 1 year at the Malaysian Bar. " +
        "Listed practice area: Conveyancing. " +
        "Language listed on the profile: Bahasa Melayu."
    );
  });

  test("never emits quality claims, reviews, ratings, or win/loss words", () => {
    const forbidden = /\b(best|top|leading|expert|experienced|award|win|won|loss|lost|review|reviews|rating|ratings|stars)\b/i;
    fc.assert(
      fc.property(
        fc.record({
          name: fc.constantFrom("Tan Wei Ming", "Aishah binti Ali", "Rajan a/l Subramaniam"),
          designation: fc.option(fc.constantFrom("Partner", "Associate", "Consultant"), { nil: null }),
          firmName: fc.option(fc.constantFrom("Skrine", "Zaid Ibrahim & Co"), { nil: null }),
          city: fc.option(fc.constantFrom("Ipoh", "Petaling Jaya", "George Town"), { nil: null }),
          state: fc.option(fc.constantFrom("Perak", "Selangor", "Penang"), { nil: null }),
          yearsAtBar: fc.option(fc.integer({ min: 1, max: 45 }), { nil: null }),
          practiceAreas: fc.array(fc.constantFrom("Family Law", "Conveyancing", "Criminal Law"), { maxLength: 3 }),
          credentials: fc.array(fc.constantFrom("Commissioner for Oaths", "Notary Public", "Peguam Syarie"), { maxLength: 2 }),
          languages: fc.array(fc.constantFrom("English", "Bahasa Melayu", "Mandarin", "Tamil"), { maxLength: 3 }),
        }),
        (input) => {
          const text = lawyerAboutText(buildLawyerAbout({ ...input, currentYear: 2026 }));
          expect(text).not.toMatch(forbidden);
        }
      ),
      { numRuns: 50 }
    );
  });
});
