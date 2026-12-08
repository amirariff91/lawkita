/**
 * Single-source-of-truth Schema.org JSON-LD `@graph` builders for LawKita.
 *
 * Every builder evaluates `getAppUrl()` per call, produces strict Schema.org
 * types with valid `@id` graph linkage, and strips all `null`, `undefined`,
 * empty-string, and empty-array/object fields before returning.
 */

import { absoluteUrl, getAppUrl } from "@/lib/env";
import { safeHttpUrl, safeImageUrl } from "@/lib/utils/json-ld";

export interface BreadcrumbSchemaItem {
  name: string;
  url: string;
}

export interface JsonLdGraph {
  "@context": "https://schema.org";
  "@graph": Record<string, unknown>[];
}

const DEFAULT_OG_IMAGE_PATH = "/og-default.png";
const SITE_LOGO_PATH = "/logo.png";
const MALAYSIAN_BAR_URL = "https://www.malaysianbar.org.my";
const SITE_DESCRIPTION =
  "Malaysian lawyer and law firm directory covering advocates and solicitors, Sabah and Sarawak advocates, Peguam Syarie, law firms, and free Malaysian legal calculators.";

/**
 * Recursively strips `null`, `undefined`, whitespace-only strings, empty
 * arrays, and empty plain objects so serialized JSON-LD never emits nulls or
 * blank values.
 */
export function stripEmpty(value: unknown): unknown {
  if (value === null || value === undefined) return undefined;
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : undefined;
  }
  if (Array.isArray(value)) {
    const cleaned = value
      .map((item) => stripEmpty(item))
      .filter((item) => item !== undefined);
    return cleaned.length > 0 ? cleaned : undefined;
  }
  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    const result: Record<string, unknown> = {};
    for (const [key, val] of entries) {
      const cleaned = stripEmpty(val);
      if (cleaned !== undefined) {
        result[key] = cleaned;
      }
    }
    return Object.keys(result).length > 0 ? result : undefined;
  }
  return value;
}

function stripRecord(value: Record<string, unknown>): Record<string, unknown> {
  return (stripEmpty(value) as Record<string, unknown> | undefined) ?? {};
}

function cleanUniqueStrings(values: readonly (string | null | undefined)[] | null | undefined): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of values ?? []) {
    const trimmed = raw?.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
  }
  return out;
}

function toIsoDate(value: Date | string | null | undefined): string | undefined {
  if (!value) return undefined;
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return undefined;
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
    const parsed = new Date(trimmed);
    return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
  }
  return Number.isNaN(value.getTime()) ? undefined : value.toISOString();
}

function toIsoDateOnly(value: Date | string | null | undefined): string | undefined {
  const iso = toIsoDate(value);
  if (!iso) return undefined;
  return iso.slice(0, 10);
}

function resolveSafeImage(value: string | null | undefined): string | undefined {
  const safe = safeImageUrl(value);
  return safe ? absoluteUrl(safe) : undefined;
}

function orgId(): string {
  return `${getAppUrl()}/#org`;
}

function websiteId(): string {
  return `${getAppUrl()}/#website`;
}

export function buildOrganizationNode(): Record<string, unknown> {
  const appUrl = getAppUrl();
  return stripRecord({
    "@type": "Organization",
    "@id": orgId(),
    name: "LawKita",
    url: appUrl,
    logo: {
      "@type": "ImageObject",
      url: `${appUrl}${SITE_LOGO_PATH}`,
    },
    description: SITE_DESCRIPTION,
    areaServed: {
      "@type": "Country",
      name: "Malaysia",
    },
    address: {
      "@type": "PostalAddress",
      addressCountry: "MY",
    },
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer support",
      email: "support@lawkita.com",
      areaServed: "MY",
      availableLanguage: ["en", "ms"],
    },
  });
}

export function buildWebsiteNode(options?: {
  inLanguage?: string;
  url?: string;
  description?: string;
}): Record<string, unknown> {
  const appUrl = getAppUrl();
  return stripRecord({
    "@type": "WebSite",
    "@id": websiteId(),
    name: "LawKita",
    url: options?.url ? absoluteUrl(options.url) : appUrl,
    inLanguage: options?.inLanguage ?? "en-MY",
    description: options?.description ?? SITE_DESCRIPTION,
    publisher: { "@id": orgId() },
  });
}

