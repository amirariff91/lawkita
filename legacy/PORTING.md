# Porting guide: Next.js 16 -> Astro 7 (temporary, deleted when the port is done)

The old app lives in `legacy/app` and `legacy/components` for reference only. It is
excluded from tsconfig and must not be imported. Everything ships from `src/`.

## Foundation already in place (shared — do not restructure)

- `astro.config.mjs`: `output: "server"`, node standalone, Tailwind v4 via Vite,
  `trailingSlash: "never"`, `security.checkOrigin`.
- `src/middleware.ts`: session lookup ONLY when a better-auth cookie exists; sets
  `Astro.locals.user/session`; security headers; Cache-Control policy
  (anonymous public 200 GET -> `public, s-maxage=3600...`; private/auth/api/errors -> `no-store`).
  A page may set its own `Astro.response.headers.set("Cache-Control", ...)` first.
- `src/layouts/BaseLayout.astro` props: `title` (no brand; " | LawKita" appended once),
  `description`, `canonical?` (path; omit = current path without query; `null` = none),
  `noindex?`, `ogImage?` (default `/og-default.png`), `ogType?`, `bare?`, `rawTitle?`.
  Extra head tags: `<Fragment slot="head">...</Fragment>`.
- Components: `Icon.astro` (`<Icon name="MapPin" class="size-4" />`, any lucide-static
  name, e.g. House, LoaderCircle, CircleCheck, CircleAlert, TriangleAlert, ChartColumn),
  `JsonLd.astro` (`<JsonLd data={obj} />`, always escaped), `Breadcrumbs.astro`
  (`items=[{label, href}]`, Home auto-prepended, emits BreadcrumbList JSON-LD),
  `Header.astro`, `Footer.astro`, `forms/EnquiryForm.astro`, `forms/ContactForm.astro`.
- `src/lib/ui.ts`: class helpers replacing shadcn: `button({variant,size,class})`,
  `badge(variant)`, `card`, `cardInteractive`, `input`, `textarea`, `select`, `label`,
  `container`, `initials(name)`.
- `src/lib/env.ts`: `getAppUrl()`, `absoluteUrl(path)`, `getGtmId()`, `isFlagOn()`, `readEnv()`.
- `src/lib/cache.ts`: `cached(key, ttlSeconds, loader)` (coalesced TTL cache) and
  `invalidate(...prefixes)`. Use for hub counts, taxonomy maps, homepage stats
  (15 min) — NOT for per-request user data.
- `src/lib/search/search-params.ts`: `parseLawyerSearch(url.searchParams)`,
  `parseFirmSearch`, `parsePage` (clamped 1..500), `parseSlug`, `parseEnum`,
  `hasActiveFilters(params, keys)`, `escapeLike(text)` (USE for every ILIKE).
- `src/lib/http.ts`: `isUuid`, `json`, `jsonError`, `tooManyRequests`, `readJson`, `escapeHtml`.
- `src/lib/security/rate-limit.ts`: `rateLimit(bucket, key, limit, windowSec)`, `clientIp(request, Astro.clientAddress)`.
- `src/lib/db` (Drizzle + postgres, prepared statements on). `src/lib/auth.ts` (better-auth).
- Local Postgres with a copy of production data:
  `DATABASE_URL=postgres://lawkita:<LOCAL_PG_PASSWORD>@127.0.0.1:55441/lawkita`
  (30,176 lawyers, 10,902 firms, 5 cases, 0 case_lawyers, migration 0002 applied).

## Rules

1. Zero client framework. Pages are `.astro`; interactivity is a small `<script>`
   (TypeScript, bundled by Astro) or native HTML (`<form method="get">`, `<details>`,
   `<dialog>`). No React/Preact/Radix/nuqs/framer/three/lucide-react.
2. Preserve every public URL, slug, title pattern, meta description logic, canonical
   logic, robots/noindex logic (`isHubPageIndexable`, `isLawyerProfileIndexable`), and
   JSON-LD from the legacy page. Read the legacy page + its components first.
   Use `<a href>` pagination (crawlable). Out-of-range page (> totalPages, when
   totalPages >= 1) -> `noindex`; filtered views canonicalise like legacy.
3. Do each page's data fetch ONCE in the frontmatter and feed both head and body
   (the legacy generateMetadata double-fetch is gone). Run independent queries with
   `Promise.all`. Missing entity -> `return new Response(null, { status: 404 })`
   is NOT used; instead `Astro.response.status = 404` and render the 404 body, or
   `return Astro.rewrite("/404")`.
4. Public queries never select `scraped_data`, `import_data`, `user_id`,
   `email_verification_token` or other private columns; project explicit columns.
5. Legal: never compute/show win/loss records. Public case associations require
   `case_lawyers.is_verified = true AND lawyers.is_active = true AND
   lawyers.case_association_opt_out = false`.
6. Paid-tier ordering must be `CASE subscription_tier WHEN 'featured' THEN 3 WHEN
   'premium' THEN 2 ELSE 1 END DESC` (text DESC sorts free above featured — bug).
7. Removed features (do not port; delete their links): reviews, firm dashboard, firm
   claim, admin UI, Stripe/subscriptions, insights, storage uploads, WhatsApp, OpenAI,
   dynamic OG images (`/api/og/*` -> use `/og-default.png`), profile views analytics.
   Lean-core schema tables still exist in the DB but code must not depend on:
   reviews, endorsements, firm_claims, subscriptions, profile_views,
   search_impressions, lawyer_qualifications, lawyer_firms, experiments*, case_suggestions.
   Ratings/review counts are not shown and never emitted as AggregateRating.
8. Homepage/hero stats must be real (from DB, cached), never hardcoded marketing numbers.
9. Keep existing unit tests passing (`bun test`); move/adjust tests next to code you change.
10. Stay inside the files you own. Shared foundation files above: only additive changes
    if truly needed, and say so in your report.
11. Verify: `bunx astro check 2>&1 | grep -E "<your paths>"` has no errors for your files,
    `bun test` passes for your areas, and render each page you ported with
    `bun run build && DATABASE_URL=... BETTER_AUTH_SECRET=x...x(32) PORT=<unique> node dist/server/entry.mjs`
    then curl it (status code, title, canonical, robots, JSON-LD, no `<script` except
    JSON-LD/your islands). Use a unique port per agent and kill your server afterwards.
    Builds share `dist/`: if a build fails due to another agent's in-progress file, wait
    briefly and retry rather than editing their file.
