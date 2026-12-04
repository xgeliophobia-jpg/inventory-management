// Server-only helpers for the print/export preview pages (and anywhere else
// that needs the active company's name + logo).

import { cookies } from "next/headers";
import { getPrisma } from "@/lib/prisma";
import { getCompany } from "@/lib/companies";

/** The uploaded logo as a data URL (so it prints without a network fetch), or null. */
export async function getLogoDataUrl(): Promise<string | null> {
  try {
    const prisma = await getPrisma();
    const b = await prisma.companyBranding.findUnique({
      where: { id: "singleton" },
    });
    if (!b?.logo) return null;
    const base64 = Buffer.from(b.logo).toString("base64");
    return `data:${b.logoMime ?? "image/png"};base64,${base64}`;
  } catch {
    return null;
  }
}

/** The active company's display name (from the `company` cookie), or a default. */
export async function activeCompanyName(): Promise<string> {
  try {
    const slug = (await cookies()).get("company")?.value;
    return getCompany(slug)?.name ?? "Inventory";
  } catch {
    return "Inventory";
  }
}
