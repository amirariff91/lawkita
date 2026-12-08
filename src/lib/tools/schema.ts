/**
 * Structured data (JSON-LD) builders for tools, legal guides, statute references,
 * and data reports owned by this slice.
 *
 * All outputs omit null/undefined values, evaluate getAppUrl() per call,
 * include author + publisher + image fallback on Article schemas, and use
 * VERIFIED_ON for WebApplication dateModified.
 */

import { absoluteUrl, getAppUrl } from "@/lib/env";
import { VERIFIED_ON } from "./rates";
import type { ToolDefinition } from "./registry";

export interface FaqEntry {
  question: string;
  answer: string;
}

function publisherOrg(): Record<string, unknown> {
  const origin = getAppUrl();
  return {
    "@type": "Organization",
    "@id": `${origin}/#org`,
    name: "LawKita",
    url: origin,
    logo: {
      "@type": "ImageObject",
      url: `${origin}/og-default.png`,
    },
  };
}

/** Valid WebApplication schema for a free LawKita calculator, tied to `rates.ts` `VERIFIED_ON`. */
export function buildToolWebApplicationSchema(
  tool: ToolDefinition,
  dateModified: string = VERIFIED_ON,
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: tool.name,
    url: absoluteUrl(tool.path),
    description: tool.description,
    applicationCategory: "FinanceApplication",
    operatingSystem: "Any",
    browserRequirements: "Requires JavaScript",
    inLanguage: "en-MY",
    isAccessibleForFree: true,
    dateModified,
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "MYR",
    },
    publisher: publisherOrg(),
  };
}

/** Optional semantic FAQPage markup for visible FAQs (for AI/non-Google extractability). */
export function buildFaqPageSchema(faqs: readonly FaqEntry[]): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };
}

export interface ArticleSchemaInput {
  headline: string;
  description: string;
  path: string;
  datePublished: string;
  dateModified: string;
  image?: string;
  keywords?: readonly string[];
  aboutName?: string;
}

/** Valid Article schema with author, publisher, and default OG image fallback. */
export function buildEditorialArticleSchema(input: ArticleSchemaInput): Record<string, unknown> {
  const url = absoluteUrl(input.path);
  const imageUrl = absoluteUrl(input.image ?? "/og-default.png");
  const org = publisherOrg();

  const schema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: input.headline,
    description: input.description,
    url,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": url,
    },
    image: imageUrl,
    inLanguage: "en-MY",
    datePublished: input.datePublished,
    dateModified: input.dateModified,
    author: {
      "@type": "Organization",
      name: "LawKita Editorial",
      url: getAppUrl(),
    },
    publisher: org,
  };

  if (input.keywords && input.keywords.length > 0) {
    schema.keywords = input.keywords.join(", ");
  }
  if (input.aboutName) {
    schema.about = {
      "@type": "Thing",
      name: input.aboutName,
    };
  }

  return schema;
}
