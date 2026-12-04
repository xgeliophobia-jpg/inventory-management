"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth-helpers";
import { postManualAdjustment } from "@/lib/stock";
import { type ActionState, errorMessage } from "@/lib/form";

const adjustmentSchema = z.object({
  itemId: z.string().min(1, "Choose an item"),
  mode: z.enum(["delta", "set"]),
  amount: z.coerce.number(),
  reasonCode: z.enum([
    "DAMAGE",
    "LOSS",
    "THEFT",
    "FOUND",
    "WRITE_OFF",
    "RECOUNT",
    "OTHER",
  ]),
  note: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : undefined)),
});

export async function postAdjustmentAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const parsed = adjustmentSchema.safeParse({
    itemId: formData.get("itemId"),
    mode: formData.get("mode"),
    amount: formData.get("amount"),
    reasonCode: formData.get("reasonCode"),
    note: formData.get("note") ?? undefined,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  if (parsed.data.mode === "delta" && parsed.data.amount === 0) {
    return { error: "Enter a non-zero amount." };
  }
  try {
    await postManualAdjustment({ ...parsed.data, userId: user.id });
  } catch (e) {
    return { error: errorMessage(e) };
  }
  revalidatePath("/stock");
  revalidatePath("/stock/journal");
  revalidatePath("/stock/movements");
  redirect("/stock/journal");
}
