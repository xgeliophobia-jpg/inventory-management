// Column headers + example rows for each import type. Shared by the import
// actions and the /api/templates/[entity] download route.

export type ImportEntity =
  | "items"
  | "customers"
  | "stock"
  | "sales"
  | "production";

export const IMPORT_COLUMNS: Record<ImportEntity, string[]> = {
  items: ["SKU", "Name", "Type", "Unit", "Category"],
  customers: ["Name", "Contact", "Email", "Phone", "Address", "Notes"],
  stock: ["SKU", "Quantity"],
  sales: ["Order Ref", "Customer", "SKU", "Quantity", "Note"],
  production: ["SKU", "Quantity", "Date"],
};

export const IMPORT_EXAMPLES: Record<ImportEntity, (string | number)[]> = {
  items: ["WIDGET-01", "Blue Widget", "Finished", "unit", "Finished Goods"],
  customers: ["Globex Retail", "John Smith", "orders@globex.test", "555-0200", "1 Main St", ""],
  stock: ["WIDGET-01", 100],
  sales: ["SO-IMP-1", "Globex Retail", "WIDGET-01", 5, "First order"],
  production: ["WIDGET-01", 25, "2026-11-10"],
};
