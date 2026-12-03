# LawKita

Malaysian lawyer directory at https://lawkita.com (canonical; never write `lawkita.my`).

## Stack

- Astro 7 (`output: "server"`, `@astrojs/node` standalone) + Tailwind v4. No React:
  pages are `.astro`, interactivity is small vanilla-TS `<script>` islands and native forms.
- Drizzle ORM over `postgres` (self-hosted Postgres on Coolify). One data layer only.
- better-auth (email + password, optional Google) for lawyer accounts.
- Bun for install, scripts and tests (`bun test`, fast-check property tests in `tests/`).

## Deploy

Coolify app `lawkita-web` builds the Dockerfile from branch `migrate/supabase-to-postgres`
(keep `main` identical). Runtime env (no rebuild needed): `DATABASE_URL`, `APP_URL`,
`BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `RESEND_API_KEY`, `GTM_ID`, optional
`GOOGLE_CLIENT_ID/SECRET`, `CLAIM_SELF_SERVICE_WITHOUT_BAR_NUMBER`.

Gate before any push to the deploy branch:
`bun test && bun run type-check && bun run lint && bun run build`.

## Rules that protect the product

- Never compute or show win/loss records for lawyers. Neutral facts only.
- Public case associations show only `case_lawyers.is_verified = true`, active lawyers,
  and lawyers who have not opted out (`case_association_opt_out = false`).
- `claimed` = an account owns the profile; `verified` = Bar number matched. Self-service
  email claims without a Bar match grant `claimed`, never `verified`. Shared, generic or
  office contacts never qualify. Manual review: `bun run claim:list|claim:approve|claim:reject`.
- Owner checks always require `is_claimed = true AND user_id = session user`
  (the DB enforces `is_claimed <=> user_id IS NOT NULL`).
- Importer (`bun run import:directory`) never writes contact/firm fields on claimed
  profiles. Ask the owner before running it against production.
- Public SEO URLs, slugs and sitemaps are traffic: don't rename or drop them without asking.
- Anonymous public GETs must not touch auth/session code (they are edge-cached).

## Docs

`docs/decisions.md` is the decision log (append, don't rewrite).
`docs/analytics-go-live.md` covers GTM/GA4/GSC setup.
