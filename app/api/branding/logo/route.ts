import { auth } from "@/auth";
import { getPrisma } from "@/lib/prisma";

/** Serves the active company's uploaded logo (for the Admin preview). */
export async function GET() {
  const session = await auth();
  if (!session?.user) return new Response("Unauthorized", { status: 401 });

  const prisma = await getPrisma();
  const branding = await prisma.companyBranding.findUnique({
    where: { id: "singleton" },
  });
  if (!branding?.logo) return new Response("Not found", { status: 404 });

  return new Response(Buffer.from(branding.logo), {
    headers: {
      "Content-Type": branding.logoMime ?? "application/octet-stream",
      "Cache-Control": "no-store",
    },
  });
}
