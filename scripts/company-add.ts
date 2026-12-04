// Create a new company = a SEPARATE database on the embedded Postgres server.
// Creates the database, runs all migrations, seeds one admin user, and
// registers the company in companies.json.
//
//   npm run company:add "Acme Textiles" [adminEmail] [adminPassword]
//
// The embedded Postgres server must already be running (npm run db:start).

import { execSync } from "node:child_process";
import path from "node:path";
import pg from "pg";
import bcrypt from "bcryptjs";
import { computeCompany, saveCompany, dbUrlForName } from "../lib/companies";
import { PrismaClient } from "../lib/generated/prisma";

try {
  process.loadEnvFile(path.resolve(".env"));
} catch {
  // no .env — fall back to defaults
}

async function main() {
  const name = process.argv[2];
  if (!name) {
    console.error(
      'Usage: npm run company:add "Company Name" [adminEmail] [adminPassword]',
    );
    process.exit(1);
  }
  const adminEmail = (process.argv[3] || "admin@demo.test").toLowerCase();
  const adminPassword = process.argv[4] || "admin123";

  const host = process.env.EMBEDDED_PG_HOST || "localhost";
  const port = Number(process.env.EMBEDDED_PG_PORT || 5433);
  const user = process.env.EMBEDDED_PG_USER || "postgres";
  const password = process.env.EMBEDDED_PG_PASSWORD || "postgres";

  const company = computeCompany(name);
console.log(
  `Creating company "${company.name}"  (slug: ${company.slug}, database: ${company.dbName})`,
);

// 1) Create the database (on the already-running server).
const client = new pg.Client({ host, port, user, password, database: "postgres" });
try {
  await client.connect();
} catch {
  console.error(
    `\n✗ Could not reach Postgres at ${host}:${port}. Start it first with:  npm run db:start`,
  );
  process.exit(1);
}
const exists = await client.query(
  "SELECT 1 FROM pg_database WHERE datname = $1",
  [company.dbName],
);
if (exists.rowCount === 0) {
  await client.query(`CREATE DATABASE "${company.dbName}"`);
  console.log("  ✓ Database created.");
} else {
  console.log("  • Database already existed.");
}
await client.end();

// 2) Apply all migrations to the new database.
const url = dbUrlForName(company.dbName);
console.log("  Running migrations…");
execSync("npx prisma migrate deploy", {
  env: { ...process.env, DATABASE_URL: url },
  stdio: "inherit",
});

// 3) Seed one admin user (empty catalogue otherwise).
const db = new PrismaClient({ datasources: { db: { url } } });
const existingUser = await db.user.findUnique({ where: { email: adminEmail } });
if (!existingUser) {
  await db.user.create({
    data: {
      email: adminEmail,
      name: "Admin",
      role: "ADMIN",
      passwordHash: bcrypt.hashSync(adminPassword, 10),
    },
  });
  console.log(`  ✓ Admin user seeded: ${adminEmail}`);
} else {
  console.log("  • Admin user already existed.");
}
await db.$disconnect();

// 4) Register the company.
saveCompany(company);

console.log(`\n✅ Company "${company.name}" is ready.`);
console.log(
  `   Sign in with company "${company.name}", email ${adminEmail}, password ${adminPassword}.`,
);
console.log("   Restart the app so it appears in the login picker.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
