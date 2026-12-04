"use server";

import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { getPrisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-helpers";
import { type ActionState, errorMessage, isUniqueViolation } from "@/lib/form";

// --- Users -----------------------------------------------------------------

const userSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  role: z.enum(["ADMIN", "STAFF"]),
});

export async function createUser(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();
  const parsed = userSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    role: formData.get("role"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const prisma = await getPrisma();
  try {
    const { password, ...rest } = parsed.data;
    await prisma.user.create({
      data: { ...rest, passwordHash: bcrypt.hashSync(password, 10) },
    });
  } catch (e) {
    if (isUniqueViolation(e)) return { error: "That email is already in use." };
    return { error: errorMessage(e) };
  }
  revalidatePath("/admin");
  return { ok: true };
}

export async function setUserRole(id: string, role: "ADMIN" | "STAFF") {
  await requireAdmin();
  const prisma = await getPrisma();
  await prisma.user.update({ where: { id }, data: { role } });
  revalidatePath("/admin");
}

export async function setUserActive(id: string, isActive: boolean) {
  await requireAdmin();
  const prisma = await getPrisma();
  await prisma.user.update({ where: { id }, data: { isActive } });
  revalidatePath("/admin");
}

// --- Categories ------------------------------------------------------------

export async function createCategory(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { error: "Name is required." };
  const prisma = await getPrisma();
  try {
    await prisma.category.create({ data: { name } });
  } catch (e) {
    if (isUniqueViolation(e)) return { error: "That category already exists." };
    return { error: errorMessage(e) };
  }
  revalidatePath("/admin");
  return { ok: true };
}

export async function deleteCategory(id: string) {
  await requireAdmin();
  const prisma = await getPrisma();
  await prisma.category.delete({ where: { id } });
  revalidatePath("/admin");
}

// --- Notification recipients -----------------------------------------------

export async function addRecipient(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const parsed = z.string().email().safeParse(email);
  if (!parsed.success) return { error: "Enter a valid email address." };
  const prisma = await getPrisma();
  try {
    await prisma.notificationRecipient.create({ data: { email: parsed.data } });
  } catch (e) {
    if (isUniqueViolation(e))
      return { error: "That address is already on the list." };
    return { error: errorMessage(e) };
  }
  revalidatePath("/admin");
  return { ok: true };
}

export async function removeRecipient(id: string) {
  await requireAdmin();
  const prisma = await getPrisma();
  await prisma.notificationRecipient.delete({ where: { id } });
  revalidatePath("/admin");
}

// --- Branding (company logo shown in emails) -------------------------------

const ALLOWED_LOGO_MIME = [
  "image/png",
  "image/jpeg",
  "image/svg+xml",
  "image/webp",
  "image/gif",
];
const MAX_LOGO_BYTES = 500 * 1024; // 500 KB — stays under the server-action limit

export async function uploadLogo(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();
  const file = formData.get("logo");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Choose an image file to upload." };
  }
  if (!ALLOWED_LOGO_MIME.includes(file.type)) {
    return { error: "Logo must be a PNG, JPEG, SVG, WebP or GIF image." };
  }
  if (file.size > MAX_LOGO_BYTES) {
    return { error: "Logo must be 500 KB or smaller." };
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  const prisma = await getPrisma();
  try {
    await prisma.companyBranding.upsert({
      where: { id: "singleton" },
      update: { logo: bytes, logoMime: file.type },
      create: { id: "singleton", logo: bytes, logoMime: file.type },
    });
  } catch (e) {
    return { error: errorMessage(e) };
  }
  revalidatePath("/admin");
  return { ok: true };
}

export async function removeLogo() {
  await requireAdmin();
  const prisma = await getPrisma();
  await prisma.companyBranding.updateMany({
    where: { id: "singleton" },
    data: { logo: null, logoMime: null },
  });
  revalidatePath("/admin");
}
