import tseslint from "typescript-eslint";
import astro from "eslint-plugin-astro";

const BANNED_IMPORTS = [
  { name: "react", message: "No React in Astro 7 lean core; use .astro + small vanilla TS <script>." },
  { name: "react-dom", message: "No React in Astro 7 lean core." },
  { name: "preact", message: "No client UI framework in Astro 7 lean core." },
  { name: "framer-motion", message: "Removed in Astro 7 lean core." },
  { name: "lucide-react", message: "Use Icon.astro with lucide-static instead." },
  { name: "nuqs", message: "Use src/lib/search/search-params.ts instead." },
  { name: "three", message: "Removed in Astro 7 lean core." },
  { name: "date-fns", message: "Use native Date helpers in src/lib/utils/date.ts." },
];

const BANNED_IMPORT_PATTERNS = [
  { group: ["next", "next/*"], message: "Next.js is removed; use Astro 7 APIs." },
  { group: ["@supabase/*"], message: "Single data layer only: use Drizzle over postgres (src/lib/db)." },
  { group: ["@radix-ui/*"], message: "No Radix in Astro 7 lean core; use native HTML." },
  { group: ["**/legacy/*", "legacy/*", "../legacy/*", "../../legacy/*"], message: "Never import from legacy/." },
];

const REMOVED_SCHEMA_TABLES = [
  "reviews",
  "endorsements",
  "firmClaims",
  "subscriptions",
  "profileViews",
  "searchImpressions",
  "lawyerQualifications",
  "lawyerFirms",
  "caseSuggestions",
];

/** Custom local plugin enforcing LawKita product & data-safety invariants via AST. */
const lawkitaPlugin = {
  rules: {
    "no-legacy-domain": {
      meta: { type: "problem", schema: [] },
      create(context) {
        function check(node, value) {
          if (typeof value === "string" && /lawkita\.my/i.test(value)) {
            context.report({ node, message: "Canonical domain is lawkita.com; never write lawkita.my." });
          }
        }
        return {
          Literal(node) {
            check(node, node.value);
          },
          TemplateElement(node) {
            check(node, node.value?.raw);
          },
        };
      },
    },
    "no-win-loss-or-aggregate-rating": {
      meta: { type: "problem", schema: [] },
      create(context) {
        const banned = /\b(win_?rate|loss_?rate|win_?loss|cases_?won|cases_?lost|aggregateRating|AggregateRating)\b/;
        function check(node, value) {
          if (typeof value === "string" && banned.test(value)) {
            context.report({
              node,
              message: "Never compute/display win-loss records or AggregateRating (legal neutrality / lean core).",
            });
          }
        }
        return {
          Identifier(node) {
            check(node, node.name);
          },
          Literal(node) {
            check(node, node.value);
          },
          TemplateElement(node) {
            check(node, node.value?.raw);
          },
        };
      },
    },
    "no-alphabetical-tier-sort": {
      meta: { type: "problem", schema: [] },
      create(context) {
        return {
          CallExpression(node) {
            if (
              node.callee.type === "Identifier" &&
              node.callee.name === "desc" &&
              node.arguments.length === 1 &&
              node.arguments[0].type === "MemberExpression" &&
              node.arguments[0].property.type === "Identifier" &&
              node.arguments[0].property.name === "subscriptionTier"
            ) {
              context.report({
                node,
                message: "Use subscriptionTierOrderDesc() from @/lib/db/visibility (text DESC sorts free above featured).",
              });
            }
          },
        };
      },
    },
    "require-404-status-on-rewrite": {
      meta: { type: "problem", schema: [] },
      create(context) {
        return {
          CallExpression(node) {
            if (
              node.callee.type === "MemberExpression" &&
              node.callee.property.type === "Identifier" &&
              node.callee.property.name === "rewrite" &&
              node.arguments.length >= 1 &&
              node.arguments[0].type === "Literal" &&
              node.arguments[0].value === "/404"
            ) {
              const source = context.sourceCode.getText();
              if (!/response\.status\s*=\s*404/.test(source)) {
                context.report({
                  node,
                  message:
                    'Set `Astro.response.status = 404` before `Astro.rewrite("/404")` (or use `notFound(Astro)` from `@/lib/http`) to avoid soft-404 HTTP 200 responses.',
                });
              }
            }
          },
        };
      },
    },
    "no-double-pipe-title": {
      meta: { type: "problem", schema: [] },
      create(context) {
        function check(node, value) {
          if (typeof value === "string" && /\|\s*Famous Cases\b/i.test(value)) {
            context.report({
              node,
              message: "Avoid '| Famous Cases' in titles (BaseLayout appends ' | LawKita', causing double-pipe titles).",
            });
          }
        }
        return {
          Literal(node) {
            check(node, node.value);
          },
          TemplateElement(node) {
            check(node, node.value?.raw);
          },
        };
      },
    },
    "no-unprojected-public-select": {
      meta: { type: "problem", schema: [] },
      create(context) {
        return {
          CallExpression(node) {
            if (
              node.callee.type === "MemberExpression" &&
              node.callee.property.type === "Identifier" &&
              node.callee.property.name === "from" &&
              node.arguments.length === 1 &&
              node.arguments[0].type === "Identifier" &&
              (node.arguments[0].name === "lawyers" || node.arguments[0].name === "firms") &&
              node.callee.object.type === "CallExpression" &&
              node.callee.object.callee.type === "MemberExpression" &&
              node.callee.object.callee.property.type === "Identifier" &&
              node.callee.object.callee.property.name === "select" &&
              node.callee.object.arguments.length === 0
            ) {
              context.report({
                node,
                message:
                  "Project explicit public columns (PUBLIC_LAWYER_COLUMNS / PUBLIC_FIRM_COLUMNS) so private/JSONB columns are never selected.",
              });
            }
          },
        };
      },
    },
  },
};

