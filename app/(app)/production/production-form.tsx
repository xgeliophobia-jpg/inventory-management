"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { postProductionAction } from "./actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Combobox } from "@/components/ui/combobox";
import { Textarea } from "@/components/ui/textarea";
import { SubmitButton } from "@/components/ui/submit-button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type Opt = { id: string; name: string; sku?: string };

export function ProductionForm({ items }: { items: Opt[] }) {
  const [state, action] = useActionState(postProductionAction, undefined);
  const ref = useRef<HTMLFormElement>(null);
  const today = new Date().toISOString().slice(0, 10);
  // Reset the two comboboxes on success by bumping their key.
  const [resetKey, setResetKey] = useState(0);

  useEffect(() => {
    if (state?.ok) {
      ref.current?.reset();
      setResetKey((k) => k + 1);
    }
  }, [state]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Record production</CardTitle>
      </CardHeader>
      <CardContent>
        <form ref={ref} action={action} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="itemId">Finished good</Label>
            <Combobox
              key={`item-${resetKey}`}
              id="itemId"
              name="itemId"
              placeholder="Select an item…"
              options={items.map((i) => ({
                value: i.id,
                label: `${i.name} (${i.sku})`,
              }))}
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="quantity">Quantity</Label>
              <Input
                id="quantity"
                name="quantity"
                type="number"
                step="any"
                min="0"
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="date">Date</Label>
              <Input id="date" name="date" type="date" defaultValue={today} />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="note">Note (optional)</Label>
            <Textarea id="note" name="note" />
          </div>

          {state?.error && (
            <p className="text-sm text-destructive">{state.error}</p>
          )}

          <SubmitButton pendingText="Recording…">Record production</SubmitButton>
        </form>
      </CardContent>
    </Card>
  );
}
