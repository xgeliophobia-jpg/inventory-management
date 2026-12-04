"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getPrisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth-helpers";
import { type ActionState, errorMessage } from "@/lib/form";
import { contactSchema, parseContact } from "@/lib/contact";

export async function createCustomer(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireUser();
  const parsed = contactSchema.safeParse(parseContact(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const prisma = await getPrisma();
  try {
    await prisma.customer.create({ data: parsed.data });
  } catch (e) {
    return { error: errorMessage(e) };
  }
  revalidatePath("/customers");
  redirect("/customers");
}

export async function updateCustomer(
  id: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireUser();
  const parsed = contactSchema.safeParse(parseContact(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const prisma = await getPrisma();
  try {
    await prisma.customer.update({ where: { id }, data: parsed.data });
  } catch (e) {
    return { error: errorMessage(e) };
  }
  revalidatePath("/customers");
  redirect("/customers");
}

export async function setCustomerActive(id: string, isActive: boolean) {
  await requireUser();
  const prisma = await getPrisma();
  await prisma.customer.update({ where: { id }, data: { isActive } });
  revalidatePath("/customers");
}