export default [
  {
    ignores: ["dist/**", ".astro/**", ".next/**", "legacy/**", "node_modules/**", "drizzle/**"],
  },
  ...tseslint.configs.recommended,
  ...astro.configs.recommended,
  {
    files: ["src/**/*.{ts,astro}", "scripts/**/*.ts", "tests/**/*.ts"],
    plugins: { lawkita: lawkitaPlugin },
    rules: {
      "no-restricted-imports": [
        "error",
        { paths: BANNED_IMPORTS, patterns: BANNED_IMPORT_PATTERNS },
      ],
      "lawkita/no-legacy-domain": "error",
      "lawkita/no-alphabetical-tier-sort": "error",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    },
  },
  {
    files: ["src/**/*.{ts,astro}"],
    ignores: ["src/**/*.test.ts", "src/lib/db/schema.ts", "src/lib/utils/seo.ts"],
    plugins: { lawkita: lawkitaPlugin },
    rules: {
      "lawkita/no-win-loss-or-aggregate-rating": "error",
      "lawkita/no-unprojected-public-select": "error",
      "lawkita/require-404-status-on-rewrite": "error",
      "lawkita/no-double-pipe-title": "error",
    },
  },
  {
    files: ["src/pages/**/*.{ts,astro}", "src/lib/db/queries/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            ...BANNED_IMPORTS,
            {
              name: "@/lib/db/schema",
              importNames: REMOVED_SCHEMA_TABLES,
              message: "Table removed in Astro 7 lean core; do not depend on it.",
            },
          ],
          patterns: BANNED_IMPORT_PATTERNS,
        },
      ],
    },
  },
  {
    files: ["src/pages/**/*.astro"],
    ignores: ["src/pages/auth/**", "src/pages/dashboard/**", "src/pages/claim/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            ...BANNED_IMPORTS,
            {
              name: "@/lib/auth",
              message: "Anonymous public GET pages must not import auth/session code (breaks edge caching).",
            },
          ],
          patterns: BANNED_IMPORT_PATTERNS,
        },
      ],
    },
  },
  {
    files: ["src/env.d.ts"],
    rules: {
      "@typescript-eslint/triple-slash-reference": "off",
    },
  },
  {
    files: ["tests/invariants.test.ts"],
    rules: {
      "lawkita/no-legacy-domain": "off",
    },
  },
];
