// Report aggregations — all quantity/activity-based (this app tracks no money).
// Every query is company-scoped via getPrisma().

import { getPrisma } from "@/lib/prisma";
import { getItemsWithStock } from "@/lib/queries";
import { toNumber } from "@/lib/format";
import { resolveRange } from "@/lib/date-range";

export type SalesRow = {
  itemId: string;
  name: string;
  sku: string;
  unit: string;
  category: string;
  units: number;
  lastSold: Date | null;
};

/** Units sold per item (COMPLETED sales) within [from, to], sorted desc. */
export async function salesByItem(range: {
  from: Date;
  to: Date;
}): Promise<SalesRow[]> {
  const prisma = await getPrisma();
  const lines = await prisma.saleLine.findMany({
    where: {
      sale: {
        status: "COMPLETED",
        saleDate: { gte: range.from, lte: range.to },
      },
    },
    select: {
      itemId: true,
      quantity: true,
      item: {
        select: {
          name: true,
          sku: true,
          unitOfMeasure: true,
          category: { select: { name: true } },
        },
      },
      sale: { select: { saleDate: true } },
    },
  });

  const map = new Map<string, SalesRow>();
  for (const l of lines) {
    const e =
      map.get(l.itemId) ??
      ({
        itemId: l.itemId,
        name: l.item.name,
        sku: l.item.sku,
        unit: l.item.unitOfMeasure,
        category: l.item.category?.name ?? "Uncategorized",
        units: 0,
        lastSold: null,
      } as SalesRow);
    e.units += toNumber(l.quantity);
    if (!e.lastSold || l.sale.saleDate > e.lastSold) e.lastSold = l.sale.saleDate;
    map.set(l.itemId, e);
  }
  return [...map.values()].sort((a, b) => b.units - a.units);
}

export type NonMovingRow = {
  id: string;
  name: string;
  sku: string;
  category: string;
  unit: string;
  onHand: number;
  lastSold: Date | null;
};

/** Active items with no COMPLETED sale in the last `days`, most stock first. */
export async function nonMovingItems(days: number): Promise<NonMovingRow[]> {
  const prisma = await getPrisma();
  const cutoff = new Date(Date.now() - days * 86_400_000);

  const [items, soldLines] = await Promise.all([
    getItemsWithStock(),
    prisma.saleLine.findMany({
      where: { sale: { status: "COMPLETED" } },
      select: { itemId: true, sale: { select: { saleDate: true } } },
    }),
  ]);

  const lastSold = new Map<string, Date>();
  for (const l of soldLines) {
    const cur = lastSold.get(l.itemId);
    if (!cur || l.sale.saleDate > cur) lastSold.set(l.itemId, l.sale.saleDate);
  }

  return items
    .map((it) => ({
      id: it.id,
      name: it.name,
      sku: it.sku,
      category: it.categoryName ?? "Uncategorized",
      unit: it.unitOfMeasure,
      onHand: it.onHand,
      lastSold: lastSold.get(it.id) ?? null,
    }))
    .filter((it) => !it.lastSold || it.lastSold < cutoff)
    .sort((a, b) => b.onHand - a.onHand);
}

export type AdjustmentRow = {
  id: string;
  when: Date;
  name: string;
  sku: string;
  unit: string;
  reason: string;
  quantity: number;
  note: string | null;
  by: string | null;
};

