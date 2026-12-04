import { notFound } from "next/navigation";
import { buildReportExport, type ReportParams } from "@/lib/reports";
import { getLogoDataUrl, activeCompanyName } from "@/lib/branding";
import { PrintToolbar } from "../../print-toolbar";

export default async function ReportPreview({
  params,
  searchParams,
}: {
  params: Promise<{ report: string }>;
  searchParams: Promise<ReportParams>;
}) {
  const { report } = await params;
  const sp = await searchParams;
  const [exp, logo, company] = await Promise.all([
    buildReportExport(report, sp),
    getLogoDataUrl(),
    activeCompanyName(),
  ]);
  if (!exp) notFound();

  return (
    <>
      <PrintToolbar />

      <header className="mb-6 flex items-start justify-between gap-4 border-b border-neutral-200 pb-4">
        <div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {logo && <img src={logo} alt="" className="mb-2 max-h-14 max-w-[220px]" />}
          <p className="text-lg font-semibold">{company}</p>
        </div>
        <div className="text-right">
          <p className="text-xl font-bold tracking-tight">{exp.title}</p>
          <p className="text-sm text-neutral-600">{exp.label}</p>
        </div>
      </header>

      {exp.rows.length === 0 ? (
        <p className="py-8 text-center text-sm text-neutral-500">
          No data for this period.
        </p>
      ) : (
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b-2 border-neutral-300 text-left">
              {exp.headers.map((h) => (
                <th key={h} className="py-2 px-2 font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {exp.rows.map((r, i) => (
              <tr key={i} className="border-b border-neutral-200">
                {r.map((c, j) => (
                  <td key={j} className="py-1.5 px-2 align-top">
                    {c ?? ""}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <p className="mt-4 text-xs text-neutral-500">{exp.rows.length} row(s)</p>
    </>
  );
}
