# ── Build stage ──────────────────────────────────────────────────────────────
FROM node:22-alpine AS builder
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY tsconfig.json ./
COPY src ./src
RUN npx tsc

# ── Production stage ──────────────────────────────────────────────────────────
FROM node:22-alpine
WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY --from=builder /app/dist ./dist

# SQLite data directory (mount a Railway volume here)
RUN mkdir -p /data

EXPOSE 3001
ENV DB_PATH=/data/tracker.db
ENV NODE_ENV=production

CMD ["node", "dist/index.js"]
