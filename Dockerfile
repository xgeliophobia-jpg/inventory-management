# Production image for the Inventory app (Next.js). It talks to the Postgres
# service defined in docker-compose.yml. Single-stage for reliability with
# Prisma (not size-optimised — fine for a small self-hosted deploy).
FROM node:22-slim

# Prisma needs openssl; SMTP over TLS (Gmail) needs CA certificates.
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install dependencies first. postinstall runs `prisma generate`, so the Prisma
# schema must be present before `npm ci`.
COPY package*.json ./
COPY prisma ./prisma
RUN npm ci

# Copy the rest of the source and build.
COPY . .
# Regenerate the Prisma client for THIS (Linux) image — the local lib/generated
# client is excluded by .dockerignore because it holds Windows binaries.
RUN npx prisma generate
# A dummy URL only so `next build` can run without a live database. The REAL
# connection string is supplied from the environment at runtime (env_file).
ENV DATABASE_URL="postgresql://user:pass@db:5432/inventory?schema=public"
RUN npm run build

ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000

# On startup: make sure each company's database exists and is migrated, then
# start the Next.js server.
CMD ["sh", "-c", "node scripts/prod-bootstrap.mjs && npm run start"]
