import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import fc from "fast-check";
import {
  getCaseArticleSchema,
  getCollectionItemListSchema,
  getFirmGraphSchema,
  getHomeGraphSchema,
  getLawyerGraphSchema,
  getStaticPageSchema,
  getToolSchema,
  stripEmpty,
  type JsonLdGraph,
} from "./schema";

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

/** Recursively asserts zero null, undefined, or empty string values anywhere in a JSON-LD object. */
function assertNoEmptyValues(node: unknown, path = "$"): void {
  expect(node, `${path} should not be null`).not.toBeNull();
  expect(node, `${path} should not be undefined`).not.toBeUndefined();
  if (typeof node === "string") {
    expect(node.trim().length, `${path} should not be empty string`).toBeGreaterThan(0);
    expect(node, `${path} should never contain legacy domain`).not.toMatch(/lawkita\.my/i);
    expect(node, `${path} should never reference retired /api/og`).not.toContain("/api/og/");
    return;
  }
  if (Array.isArray(node)) {
    for (let i = 0; i < node.length; i++) {
      assertNoEmptyValues(node[i], `${path}[${i}]`);
    }
    return;
  }
  if (typeof node === "object") {
    for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
      assertNoEmptyValues(value, `${path}.${key}`);
    }
  }
}

/** Asserts no forbidden Schema.org types or invalid properties appear anywhere in the graph. */
function assertValidLawKitaGraph(graph: JsonLdGraph): void {
  expect(graph["@context"]).toBe("https://schema.org");
  expect(Array.isArray(graph["@graph"])).toBe(true);
  expect(graph["@graph"].length).toBeGreaterThan(0);
  assertNoEmptyValues(graph);

  const json = JSON.stringify(graph);
  expect(json).not.toContain('"LegalCase"');
  expect(json).not.toContain("AggregateRating");
  expect(json).not.toContain("aggregateRating");
  expect(json).not.toContain("hasOccupationalExperience");
  expect(json).not.toContain("experienceInPlaceOfEducation");
  expect(json).not.toMatch(/read reviews|reviews and ratings/i);

  for (const node of graph["@graph"]) {
    // No duplicate @context nested inside @graph nodes
    expect(node["@context"]).toBeUndefined();
    // Never emit invalid serviceType on LegalService
    if (node["@type"] === "LegalService") {
      expect(node["serviceType"]).toBeUndefined();
      expect(typeof node["image"]).toBe("string");
    }
    // Never emit Person-only properties on Attorney
    expect(node["@type"]).not.toBe("Attorney");
  }
}

describe("stripEmpty", () => {
  test("strips null, undefined, whitespace strings, empty arrays, and empty objects recursively", () => {
    const cleaned = stripEmpty({
      keep: "hello",
      zero: 0,
      bool: false,
      nullVal: null,
      undefVal: undefined,
      blank: "   ",
      emptyArr: [null, "", undefined],
      emptyObj: { a: null, b: " " },
      nested: { ok: "yes", drop: null },
    });
    expect(cleaned).toEqual({
      keep: "hello",
      zero: 0,
      bool: false,
      nested: { ok: "yes" },
    });
  });
});

describe("getHomeGraphSchema", () => {
  test("links WebSite to Organization via @id and evaluates APP_URL per call", () => {
    const prev = process.env.APP_URL;
    process.env.APP_URL = "https://staging.lawkita.com";
    try {
      const schema = getHomeGraphSchema();
      assertValidLawKitaGraph(schema);

      const org = schema["@graph"].find((n) => n["@type"] === "Organization");
      const site = schema["@graph"].find((n) => n["@type"] === "WebSite");
      expect(org?.["@id"]).toBe("https://staging.lawkita.com/#org");
      expect(site?.["@id"]).toBe("https://staging.lawkita.com/#website");
      expect(site?.["publisher"]).toEqual({ "@id": "https://staging.lawkita.com/#org" });
      expect(site?.["inLanguage"]).toBe("en-MY");
    } finally {
      if (prev === undefined) delete process.env.APP_URL;
      else process.env.APP_URL = prev;
    }
  });

  test("supports Bahasa Malaysia locale override", () => {
    const schema = getHomeGraphSchema({ inLanguage: "ms-MY", url: "/ms" });
    assertValidLawKitaGraph(schema);
    const site = schema["@graph"].find((n) => n["@type"] === "WebSite");
    expect(site?.["inLanguage"]).toBe("ms-MY");
    expect(site?.["url"]).toBe("https://lawkita.com/ms");
  });
});

