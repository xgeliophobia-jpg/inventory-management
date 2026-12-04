// One-shot clean start: drop every non-default company database, wipe the base
// (`inventory`) database completely, reset the company registry to a single
// company, and create one admin user.
//
//   npm run fresh-start -- "<adminEmail>" "<adminPassword>" "<Company Name>"
//
// DESTRUCTIVE. The embedded Postgres server must be running (npm run db:start).

import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import pg from "pg";
import bcrypt from "bcryptjs";
import { slugify } from "../lib/companies";
import { PrismaClient } from "../lib/generated/prisma";

try {
  process.loadEnvFile(path.resolve(".env"));
} catch {
  /* defaults below */
}

async function main() {
  const email = (process.argv[2] || "").trim().toLowerCase();
  const password = process.argv[3] || "";
  const companyName = (process.argv[4] || "Main").trim();
  if (!email || !password) {
    console.error(
      'Usage: npm run fresh-start -- "<adminEmail>" "<adminPassword>" "<Company Name>"',
    );
    process.exit(1);
  }

  const host = process.env.EMBEDDED_PG_HOST || "localhost";
  const port = Number(process.env.EMBEDDED_PG_PORT || 5433);
  const pgUser = process.env.EMBEDDED_PG_USER || "postgres";
  const pgPass = process.env.EMBEDDED_PG_PASSWORD || "postgres";
  const defaultDb = process.env.EMBEDDED_PG_DATABASE || "inventory";

  const registryPath = path.resolve("companies.json");
  let existing: { slug?: string; name?: string; dbName?: string }[] = [];
  try {
    existing = JSON.parse(readFileSync(registryPath, "utf8"));
  } catch {
    existing = [];
  }

  // 1) Drop every registered company database except the base one.
  const client = new pg.Client({
    host,
    port,
    user: pgUser,
    password: pgPass,
    database: "postgres",
  });
  await client.connect();
  for (const c of existing) {
    if (c.dbName && c.dbName !== defaultDb) {
      await client.query(`DROP DATABASE IF EXISTS "${c.dbName}" WITH (FORCE)`);
      console.log(`  ✓ Dropped company database "${c.dbName}".`);
    }
  }
  await client.end();

  // 2) Reset the registry to a single company (keeps the base database).
  const single = [
    { slug: slugify(companyName), name: companyName, dbName: defaultDb },
  ];
  writeFileSync(registryPath, JSON.stringify(single, null, 2) + "\n", "utf8");
  console.log(`  ✓ Registry reset to one company: "${companyName}".`);

  // 3) Wipe the base database completely (FK-safe order), incl. all users.
  const prisma = new PrismaClient();
  await prisma.stockMovement.deleteMany();
  await prisma.sale.deleteMany();
  await prisma.salesOrder.deleteMany();
  await prisma.stockLevel.deleteMany();
  await prisma.item.deleteMany();
  await prisma.category.deleteMany();
  await prisma.customer.deleteMany();
  await prisma.notificationRecipient.deleteMany();
  await prisma.user.deleteMany();
  console.log("  ✓ Wiped all data from the base database.");

  // 4) Create the single admin user.
  await prisma.user.create({
    data: {
      email,
      name: "Admin",
      role: "ADMIN",
      passwordHash: bcrypt.hashSync(password, 10),
    },
  });
  await prisma.$disconnect();
  console.log(`  ✓ Created admin user: ${email}`);

  console.log(`\n✅ Fresh start complete. Sign in as company "${companyName}".`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
