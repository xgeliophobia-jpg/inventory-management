import { notFound, redirect } from "next/navigation";
import { getPrisma } from "@/lib/prisma";
import { toNumber } from "@/lib/format";
import { PageHeader } from "@/components/page-header";
import { FinalizeForm, type FinalizeLine } from "./finalize-form";
import { finalizeSaleAction } from "../../actions";

export default async function FinalizeSalePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const prisma = await getPrisma();
  const order = await prisma.salesOrder.findUnique({
    where: { id },
    include: { customer: true, lines: { include: { item: true } } },
  });
  if (!order) notFound();
  if (order.status !== "OPEN") redirect(`/sales-orders/${id}`);

  const levels = await prisma.stockLevel.findMany({
    where: { itemId: { in: order.lines.map((l) => l.itemId) } },
  });
  const onHand = new Map(levels.map((l) => [l.itemId, toNumber(l.quantity)]));

  const lines: FinalizeLine[] = order.lines.map((l) => ({
    id: l.id,
    name: l.item.name,
    sku: l.item.sku,
    unit: l.item.unitOfMeasure,
    ordered: toNumber(l.quantity),
    onHand: onHand.get(l.itemId) ?? 0,
  }));

  return (
    <>
      <PageHeader
        title={`Finalize ${order.soNumber}`}
        description={`${order.customer?.name ?? "Walk-in"} — confirm what actually sold, then close the order.`}
      />
      <FinalizeForm
        action={finalizeSaleAction.bind(null, id)}
        lines={lines}
        backHref={`/sales-orders/${id}`}
      />
    </>
  );
}
