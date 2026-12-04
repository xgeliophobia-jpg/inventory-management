import { afterEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import {
  postManualAdjustment,
  createSalesOrder,
  editSalesOrder,
  cancelSalesOrder,
  recordSale,
  voidSale,
  postProduction,
  StockError,
} from "@/lib/stock";
import { getCommittedByItem } from "@/lib/queries";

const created = {
  items: [] as string[],
  customers: [] as string[],
  salesOrders: [] as string[],
  sales: [] as string[],
};

function rand() {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

async function makeItem() {
  const item = await prisma.item.create({
    data: {
      sku: `TEST-${rand()}`,
      name: `Test Item ${rand()}`,
      type: "FINISHED_GOOD",
    },
  });
  created.items.push(item.id);
  return item;
}

async function makeCustomer() {
  const c = await prisma.customer.create({ data: { name: `Cust-${rand()}` } });
  created.customers.push(c.id);
  return c;
}

async function qtyOf(itemId: string) {
  const l = await prisma.stockLevel.findUnique({ where: { itemId } });
  return l ? Number(l.quantity) : 0;
}

async function committedFor(itemId: string) {
  const map = await getCommittedByItem();
  return map.get(itemId) ?? 0;
}

async function setStock(itemId: string, amount: number) {
  await postManualAdjustment({
    itemId,
    mode: "set",
    amount,
    reasonCode: "RECOUNT",
  });
}

afterEach(async () => {
  await prisma.stockMovement.deleteMany({
    where: { itemId: { in: created.items } },
  });
  if (created.sales.length)
    await prisma.sale.deleteMany({ where: { id: { in: created.sales } } });
  if (created.salesOrders.length)
    await prisma.salesOrder.deleteMany({
      where: { id: { in: created.salesOrders } },
    });
  await prisma.stockLevel.deleteMany({
    where: { itemId: { in: created.items } },
  });
  await prisma.item.deleteMany({ where: { id: { in: created.items } } });
  await prisma.customer.deleteMany({ where: { id: { in: created.customers } } });
  created.items = [];
  created.customers = [];
  created.salesOrders = [];
  created.sales = [];
});

describe("manual adjustments", () => {
  it("set mode makes on-hand equal the target; delta adds", async () => {
    const item = await makeItem();
    await setStock(item.id, 100);
    expect(await qtyOf(item.id)).toBe(100);
    await postManualAdjustment({
      itemId: item.id,
      mode: "delta",
      amount: -30,
      reasonCode: "DAMAGE",
    });
    expect(await qtyOf(item.id)).toBe(70);
  });
});

describe("sales orders (reservation)", () => {
  it("reserves stock without moving on-hand", async () => {
    const item = await makeItem();
    const cust = await makeCustomer();
    await setStock(item.id, 10);

    const soId = await createSalesOrder({
      soNumber: `SO-${rand()}`,
      customerId: cust.id,
      lines: [{ itemId: item.id, quantity: 4 }],
    });
    created.salesOrders.push(soId);

    expect(await qtyOf(item.id)).toBe(10); // on-hand unchanged
    expect(await committedFor(item.id)).toBe(4); // but 4 committed
  });

  it("cancelling an order releases the commitment", async () => {
    const item = await makeItem();
    const cust = await makeCustomer();
    await setStock(item.id, 10);
    const soId = await createSalesOrder({
      soNumber: `SO-${rand()}`,
      customerId: cust.id,
      lines: [{ itemId: item.id, quantity: 4 }],
    });
    created.salesOrders.push(soId);

    await cancelSalesOrder({ salesOrderId: soId });
    expect(await committedFor(item.id)).toBe(0);
    expect(await qtyOf(item.id)).toBe(10);
    const so = await prisma.salesOrder.findUnique({ where: { id: soId } });
    expect(so?.status).toBe("CANCELLED");
  });
});

describe("sales (actual deduction)", () => {
  it("a direct sale deducts on-hand", async () => {
    const item = await makeItem();
    const cust = await makeCustomer();
    await setStock(item.id, 10);

    const saleId = await recordSale({
      saleNumber: `SALE-${rand()}`,
      customerId: cust.id,
      lines: [{ itemId: item.id, quantity: 8 }],
    });
    created.sales.push(saleId);

    expect(await qtyOf(item.id)).toBe(2);
  });

  it("a sale may drive on-hand negative (records reality)", async () => {
    const item = await makeItem();
    await setStock(item.id, 3);
    const saleId = await recordSale({
      saleNumber: `SALE-${rand()}`,
      lines: [{ itemId: item.id, quantity: 5 }],
    });
    created.sales.push(saleId);
    expect(await qtyOf(item.id)).toBe(-2);
  });

  it("recording a sale from an order fulfils it and deducts stock", async () => {
    const item = await makeItem();
    const cust = await makeCustomer();
    await setStock(item.id, 10);
    const soId = await createSalesOrder({
      soNumber: `SO-${rand()}`,
      customerId: cust.id,
      lines: [{ itemId: item.id, quantity: 5 }],
    });
    created.salesOrders.push(soId);

    const saleId = await recordSale({
      saleNumber: `SALE-${rand()}`,
      customerId: cust.id,
      salesOrderId: soId,
      lines: [{ itemId: item.id, quantity: 5 }],
    });
    created.sales.push(saleId);

    expect(await qtyOf(item.id)).toBe(5); // on-hand dropped
    expect(await committedFor(item.id)).toBe(0); // commitment cleared
    const so = await prisma.salesOrder.findUnique({ where: { id: soId } });
    expect(so?.status).toBe("FULFILLED");
  });

  it("short-ship closes the order and releases the unsold balance", async () => {
    const item = await makeItem();
    const cust = await makeCustomer();
    await setStock(item.id, 10);
    const soId = await createSalesOrder({
      soNumber: `SO-${rand()}`,
      customerId: cust.id,
      lines: [{ itemId: item.id, quantity: 5 }],
    });
    created.salesOrders.push(soId);

    // Finalize with only 2 of the 5 ordered.
    const saleId = await recordSale({
      saleNumber: `SALE-${rand()}`,
      salesOrderId: soId,
      lines: [{ itemId: item.id, quantity: 2 }],
    });
    created.sales.push(saleId);

    expect(await qtyOf(item.id)).toBe(8); // only 2 deducted
    expect(await committedFor(item.id)).toBe(0); // order closed, 3 released
    const so = await prisma.salesOrder.findUnique({ where: { id: soId } });
    expect(so?.status).toBe("FULFILLED");

    // Voiding restores stock and reopens the order.
    await voidSale({ saleId });
    expect(await qtyOf(item.id)).toBe(10);
    expect(await committedFor(item.id)).toBe(5);
    const so2 = await prisma.salesOrder.findUnique({ where: { id: soId } });
    expect(so2?.status).toBe("OPEN");
  });

  it("over-sell closes the order and may drive stock negative", async () => {
    const item = await makeItem();
    await setStock(item.id, 3);
    const soId = await createSalesOrder({
      soNumber: `SO-${rand()}`,
      lines: [{ itemId: item.id, quantity: 2 }],
    });
    created.salesOrders.push(soId);

    const saleId = await recordSale({
      saleNumber: `SALE-${rand()}`,
      salesOrderId: soId,
      lines: [{ itemId: item.id, quantity: 5 }], // sold more than ordered
    });
    created.sales.push(saleId);

    expect(await qtyOf(item.id)).toBe(-2); // 3 - 5
    expect(await committedFor(item.id)).toBe(0);
    const so = await prisma.salesOrder.findUnique({ where: { id: soId } });
    expect(so?.status).toBe("FULFILLED");
  });
});

describe("editing & walk-in orders", () => {
  it("editing an open order re-reserves the new quantities", async () => {
    const item = await makeItem();
    const cust = await makeCustomer();
    await setStock(item.id, 20);
    const soId = await createSalesOrder({
      soNumber: `SO-${rand()}`,
      customerId: cust.id,
      lines: [{ itemId: item.id, quantity: 5 }],
    });
    created.salesOrders.push(soId);
    expect(await committedFor(item.id)).toBe(5);

    await editSalesOrder({
      salesOrderId: soId,
      customerId: cust.id,
      lines: [{ itemId: item.id, quantity: 8 }],
    });
    expect(await committedFor(item.id)).toBe(8);
  });

  it("an order can have no customer (walk-in) and finalize immediately", async () => {
    const item = await makeItem();
    await setStock(item.id, 10);
    const soId = await createSalesOrder({
      soNumber: `SO-${rand()}`,
      lines: [{ itemId: item.id, quantity: 4 }],
    });
    created.salesOrders.push(soId);
    const saleId = await recordSale({
      saleNumber: `SALE-${rand()}`,
      salesOrderId: soId,
      lines: [{ itemId: item.id, quantity: 4 }],
    });
    created.sales.push(saleId);

    expect(await qtyOf(item.id)).toBe(6);
    const so = await prisma.salesOrder.findUnique({ where: { id: soId } });
    expect(so?.status).toBe("FULFILLED");
    expect(so?.customerId).toBeNull();
  });
});

describe("production", () => {
  it("adds finished-goods stock", async () => {
    const item = await makeItem();
    await postProduction({ itemId: item.id, quantity: 15 });
    expect(await qtyOf(item.id)).toBe(15);
  });

  it("ignores a stale/non-existent user id instead of failing", async () => {
    const item = await makeItem();
    await postProduction({
      itemId: item.id,
      quantity: 5,
      userId: "user-that-does-not-exist",
    });
    expect(await qtyOf(item.id)).toBe(5);
    const m = await prisma.stockMovement.findFirst({
      where: { itemId: item.id, type: "PRODUCTION" },
    });
    expect(m?.userId).toBeNull();
  });

  it("rejects negative production", async () => {
    const item = await makeItem();
    await expect(
      postProduction({ itemId: item.id, quantity: -1 }),
    ).rejects.toBeInstanceOf(StockError);
  });
});