describe("getLawyerGraphSchema", () => {
  test("emits valid ProfilePage + Person linked to firm LegalService, real credentials, and only real languages", () => {
    const schema = getLawyerGraphSchema({
      name: "Tan Wei Ming",
      slug: "tan-wei-ming",
      designation: "Partner",
      description: "Tan Wei Ming is a Partner at Akberdin & Co in Ipoh, Perak.",
      photo: "/api/og/lawyer/tan-wei-ming", // retired URL must be dropped
      email: "twm@example.com",
      phone: "+605-2541234",
      linkedin: "https://www.linkedin.com/in/tan-wei-ming",
      address: "12 Jalan Sultan Idris Shah",
      city: "Ipoh",
      state: "Perak",
      firmName: "Akberdin & Co",
      firmSlug: "akberdin-co",
      isMalaysianBarMember: true,
      barMembershipNumber: "BC/T/1234",
      barAdmissionDate: new Date("2012-07-01T00:00:00Z"),
      qualification: "LL.B (Hons) University of Malaya",
      education: [{ institution: "University of Malaya", degree: "LL.B" }],
      practiceAreas: ["Conveyancing", "Probate"],
      credentials: ["Commissioner for Oaths", "Notary Public"],
      languages: ["English", "Mandarin"],
      updatedAt: new Date("2026-11-20T08:00:00Z"),
      breadcrumbs: [
        { name: "Home", url: "/" },
        { name: "Lawyers", url: "/lawyers" },
        { name: "Tan Wei Ming", url: "/lawyers/tan-wei-ming" },
      ],
    });

    assertValidLawKitaGraph(schema);

    const profilePage = schema["@graph"].find((n) => n["@type"] === "ProfilePage");
    const person = schema["@graph"].find((n) => n["@type"] === "Person");
    const breadcrumbs = schema["@graph"].find((n) => n["@type"] === "BreadcrumbList");

    expect(profilePage?.["mainEntity"]).toEqual({ "@id": "https://lawkita.com/lawyers/tan-wei-ming#person" });
    expect(profilePage?.["dateModified"]).toBe("2026-11-20T08:00:00.000Z");

    expect(person?.["@id"]).toBe("https://lawkita.com/lawyers/tan-wei-ming#person");
    expect(person?.["image"]).toBeUndefined(); // retired /api/og rejected
    expect(person?.["worksFor"]).toEqual({
      "@type": "LegalService",
      "@id": "https://lawkita.com/firms/akberdin-co#org",
      name: "Akberdin & Co",
      url: "https://lawkita.com/firms/akberdin-co",
    });
    expect(person?.["knowsLanguage"]).toEqual(["English", "Mandarin"]);
    expect(person?.["knowsAbout"]).toEqual(["Conveyancing", "Probate"]);
    expect(Array.isArray(person?.["hasCredential"])).toBe(true);
    expect((person?.["hasCredential"] as unknown[]).length).toBe(4); // Bar + 2 credentials + qualification
    expect(breadcrumbs).toBeDefined();
  });

  test("omits knowsLanguage when no real languages exist and strips all nulls on sparse profile", () => {
    const schema = getLawyerGraphSchema({
      name: "Lim Kok Wah",
      slug: "lim-kok-wah",
      email: null,
      phone: null,
      firmName: null,
      languages: [],
      credentials: null,
      practiceAreas: [],
    });
    assertValidLawKitaGraph(schema);

    const person = schema["@graph"].find((n) => n["@type"] === "Person");
    // No source supports Malaysian Bar membership: neutral title, no memberOf.
    expect(person?.["jobTitle"]).toBe("Lawyer");
    expect(person?.["memberOf"]).toBeUndefined();
    expect(JSON.stringify(schema)).not.toContain("Malaysian Bar");
    expect(person?.["knowsLanguage"]).toBeUndefined();
    expect(person?.["worksFor"]).toBeUndefined();
    expect(person?.["address"]).toBeUndefined();
    expect(person?.["hasCredential"]).toBeUndefined();
  });
});

