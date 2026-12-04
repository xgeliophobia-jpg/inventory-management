import { describe, it, expect } from "vitest";
import { readRows, buildPreview, buildTemplateXlsx } from "@/lib/import";

describe("import parsing", () => {
  it("parses CSV into header-keyed rows, respecting quoted commas", async () => {
    const csv = 'SKU,Name,Qty\nABC,Widget,5\nDEF,"Gadget, deluxe",3\n';
    const file = new File([csv], "x.csv", { type: "text/csv" });
    const { headers, rows } = await readRows(file);
    expect(headers).toEqual(["SKU", "Name", "Qty"]);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toEqual({ SKU: "ABC", Name: "Widget", Qty: "5" });
    expect(rows[1].Name).toBe("Gadget, deluxe");
  });

  it("builds a preview that flags invalid rows", async () => {
    const rows = [
      { SKU: "A", Qty: "5" },
      { SKU: "", Qty: "x" },
    ];
    const preview = buildPreview(["SKU", "Qty"], ["SKU", "Qty"], rows, (raw) => {
      if (!raw.SKU) return { error: "SKU required" };
      const n = Number(raw.Qty);
      if (!Number.isFinite(n)) return { error: "bad qty" };
      return { data: { sku: raw.SKU, qty: n } };
    });
    expect(preview.validCount).toBe(1);
    expect(preview.invalidCount).toBe(1);
    expect(preview.rows[1].error).toBe("SKU required");
  });

  it("reports a file error when headers don't match at all", () => {
    const preview = buildPreview(
      ["SKU", "Name"],
      ["Foo", "Bar"],
      [{ Foo: "x", Bar: "y" }],
      () => ({ data: {} }),
    );
    expect(preview.fileError).toBeTruthy();
  });

  it("round-trips an .xlsx template through the reader", async () => {
    const buf = await buildTemplateXlsx(["SKU", "Name"], ["ABC", "Widget"]);
    expect(buf.length).toBeGreaterThan(0);
    const file = new File([buf], "t.xlsx");
    const { headers, rows } = await readRows(file);
    expect(headers).toEqual(["SKU", "Name"]);
    expect(rows[0]).toEqual({ SKU: "ABC", Name: "Widget" });
  });
});