export function buildBreadcrumbListNode(
  items: readonly BreadcrumbSchemaItem[] | undefined
): Record<string, unknown> | undefined {
  if (!items || items.length === 0) return undefined;
  const listItems = items
    .map((item, index) =>
      stripEmpty({
        "@type": "ListItem",
        position: index + 1,
        name: item.name,
        item: absoluteUrl(item.url),
      })
    )
    .filter((entry): entry is Record<string, unknown> => entry !== undefined);
  if (listItems.length === 0) return undefined;
  return {
    "@type": "BreadcrumbList",
    itemListElement: listItems,
  };
}

function wrapGraph(nodes: Array<Record<string, unknown> | undefined>): JsonLdGraph {
  const graph = nodes
    .map((node) => stripEmpty(node))
    .filter((node): node is Record<string, unknown> => node !== undefined);
  return {
    "@context": "https://schema.org",
    "@graph": graph,
  };
}

// ============================================================================
// 1. Home Page (@graph: Organization + WebSite)
// ============================================================================

export interface HomeGraphOptions {
  inLanguage?: string;
  url?: string;
  description?: string;
}

export function getHomeGraphSchema(options?: HomeGraphOptions): JsonLdGraph {
  return wrapGraph([buildOrganizationNode(), buildWebsiteNode(options)]);
}

// ============================================================================
// 2. Lawyer Profile (@graph: ProfilePage + Person [+ BreadcrumbList])
// ============================================================================

export interface LawyerEducationItem {
  institution: string;
  degree?: string | null;
}

export interface LawyerGraphInput {
  name: string;
  slug: string;
  description?: string | null;
  designation?: string | null;
  photo?: string | null;
  email?: string | null;
  phone?: string | null;
  linkedin?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  firmName?: string | null;
  firmSlug?: string | null;
  /** Only true when a source supports Malaysian Bar membership. Defaults to false. */
  isMalaysianBarMember?: boolean;
  /** Title recorded by the source ("Advocate (Sabah)", "Peguam Syarie", ...). */
  professionalTitle?: string | null;
  barMembershipNumber?: string | null;
  barAdmissionDate?: Date | string | null;
  qualification?: string | null;
  education?: readonly LawyerEducationItem[] | null;
  practiceAreas?: readonly string[] | null;
  credentials?: readonly string[] | null;
  languages?: readonly string[] | null;
  updatedAt?: Date | string | null;
  inLanguage?: string;
  breadcrumbs?: readonly BreadcrumbSchemaItem[];
}

