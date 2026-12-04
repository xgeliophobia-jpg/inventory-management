"use client";

import { useActionState } from "react";
import Link from "next/link";
import type { ActionState } from "@/lib/form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Combobox } from "@/components/ui/combobox";
import { Textarea } from "@/components/ui/textarea";
import { SubmitButton } from "@/components/ui/submit-button";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

type ItemValues = {
  sku: string;
  name: string;
  type: string;
  unitOfMeasure: string;
  categoryId: string | null;
  description: string | null;
};

export function ItemForm({
  action,
  item,
  categories,
  submitLabel,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  item?: ItemValues;
  categories: { id: string; name: string }[];
  submitLabel: string;
}) {
  const [state, formAction] = useActionState(action, undefined);

  return (
    <Card>
      <CardContent className="pt-5">
        <form action={formAction} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="sku">SKU</Label>
            <Input id="sku" name="sku" defaultValue={item?.sku} required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="name">Name</Label>
            <Input id="name" name="name" defaultValue={item?.name} required />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="type">Type</Label>
            <Select id="type" name="type" defaultValue={item?.type ?? "FINISHED_GOOD"}>
              <option value="RAW_MATERIAL">Raw material</option>
              <option value="FINISHED_GOOD">Finished good</option>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="categoryId">Category</Label>
            <Combobox
              id="categoryId"
              name="categoryId"
              defaultValue={item?.categoryId ?? ""}
              placeholder="— None —"
              options={[
                { value: "", label: "— None —" },
                ...categories.map((c) => ({ value: c.id, label: c.name })),
              ]}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="unitOfMeasure">Unit of measure</Label>
            <Input
              id="unitOfMeasure"
              name="unitOfMeasure"
              defaultValue={item?.unitOfMeasure ?? "unit"}
              placeholder="unit, kg, L, pcs…"
            />
          </div>

          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              name="description"
              defaultValue={item?.description ?? ""}
            />
          </div>

          {state?.error && (
            <p className="text-sm text-destructive sm:col-span-2">
              {state.error}
            </p>
          )}

          <div className="flex items-center gap-2 sm:col-span-2">
            <SubmitButton>{submitLabel}</SubmitButton>
            <Link href="/items" className={buttonVariants({ variant: "outline" })}>
              Cancel
            </Link>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
