# ── Build stage ──────────────────────────────────────
FROM node:20-alpine AS base
WORKDIR /app
RUN apk add --no-cache dumb-init

# ── Dependencies ─────────────────────────────────────
FROM base AS deps
COPY package*.json ./
RUN npm ci --only=production

# ── Development ──────────────────────────────────────
FROM base AS development
COPY package*.json ./
RUN npm ci
COPY . .
CMD ["dumb-init", "node_modules/.bin/nodemon", "src/index.js"]

# ── Production ───────────────────────────────────────
FROM base AS production
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN if [ -f "prisma/schema.prisma" ]; then npx prisma generate; fi
USER node
CMD ["dumb-init", "node", "src/index.js"]
