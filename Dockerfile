# Stage 1: All dependencies (for Astro build)
FROM oven/bun:1 AS deps
WORKDIR /app
COPY package.json bun.lock* ./
RUN bun install --frozen-lockfile

# Stage 2: Production dependencies only
FROM oven/bun:1 AS prod-deps
WORKDIR /app
COPY package.json bun.lock* ./
RUN bun install --frozen-lockfile --production

# Stage 3: Build Astro 7 standalone server + client bundle
FROM oven/bun:1 AS builder
WORKDIR /app
ENV ASTRO_TELEMETRY_DISABLED=1

COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN bun run build

# Stage 4: Production runtime
# Pinned: astro 7 needs node >= 22.23.4, and a floating tag can resolve to an
# older cached image on the build host.
FROM node:22.23.5-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV ASTRO_TELEMETRY_DISABLED=1
ENV HOST=0.0.0.0
ENV PORT=3000

# tini runs as PID 1 so SIGTERM stops node at once. Without it node ignores
# SIGTERM as PID 1 and every deploy waits for the 10 s kill timeout.
RUN apk add --no-cache tini \
  && addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 astro

COPY --from=builder --chown=astro:nodejs /app/package.json ./package.json
COPY --from=prod-deps --chown=astro:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=astro:nodejs /app/dist ./dist

USER astro
EXPOSE 3000

ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "./dist/server/entry.mjs"]