export function getLawyerGraphSchema(input: LawyerGraphInput): JsonLdGraph {
  const lawyerUrl = absoluteUrl(`/lawyers/${input.slug}`);
  const personId = `${lawyerUrl}#person`;
  const firmUrl = input.firmSlug?.trim() ? absoluteUrl(`/firms/${input.firmSlug.trim()}`) : undefined;

  const hasAddress = Boolean(input.address?.trim() || input.city?.trim() || input.state?.trim());
  const addressNode = hasAddress
    ? stripEmpty({
        "@type": "PostalAddress",
        streetAddress: input.address,
        addressLocality: input.city,
        addressRegion: input.state,
        addressCountry: "MY",
      })
    : undefined;

  const worksForNode = input.firmName?.trim()
    ? stripEmpty({
        "@type": "LegalService",
        "@id": firmUrl ? `${firmUrl}#org` : undefined,
        name: input.firmName,
        url: firmUrl,
      })
    : undefined;

  const alumniOf = cleanUniqueStrings((input.education ?? []).map((e) => e.institution)).map(
    (institution) => ({
      "@type": "EducationalOrganization",
      name: institution,
    })
  );

  const credentialNodes: Record<string, unknown>[] = [];
  const admissionDate = toIsoDateOnly(input.barAdmissionDate);
  const isMember = input.isMalaysianBarMember === true;
  if (!isMember && admissionDate) {
    credentialNodes.push({
      "@type": "EducationalOccupationalCredential",
      credentialCategory: "Professional Admission",
      name: input.professionalTitle?.trim() || "Admission to legal practice",
      dateCreated: admissionDate,
    });
  }
  if (isMember && (admissionDate || input.barMembershipNumber?.trim())) {
    credentialNodes.push(
      stripRecord({
        "@type": "EducationalOccupationalCredential",
        credentialCategory: "Bar Admission",
        name: "Advocate & Solicitor of the High Court of Malaya",
        dateCreated: admissionDate,
        recognizedBy: {
          "@type": "Organization",
          name: "Malaysian Bar",
          url: MALAYSIAN_BAR_URL,
        },
      })
    );
  }
  for (const cred of cleanUniqueStrings(input.credentials)) {
    credentialNodes.push({
      "@type": "EducationalOccupationalCredential",
      credentialCategory: "Professional Credential",
      name: cred,
    });
  }
  if (input.qualification?.trim()) {
    credentialNodes.push({
      "@type": "EducationalOccupationalCredential",
      credentialCategory: "Academic Qualification",
      name: input.qualification.trim(),
    });
  }

  const sameAs = [safeHttpUrl(input.linkedin)].filter((u): u is string => u !== null);
  const knowsAbout = cleanUniqueStrings(input.practiceAreas);
  const knowsLanguage = cleanUniqueStrings(input.languages);

  const profilePage = stripRecord({
    "@type": "ProfilePage",
    "@id": `${lawyerUrl}#profile`,
    url: lawyerUrl,
    name: input.name,
    inLanguage: input.inLanguage ?? "en-MY",
    dateModified: toIsoDate(input.updatedAt),
    mainEntity: { "@id": personId },
  });

  const person = stripRecord({
    "@type": "Person",
    "@id": personId,
    name: input.name,
    url: lawyerUrl,
    jobTitle:
      input.designation?.trim() ||
      input.professionalTitle?.trim() ||
      (isMember ? "Advocate & Solicitor" : "Lawyer"),
    description: input.description,
    image: resolveSafeImage(input.photo),
    identifier: input.barMembershipNumber,
    email: input.email,
    telephone: input.phone,
    sameAs: sameAs.length > 0 ? sameAs : undefined,
    address: addressNode,
    worksFor: worksForNode,
    memberOf: isMember
      ? {
          "@type": "Organization",
          name: "Malaysian Bar",
          url: MALAYSIAN_BAR_URL,
        }
      : undefined,
    alumniOf: alumniOf.length > 0 ? alumniOf : undefined,
    hasCredential: credentialNodes.length > 0 ? credentialNodes : undefined,
    knowsAbout: knowsAbout.length > 0 ? knowsAbout : undefined,
    knowsLanguage: knowsLanguage.length > 0 ? knowsLanguage : undefined,
  });

  return wrapGraph([profilePage, person, buildBreadcrumbListNode(input.breadcrumbs)]);
}

// ============================================================================
// 3. Firm Profile (@graph: LegalService [+ BreadcrumbList])
// ============================================================================

export interface FirmEmployeeRef {
  name: string;
  slug: string;
}

export interface FirmGraphInput {
  name: string;
  slug: string;
  description?: string | null;
  logo?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  postcode?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  phone?: string | null;
  fax?: string | null;
  email?: string | null;
  website?: string | null;
  linkedin?: string | null;
  socialLinks?: readonly string[] | null;
  openingHours?: string | null;
  foundedYear?: number | null;
  lawyerCount?: number | null;
  practiceAreas?: readonly string[] | null;
  languages?: readonly string[] | null;
  legalNetworks?: readonly string[] | null;
  rankings?: readonly string[] | null;
  employees?: readonly FirmEmployeeRef[] | null;
  breadcrumbs?: readonly BreadcrumbSchemaItem[];
}

