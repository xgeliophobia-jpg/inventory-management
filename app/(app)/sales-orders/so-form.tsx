"use client";

import { useActionState } from "react";
import Link from "next/link";
import type { ActionState } from "@/lib/form";
import {
  LineRows,
  type LineItemOption,
  type InitialLine,
} from "@/components/line-rows";
import { Label } from "@/components/ui/label";
import { Combobox } from "@/components/ui/combobox";
import { Textarea } from "@/components/ui/textarea";
import { SubmitButton } from "@/components/ui/submit-button";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type Opt = { id: string; name: string };

/**
 * Shared order form — used to create an order, edit an open order, and record a
 * walk-in quick sale. The customer is optional (walk-in = no customer).
 */
export function SalesOrderForm({
  action,
  customers,
  items,
  initial,
  submitLabel,
  backHref = "/sales-orders",
  availabilityLabel = "available",
  helpText,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  customers: Opt[];
  items: LineItemOption[];
  initial?: { customerId?: string | null; note?: string | null; lines?: InitialLine[] };
  submitLabel: string;
  backHref?: string;
  availabilityLabel?: string;
  helpText?: string;
}) {
  const [state, formAction] = useActionState(action, undefined);

  return (
    <form action={formAction} className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="customerId">Customer</Label>
            <Combobox
              id="customerId"
              name="customerId"
              defaultValue={initial?.customerId ?? ""}
              placeholder="— Walk-in / no customer —"
              options={[
                { value: "", label: "— Walk-in / no customer —" },
                ...customers.map((c) => ({ value: c.id, label: c.name })),
              ]}
            />
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="note">Notes</Label>
            <Textarea id="note" name="note" defaultValue={initial?.note ?? ""} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Line items</CardTitle>
        </CardHeader>
        <CardContent>
          <LineRows
            items={items}
            availabilityLabel={availabilityLabel}
            initialLines={initial?.lines}
          />
          {helpText && (
            <p className="mt-3 text-xs text-muted-foreground">{helpText}</p>
          )}
        </CardContent>
      </Card>

      {state?.error && <p className="text-sm text-destructive">{state.error}</p>}

      <div className="flex items-center gap-2">
        <SubmitButton pendingText="Saving…">{submitLabel}</SubmitButton>
        <Link href={backHref} className={buttonVariants({ variant: "outline" })}>
          Cancel
        </Link>
      </div>
    </form>
  );
}
