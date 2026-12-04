// Clear all business/inventory data while keeping user accounts (so you can
// still log in). Run with:  npm run db:clear
//
// Wipes: items, categories, customers, sales orders, sales, stock levels, and
// all stock movements.
// Keeps: users.

import { PrismaClient } from "../lib/generated/prisma";

const prisma = new PrismaClient();

async function main() {
  await prisma.stockMovement.deleteMany();
  await prisma.sale.deleteMany(); // cascades sale lines
  await prisma.salesOrder.deleteMany(); // cascades sales order lines
  await prisma.stockLevel.deleteMany();
  await prisma.item.deleteMany();
  await prisma.category.deleteMany();
  await prisma.customer.deleteMany();

  const users = await prisma.user.count();
  console.log(`Cleared all inventory data. Kept ${users} user account(s).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