export function getFirmGraphSchema(input: FirmGraphInput): JsonLdGraph {
  const firmUrl = absoluteUrl(`/firms/${input.slug}`);
  const resolvedLogo = resolveSafeImage(input.logo);
  const image = resolvedLogo ?? absoluteUrl(DEFAULT_OG_IMAGE_PATH);

  const hasAddress = Boolean(
    input.address?.trim() || input.city?.trim() || input.state?.trim() || input.postcode?.trim()
  );
  const addressNode = hasAddress
    ? stripEmpty({
        "@type": "PostalAddress",
        streetAddress: input.address,
        addressLocality: input.city,
        addressRegion: input.state,
        postalCode: input.postcode,
        addressCountry: "MY",
      })
    : undefined;

  const hasGeo =
    typeof input.latitude === "number" &&
    Number.isFinite(input.latitude) &&
    typeof input.longitude === "number" &&
    Number.isFinite(input.longitude);

  const geoNode = hasGeo
    ? {
        "@type": "GeoCoordinates",
        latitude: input.latitude,
        longitude: input.longitude,
      }
    : undefined;

  const hasMap = hasGeo
    ? `https://www.google.com/maps/search/?api=1&query=${input.latitude},${input.longitude}`
    : undefined;

  const sameAs = cleanUniqueStrings(
    [input.website, input.linkedin, ...(input.socialLinks ?? [])]
      .map((link) => safeHttpUrl(link))
      .filter((u): u is string => u !== null)
  );

  const currentYear = new Date().getUTCFullYear();
  const foundingDate =
    typeof input.foundedYear === "number" &&
    Number.isInteger(input.foundedYear) &&
    input.foundedYear >= 1800 &&
    input.foundedYear <= currentYear
      ? String(input.foundedYear)
      : undefined;

  const areaLabel = [input.city?.trim(), input.state?.trim()]
    .filter((p): p is string => Boolean(p))
    .filter((val, idx, arr) => idx === 0 || val.toLowerCase() !== arr[0].toLowerCase())
    .join(", ");

  const employeeNodes = (input.employees ?? [])
    .filter((emp) => emp.slug?.trim() && emp.name?.trim())
    .map((emp) => {
      const empUrl = absoluteUrl(`/lawyers/${emp.slug.trim()}`);
      return {
        "@type": "Person",
        "@id": `${empUrl}#person`,
        name: emp.name.trim(),
        url: empUrl,
      };
    });

  const knowsAbout = cleanUniqueStrings(input.practiceAreas);
  const knowsLanguage = cleanUniqueStrings(input.languages);
  const awards = cleanUniqueStrings(input.rankings);
  const memberOf = cleanUniqueStrings(input.legalNetworks).map((name) => ({
    "@type": "Organization",
    name,
  }));

  const legalService = stripRecord({
    "@type": "LegalService",
    "@id": `${firmUrl}#org`,
    name: input.name,
    url: firmUrl,
    description: input.description,
    image,
    logo: resolvedLogo,
    address: addressNode,
    geo: geoNode,
    hasMap,
    telephone: input.phone,
    faxNumber: input.fax,
    email: input.email,
    sameAs: sameAs.length > 0 ? sameAs : undefined,
    openingHours: input.openingHours,
    foundingDate,
    areaServed: {
      "@type": areaLabel ? "AdministrativeArea" : "Country",
      name: areaLabel || "Malaysia",
    },
    knowsAbout: knowsAbout.length > 0 ? knowsAbout : undefined,
    knowsLanguage: knowsLanguage.length > 0 ? knowsLanguage : undefined,
    numberOfEmployees:
      typeof input.lawyerCount === "number" && input.lawyerCount > 0
        ? {
            "@type": "QuantitativeValue",
            value: Math.floor(input.lawyerCount),
          }
        : undefined,
    employee: employeeNodes.length > 0 ? employeeNodes : undefined,
    award: awards.length > 0 ? awards : undefined,
    memberOf: memberOf.length > 0 ? memberOf : undefined,
  });

  return wrapGraph([legalService, buildBreadcrumbListNode(input.breadcrumbs)]);
}

// ============================================================================
// 4. Collection / Hub Pages (@graph: CollectionPage + ItemList [+ BreadcrumbList])
// ============================================================================

export interface CollectionListItem {
  name: string;
  url: string;
}

