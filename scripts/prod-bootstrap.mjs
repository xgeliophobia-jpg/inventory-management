// Production startup bootstrap (run by the Docker container before the server).
//
// For every company in companies.json (falling back to the single main DB):
//   1) make sure its database exists on the Postgres server, and
//   2) apply all Prisma migrations to it (`prisma migrate deploy`).
//
// Self-contained (plain Node + pg + the Prisma CLI) so it needs no TS runtime.

import { execSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import pg from "pg";

const host = process.env.EMBEDDED_PG_HOST || "db";
const port = Number(process.env.EMBEDDED_PG_PORT || 5432);
const user = process.env.EMBEDDED_PG_USER || "postgres";
const password = process.env.EMBEDDED_PG_PASSWORD || "postgres";
const mainDb = process.env.EMBEDDED_PG_DATABASE || "inventory";

function dbUrl(dbName) {
  return `postgresql://${user}:${password}@${host}:${port}/${dbName}?schema=public`;
}

function companyDbNames() {
  try {
    const file = path.resolve("companies.json");
    if (existsSync(file)) {
      const parsed = JSON.parse(readFileSync(file, "utf8"));
      if (Array.isArray(parsed) && parsed.length > 0) {
        const names = parsed.map((c) => c?.dbName).filter(Boolean);
        if (names.length > 0) return [...new Set(names)];
      }
    }
  } catch {
    // fall through to the single main DB
  }
  return [mainDb];
}

async function waitForPostgres(retries = 30) {
  for (let i = 0; i < retries; i++) {
    const c = new pg.Client({ host, port, user, password, database: "postgres" });
    try {
      await c.connect();
      await c.end();
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  throw new Error(`Postgres not reachable at ${host}:${port} after waiting.`);
}

async function ensureDatabase(dbName) {
  const c = new pg.Client({ host, port, user, password, database: "postgres" });
  await c.connect();
  const r = await c.query("SELECT 1 FROM pg_database WHERE datname = $1", [dbName]);
  if (r.rowCount === 0) {
    await c.query(`CREATE DATABASE "${dbName}"`);
    console.log(`  ✓ created database "${dbName}"`);
  }
  await c.end();
}

console.log("Bootstrap: waiting for Postgres…");
await waitForPostgres();

for (const dbName of companyDbNames()) {
  await ensureDatabase(dbName);
  console.log(`Bootstrap: migrating "${dbName}"…`);
  execSync("npx prisma migrate deploy", {
    env: { ...process.env, DATABASE_URL: dbUrl(dbName) },
    stdio: "inherit",
  });
}

console.log("Bootstrap: done.");
