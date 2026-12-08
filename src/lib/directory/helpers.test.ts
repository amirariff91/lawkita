import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import fc from "fast-check";
import {
  bankPanelSlug,
  buildCaseArticleSchema,
  buildDirectoryCollectionSchema,
  buildFirmProfileSchema,
  buildLawyerNeutralSummary,
  resolveLawyerRole,
  buildLawyerProfileGraphSchema,
  buildPageHref,
  buildPaginationNumbers,
  buildStaticPageSchema,
  isFirmIndexable,
  languageHubSlug,
  mergeRingNeighbors,
  stripNullish,
} from "./helpers";
import { resolvePaginationState } from "@/lib/search/search-params";
import type { LawyerWithRelations } from "@/types/lawyer";
import type { FirmWithStats } from "@/lib/db/queries/firms";
import type { CaseWithRelations } from "@/types/case";

function assertNoNullishValues(value: unknown, path = "$"): void {
  expect(value, `unexpected null/undefined at ${path}`).not.toBeNull();
  expect(value, `unexpected undefined at ${path}`).not.toBeUndefined();
  if (Array.isArray(value)) {
    value.forEach((item, index) => assertNoNullishValues(item, `${path}[${index}]`));
  } else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      assertNoNullishValues(v, `${path}.${k}`);
    }
  }
}

describe("deterministic ring-hash neighbor merging", () => {
  test("wraps around from end of slug list to start and excludes self", () => {
    const all = [
      { id: "1", slug: "a" },
      { id: "2", slug: "b" },
      { id: "3", slug: "c" },
      { id: "4", slug: "d" },
      { id: "5", slug: "e" },
    ];
    // For slug "d" (id "4"), after = ["e"], before = ["a", "b", "c"]
    const result = mergeRingNeighbors(
      all.filter((x) => x.slug > "d"),
      all.filter((x) => x.slug < "d"),
      "4",
      3
    );
    expect(result.map((x) => x.slug)).toEqual(["e", "a", "b"]);
  });

  test("deduplicates entries and respects limit", () => {
    const result = mergeRingNeighbors(
      [{ id: "2" }, { id: "2" }, { id: "1" }],
      [{ id: "3" }, { id: "4" }],
      "1",
      2
    );
    expect(result.map((x) => x.id)).toEqual(["2", "3"]);
  });

  test("property: ring linking produces 0% orphans and uniform in-degree across any N >= 2 entities", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 2, max: 40 }),
        fc.integer({ min: 1, max: 6 }),
        (n, limit) => {
          const items = Array.from({ length: n }, (_, i) => ({
            id: `id-${i}`,
            slug: `slug-${String(i).padStart(3, "0")}`,
          }));
          const inDegree = new Map<string, number>(items.map((x) => [x.id, 0]));
          const expectedDegree = Math.min(limit, n - 1);

          for (const current of items) {
            const after = items.filter((x) => x.slug > current.slug).slice(0, limit);
            const remaining = limit - after.length;
            const before =
              remaining > 0
                ? items.filter((x) => x.slug < current.slug).slice(0, remaining)
                : [];
            const neighbors = mergeRingNeighbors(after, before, current.id, limit);

            expect(neighbors).toHaveLength(expectedDegree);
            expect(neighbors.some((x) => x.id === current.id)).toBe(false);
            for (const neighbor of neighbors) {
              inDegree.set(neighbor.id, (inDegree.get(neighbor.id) ?? 0) + 1);
            }
          }

          for (const count of inDegree.values()) {
            expect(count).toBe(expectedDegree);
          }
        }
      )
    );
  });
});

describe("thin-firm indexability guard", () => {
  test("indexes any firm with at least 1 lawyer even without address/phone", () => {
    expect(isFirmIndexable({ lawyerCount: 1, address: null, phone: null })).toBe(true);
    expect(isFirmIndexable({ lawyerCount: 5, address: "", phone: "" })).toBe(true);
  });

  test("indexes 0-lawyer firm when an address OR a phone is present", () => {
    expect(
      isFirmIndexable({
        lawyerCount: 0,
        address: "12 Jalan Sultan, Kuala Lumpur",
        phone: "03-2070 1234",
      })
    ).toBe(true);
    // Address-only firms (e.g. /firms/faizul-hilmy-chew-johor-bahru) must stay indexable.
    expect(isFirmIndexable({ lawyerCount: 0, address: "KL", phone: null })).toBe(true);
    expect(isFirmIndexable({ lawyerCount: 0, address: "12 Jalan Ampang", phone: "  " })).toBe(true);
    expect(isFirmIndexable({ lawyerCount: 0, address: "   ", phone: "03-12345678" })).toBe(true);
    expect(isFirmIndexable({ lawyerCount: 0, address: null, phone: "03-12345678" })).toBe(true);
  });

  test("marks only truly empty 0-lawyer stubs (neither address nor phone) noindex", () => {
    expect(isFirmIndexable({ lawyerCount: 0, address: null, phone: null })).toBe(false);
    expect(isFirmIndexable({ lawyerCount: 0, address: "", phone: "" })).toBe(false);
    expect(isFirmIndexable({ lawyerCount: 0, address: "   ", phone: "\t" })).toBe(false);
    expect(isFirmIndexable({ lawyerCount: Number.NaN, address: null, phone: null })).toBe(false);
  });
});

