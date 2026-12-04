"use server";

import { revalidatePath } from "next/cache";
import { getPrisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth-helpers";
import {
  readRows,
  buildPreview,
  type ImportPreview,
  type ImportResult,
} from "@/lib/import";
import { IMPORT_COLUMNS } from "@/lib/import-configs";
import {
  postManualAdjustment,
  createSalesOrder,
  postProduction,
} from "@/lib/stock";

// ---- helpers --------------------------------------------------------------

function fileErr(columns: string[], msg: string): ImportPreview {
  return { columns, rows: [], validCount: 0, invalidCount: 0, fileError: msg };
}

/** Parse a number; blank becomes 0; non-numeric becomes null (error). */
function num(s?: string): number | null {
  const t = (s ?? "").trim();
  if (t === "") return 0;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

function parseType(s?: string): "RAW_MATERIAL" | "FINISHED_GOOD" | null {
  const t = (s ?? "").trim().toLowerCase();
  if (t === "" || t.startsWith("fin")) return "FINISHED_GOOD";
  if (t.startsWith("raw")) return "RAW_MATERIAL";
  return null;
}

function getFile(formData: FormData): File | null {
  const f = formData.get("file");
  return f instanceof File && f.size > 0 ? f : null;
}

// ---- Items ----------------------------------------------------------------

type ItemRow = {
  sku: string;
  name: string;
  type: "RAW_MATERIAL" | "FINISHED_GOOD";
  unitOfMeasure: string;
  category: string | null;
};

export async function parseItemsImport(
  formData: FormData,
): Promise<ImportPreview> {
  await requireUser();
  const file = getFile(formData);
  if (!file) return fileErr(IMPORT_COLUMNS.items, "Choose a file to import.");
  const { headers, rows } = await readRows(file);

  return buildPreview(IMPORT_COLUMNS.items, headers, rows, (raw) => {
    const sku = (raw["SKU"] ?? "").trim();
    const name = (raw["Name"] ?? "").trim();
    if (!sku) return { error: "SKU is required" };
    if (!name) return { error: "Name is required" };
    const type = parseType(raw["Type"]);
    if (!type) return { error: "Type must be Raw or Finished" };
    const data: ItemRow = {
      sku: sku.toUpperCase(),
      name,
      type,
      unitOfMeasure: (raw["Unit"] ?? "").trim() || "unit",
      category: (raw["Category"] ?? "").trim() || null,
    };
    return { data };
  });
}

export async function commitItemsImport(data: unknown[]): Promise<ImportResult> {
  await requireUser();
  const prisma = await getPrisma();
  let imported = 0;
  let skipped = 0;
  for (const row of data as ItemRow[]) {
    try {
      let categoryId: string | null = null;
      if (row.category) {
        const cat = await prisma.category.upsert({
          where: { name: row.category },
          update: {},
          create: { name: row.category },
        });
        categoryId = cat.id;
      }
      const fields = {
        name: row.name,
        type: row.type,
        unitOfMeasure: row.unitOfMeasure,
        categoryId,
      };
      await prisma.item.upsert({
        where: { sku: row.sku },
        update: fields,
        create: { sku: row.sku, ...fields },
      });
      imported++;
    } catch {
      skipped++;
    }
  }
  revalidatePath("/items");
  return { imported, skipped };
}

// ---- Contacts (customers / suppliers) -------------------------------------

type ContactRow = {
  name: string;
  contactName: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  notes: string | null;
};

function parseContactRows(file: File) {
  return readRows(file);
}

function contactValidator(raw: Record<string, string>) {
  const name = (raw["Name"] ?? "").trim();
  if (!name) return { error: "Name is required" };
  const data: ContactRow = {
    name,
    contactName: (raw["Contact"] ?? "").trim() || null,
    email: (raw["Email"] ?? "").trim() || null,
    phone: (raw["Phone"] ?? "").trim() || null,
    address: (raw["Address"] ?? "").trim() || null,
    notes: (raw["Notes"] ?? "").trim() || null,
  };
  return { data };
}

export async function parseCustomersImport(
  formData: FormData,
): Promise<ImportPreview> {
  await requireUser();
  const file = getFile(formData);
  if (!file) return fileErr(IMPORT_COLUMNS.customers, "Choose a file to import.");
  const { headers, rows } = await parseContactRows(file);
  return buildPreview(IMPORT_COLUMNS.customers, headers, rows, contactValidator);
}

export async function commitCustomersImport(
  data: unknown[],
): Promise<ImportResult> {
  await requireUser();
  const prisma = await getPrisma();
  let imported = 0;
  let skipped = 0;
  for (const row of data as ContactRow[]) {
    try {
      await prisma.customer.create({ data: row });
      imported++;
    } catch {
      skipped++;
    }
  }
  revalidatePath("/customers");
  return { imported, skipped };
}

// ---- Opening stock --------------------------------------------------------

type StockRow = { itemId: string; quantity: number };

export async function parseStockImport(
  formData: FormData,
): Promise<ImportPreview> {
  await requireUser();
  const file = getFile(formData);
  if (!file) return fileErr(IMPORT_COLUMNS.stock, "Choose a file to import.");
  const { headers, rows } = await readRows(file);

  const prisma = await getPrisma();
  const items = await prisma.item.findMany({ select: { id: true, sku: true } });
  const itemBySku = new Map(items.map((i) => [i.sku.toUpperCase(), i.id]));

  return buildPreview(IMPORT_COLUMNS.stock, headers, rows, (raw) => {
    const sku = (raw["SKU"] ?? "").trim().toUpperCase();
    const itemId = itemBySku.get(sku);
    if (!itemId) return { error: `Unknown SKU "${sku}"` };
    const quantity = num(raw["Quantity"]);
    if (quantity === null || quantity < 0)
      return { error: "Quantity must be a number ≥ 0" };
    const data: StockRow = { itemId, quantity };
    return { data };
  });
}

export async function commitStockImport(
  data: unknown[],
): Promise<ImportResult> {
  const user = await requireUser();
  let imported = 0;
  let skipped = 0;
  for (const row of data as StockRow[]) {
    try {
      await postManualAdjustment({
        itemId: row.itemId,
        mode: "set",
        amount: row.quantity,
        reasonCode: "RECOUNT",
        note: "Imported stock level",
        userId: user.id,
      });
      imported++;
    } catch {
      skipped++;
    }
  }
  revalidatePath("/stock");
  return { imported, skipped };
}

// ---- Sales orders ---------------------------------------------------------

type SalesRow = {
  orderRef: string;
  customerId: string;
  itemId: string;
  quantity: number;
};

export async function parseSalesImport(
  formData: FormData,
): Promise<ImportPreview> {
  await requireUser();
  const file = getFile(formData);
  if (!file) return fileErr(IMPORT_COLUMNS.sales, "Choose a file to import.");
  const { headers, rows } = await readRows(file);

  const prisma = await getPrisma();
  const [customers, items] = await Promise.all([
    prisma.customer.findMany({ select: { id: true, name: true } }),
    prisma.item.findMany({ select: { id: true, sku: true } }),
  ]);
  const custByName = new Map(customers.map((c) => [c.name.toLowerCase(), c.id]));
  const itemBySku = new Map(items.map((i) => [i.sku.toUpperCase(), i]));

  return buildPreview(IMPORT_COLUMNS.sales, headers, rows, (raw) => {
    const orderRef = (raw["Order Ref"] ?? "").trim();
    if (!orderRef) return { error: "Order Ref is required" };
    const custName = (raw["Customer"] ?? "").trim();
    const customerId = custByName.get(custName.toLowerCase());
    if (!customerId) return { error: `Unknown customer "${custName}"` };
    const sku = (raw["SKU"] ?? "").trim().toUpperCase();
    const item = itemBySku.get(sku);
    if (!item) return { error: `Unknown SKU "${sku}"` };
    const quantity = num(raw["Quantity"]);
    if (quantity === null || quantity <= 0)
      return { error: "Quantity must be greater than 0" };
    const data: SalesRow = {
      orderRef,
      customerId,
      itemId: item.id,
      quantity,
    };
    return { data };
  });
}

export async function commitSalesImport(
  data: unknown[],
): Promise<ImportResult> {
  const user = await requireUser();
  const rows = data as SalesRow[];

  // Group rows into orders by Order Ref.
  const groups = new Map<string, SalesRow[]>();
  for (const r of rows) {
    const g = groups.get(r.orderRef) ?? [];
    g.push(r);
    groups.set(r.orderRef, g);
  }

  const prisma = await getPrisma();
  let base = await prisma.salesOrder.count();
  let imported = 0;
  let skipped = 0;
  for (const [, group] of groups) {
    try {
      base++;
      await createSalesOrder({
        soNumber: `SO-${base.toString().padStart(4, "0")}`,
        customerId: group[0].customerId,
        userId: user.id,
        lines: group.map((r) => ({
          itemId: r.itemId,
          quantity: r.quantity,
        })),
      });
      imported++;
    } catch {
      skipped++;
    }
  }
  revalidatePath("/sales-orders");
  revalidatePath("/stock");
  return { imported, skipped };
}

// ---- Production -----------------------------------------------------------

type ProductionRow = {
  itemId: string;
  quantity: number;
  date: string | null;
};

export async function parseProductionImport(
  formData: FormData,
): Promise<ImportPreview> {
  await requireUser();
  const file = getFile(formData);
  if (!file) return fileErr(IMPORT_COLUMNS.production, "Choose a file to import.");
  const { headers, rows } = await readRows(file);

  const prisma = await getPrisma();
  const items = await prisma.item.findMany({ select: { id: true, sku: true } });
  const itemBySku = new Map(items.map((i) => [i.sku.toUpperCase(), i.id]));

  return buildPreview(IMPORT_COLUMNS.production, headers, rows, (raw) => {
    const sku = (raw["SKU"] ?? "").trim().toUpperCase();
    const itemId = itemBySku.get(sku);
    if (!itemId) return { error: `Unknown SKU "${sku}"` };
    const quantity = num(raw["Quantity"]);
    if (quantity === null || quantity <= 0)
      return { error: "Quantity must be greater than 0" };

    const dateRaw = (raw["Date"] ?? "").trim();
    let date: string | null = null;
    if (dateRaw) {
      const d = new Date(dateRaw);
      if (isNaN(d.getTime())) return { error: `Invalid date "${dateRaw}"` };
      date = d.toISOString();
    }

    const data: ProductionRow = { itemId, quantity, date };
    return { data };
  });
}

export async function commitProductionImport(
  data: unknown[],
): Promise<ImportResult> {
  const user = await requireUser();
  let imported = 0;
  let skipped = 0;
  for (const row of data as ProductionRow[]) {
    try {
      await postProduction({
        itemId: row.itemId,
        quantity: row.quantity,
        date: row.date ? new Date(row.date) : undefined,
        note: "Imported production",
        userId: user.id,
      });
      imported++;
    } catch {
      skipped++;
    }
  }
  revalidatePath("/production");
  revalidatePath("/stock");
  return { imported, skipped };
}
