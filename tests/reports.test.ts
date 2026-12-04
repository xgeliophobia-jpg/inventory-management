import { afterEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import {
  postManualAdjustment,
  postProduction,
  createSalesOrder,
  recordSale,
} from "@/lib/stock";
import {
  salesByItem,
  nonMovingItems,
  adjustmentsReport,
  producedVsSold,
  weekOverWeek,
} from "@/lib/reports";

const created = { items: [] as string[], sales: [] as string[], orders: [] as string[] };
const rand = () => Math.random().toString(36).slice(2, 8).toUpperCase();

async function makeItem() {
  const item = await prisma.item.create({
    data: { sku: `RPT-${rand()}`, name: `Rpt Item ${rand()}`, type: "FINISHED_GOOD" },
  });
  created.items.push(item.id);
  return item;
}

afterEach(async () => {
  await prisma.stockMovement.deleteMany({ where: { itemId: { in: created.items } } });
  if (created.sales.length)
    await prisma.sale.deleteMany({ where: { id: { in: created.sales } } });
  if (created.orders.length)
    await prisma.salesOrder.deleteMany({ where: { id: { in: created.orders } } });
  await prisma.stockLevel.deleteMany({ where: { itemId: { in: created.items } } });
  await prisma.item.deleteMany({ where: { id: { in: created.items } } });
  created.items = [];
  created.sales = [];
  created.orders = [];
});

const WIDE = { from: new Date(Date.now() - 365 * 86400000), to: new Date(Date.now() + 86400000) };

describe("reports", () => {
  it("salesByItem sums COMPLETED sale lines in range", async () => {
    const item = await makeItem();
    await postProduction({ itemId: item.id, quantity: 10 });
    const soId = await createSalesOrder({
      soNumber: `SO-${rand()}`,
      lines: [{ itemId: item.id, quantity: 4 }],
    });
    created.orders.push(soId);
    const saleId = await recordSale({
      saleNumber: `SALE-${rand()}`,
      salesOrderId: soId,
      lines: [{ itemId: item.id, quantity: 4 }],
    });
    created.sales.push(saleId);

    const rows = await salesByItem(WIDE);
    const row = rows.find((r) => r.itemId === item.id);
    expect(row?.units).toBe(4);
  });

  it("nonMovingItems excludes recently-sold, includes never-sold", async () => {
    const soldItem = await makeItem();
    const deadItem = await makeItem();
    await postProduction({ itemId: deadItem.id, quantity: 5 });
    const soId = await createSalesOrder({
      soNumber: `SO-${rand()}`,
      lines: [{ itemId: soldItem.id, quantity: 1 }],
    });
    created.orders.push(soId);
    const saleId = await recordSale({
      saleNumber: `SALE-${rand()}`,
      salesOrderId: soId,
      lines: [{ itemId: soldItem.id, quantity: 1 }],
    });
    created.sales.push(saleId);

    const dead = await nonMovingItems(30);
    const ids = dead.map((d) => d.id);
    expect(ids).toContain(deadItem.id); // never sold
    expect(ids).not.toContain(soldItem.id); // sold just now
  });

  it("adjustmentsReport lists entries and summarises by reason", async () => {
    const item = await makeItem();
    await postProduction({ itemId: item.id, quantity: 10 });
    await postManualAdjustment({
      itemId: item.id,
      mode: "delta",
      amount: -2,
      reasonCode: "DAMAGE",
    });

    const { rows, summary } = await adjustmentsReport(WIDE);
    const mine = rows.filter((r) => r.sku === item.sku);
    expect(mine.some((r) => r.reason === "DAMAGE" && r.quantity === -2)).toBe(true);
    const damage = summary.find((s) => s.reason === "DAMAGE");
    expect(damage && damage.units <= -2).toBe(true);
  });

  it("producedVsSold & weekOverWeek count today's activity", async () => {
    const item = await makeItem();
    await postProduction({ itemId: item.id, quantity: 7 });
    const soId = await createSalesOrder({
      soNumber: `SO-${rand()}`,
      lines: [{ itemId: item.id, quantity: 3 }],
    });
    created.orders.push(soId);
    const saleId = await recordSale({
      saleNumber: `SALE-${rand()}`,
      salesOrderId: soId,
      lines: [{ itemId: item.id, quantity: 3 }],
    });
    created.sales.push(saleId);

    const trend = await producedVsSold(14);
    const totalProduced = trend.reduce((s, d) => s + d.produced, 0);
    const totalSold = trend.reduce((s, d) => s + d.sold, 0);
    expect(totalProduced).toBeGreaterThanOrEqual(7);
    expect(totalSold).toBeGreaterThanOrEqual(3);

    const wow = await weekOverWeek();
    expect(wow.thisWeek.produced).toBeGreaterThanOrEqual(7);
    expect(wow.thisWeek.sold).toBeGreaterThanOrEqual(3);
  });
});