export interface CollectionItemListInput {
  name: string;
  description: string;
  url: string;
  totalItems: number;
  items: readonly CollectionListItem[];
  startPosition?: number;
  inLanguage?: string;
  breadcrumbs?: readonly BreadcrumbSchemaItem[];
}

export function getCollectionItemListSchema(input: CollectionItemListInput): JsonLdGraph {
  const pageUrl = absoluteUrl(input.url);
  const itemListId = `${pageUrl}#itemlist`;
  const start = Math.max(1, Math.floor(input.startPosition ?? 1));
  const numberOfItems = Math.max(0, Math.floor(input.totalItems));

  const listItems = input.items
    .filter((item) => item.name?.trim() && item.url?.trim())
    .map((item, index) => ({
      "@type": "ListItem",
      position: start + index,
      name: item.name.trim(),
      url: absoluteUrl(item.url.trim()),
    }));

  const collectionPage = stripEmpty({
    "@type": "CollectionPage",
    "@id": `${pageUrl}#collection`,
    name: input.name,
    description: input.description,
    url: pageUrl,
    inLanguage: input.inLanguage ?? "en-MY",
    isPartOf: { "@id": websiteId() },
    mainEntity: { "@id": itemListId },
  });

  const itemList: Record<string, unknown> = {
    "@type": "ItemList",
    "@id": itemListId,
    name: input.name,
    description: input.description,
    url: pageUrl,
    numberOfItems,
    itemListElement: listItems,
  };

  // Preserve explicit `numberOfItems` (including 0) and array `itemListElement`
  // even when empty so ItemList schema shape stays structurally consistent.
  const cleanedCollection = stripEmpty(collectionPage) as Record<string, unknown> | undefined;
  const cleanedItemList = {
    ...stripRecord({
      "@type": "ItemList",
      "@id": itemListId,
      name: input.name,
      description: input.description,
      url: pageUrl,
    }),
    numberOfItems: itemList.numberOfItems,
    itemListElement: listItems,
  };

  const graph: Record<string, unknown>[] = [];
  if (cleanedCollection) graph.push(cleanedCollection);
  graph.push(cleanedItemList);
  const breadcrumbNode = buildBreadcrumbListNode(input.breadcrumbs);
  if (breadcrumbNode) graph.push(breadcrumbNode);

  return {
    "@context": "https://schema.org",
    "@graph": graph,
  };
}

// ============================================================================
// 5. Case / Editorial Article (@graph: Article [+ BreadcrumbList])
// ============================================================================

export interface CaseMentionedLawyer {
  name: string;
  slug: string;
}

export interface CaseArticleInput {
  headline: string;
  description?: string | null;
  url: string;
  image?: string | null;
  datePublished?: Date | string | null;
  dateModified?: Date | string | null;
  aboutName?: string | null;
  caseNumber?: string | null;
  citation?: string | null;
  court?: string | null;
  tags?: readonly string[] | null;
  mentions?: readonly CaseMentionedLawyer[] | null;
  inLanguage?: string;
  breadcrumbs?: readonly BreadcrumbSchemaItem[];
}

