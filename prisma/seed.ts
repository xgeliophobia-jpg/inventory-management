// Seed script — loads a small demo dataset (inventory-only: quantities, no money).
// Idempotent: wipes existing data, then inserts fresh demo records.
// Run with:  npm run db:seed   (or automatically via `npm run setup`)
//
// Uses relative imports so it runs under `tsx` without path-alias config.

import bcrypt from "bcryptjs";
import { PrismaClient, MovementType } from "../lib/generated/prisma";

const prisma = new PrismaClient();

async function reset() {
  // Delete in FK-safe order.
  await prisma.stockMovement.deleteMany();
  await prisma.sale.deleteMany();
  await prisma.salesOrder.deleteMany();
  await prisma.stockLevel.deleteMany();
  await prisma.item.deleteMany();
  await prisma.category.deleteMany();
  await prisma.customer.deleteMany();
  await prisma.user.deleteMany();
}

async function main() {
  await reset();

  // --- Users -------------------------------------------------------------
  const [admin] = await Promise.all([
    prisma.user.create({
      data: {
        email: "admin@demo.test",
        name: "Admin User",
        role: "ADMIN",
        passwordHash: bcrypt.hashSync("admin123", 10),
      },
    }),
    prisma.user.create({
      data: {
        email: "staff@demo.test",
        name: "Staff User",
        role: "STAFF",
        passwordHash: bcrypt.hashSync("staff123", 10),
      },
    }),
  ]);

  // --- Categories --------------------------------------------------------
  const rawCat = await prisma.category.create({
    data: { name: "Raw Materials" },
  });
  const fgCat = await prisma.category.create({
    data: { name: "Finished Goods" },
  });

  // --- Items -------------------------------------------------------------
  const steel = await prisma.item.create({
    data: {
      sku: "STEEL-SHEET",
      name: "Steel Sheet 1m²",
      type: "RAW_MATERIAL",
      unitOfMeasure: "sheet",
      categoryId: rawCat.id,
    },
  });
  const bolt = await prisma.item.create({
    data: {
      sku: "BOLT-M6",
      name: "M6 Bolt",
      type: "RAW_MATERIAL",
      unitOfMeasure: "pcs",
      categoryId: rawCat.id,
    },
  });
  const cabStd = await prisma.item.create({
    data: {
      sku: "CAB-STD",
      name: "Standard Cabinet",
      type: "FINISHED_GOOD",
      unitOfMeasure: "unit",
      categoryId: fgCat.id,
    },
  });
  const cabDlx = await prisma.item.create({
    data: {
      sku: "CAB-DLX",
      name: "Deluxe Cabinet",
      type: "FINISHED_GOOD",
      unitOfMeasure: "unit",
      categoryId: fgCat.id,
    },
  });

  // --- Customer ----------------------------------------------------------
  await prisma.customer.create({
    data: {
      name: "Globex Retail",
      contactName: "John Smith",
      email: "orders@globex.test",
      phone: "555-0200",
    },
  });

  // --- Opening stock (one global pool per item) --------------------------
  async function openingStock(itemId: string, quantity: number) {
    await prisma.stockLevel.create({ data: { itemId, quantity } });
    await prisma.stockMovement.create({
      data: {
        itemId,
        type: MovementType.ADJUSTMENT,
        quantity,
        reasonCode: "RECOUNT",
        note: "Opening balance (seed)",
        userId: admin.id,
      },
    });
  }

  await openingStock(steel.id, 200);
  await openingStock(bolt.id, 5000);
  await openingStock(cabStd.id, 25);
  await openingStock(cabDlx.id, 12);

  console.log("Seed complete.");
  console.log("  Admin login: admin@demo.test / admin123");
  console.log("  Staff login: staff@demo.test / staff123");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
