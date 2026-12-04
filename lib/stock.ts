// ---------------------------------------------------------------------------
// Stock service — the single place stock ever changes.
//
// Model (inventory-only, one global pool per item — no locations, no money):
//  - On-hand changes only via: production in, manual adjustments, and recorded
//    SALES out.
//  - Sales ORDERS reserve stock (Committed) but never move on-hand.
//  - A SALE is the finalized transaction and is what deducts on-hand; it may
//    fulfil a sales order (fully or partially) or stand alone (walk-in).
// ---------------------------------------------------------------------------

import {
  Prisma,
  MovementType,
  AdjustmentReason,
  SalesOrderStatus,
  SaleStatus,
} from "@/lib/generated/prisma";
import { getPrisma } from "@/lib/prisma";

export class StockError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StockError";
  }
}

type Tx = Prisma.TransactionClient;
type Decimalish = Prisma.Decimal | number | string;

function D(v: Decimalish): Prisma.Decimal {
  return new Prisma.Decimal(v);
}

function neg(v: Prisma.Decimal): Prisma.Decimal {
  return v.times(-1);
}

async function getQty(tx: Tx, itemId: string): Promise<Prisma.Decimal> {
  const level = await tx.stockLevel.findUnique({ where: { itemId } });
  return level ? D(level.quantity) : D(0);
}

/** Returns the userId only if that user still exists, otherwise null. */
export async function validUserId(
  userId?: string | null,
): Promise<string | null> {
  if (!userId) return null;
  const prisma = await getPrisma();
  const u = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true },
  });
  return u ? userId : null;
}

interface ApplyMovementInput {
  itemId: string;
  type: MovementType;
  quantity: Decimalish; // signed: + in, - out
  reasonCode?: AdjustmentReason | null;
  note?: string | null;
  userId?: string | null;
  saleId?: string | null;
  date?: Date | null;
  allowNegative?: boolean;
}

/** Core primitive: apply one signed movement to one item's global pool. */
export async function applyMovement(
  tx: Tx,
  input: ApplyMovementInput,
): Promise<Prisma.Decimal> {
  const delta = D(input.quantity);
  const current = await getQty(tx, input.itemId);
  const next = current.plus(delta);

  if (!input.allowNegative && next.lt(0)) {
    throw new StockError(
      `Insufficient stock: ${current.toString()} on hand, change of ${delta.toString()} would go negative.`,
    );
  }

  await tx.stockLevel.upsert({
    where: { itemId: input.itemId },
    create: { itemId: input.itemId, quantity: next },
    update: { quantity: next },
  });

  await tx.stockMovement.create({
    data: {
      itemId: input.itemId,
      type: input.type,
      quantity: delta,
      reasonCode: input.reasonCode ?? null,
      note: input.note ?? null,
      userId: input.userId ?? null,
      saleId: input.saleId ?? null,
      ...(input.date ? { createdAt: input.date } : {}),
    },
  });

  return next;
}

// --- Manual stock journal --------------------------------------------------

export interface ManualAdjustmentInput {
  itemId: string;
  mode: "delta" | "set";
  amount: Decimalish;
  reasonCode: AdjustmentReason;
  note?: string;
  userId?: string;
}

export async function postManualAdjustment(input: ManualAdjustmentInput) {
  const userId = await validUserId(input.userId);
  const prisma = await getPrisma();
  return prisma.$transaction(async (tx) => {
    let delta: Prisma.Decimal;
    if (input.mode === "set") {
      const current = await getQty(tx, input.itemId);
      delta = D(input.amount).minus(current);
    } else {
      delta = D(input.amount);
    }
    if (delta.isZero()) return D(0);
    return applyMovement(tx, {
      itemId: input.itemId,
      type: MovementType.ADJUSTMENT,
      quantity: delta,
      reasonCode: input.reasonCode,
      note: input.note,
      userId,
      allowNegative: true,
    });
  });
}

// --- Production ------------------------------------------------------------

export interface ProductionInput {
  itemId: string;
  quantity: Decimalish;
  date?: Date;
  note?: string;
  userId?: string;
}