describe("getFirmGraphSchema", () => {
  test("emits LegalService with image fallback, knowsAbout (no serviceType), and employee @id refs", () => {
    const schema = getFirmGraphSchema({
      name: "Majid & Chen",
      slug: "majid-chen",
      city: "Subang Jaya",
      state: "Selangor",
      address: "18 Jalan SS15/4",
      postcode: "47500",
      latitude: 3.0758,
      longitude: 101.5881,
      phone: "03-56311234",
      foundedYear: 1995,
      lawyerCount: 8,
      practiceAreas: ["Conveyancing", "Corporate & Commercial"],
      employees: [
        { name: "Ahmad Majid", slug: "ahmad-majid" },
        { name: "Chen Mei Ling", slug: "chen-mei-ling" },
      ],
      rankings: ["Chambers Asia-Pacific"],
    });
    assertValidLawKitaGraph(schema);

    const firm = schema["@graph"].find((n) => n["@type"] === "LegalService");
    expect(firm?.["@id"]).toBe("https://lawkita.com/firms/majid-chen#org");
    expect(firm?.["image"]).toBe("https://lawkita.com/og-default.png");
    expect(firm?.["logo"]).toBeUndefined();
    expect(firm?.["serviceType"]).toBeUndefined();
    expect(firm?.["knowsAbout"]).toEqual(["Conveyancing", "Corporate & Commercial"]);
    expect(firm?.["employee"]).toEqual([
      {
        "@type": "Person",
        "@id": "https://lawkita.com/lawyers/ahmad-majid#person",
        name: "Ahmad Majid",
        url: "https://lawkita.com/lawyers/ahmad-majid",
      },
      {
        "@type": "Person",
        "@id": "https://lawkita.com/lawyers/chen-mei-ling#person",
        name: "Chen Mei Ling",
        url: "https://lawkita.com/lawyers/chen-mei-ling",
      },
    ]);
    expect(firm?.["hasMap"]).toBe("https://www.google.com/maps/search/?api=1&query=3.0758,101.5881");
  });
});

describe("getCollectionItemListSchema", () => {
  test("emits CollectionPage + ItemList with real numberOfItems and continuous ListItem positions", () => {
    const schema = getCollectionItemListSchema({
      name: "Family Law Lawyers in Selangor",
      description: "Bar-registered family law lawyers in Selangor.",
      url: "/lawyers/practice-area/family-law/selangor?page=2",
      totalItems: 142,
      startPosition: 21,
      items: [
        { name: "Lawyer A", url: "/lawyers/lawyer-a" },
        { name: "Lawyer B", url: "/lawyers/lawyer-b" },
      ],
    });
    assertValidLawKitaGraph(schema);

    const collection = schema["@graph"].find((n) => n["@type"] === "CollectionPage");
    const list = schema["@graph"].find((n) => n["@type"] === "ItemList");
    expect(collection?.["mainEntity"]).toEqual({ "@id": list?.["@id"] });
    expect(list?.["numberOfItems"]).toBe(142);
    expect(list?.["itemListElement"]).toEqual([
      { "@type": "ListItem", position: 21, name: "Lawyer A", url: "https://lawkita.com/lawyers/lawyer-a" },
      { "@type": "ListItem", position: 22, name: "Lawyer B", url: "https://lawkita.com/lawyers/lawyer-b" },
    ]);
  });
});

