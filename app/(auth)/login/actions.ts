"use server";

import { cookies } from "next/headers";
import { AuthError } from "next-auth";
import { signIn } from "@/auth";
import { getCompany } from "@/lib/companies";

export async function authenticate(
  _prevState: string | undefined,
  formData: FormData,
): Promise<string | undefined> {
  const company = String(formData.get("company") ?? "");
  if (!getCompany(company)) return "Choose a company.";

  // Route every request in this session to the chosen company's database.
  (await cookies()).set("company", company, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
  });

  try {
    await signIn("credentials", {
      email: formData.get("email"),
      password: formData.get("password"),
      company,
      redirectTo: "/dashboard",
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return "Invalid email or password.";
    }
    // Re-throw redirect (and any other) errors so Next can handle them.
    throw error;
  }
  return undefined;
}