export async function postProduction(input: ProductionInput) {
  const qty = D(input.quantity);
  if (qty.lte(0)) throw new StockError("Production quantity must be positive.");
  const userId = await validUserId(input.userId);
  const prisma = await getPrisma();
  return prisma.$transaction(async (tx) =>
    applyMovement(tx, {
      itemId: input.itemId,
      type: MovementType.PRODUCTION,
      quantity: qty,
      note: input.note,
      userId,
      date: input.date ?? null,
    }),
  );
}

// --- Sales orders (reserve only — NO stock movement) -----------------------

export interface CreateSalesOrderInput {
  soNumber: string;
  customerId?: string | null; // optional — walk-in quick sales have no customer
  note?: string;
  userId?: string;
  lines: { itemId: string; quantity: Decimalish }[];
}

export async function createSalesOrder(
  input: CreateSalesOrderInput,
): Promise<string> {
  if (input.lines.length === 0) {
    throw new StockError("A sales order needs at least one line.");
  }
  const userId = await validUserId(input.userId);
  const prisma = await getPrisma();
  return prisma.$transaction(async (tx) => {
    const lines = input.lines.map((line) => {
      const qty = D(line.quantity);
      if (qty.lte(0)) throw new StockError("Line quantity must be positive.");
      return { itemId: line.itemId, quantity: qty };
    });
    const so = await tx.salesOrder.create({
      data: {
        soNumber: input.soNumber,
        customerId: input.customerId ?? null,
        notes: input.note,
        createdByUserId: userId,
        status: SalesOrderStatus.OPEN,
        lines: { create: lines },
      },
    });
    return so.id;
  });
}

/** Edit an OPEN sales order: replace its lines, customer and notes. */
export interface EditSalesOrderInput {
  salesOrderId: string;
  customerId?: string | null;
  note?: string;
  lines: { itemId: string; quantity: Decimalish }[];
}

export async function editSalesOrder(input: EditSalesOrderInput) {
  if (input.lines.length === 0) {
    throw new StockError("A sales order needs at least one line.");
  }
  const prisma = await getPrisma();
  return prisma.$transaction(async (tx) => {
    const so = await tx.salesOrder.findUnique({
      where: { id: input.salesOrderId },
      select: { status: true },
    });
    if (!so) throw new StockError("Sales order not found.");
    if (so.status !== SalesOrderStatus.OPEN) {
      throw new StockError("Only open orders can be edited.");
    }
    const lines = input.lines.map((line) => {
      const qty = D(line.quantity);
      if (qty.lte(0)) throw new StockError("Line quantity must be positive.");
      return { itemId: line.itemId, quantity: qty };
    });
    await tx.salesOrderLine.deleteMany({
      where: { salesOrderId: input.salesOrderId },
    });
    await tx.salesOrder.update({
      where: { id: input.salesOrderId },
      data: {
        customerId: input.customerId ?? null,
        notes: input.note,
        lines: { create: lines },
      },
    });
  });
}

/** Cancel a sales order. Does not touch stock (orders never moved it). */
export async function cancelSalesOrder(input: { salesOrderId: string }) {
  const prisma = await getPrisma();
  const so = await prisma.salesOrder.findUnique({
    where: { id: input.salesOrderId },
  });
  if (!so) throw new StockError("Sales order not found.");
  if (so.status === SalesOrderStatus.CANCELLED) return;
  await prisma.salesOrder.update({
    where: { id: input.salesOrderId },
    data: { status: SalesOrderStatus.CANCELLED },
  });
}

// --- Sales (finalized — deduct on-hand) ------------------------------------

export interface RecordSaleInput {
  saleNumber: string;
  customerId?: string | null;
  salesOrderId?: string | null;
  note?: string;
  userId?: string;
  lines: { itemId: string; quantity: Decimalish }[];
}