describe("pagination URL helpers & strict pagination state", () => {
  test("buildPageHref omits page=1 and preserves non-empty query params", () => {
    const params = new URLSearchParams("state=Selangor&page=3&query=");
    expect(buildPageHref("/lawyers", 1, params)).toBe("/lawyers?state=Selangor");
    expect(buildPageHref("/lawyers", 2, params)).toBe("/lawyers?state=Selangor&page=2");
    expect(buildPageHref("/lawyers", 1)).toBe("/lawyers");
    expect(buildPageHref("/lawyers", 4)).toBe("/lawyers?page=4");
  });

  test("buildPaginationNumbers inserts ellipses on large ranges", () => {
    expect(buildPaginationNumbers(1, 1)).toEqual([]);
    expect(buildPaginationNumbers(2, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(buildPaginationNumbers(10, 20)).toEqual([1, "ellipsis", 9, 10, 11, "ellipsis", 20]);
    expect(buildPaginationNumbers(1, 20)).toEqual([1, 2, 3, 4, "ellipsis", 20]);
  });

  test("resolvePaginationState blocks malformed and out-of-range page canonicals", () => {
    expect(resolvePaginationState("/firms", "2", 10)).toEqual({
      page: 2,
      isMalformed: false,
      isOutOfRange: false,
      canonicalPath: "/firms?page=2",
    });
    expect(resolvePaginationState("/firms", "11", 10).isOutOfRange).toBe(true);
    expect(resolvePaginationState("/firms", "11", 10).canonicalPath).toBe("/firms");
    expect(resolvePaginationState("/cases", "-5", 3).isMalformed).toBe(true);
    expect(resolvePaginationState("/cases", "-5", 3).canonicalPath).toBe("/cases");
  });
});

describe("slug helpers", () => {
  test("bankPanelSlug maps Malaysian banks to canonical slugs", () => {
    expect(bankPanelSlug("Maybank")).toBe("maybank");
    expect(bankPanelSlug("CIMB Bank")).toBe("cimb");
    expect(bankPanelSlug("Public Bank")).toBe("public-bank");
    expect(bankPanelSlug("Hong Leong Bank")).toBe("hong-leong");
    expect(bankPanelSlug("LPPSA")).toBe("lppsa");
    expect(bankPanelSlug("Custom Bank Bhd")).toBe("custom-bank-bhd");
  });

  test("languageHubSlug normalizes language names", () => {
    expect(languageHubSlug("Bahasa Malaysia")).toBe("bahasa-malaysia");
    expect(languageHubSlug("Mandarin")).toBe("mandarin");
  });
});

describe("factual neutral lawyer summary", () => {
  test("generates factual summary strictly from provided fields without inventing claims", () => {
    const summary = buildLawyerNeutralSummary({
      name: "Siti Aminah binti Ali",
      designation: "Partner",
      firmName: "Aminah & Co",
      city: "Petaling Jaya",
      state: "Selangor",
      barAdmissionDate: new Date("2015-03-10T00:00:00+08:00"),
      yearsAtBar: 11,
      practiceAreas: ["Family Law", "Conveyancing"],
      credentials: ["Commissioner for Oaths"],
      languages: ["English", "Bahasa Malaysia"],
      isMalaysianBarMember: true,
    });
    expect(summary).toContain("Siti Aminah binti Ali is a Partner at Aminah & Co in Petaling Jaya, Selangor.");
    expect(summary).toContain("Admitted to the Malaysian Bar in 2015 (11 years at the Bar).");
    expect(summary).toContain("Listed practice areas include Family Law and Conveyancing.");
    expect(summary).toContain("Recorded appointments and panels: Commissioner for Oaths.");
    expect(summary).toContain("Languages listed: English and Bahasa Malaysia.");
    expect(summary.toLowerCase()).not.toContain("best");
    expect(summary.toLowerCase()).not.toContain("rating");
    expect(summary.toLowerCase()).not.toContain("win");
  });

  test("sparse record stays concise and factual", () => {
    const summary = buildLawyerNeutralSummary({ name: "Tan Wei Ming", isMalaysianBarMember: true });
    expect(summary).toBe("Tan Wei Ming is an Advocate & Solicitor in Malaysia.");
  });

  test("never states Malaysian Bar membership or the A&S title without a supporting record", () => {
    const unknown = buildLawyerNeutralSummary({
      name: "Tan Wei Ming",
      barAdmissionDate: new Date("2015-03-10T00:00:00+08:00"),
      yearsAtBar: 11,
    });
    expect(unknown).toBe("Tan Wei Ming is a Lawyer in Malaysia. Admitted to practice in 2015 (11 years since admission).");
    expect(unknown).not.toContain("Malaysian Bar");
    expect(unknown).not.toContain("Advocate & Solicitor");

    const sabah = buildLawyerNeutralSummary({
      name: "Jane Lim",
      city: "Kota Kinabalu",
      state: "Sabah",
      professionalTitle: "Advocate (Sabah)",
      yearsAtBar: 4,
      isMalaysianBarMember: false,
    });
    expect(sabah).toContain("Jane Lim is an Advocate (Sabah) in Kota Kinabalu, Sabah.");
    expect(sabah).toContain("Recorded with 4 years since admission.");
    expect(sabah).not.toContain("Malaysian Bar");

    const syarie = buildLawyerNeutralSummary({ name: "Ahmad bin Ali", professionalTitle: "Peguam Syarie" });
    expect(syarie).toBe("Ahmad bin Ali is a Peguam Syarie in Malaysia.");
  });

  test("resolveLawyerRole prefers designation, then the recorded title, then a safe default", () => {
    expect(resolveLawyerRole({ designation: " Partner ", professionalTitle: "Advocate (Sabah)" })).toBe("Partner");
    expect(resolveLawyerRole({ professionalTitle: "Advocate (Sarawak)", isMalaysianBarMember: false })).toBe("Advocate (Sarawak)");
    expect(resolveLawyerRole({ isMalaysianBarMember: true })).toBe("Advocate & Solicitor");
    expect(resolveLawyerRole({})).toBe("Lawyer");
  });
});

describe("Schema.org JSON-LD builders", () => {
  let prevAppUrl: string | undefined;
  let prevNextAppUrl: string | undefined;

  beforeEach(() => {
    prevAppUrl = process.env.APP_URL;
    prevNextAppUrl = process.env.NEXT_PUBLIC_APP_URL;
    delete process.env.APP_URL;
    delete process.env.NEXT_PUBLIC_APP_URL;
  });

  afterEach(() => {
    if (prevAppUrl !== undefined) process.env.APP_URL = prevAppUrl;
    else delete process.env.APP_URL;
    if (prevNextAppUrl !== undefined) process.env.NEXT_PUBLIC_APP_URL = prevNextAppUrl;
    else delete process.env.NEXT_PUBLIC_APP_URL;
  });
  test("stripNullish removes nested null/undefined and empty collections", () => {
    const cleaned = stripNullish<Record<string, unknown>>({
      a: 1,
      b: null,
      c: undefined,
      d: [],
      e: { f: null },
    });
    expect(cleaned).toEqual({ a: 1 });
  });

  test("buildLawyerProfileGraphSchema emits valid ProfilePage + Person graph with zero nulls and no Attorney/AggregateRating", () => {
    const mockLawyer = {
      id: "lawyer-1",
      slug: "siti-aminah",
      name: "SITI AMINAH BINTI ALI",
      email: "siti@example.com",
      phone: "03-1234 5678",
      photo: "//evil.com/bad.jpg",
      bio: null,
      barMembershipNumber: "BC/S/1234",
      barAdmissionDate: new Date("2016-06-01T00:00:00Z"),
      barStatus: "active",
      state: "Selangor",
      city: "Subang Jaya",
      address: "10 Jalan SS15",
      primaryFirmId: "firm-1",
      firmName: "AMINAH & CO",
      firmSlug: "aminah-co-subang-jaya",
      isMalaysianBarMember: true,
      professionalTitle: "Advocate & Solicitor",
      isVerified: true,
      isClaimed: true,
      isActive: true,
      verifiedAt: null,
      claimedAt: null,
      subscriptionTier: "free",
      subscriptionExpiresAt: null,
      yearsAtBar: 10,
      courtAppearances: 0,
      reviewCount: 5,
      averageRating: "4.9",
      responseRate: null,
      avgResponseTimeHours: null,
      caseAssociationOptOut: false,
      optOutRequestedAt: null,
      lastScrapedAt: null,
      designation: "Partner",
      qualification: "LL.B (Hons) UM",
      linkedin: "https://www.linkedin.com/in/siti",
      languages: [],
      credentials: ["Commissioner for Oaths"],
      rankings: null,
      standingNote: null,
      standingSourceUrl: null,
      importedAt: null,
      createdAt: new Date("2025-01-01T00:00:00Z"),
      updatedAt: new Date("2026-01-01T00:00:00Z"),
      practiceAreas: [
        {
          experienceLevel: "expert",
          yearsExperience: 10,
          practiceArea: {
            id: "pa-1",
            name: "Family Law",
            slug: "family-law",
            description: null,
            icon: null,
            parentId: null,
            level: 1,
            isUserFacing: true,
            seoContent: null,
            createdAt: new Date("2025-01-01T00:00:00Z"),
          },
        },
      ],
      education: [
        {
          id: "edu-1",
          institution: "University of Malaya",
          degree: "LL.B (Hons)",
          field: "Law",
          graduationYear: 2015,
        },
      ],
      cases: [],
    } as unknown as LawyerWithRelations;

    const schema = buildLawyerProfileGraphSchema(
      mockLawyer,
      "https://lawkita.com/lawyers/siti-aminah"
    );
    assertNoNullishValues(schema);

    const serialized = JSON.stringify(schema);
    expect(serialized).not.toContain("Attorney");
    expect(serialized).not.toContain("hasOccupationalExperience");
    expect(serialized).not.toContain("experienceInPlaceOfEducation");
    expect(serialized).not.toContain("evil.com");
    expect(serialized).not.toContain("knowsLanguage");

    const graph = schema["@graph"] as Record<string, unknown>[];
    expect(graph.map((node) => node["@type"])).toEqual(["ProfilePage", "Person"]);
    expect(graph[1].name).toBe("Siti Aminah binti Ali");
    expect((graph[1].worksFor as Record<string, unknown>)["@type"]).toBe("LegalService");
    expect((graph[1].worksFor as Record<string, unknown>)["@id"]).toBe(
      "https://lawkita.com/firms/aminah-co-subang-jaya#org"
    );
    expect((graph[1].memberOf as Record<string, unknown>).name).toBe("Malaysian Bar");

    // A lawyer the record does not place with the Malaysian Bar (for example a
    // Sabah advocate): no memberOf, no "High Court of Malaya", no Malaysian Bar.
    const sabahSchema = buildLawyerProfileGraphSchema(
      {
        ...mockLawyer,
        designation: null,
        barMembershipNumber: null,
        isVerified: false,
        isMalaysianBarMember: false,
        professionalTitle: "Advocate (Sabah)",
      },
      "https://lawkita.com/lawyers/siti-aminah"
    );
    assertNoNullishValues(sabahSchema);
    const sabahPerson = (sabahSchema["@graph"] as Record<string, unknown>[])[1];
    expect(sabahPerson.jobTitle).toBe("Advocate (Sabah)");
    expect(sabahPerson.memberOf).toBeUndefined();
    const sabahSerialized = JSON.stringify(sabahSchema);
    expect(sabahSerialized).not.toContain("Malaysian Bar");
    expect(sabahSerialized).not.toContain("High Court of Malaya");
    expect(sabahSerialized).toContain("Professional Admission");
  });

  test("buildFirmProfileSchema emits LegalService with image fallback, knowsAbout, employee refs, and zero serviceType", () => {
    const mockFirm: FirmWithStats = {
      id: "firm-1",
      name: "MAJID & CHEN",
      slug: "majid-chen-subang-jaya",
      description: null,
      logo: null,
      address: "12 Jalan SS15/4",
      state: "Selangor",
      city: "Subang Jaya",
      phone: "03-5633 1234",
      email: "info@majidchen.com",
      website: "https://majidchen.com",
      lawyerCount: 1,
      avgYearsExperience: 12,
      practiceAreas: ["Conveyancing", "Corporate & Commercial"],
      lawyers: [
        {
          id: "l-1",
          slug: "ahmad-majid",
          name: "AHMAD MAJID",
          photo: null,
          bio: null,
          state: "Selangor",
          city: "Subang Jaya",
          firmName: "MAJID & CHEN",
          isVerified: true,
          isClaimed: false,
          subscriptionTier: "free",
          yearsAtBar: 12,
          reviewCount: 0,
          averageRating: null,
          responseRate: null,
          practiceAreas: ["Conveyancing"],
          barStatus: "active",
          barMembershipNumber: null,
          lastScrapedAt: null,
        },
      ],
      practiceAreaLinks: [{ name: "Conveyancing", slug: "conveyancing" }],
      lawyerCredentials: [],
      earliestAdmissionYear: 2014,
    };

    const schema = buildFirmProfileSchema(
      mockFirm,
      "https://lawkita.com/firms/majid-chen-subang-jaya"
    );
    assertNoNullishValues(schema);
    expect(schema["@type"]).toBe("LegalService");
    expect(schema.image).toBe("https://lawkita.com/og-default.png");
    expect(schema.knowsAbout).toEqual(["Conveyancing", "Corporate & Commercial"]);
    expect("serviceType" in schema).toBe(false);
    expect((schema.employee as Record<string, unknown>[])[0]["@id"]).toBe(
      "https://lawkita.com/lawyers/ahmad-majid#person"
    );
  });

  test("buildCaseArticleSchema emits valid Article with author, publisher, image fallback, and zero LegalCase", () => {
    const mockCase = {
      id: "case-1",
      slug: "landmark-case-2024",
      title: "Public Prosecutor v Example",
      subtitle: "High Court ruling",
      description: "Summary of proceedings.",
      category: "constitutional",
      caseNumber: "WA-22NCC-123-01/2024",
      citation: "[2024] MLJU 456",
      court: "High Court Kuala Lumpur",
      alternativeNames: [],
      status: "concluded",
      isPublished: true,
      isFeatured: false,
      verdictSummary: "The High Court dismissed the application.",
      verdictDate: new Date("2024-08-15T00:00:00Z"),
      outcome: "dismissed",
      durationDays: 12,
      witnessCount: 4,
      hearingCount: 6,
      chargeCount: null,
      ogImage: null,
      metaDescription: "Meta summary for case.",
      tags: ["Constitutional"],
      createdAt: new Date("2024-08-01T00:00:00Z"),
      updatedAt: new Date("2024-09-01T00:00:00Z"),
      timeline: [],
      mediaReferences: [],
      lawyers: [
        {
          lawyerId: "l-1",
          role: "defense",
          roleDescription: "Lead counsel",
          isVerified: true,
          lawyer: {
            slug: "tan-wei-ming",
            name: "TAN WEI MING",
            photo: null,
            firmName: "Tan & Partners",
            isVerified: true,
          },
        },
      ],
    } as unknown as CaseWithRelations;

    const schema = buildCaseArticleSchema(
      mockCase,
      "https://lawkita.com/cases/landmark-case-2024",
      "Meta summary for case."
    );
    assertNoNullishValues(schema);
    expect(schema["@type"]).toBe("Article");
    expect(schema.image).toBe("https://lawkita.com/og-default.png");
    expect(schema.author).toBeDefined();
    expect(schema.publisher).toBeDefined();
    expect(JSON.stringify(schema)).not.toContain("LegalCase");
    expect((schema.mentions as Record<string, unknown>[])[0].name).toBe("Tan Wei Ming");
  });

  test("buildDirectoryCollectionSchema & buildStaticPageSchema emit clean structures", () => {
    const collection = buildDirectoryCollectionSchema({
      name: "Find a Lawyer in Malaysia",
      description: "Directory of Malaysian lawyers",
      url: "https://lawkita.com/lawyers?page=2",
      total: 30000,
      startPosition: 21,
      items: [
        { name: "Alice Tan", url: "https://lawkita.com/lawyers/alice-tan" },
        { name: "Bala Subramaniam", url: "https://lawkita.com/lawyers/bala-subramaniam" },
      ],
    });
    assertNoNullishValues(collection);
    expect(collection["@type"]).toBe("CollectionPage");
    const mainEntity = collection.mainEntity as Record<string, unknown>;
    expect(mainEntity.numberOfItems).toBe(30000);
    expect((mainEntity.itemListElement as Record<string, unknown>[])[0].position).toBe(21);
    expect((mainEntity.itemListElement as Record<string, unknown>[])[1].position).toBe(22);

    const about = buildStaticPageSchema({
      type: "AboutPage",
      name: "About LawKita",
      description: "About page",
      url: "https://lawkita.com/about",
    });
    assertNoNullishValues(about);
    expect(about["@type"]).toBe("AboutPage");
  });
});
