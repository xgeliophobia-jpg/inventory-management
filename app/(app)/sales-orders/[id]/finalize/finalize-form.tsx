"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import type { ActionState } from "@/lib/form";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export type FinalizeLine = {
  id: string;
  name: string;
  sku: string;
  unit: string;
  ordered: number;
  onHand: number;
};

type RowState = { checked: boolean; revised: string };

export function FinalizeForm({
  action,
  lines,
  backHref,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  lines: FinalizeLine[];
  backHref: string;
}) {
  const [state, formAction] = useActionState(action, undefined);
  const [rows, setRows] = useState<Record<string, RowState>>(() =>
    Object.fromEntries(
      lines.map((l) => [l.id, { checked: true, revised: String(l.ordered) }]),
    ),
  );

  function set(id: string, patch: Partial<RowState>) {
    setRows((r) => ({ ...r, [id]: { ...r[id], ...patch } }));
  }

  return (
    <form action={formAction} className="flex flex-col gap-6">
      <Card>
        <CardContent className="pt-5">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="pb-2 pr-2 font-semibold">Item</th>
                  <th className="pb-2 px-2 text-right font-semibold">Ordered</th>
                  <th className="pb-2 px-2 font-semibold">Sold as ordered</th>
                  <th className="pb-2 pl-2 font-semibold">Revised qty</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((l) => {
                  const row = rows[l.id];
                  const sold = row.checked
                    ? l.ordered
                    : Number(row.revised) || 0;
                  const over = sold > l.onHand;
                  return (
                    <tr key={l.id} className="border-t border-border">
                      <td className="py-2 pr-2 align-top">
                        <div className="font-medium">{l.name}</div>
                        <div className="font-mono text-xs text-muted-foreground">
                          {l.sku} · {l.onHand} {l.unit} on hand
                        </div>
                        {over && (
                          <p className="mt-1 text-xs text-warning">
                            Selling {sold} exceeds {l.onHand} on hand — stock
                            will go negative.
                          </p>
                        )}
                      </td>
                      <td className="py-2 px-2 text-right align-top tabular-nums">
                        {l.ordered} {l.unit}
                      </td>
                      <td className="py-2 px-2 align-top">
                        <input
                          type="checkbox"
                          name={`asOrdered_${l.id}`}
                          checked={row.checked}
                          onChange={(e) => set(l.id, { checked: e.target.checked })}
                          className="h-4 w-4 accent-primary"
                          aria-label={`${l.name} sold as ordered`}
                        />
                      </td>
                      <td className="py-2 pl-2 align-top">
                        <Input
                          name={`revised_${l.id}`}
                          type="number"
                          step="any"
                          min="0"
                          value={row.revised}
                          disabled={row.checked}
                          onChange={(e) => set(l.id, { revised: e.target.value })}
                          className="w-28"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Leave a line checked to sell exactly what was ordered. Uncheck it to
            enter what actually sold — 0 means that line didn&rsquo;t sell, and
            you can enter more than ordered. Finalizing deducts stock and closes
            the order.
          </p>
        </CardContent>
      </Card>

      {state?.error && <p className="text-sm text-destructive">{state.error}</p>}

      <div className="flex items-center gap-2">
        <SubmitButton pendingText="Finalizing…">Finalize sale</SubmitButton>
        <Link href={backHref} className={buttonVariants({ variant: "outline" })}>
          Cancel
        </Link>
      </div>
    </form>
  );
}
