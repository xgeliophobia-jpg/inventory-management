// Starts a local, self-contained PostgreSQL server using `embedded-postgres`.
// No Docker and no system install required — the engine binary ships with the
// npm package. Data is persisted in ./.pgdata (gitignored).
//
// Usage:  npm run db:start   (leave the terminal open; Ctrl+C to stop)

import EmbeddedPostgres from "embedded-postgres";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

// Load .env (Node 20.6+ / 24). Safe to ignore if it is missing.
try {
  process.loadEnvFile(path.resolve(".env"));
} catch {
  // no .env file — fall back to defaults below
}

const port = Number(process.env.EMBEDDED_PG_PORT || 5433);
const user = process.env.EMBEDDED_PG_USER || "postgres";
const password = process.env.EMBEDDED_PG_PASSWORD || "postgres";
const database = process.env.EMBEDDED_PG_DATABASE || "inventory";
const databaseDir = path.resolve(".pgdata");

const pg = new EmbeddedPostgres({
  databaseDir,
  user,
  password,
  port,
  persistent: true,
});

const alreadyInitialised =
  existsSync(databaseDir) && existsSync(path.join(databaseDir, "PG_VERSION"));

if (!alreadyInitialised) {
  console.log("Initialising embedded PostgreSQL (first run only)…");
  await pg.initialise();
}

console.log(`Starting PostgreSQL on port ${port}…`);
await pg.start();

try {
  await pg.createDatabase(database);
  console.log(`Created database "${database}".`);
} catch {
  // database already exists — fine on subsequent runs
}

// Ensure every registered company's database exists (multi-company feature).
try {
  const companies = JSON.parse(
    readFileSync(path.resolve("companies.json"), "utf8"),
  );
  for (const c of companies) {
    if (!c?.dbName || c.dbName === database) continue;
    try {
      await pg.createDatabase(c.dbName);
      console.log(`Created company database "${c.dbName}".`);
    } catch {
      // already exists — fine
    }
  }
} catch {
  // no companies.json — single-company install
}

console.log("\n  PostgreSQL is running.");
console.log(
  `  DATABASE_URL=postgresql://${user}:${password}@localhost:${port}/${database}`,
);
console.log("\n  Leave this terminal open. Press Ctrl+C to stop.\n");

let stopping = false;
async function shutdown() {
  if (stopping) return;
  stopping = true;
  console.log("\nStopping PostgreSQL…");
  try {
    await pg.stop();
  } catch {
    // ignore
  }
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
