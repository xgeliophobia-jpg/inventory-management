import { type NextRequest } from "next/server";
import { auth } from "@/auth";
import { buildReportExport, toCsv } from "@/lib/reports";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ report: string }> },
) {
  const session = await auth();
  if (!session?.user) return new Response("Unauthorized", { status: 401 });

  const { report } = await params;
  const sp = Object.fromEntries(req.nextUrl.searchParams);
  const exp = await buildReportExport(report, sp);
  if (!exp) return new Response("Unknown report", { status: 404 });

  return new Response(toCsv(exp.headers, exp.rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${exp.filename}"`,
    },
  });
}
