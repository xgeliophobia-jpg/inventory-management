"use client";

import { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Combobox } from "@/components/ui/combobox";
import { Button } from "@/components/ui/button";

export type LineItemOption = {
  id: string;
  name: string;
  sku: string;
  /** Quantity to warn against (available for orders, on-hand for sales). */
  available?: number;
};

type Row = { key: number; itemId: string; qty: string };

let nextKey = 1;
function blankRow(): Row {
  return { key: nextKey++, itemId: "", qty: "1" };
}

export type InitialLine = { itemId: string; quantity: number };

/**
 * Editable list of order/sale lines (quantities only — this app tracks no
 * money). Emits form fields named lineItemId[] and lineQty[], read on the
 * server with formData.getAll(...).
 */
export function LineRows({
  items,
  availabilityLabel = "available",
  initialLines,
}: {
  items: LineItemOption[];
  availabilityLabel?: string;
  initialLines?: InitialLine[];
}) {
  const [rows, setRows] = useState<Row[]>(() =>
    initialLines && initialLines.length > 0
      ? initialLines.map((l) => ({
          key: nextKey++,
          itemId: l.itemId,
          qty: String(l.quantity),
        }))
      : [blankRow()],
  );
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);

  function update(key: number, patch: Partial<Row>) {
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  const itemOptions = useMemo(
    () =>
      items.map((it) => ({
        value: it.id,
        label:
          it.available !== undefined
            ? `${it.name} (${it.sku}) · ${it.available} ${availabilityLabel}`
            : `${it.name} (${it.sku})`,
      })),
    [items, availabilityLabel],
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wide text-muted-foreground">
              <th className="pb-2 pr-2 font-semibold">Item</th>
              <th className="pb-2 px-2 font-semibold">Qty</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const item = byId.get(r.itemId);
              const avail = item?.available;
              const over = avail !== undefined && (Number(r.qty) || 0) > avail;
              return (
                <tr key={r.key}>
                  <td className="py-1 pr-2 align-top">
                    <Combobox
                      name="lineItemId"
                      options={itemOptions}
                      value={r.itemId}
                      onChange={(val) => update(r.key, { itemId: val })}
                      placeholder="Select item…"
                      className="min-w-56"
                    />
                    {over && (
                      <p className="mt-1 text-xs text-warning">
                        Only {avail} {availabilityLabel}
                      </p>
                    )}
                  </td>
                  <td className="py-1 px-2 align-top">
                    <Input
                      name="lineQty"
                      type="number"
                      step="any"
                      min="0"
                      value={r.qty}
                      onChange={(e) => update(r.key, { qty: e.target.value })}
                      className="w-24"
                    />
                  </td>
                  <td className="py-1 pl-2 align-top">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Remove line"
                      onClick={() =>
                        setRows((rs) =>
                          rs.length > 1 ? rs.filter((x) => x.key !== r.key) : rs,
                        )
                      }
                    >
                      <Trash2 className="h-4 w-4 text-muted-foreground" />
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setRows((rs) => [...rs, blankRow()])}
        >
          <Plus className="h-4 w-4" /> Add line
        </Button>
      </div>
    </div>
  );
}