export function getCaseArticleSchema(input: CaseArticleInput): JsonLdGraph {
  const appUrl = getAppUrl();
  const articleUrl = absoluteUrl(input.url);
  const image = resolveSafeImage(input.image) ?? absoluteUrl(DEFAULT_OG_IMAGE_PATH);
  const datePublished = toIsoDate(input.datePublished);
  const dateModified = toIsoDate(input.dateModified) ?? datePublished;

  const aboutIdentifier = input.caseNumber?.trim() || input.citation?.trim() || undefined;
  const aboutNode =
    input.aboutName?.trim() || aboutIdentifier || input.court?.trim()
      ? stripEmpty({
          "@type": "Thing",
          name: input.aboutName?.trim() || input.headline,
          identifier: aboutIdentifier,
          description: input.court?.trim() ? `Court proceeding in ${input.court.trim()}` : undefined,
        })
      : undefined;

  const mentions = (input.mentions ?? [])
    .filter((lawyer) => lawyer.slug?.trim() && lawyer.name?.trim())
    .map((lawyer) => {
      const lawyerUrl = absoluteUrl(`/lawyers/${lawyer.slug.trim()}`);
      return {
        "@type": "Person",
        "@id": `${lawyerUrl}#person`,
        name: lawyer.name.trim(),
        url: lawyerUrl,
      };
    });

  const keywords = cleanUniqueStrings(input.tags);

  const article = stripRecord({
    "@type": "Article",
    "@id": `${articleUrl}#article`,
    headline: input.headline,
    description: input.description,
    url: articleUrl,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": articleUrl,
    },
    inLanguage: input.inLanguage ?? "en-MY",
    image,
    datePublished,
    dateModified,
    author: {
      "@type": "Organization",
      "@id": orgId(),
      name: "LawKita",
      url: appUrl,
    },
    publisher: {
      "@type": "Organization",
      "@id": orgId(),
      name: "LawKita",
      url: appUrl,
      logo: {
        "@type": "ImageObject",
        url: `${appUrl}${SITE_LOGO_PATH}`,
      },
    },
    about: aboutNode,
    keywords: keywords.length > 0 ? keywords : undefined,
    mentions: mentions.length > 0 ? mentions : undefined,
  });

  return wrapGraph([article, buildBreadcrumbListNode(input.breadcrumbs)]);
}

// ============================================================================
// 6. Tools / Calculators (@graph: WebApplication [+ FAQPage] [+ BreadcrumbList])
// ============================================================================

export interface ToolFaqItem {
  question: string;
  answer: string;
}

export interface ToolSchemaInput {
  name: string;
  description: string;
  url: string;
  dateModified: Date | string;
  applicationCategory?: string;
  inLanguage?: string;
  faqs?: readonly ToolFaqItem[];
  breadcrumbs?: readonly BreadcrumbSchemaItem[];
}

export function getToolSchema(input: ToolSchemaInput): JsonLdGraph {
  const appUrl = getAppUrl();
  const toolUrl = absoluteUrl(input.url);

  const webApp = stripRecord({
    "@type": "WebApplication",
    "@id": `${toolUrl}#app`,
    name: input.name,
    description: input.description,
    url: toolUrl,
    applicationCategory: input.applicationCategory ?? "FinanceApplication",
    operatingSystem: "Any",
    isAccessibleForFree: true,
    inLanguage: input.inLanguage ?? "en-MY",
    dateModified: toIsoDate(input.dateModified),
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "MYR",
    },
    provider: {
      "@type": "Organization",
      "@id": orgId(),
      name: "LawKita",
      url: appUrl,
    },
  });

  const validFaqs = (input.faqs ?? []).filter((f) => f.question?.trim() && f.answer?.trim());
  const faqNode =
    validFaqs.length > 0
      ? {
          "@type": "FAQPage",
          "@id": `${toolUrl}#faq`,
          mainEntity: validFaqs.map((faq) => ({
            "@type": "Question",
            name: faq.question.trim(),
            acceptedAnswer: {
              "@type": "Answer",
              text: faq.answer.trim(),
            },
          })),
        }
      : undefined;

  return wrapGraph([webApp, faqNode, buildBreadcrumbListNode(input.breadcrumbs)]);
}

// ============================================================================
// 7. Static Pages (@graph: AboutPage | ContactPage [+ BreadcrumbList])
// ============================================================================

export interface StaticPageSchemaInput {
  type: "AboutPage" | "ContactPage";
  name: string;
  description: string;
  url: string;
  inLanguage?: string;
  breadcrumbs?: readonly BreadcrumbSchemaItem[];
}

export function getStaticPageSchema(input: StaticPageSchemaInput): JsonLdGraph {
  const pageUrl = absoluteUrl(input.url);

  const pageNode = stripRecord({
    "@type": input.type,
    "@id": `${pageUrl}#webpage`,
    name: input.name,
    description: input.description,
    url: pageUrl,
    inLanguage: input.inLanguage ?? "en-MY",
    isPartOf: { "@id": websiteId() },
    about: { "@id": orgId() },
  });

  return wrapGraph([pageNode, buildBreadcrumbListNode(input.breadcrumbs)]);
}
