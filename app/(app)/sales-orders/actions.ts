"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getPrisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth-helpers";
import {
  createSalesOrder,
  editSalesOrder,
  cancelSalesOrder,
  recordSale,
  voidSale,
} from "@/lib/stock";
import { toNumber } from "@/lib/format";
import {
  notifyOrderCreated,
  notifyOrderCompleted,
  sendOrderEmail,
} from "@/lib/email";
import { type ActionState, errorMessage } from "@/lib/form";

async function nextSoNumber(): Promise<string> {
  const prisma = await getPrisma();
  const count = await prisma.salesOrder.count();
  return `SO-${(count + 1).toString().padStart(4, "0")}`;
}

async function nextSaleNumber(): Promise<string> {
  const prisma = await getPrisma();
  const count = await prisma.sale.count();
  return `SALE-${(count + 1).toString().padStart(4, "0")}`;
}

const headerSchema = z.object({
  customerId: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : null)),
  note: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : undefined)),
});

function parseLines(formData: FormData) {
  const itemIds = formData.getAll("lineItemId").map(String);
  const qtys = formData.getAll("lineQty").map(String);
  return itemIds
    .map((itemId, i) => ({ itemId, quantity: Number(qtys[i]) }))
    .filter((l) => l.itemId && l.quantity > 0);
}

// --- Create / edit an order ------------------------------------------------

export async function createSalesOrderAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const parsed = headerSchema.safeParse({
    customerId: formData.get("customerId") ?? undefined,
    note: formData.get("note") ?? undefined,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const lines = parseLines(formData);
  if (lines.length === 0) return { error: "Add at least one line item." };

  let id: string;
  try {
    id = await createSalesOrder({
      soNumber: await nextSoNumber(),
      customerId: parsed.data.customerId,
      note: parsed.data.note,
      userId: user.id,
      lines,
    });
  } catch (e) {
    return { error: errorMessage(e) };
  }
  await notifyOrderCreated(id);
  revalidatePath("/sales-orders");
  revalidatePath("/stock");
  redirect(`/sales-orders/${id}`);
}

export async function editSalesOrderAction(
  id: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireUser();
  const parsed = headerSchema.safeParse({
    customerId: formData.get("customerId") ?? undefined,
    note: formData.get("note") ?? undefined,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const lines = parseLines(formData);
  if (lines.length === 0) return { error: "Add at least one line item." };

  try {
    await editSalesOrder({
      salesOrderId: id,
      customerId: parsed.data.customerId,
      note: parsed.data.note,
      lines,
    });
  } catch (e) {
    return { error: errorMessage(e) };
  }
  revalidatePath("/sales-orders");
  revalidatePath(`/sales-orders/${id}`);
  revalidatePath("/stock");
  redirect(`/sales-orders/${id}`);
}

export async function cancelSalesOrderAction(id: string) {
  await requireUser();
  await cancelSalesOrder({ salesOrderId: id });
  revalidatePath("/sales-orders");
  revalidatePath(`/sales-orders/${id}`);
  revalidatePath("/stock");
}

// --- Finalize a sale from an order (the single shipment) -------------------

export async function finalizeSaleAction(
  id: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const prisma = await getPrisma();
  const order = await prisma.salesOrder.findUnique({
    where: { id },
    include: { lines: true },
  });
  if (!order) return { error: "Order not found." };
  if (order.status !== "OPEN") {
    return { error: "This order has already been finalized or cancelled." };
  }

  // For each order line: checked box = sold as ordered; otherwise use revised.
  const lines = order.lines
    .map((l) => {
      const asOrdered = formData.get(`asOrdered_${l.id}`) != null;
      const qty = asOrdered
        ? toNumber(l.quantity)
        : Number(formData.get(`revised_${l.id}`) ?? 0);
      return { itemId: l.itemId, quantity: Number.isFinite(qty) ? qty : 0 };
    })
    .filter((l) => l.quantity > 0);

  if (lines.length === 0) {
    return {
      error: "Nothing was sold. To close with no sale, cancel the order instead.",
    };
  }

  try {
    await recordSale({
      saleNumber: await nextSaleNumber(),
      customerId: order.customerId,
      salesOrderId: order.id,
      userId: user.id,
      lines,
    });
  } catch (e) {
    return { error: errorMessage(e) };
  }
  await notifyOrderCompleted(id);
  revalidatePath("/sales-orders");
  revalidatePath(`/sales-orders/${id}`);
  revalidatePath("/stock");
  redirect(`/sales-orders/${id}`);
}

export async function sendOrderEmailAction(
  id: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireUser();
  const message = String(formData.get("message") ?? "").trim() || undefined;
  try {
    await sendOrderEmail(id, message);
  } catch (e) {
    return { error: errorMessage(e) };
  }
  return { ok: true };
}

export async function voidOrderSaleAction(id: string) {
  await requireUser();
  const prisma = await getPrisma();
  const sale = await prisma.sale.findFirst({
    where: { salesOrderId: id, status: "COMPLETED" },
    select: { id: true },
  });
  if (sale) await voidSale({ saleId: sale.id });
  revalidatePath("/sales-orders");
  revalidatePath(`/sales-orders/${id}`);
  revalidatePath("/stock");
}

// --- Quick sale (walk-in: create + finalize in one step) -------------------

export async function quickSaleAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const parsed = headerSchema.safeParse({
    customerId: formData.get("customerId") ?? undefined,
    note: formData.get("note") ?? undefined,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const lines = parseLines(formData);
  if (lines.length === 0) return { error: "Add at least one line." };

  let id: string;
  try {
    id = await createSalesOrder({
      soNumber: await nextSoNumber(),
      customerId: parsed.data.customerId,
      note: parsed.data.note,
      userId: user.id,
      lines,
    });
    await recordSale({
      saleNumber: await nextSaleNumber(),
      customerId: parsed.data.customerId,
      salesOrderId: id,
      note: parsed.data.note,
      userId: user.id,
      lines,
    });
  } catch (e) {
    return { error: errorMessage(e) };
  }
  await notifyOrderCompleted(id);
  revalidatePath("/sales-orders");
  revalidatePath("/stock");
  redirect(`/sales-orders/${id}`);
}
