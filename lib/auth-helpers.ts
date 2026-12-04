import { auth } from "@/auth";
import type { Role } from "@/lib/generated/prisma";

export type SessionUser = {
  id: string;
  name?: string | null;
  email?: string | null;
  role: Role;
  company?: { slug: string; name: string };
};

/** Returns the signed-in user, or null. */
export async function currentUser(): Promise<SessionUser | null> {
  const session = await auth();
  return (session?.user as SessionUser | undefined) ?? null;
}

/** Returns the signed-in user, or throws (use inside server actions). */
export async function requireUser(): Promise<SessionUser> {
  const user = await currentUser();
  if (!user) throw new Error("Not authenticated.");
  return user;
}

/** Returns the signed-in admin, or throws. */
export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== "ADMIN") {
    throw new Error("You do not have permission to perform this action.");
  }
  return user;
}
