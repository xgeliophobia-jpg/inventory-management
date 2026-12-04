"use client";

import { useActionState } from "react";
import { postAdjustmentAction } from "../actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Combobox } from "@/components/ui/combobox";
import { Textarea } from "@/components/ui/textarea";
import { SubmitButton } from "@/components/ui/submit-button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type Opt = { id: string; name: string; sku?: string };

const REASONS = [
  { value: "RECOUNT", label: "Recount / correction" },
  { value: "DAMAGE", label: "Damage" },
  { value: "LOSS", label: "Loss" },
  { value: "THEFT", label: "Theft" },
  { value: "FOUND", label: "Found" },
  { value: "WRITE_OFF", label: "Write-off" },
  { value: "OTHER", label: "Other" },
];

export function JournalForm({ items }: { items: Opt[] }) {
  const [state, formAction] = useActionState(postAdjustmentAction, undefined);

  return (
    <Card>
      <CardHeader>
        <CardTitle>New adjustment</CardTitle>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="itemId">Item</Label>
            <Combobox
              id="itemId"
              name="itemId"
              placeholder="Select an item…"
              options={items.map((it) => ({
                value: it.id,
                label: `${it.name} (${it.sku})`,
              }))}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="mode">Mode</Label>
              <Select id="mode" name="mode" defaultValue="delta">
                <option value="delta">Adjust by (+/−)</option>
                <option value="set">Set on-hand to</option>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="amount">Amount</Label>
              <Input
                id="amount"
                name="amount"
                type="number"
                step="any"
                required
                placeholder="e.g. -3 or 50"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="reasonCode">Reason</Label>
            <Select id="reasonCode" name="reasonCode" defaultValue="RECOUNT">
              {REASONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="note">Note (optional)</Label>
            <Textarea id="note" name="note" placeholder="Context for this adjustment…" />
          </div>

          {state?.error && (
            <p className="text-sm text-destructive">{state.error}</p>
          )}

          <SubmitButton pendingText="Posting…">Post adjustment</SubmitButton>
        </form>
      </CardContent>
    </Card>
  );
}
