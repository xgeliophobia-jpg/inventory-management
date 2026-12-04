import { notFound } from "next/navigation";
import { getPrisma } from "@/lib/prisma";
import { toNumber, formatQty, formatDate } from "@/lib/format";
import { getLogoDataUrl, activeCompanyName } from "@/lib/branding";
import { PrintToolbar } from "../../print-toolbar";

export default async function SalesOrderPreview({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const prisma = await getPrisma();
  const [so, logo, company] = await Promise.all([
    prisma.salesOrder.findUnique({
      where: { id },
      include: { customer: true, lines: { include: { item: true } } },
    }),
    getLogoDataUrl(),
    activeCompanyName(),
  ]);
  if (!so) notFound();

  const fulfilled = so.status === "FULFILLED";
  const qty = (l: (typeof so.lines)[number]) =>
    fulfilled ? toNumber(l.quantityFulfilled) : toNumber(l.quantity);

  let totalUnits = 0;
  let totalKgs = 0;
  for (const l of so.lines) {
    const q = qty(l);
    totalUnits += q;
    if (l.item.unitOfMeasure.trim().toLowerCase() === "kgs") totalKgs += q;
  }

  const statusLabel = fulfilled
    ? "Completed"
    : so.status === "OPEN"
      ? "Open"
      : "Cancelled";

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
          <p className="text-xl font-bold tracking-tight">Sales Order</p>
          <p className="font-mono text-sm text-neutral-600">{so.soNumber}</p>
        </div>
      </header>

      <div className="mb-6 grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
        <Field label="Customer">{so.customer?.name ?? "Walk-in"}</Field>
        <Field label="Order date">{formatDate(so.orderDate)}</Field>
        <Field label="Status">{statusLabel}</Field>
      </div>

      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b-2 border-neutral-300 text-left">
            <th className="py-2 pr-2 font-semibold">Item</th>
            <th className="py-2 px-2 font-semibold">SKU</th>
            <th className="py-2 pl-2 text-right font-semibold">
              {fulfilled ? "Sold" : "Ordered"}
            </th>
          </tr>
        </thead>
        <tbody>
          {so.lines.map((l) => (
            <tr key={l.id} className="border-b border-neutral-200">
              <td className="py-2 pr-2">{l.item.name}</td>
              <td className="py-2 px-2 font-mono text-xs text-neutral-600">
                {l.item.sku}
              </td>
              <td className="py-2 pl-2 text-right tabular-nums">
                {formatQty(qty(l))} {l.item.unitOfMeasure}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-6 flex justify-end">
        <table className="text-sm">
          <tbody>
            <tr>
              <td className="py-1 pr-6 font-medium text-neutral-600">
                Total units
              </td>
              <td className="py-1 text-right font-semibold tabular-nums">
                {formatQty(totalUnits)}
              </td>
            </tr>
            <tr>
              <td className="py-1 pr-6 font-medium text-neutral-600">
                Total KGS
              </td>
              <td className="py-1 text-right font-semibold tabular-nums">
                {formatQty(totalKgs)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {so.notes && (
        <p className="mt-6 border-t border-neutral-200 pt-4 text-sm text-neutral-600">
          {so.notes}
        </p>
      )}
    </>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-neutral-500">{label}</p>
      <p className="mt-0.5 font-medium">{children}</p>
    </div>
  );
}