export async function recordSale(input: RecordSaleInput): Promise<string> {
  if (input.lines.length === 0) {
    throw new StockError("A sale needs at least one line.");
  }
  const userId = await validUserId(input.userId);
  const prisma = await getPrisma();
  return prisma.$transaction(async (tx) => {
    const sale = await tx.sale.create({
      data: {
        saleNumber: input.saleNumber,
        customerId: input.customerId ?? null,
        salesOrderId: input.salesOrderId ?? null,
        notes: input.note,
        createdByUserId: userId,
        status: SaleStatus.COMPLETED,
      },
    });

    for (const line of input.lines) {
      const qty = D(line.quantity);
      if (qty.lte(0)) throw new StockError("Line quantity must be positive.");
      await tx.saleLine.create({
        data: { saleId: sale.id, itemId: line.itemId, quantity: qty },
      });
      // Deducting a sale records reality — allow it to drive stock negative.
      await applyMovement(tx, {
        itemId: line.itemId,
        type: MovementType.SALE,
        quantity: neg(qty),
        userId,
        saleId: sale.id,
        allowNegative: true,
      });
    }

    if (input.salesOrderId) {
      // Record how much of each line was sold, then CLOSE the order — one
      // finalize ends it, whether short-shipped or over-sold. Any ordered-but-
      // not-sold balance stops being committed because the order is no longer
      // OPEN/PARTIAL.
      await applyFulfillment(tx, input.salesOrderId, input.lines, +1);
      const cur = await tx.salesOrder.findUnique({
        where: { id: input.salesOrderId },
        select: { status: true },
      });
      if (cur && cur.status !== SalesOrderStatus.CANCELLED) {
        await tx.salesOrder.update({
          where: { id: input.salesOrderId },
          data: { status: SalesOrderStatus.FULFILLED },
        });
      }
    }
    return sale.id;
  });
}

export async function voidSale(input: { saleId: string }) {
  const prisma = await getPrisma();
  return prisma.$transaction(async (tx) => {
    const sale = await tx.sale.findUnique({
      where: { id: input.saleId },
      include: { lines: true, movements: { where: { type: "SALE" } } },
    });
    if (!sale) throw new StockError("Sale not found.");
    if (sale.status === SaleStatus.VOID) return;

    // Reverse each SALE movement (add the deducted quantity back).
    for (const m of sale.movements) {
      await applyMovement(tx, {
        itemId: m.itemId,
        type: MovementType.SALE,
        quantity: neg(D(m.quantity)),
        saleId: sale.id,
        note: "Reversal — sale voided",
        allowNegative: true,
      });
    }
    // Roll back any order fulfilment this sale contributed.
    if (sale.salesOrderId) {
      await applyFulfillment(
        tx,
        sale.salesOrderId,
        sale.lines.map((l) => ({ itemId: l.itemId, quantity: l.quantity })),
        -1,
      );
    }
    await tx.sale.update({
      where: { id: sale.id },
      data: { status: SaleStatus.VOID },
    });
  });
}

/** Add (+1) or remove (-1) fulfilled quantities on an order, then restatus. */
async function applyFulfillment(
  tx: Tx,
  salesOrderId: string,
  lines: { itemId: string; quantity: Decimalish }[],
  sign: 1 | -1,
) {
  const orderLines = await tx.salesOrderLine.findMany({
    where: { salesOrderId },
  });
  for (const line of lines) {
    const match = orderLines.find((ol) => ol.itemId === line.itemId);
    if (!match) continue; // sold something not on the order — ignore for fulfilment
    const delta = D(line.quantity).times(sign);
    let fulfilled = D(match.quantityFulfilled).plus(delta);
    if (fulfilled.lt(0)) fulfilled = D(0);
    await tx.salesOrderLine.update({
      where: { id: match.id },
      data: { quantityFulfilled: fulfilled },
    });
  }

  const refreshed = await tx.salesOrderLine.findMany({ where: { salesOrderId } });
  const anyFulfilled = refreshed.some((l) => D(l.quantityFulfilled).gt(0));
  const allFulfilled = refreshed.every((l) =>
    D(l.quantityFulfilled).gte(l.quantity),
  );
  const current = await tx.salesOrder.findUnique({
    where: { id: salesOrderId },
    select: { status: true },
  });
  if (current?.status === SalesOrderStatus.CANCELLED) return;
  const status = allFulfilled
    ? SalesOrderStatus.FULFILLED
    : anyFulfilled
      ? SalesOrderStatus.PARTIAL
      : SalesOrderStatus.OPEN;
  await tx.salesOrder.update({
    where: { id: salesOrderId },
    data: { status },
  });
}