/** Manual adjustments in [from, to] + a per-reason unit summary. */
export async function adjustmentsReport(range: { from: Date; to: Date }): Promise<{
  rows: AdjustmentRow[];
  summary: { reason: string; units: number }[];
}> {
  const prisma = await getPrisma();
  const movements = await prisma.stockMovement.findMany({
    where: { type: "ADJUSTMENT", createdAt: { gte: range.from, lte: range.to } },
    include: {
      item: { select: { name: true, sku: true, unitOfMeasure: true } },
      user: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const summary = new Map<string, number>();
  const rows: AdjustmentRow[] = movements.map((m) => {
    const reason = m.reasonCode ?? "OTHER";
    const q = toNumber(m.quantity);
    summary.set(reason, (summary.get(reason) ?? 0) + q);
    return {
      id: m.id,
      when: m.createdAt,
      name: m.item.name,
      sku: m.item.sku,
      unit: m.item.unitOfMeasure,
      reason,
      quantity: q,
      note: m.note,
      by: m.user?.name ?? null,
    };
  });

  return {
    rows,
    summary: [...summary.entries()].map(([reason, units]) => ({ reason, units })),
  };
}

// --- Dashboard aggregates --------------------------------------------------

export async function recentActivity(n = 10) {
  const prisma = await getPrisma();
  const rows = await prisma.stockMovement.findMany({
    include: {
      item: { select: { name: true, sku: true, unitOfMeasure: true } },
      user: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
    take: n,
  });
  return rows.map((m) => ({
    id: m.id,
    when: m.createdAt,
    type: m.type as string,
    name: m.item.name,
    sku: m.item.sku,
    unit: m.item.unitOfMeasure,
    qty: toNumber(m.quantity),
    by: m.user?.name ?? null,
  }));
}

/** Units produced vs sold per day over the last `days` days. */
export async function producedVsSold(days = 14) {
  const prisma = await getPrisma();
  const from = new Date();
  from.setHours(0, 0, 0, 0);
  from.setDate(from.getDate() - (days - 1));
  const key = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate(),
    ).padStart(2, "0")}`;

  const [prod, sold] = await Promise.all([
    prisma.stockMovement.findMany({
      where: { type: "PRODUCTION", createdAt: { gte: from } },
      select: { quantity: true, createdAt: true },
    }),
    prisma.saleLine.findMany({
      where: { sale: { status: "COMPLETED", saleDate: { gte: from } } },
      select: { quantity: true, sale: { select: { saleDate: true } } },
    }),
  ]);

  const buckets = new Map<string, { produced: number; sold: number }>();
  for (let i = 0; i < days; i++) {
    const d = new Date(from);
    d.setDate(d.getDate() + i);
    buckets.set(key(d), { produced: 0, sold: 0 });
  }
  for (const p of prod) {
    const b = buckets.get(key(p.createdAt));
    if (b) b.produced += toNumber(p.quantity);
  }
  for (const s of sold) {
    const b = buckets.get(key(s.sale.saleDate));
    if (b) b.sold += toNumber(s.quantity);
  }
  return [...buckets.entries()].map(([date, v]) => ({ date, ...v }));
}

/** Produced + sold units for this week vs last week (since Monday). */
export async function weekOverWeek() {
  const prisma = await getPrisma();
  const now = new Date();
  const monday = (d: Date) => {
    const x = new Date(d);
    x.setHours(0, 0, 0, 0);
    x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
    return x;
  };
  const thisStart = monday(now);
  const lastStart = new Date(thisStart);
  lastStart.setDate(lastStart.getDate() - 7);

  async function sums(from: Date, to: Date) {
    const [p, s] = await Promise.all([
      prisma.stockMovement.aggregate({
        _sum: { quantity: true },
        where: { type: "PRODUCTION", createdAt: { gte: from, lt: to } },
      }),
      prisma.saleLine.aggregate({
        _sum: { quantity: true },
        where: { sale: { status: "COMPLETED", saleDate: { gte: from, lt: to } } },
      }),
    ]);
    return { produced: toNumber(p._sum.quantity), sold: toNumber(s._sum.quantity) };
  }
  const [thisWeek, lastWeek] = await Promise.all([
    sums(thisStart, now),
    sums(lastStart, thisStart),
  ]);
  return { thisWeek, lastWeek };
}

type MoverLine = {
  quantity: Parameters<typeof toNumber>[0];
  item: { name: string; sku: string };
};
function topFive(arr: MoverLine[]) {
  const m = new Map<string, { name: string; sku: string; units: number }>();
  for (const r of arr) {
    const e = m.get(r.item.sku) ?? { name: r.item.name, sku: r.item.sku, units: 0 };
    e.units += toNumber(r.quantity);
    m.set(r.item.sku, e);
  }
  return [...m.values()].sort((a, b) => b.units - a.units).slice(0, 5);
}

/** Top 5 items sold and top 5 produced over the last `days`. */
export async function topMovers(days = 30) {
  const prisma = await getPrisma();
  const from = new Date();
  from.setDate(from.getDate() - days);
  const [soldLines, prodMoves] = await Promise.all([
    prisma.saleLine.findMany({
      where: { sale: { status: "COMPLETED", saleDate: { gte: from } } },
      select: { quantity: true, item: { select: { name: true, sku: true } } },
    }),
    prisma.stockMovement.findMany({
      where: { type: "PRODUCTION", createdAt: { gte: from } },
      select: { quantity: true, item: { select: { name: true, sku: true } } },
    }),
  ]);
  return { sold: topFive(soldLines), produced: topFive(prodMoves) };
}

// --- Shared report export (used by the CSV route, the email, and preview) ---

export type ReportParams = { preset?: string; from?: string; to?: string; days?: string };

export type ReportExport = {
  report: string;
  title: string;
  label: string;
  headers: string[];
  rows: (string | number | null)[][];
  filename: string;
};

function isoDay(d: Date | null): string {
  return d ? d.toISOString().slice(0, 10) : "";
}

/**
 * Resolve a report + its query params into a title, a label, table headers/rows,
 * and a CSV filename — one source of truth for the CSV download, the emailed
 * report, and the print preview. Returns null for an unknown report.
 */
export async function buildReportExport(
  report: string,
  sp: ReportParams,
): Promise<ReportExport | null> {
  if (report === "sales") {
    const range = resolveRange(sp);
    const rows = await salesByItem(range);
    return {
      report,
      title: "Sales — units sold",
      label: range.label,
      headers: ["Item", "SKU", "Category", "Unit", "Units sold", "Last sold"],
      rows: rows.map((r) => [r.name, r.sku, r.category, r.unit, r.units, isoDay(r.lastSold)]),
      filename: "sales.csv",
    };
  }
  if (report === "non-moving") {
    const days = [30, 60, 90].includes(Number(sp.days)) ? Number(sp.days) : 30;
    const rows = await nonMovingItems(days);
    return {
      report,
      title: "Non-moving / dead stock",
      label: `No sales in the last ${days} days`,
      headers: ["Item", "SKU", "Category", "Unit", "On hand", "Last sold"],
      rows: rows.map((r) => [
        r.name,
        r.sku,
        r.category,
        r.unit,
        r.onHand,
        r.lastSold ? isoDay(r.lastSold) : "Never",
      ]),
      filename: `non-moving-${days}d.csv`,
    };
  }
  if (report === "adjustments") {
    const range = resolveRange(sp);
    const { rows } = await adjustmentsReport(range);
    return {
      report,
      title: "Adjustments & losses",
      label: range.label,
      headers: ["When", "Item", "SKU", "Unit", "Reason", "Change", "Note", "By"],
      rows: rows.map((r) => [
        r.when.toISOString(),
        r.name,
        r.sku,
        r.unit,
        r.reason,
        r.quantity,
        r.note ?? "",
        r.by ?? "",
      ]),
      filename: "adjustments.csv",
    };
  }
  return null;
}

/** Build a CSV string from a header row and data rows. */
export function toCsv(
  headers: string[],
  rows: (string | number | null | undefined)[][],
): string {
  const esc = (v: string | number | null | undefined) => {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers, ...rows].map((r) => r.map(esc).join(",")).join("\r\n");
}
