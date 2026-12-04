"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth-helpers";
import { postProduction } from "@/lib/stock";
import { type ActionState, errorMessage } from "@/lib/form";

const schema = z.object({
  itemId: z.string().min(1, "Choose an item"),
  quantity: z.coerce.number().positive("Quantity must be greater than zero"),
  date: z.string().optional(),
  note: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : undefined)),
});

export async function postProductionAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const parsed = schema.safeParse({
    itemId: formData.get("itemId"),
    quantity: formData.get("quantity"),
    date: formData.get("date") || undefined,
    note: formData.get("note") ?? undefined,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  try {
    await postProduction({
      itemId: parsed.data.itemId,
      quantity: parsed.data.quantity,
      date: parsed.data.date ? new Date(parsed.data.date) : undefined,
      note: parsed.data.note,
      userId: user.id,
    });
  } catch (e) {
    return { error: errorMessage(e) };
  }
  revalidatePath("/production");
  revalidatePath("/stock");
  return { ok: true };
}
