import { PrismaClient } from "@/lib/generated/prisma";
import { getCompany, dbUrlForName } from "@/lib/companies";

// Multi-company: one database per company on the same Postgres server.
//  - `prisma` is the DEFAULT client (DATABASE_URL = the "Main" database). Tests
//    and CLI scripts use it directly.
//  - `clientFor(dbName)` returns a cached client for a specific company DB.
//  - `getPrisma()` resolves the ACTIVE company from the request's `company`
//    cookie and returns its client; outside a request (tests/scripts) or with
//    no cookie it falls back to the default client.

const log: ("error" | "warn")[] =
  process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"];

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  prismaClients: Map<string, PrismaClient> | undefined;
};

export const prisma = globalForPrisma.prisma ?? new PrismaClient({ log });
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

const DEFAULT_DB = process.env.EMBEDDED_PG_DATABASE || "inventory";

const clients = globalForPrisma.prismaClients ?? new Map<string, PrismaClient>();
if (process.env.NODE_ENV !== "production") globalForPrisma.prismaClients = clients;

/** A cached PrismaClient for a specific company database. */
export function clientFor(dbName: string): PrismaClient {
  if (dbName === DEFAULT_DB) return prisma; // reuse the pooled default client
  let c = clients.get(dbName);
  if (!c) {
    c = new PrismaClient({ log, datasources: { db: { url: dbUrlForName(dbName) } } });
    clients.set(dbName, c);
  }
  return c;
}

/**
 * The client for the active company (from the `company` cookie set at login).
 * Safe to call outside a request (tests, scripts) — it returns the default
 * client in that case. Call this in request-scoped server code instead of
 * importing `prisma` directly.
 */
export async function getPrisma(): Promise<PrismaClient> {
  let slug: string | undefined;
  try {
    const { cookies } = await import("next/headers");
    const store = await cookies();
    slug = store.get("company")?.value;
  } catch {
    // Not inside a request (unit tests, CLI) — use the default DB.
  }
  const co = getCompany(slug);
  return co ? clientFor(co.dbName) : prisma;
}
