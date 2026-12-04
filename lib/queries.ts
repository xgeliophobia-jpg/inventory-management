import { getPrisma } from "@/lib/prisma";
import { toNumber } from "@/lib/format";

export type ItemWithStock = Awaited<
  ReturnType<typeof getItemsWithStock>
>[number];

/**
 * Quantity committed per item = sum over open sales orders of
 * (ordered - fulfilled). Returned as a Map keyed by itemId.
 */
export async function getCommittedByItem(): Promise<Map<string, number>> {
  const prisma = await getPrisma();
  const lines = await prisma.salesOrderLine.findMany({
    where: { salesOrder: { status: { in: ["OPEN", "PARTIAL"] } } },
    select: { itemId: true, quantity: true, quantityFulfilled: true },
  });
  const map = new Map<string, number>();
  for (const l of lines) {
    const outstanding = toNumber(l.quantity) - toNumber(l.quantityFulfilled);
    if (outstanding <= 0) continue;
    map.set(l.itemId, (map.get(l.itemId) ?? 0) + outstanding);
  }
  return map;
}

/** All active items with on-hand, committed and available quantities. */
export async function getItemsWithStock() {
  const prisma = await getPrisma();
  const [items, committed] = await Promise.all([
    prisma.item.findMany({
      where: { isActive: true },
      include: { category: true, stockLevel: true },
      orderBy: { name: "asc" },
    }),
    getCommittedByItem(),
  ]);
  return items.map((it) => {
    const onHand = toNumber(it.stockLevel?.quantity);
    const committedQty = committed.get(it.id) ?? 0;
    return {
      id: it.id,
      sku: it.sku,
      name: it.name,
      type: it.type,
      unitOfMeasure: it.unitOfMeasure,
      categoryId: it.categoryId,
      categoryName: it.category?.name ?? null,
      onHand,
      committed: committedQty,
      available: onHand - committedQty,
    };
  });
}

/** Lightweight active-item options for selects. */
export async function getItemOptions() {
  const prisma = await getPrisma();
  const items = await prisma.item.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
    select: { id: true, name: true, sku: true },
  });
  return items.map((it) => ({ id: it.id, name: it.name, sku: it.sku }));
}
