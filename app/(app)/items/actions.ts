"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getPrisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth-helpers";
import { type ActionState, errorMessage, isUniqueViolation } from "@/lib/form";

const itemSchema = z.object({
  sku: z.string().trim().min(1, "SKU is required").toUpperCase(),
  name: z.string().trim().min(1, "Name is required"),
  type: z.enum(["RAW_MATERIAL", "FINISHED_GOOD"]),
  unitOfMeasure: z.string().trim().min(1).default("unit"),
  categoryId: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : null)),
  description: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : null)),
});

function parse(formData: FormData) {
  return itemSchema.safeParse({
    sku: formData.get("sku"),
    name: formData.get("name"),
    type: formData.get("type"),
    unitOfMeasure: formData.get("unitOfMeasure") || "unit",
    categoryId: formData.get("categoryId") ?? undefined,
    description: formData.get("description") ?? undefined,
  });
}

export async function createItem(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireUser();
  const parsed = parse(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const prisma = await getPrisma();
  try {
    await prisma.item.create({ data: parsed.data });
  } catch (e) {
    if (isUniqueViolation(e)) return { error: "That SKU is already in use." };
    return { error: errorMessage(e) };
  }
  revalidatePath("/items");
  redirect("/items");
}

export async function updateItem(
  id: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireUser();
  const parsed = parse(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const prisma = await getPrisma();
  try {
    await prisma.item.update({ where: { id }, data: parsed.data });
  } catch (e) {
    if (isUniqueViolation(e)) return { error: "That SKU is already in use." };
    return { error: errorMessage(e) };
  }
  revalidatePath("/items");
  redirect("/items");
}

export async function setItemActive(id: string, isActive: boolean) {
  await requireUser();
  const prisma = await getPrisma();
  await prisma.item.update({ where: { id }, data: { isActive } });
  revalidatePath("/items");
}
