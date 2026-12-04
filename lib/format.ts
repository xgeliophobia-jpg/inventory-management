// Display + conversion helpers. This app tracks quantities only — no money.

export const LOCALE = "en-US";

type Decimalish = { toString(): string } | number | string | null | undefined;

/** Convert a Prisma Decimal (or number/string) to a plain number. */
export function toNumber(value: Decimalish): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === "number") return value;
  const n = Number(value.toString());
  return Number.isFinite(n) ? n : 0;
}

export function formatQty(value: Decimalish): string {
  const n = toNumber(value);
  // Show up to 4 decimals but trim trailing zeros.
  return new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 4 }).format(n);
}

export function formatDate(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat(LOCALE, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(d);
}

export function formatDateTime(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat(LOCALE, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(d);
}