describe("getCaseArticleSchema", () => {
  test("emits valid Article with author, publisher, image fallback, and zero LegalCase", () => {
    const schema = getCaseArticleSchema({
      headline: "Public Prosecutor v Example",
      description: "Summary of Malaysian High Court proceedings.",
      url: "/cases/pp-v-example",
      image: null,
      datePublished: new Date("2025-05-01T00:00:00Z"),
      dateModified: new Date("2026-10-01T00:00:00Z"),
      caseNumber: "WA-45-12-2024",
      court: "High Court Kuala Lumpur",
      mentions: [{ name: "Siti Aminah", slug: "siti-aminah" }],
    });
    assertValidLawKitaGraph(schema);

    const article = schema["@graph"].find((n) => n["@type"] === "Article");
    expect(article?.["image"]).toBe("https://lawkita.com/og-default.png");
    expect(article?.["author"]).toMatchObject({ "@type": "Organization", name: "LawKita" });
    expect(article?.["publisher"]).toMatchObject({ "@type": "Organization", name: "LawKita" });
    expect(article?.["about"]).toEqual({
      "@type": "Thing",
      name: "Public Prosecutor v Example",
      identifier: "WA-45-12-2024",
      description: "Court proceeding in High Court Kuala Lumpur",
    });
    expect(article?.["mentions"]).toEqual([
      {
        "@type": "Person",
        "@id": "https://lawkita.com/lawyers/siti-aminah#person",
        name: "Siti Aminah",
        url: "https://lawkita.com/lawyers/siti-aminah",
      },
    ]);
  });
});

describe("getToolSchema & getStaticPageSchema", () => {
  test("getToolSchema emits WebApplication with dateModified and free MYR offer", () => {
    const schema = getToolSchema({
      name: "Stamp Duty Calculator Malaysia",
      description: "Calculate MOT and loan agreement stamp duty under Stamp Act 1949.",
      url: "/tools/stamp-duty-calculator",
      dateModified: "2026-11-26",
      faqs: [{ question: "How is MOT stamp duty calculated?", answer: "It follows tiered ad valorem bands." }],
    });
    assertValidLawKitaGraph(schema);

    const app = schema["@graph"].find((n) => n["@type"] === "WebApplication");
    const faq = schema["@graph"].find((n) => n["@type"] === "FAQPage");
    expect(app?.["dateModified"]).toBe("2026-11-26");
    expect(app?.["isAccessibleForFree"]).toBe(true);
    expect(app?.["offers"]).toEqual({ "@type": "Offer", price: "0", priceCurrency: "MYR" });
    expect(faq).toBeDefined();
  });

  test("getStaticPageSchema emits AboutPage and ContactPage linked to #org and #website", () => {
    const about = getStaticPageSchema({
      type: "AboutPage",
      name: "About LawKita",
      description: "About Malaysia's lawyer and law firm directory.",
      url: "/about",
    });
    assertValidLawKitaGraph(about);
    expect(about["@graph"][0]["@type"]).toBe("AboutPage");

    const contact = getStaticPageSchema({
      type: "ContactPage",
      name: "Contact LawKita",
      description: "Contact the LawKita directory team.",
      url: "/contact",
    });
    assertValidLawKitaGraph(contact);
    expect(contact["@graph"][0]["@type"]).toBe("ContactPage");
  });
});

describe("property tests: schemas never emit null/undefined or forbidden keys", () => {
  test("getLawyerGraphSchema holds invariants across arbitrary nullable inputs", () => {
    fc.assert(
      fc.property(
        fc.record({
          name: fc.string({ minLength: 1, maxLength: 60 }).filter((s) => s.trim().length > 0 && !/lawkita\.my/i.test(s)),
          slug: fc.stringMatching(/^[a-z0-9-]{1,30}$/),
          firmName: fc.option(fc.string({ maxLength: 40 }).filter((s) => !/lawkita\.my/i.test(s)), { nil: null }),
          city: fc.option(fc.string({ maxLength: 30 }).filter((s) => !/lawkita\.my/i.test(s)), { nil: null }),
          state: fc.option(fc.string({ maxLength: 30 }).filter((s) => !/lawkita\.my/i.test(s)), { nil: null }),
          languages: fc.option(fc.array(fc.string({ maxLength: 20 }).filter((s) => !/lawkita\.my/i.test(s)), { maxLength: 4 }), { nil: null }),
          credentials: fc.option(fc.array(fc.string({ maxLength: 30 }).filter((s) => !/lawkita\.my/i.test(s)), { maxLength: 4 }), { nil: null }),
          practiceAreas: fc.option(fc.array(fc.string({ maxLength: 30 }).filter((s) => !/lawkita\.my/i.test(s)), { maxLength: 4 }), { nil: null }),
        }),
        (input) => {
          const schema = getLawyerGraphSchema(input);
          assertValidLawKitaGraph(schema);
        }
      ),
      { numRuns: 50 }
    );
  });
});
