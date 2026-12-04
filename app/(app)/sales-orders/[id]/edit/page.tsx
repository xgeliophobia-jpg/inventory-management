import { notFound, redirect } from "next/navigation";
import { getPrisma } from "@/lib/prisma";
import { getItemsWithStock } from "@/lib/queries";
import { toNumber } from "@/lib/format";
import { PageHeader } from "@/components/page-header";
import { SalesOrderForm } from "../../so-form";
import { editSalesOrderAction } from "../../actions";

export default async function EditSalesOrderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const prisma = await getPrisma();
  const [order, customers, items] = await Promise.all([
    prisma.salesOrder.findUnique({ where: { id }, include: { lines: true } }),
    prisma.customer.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    getItemsWithStock(),
  ]);
  if (!order) notFound();
  if (order.status !== "OPEN") redirect(`/sales-orders/${id}`);

  const itemOptions = items.map((it) => ({
    id: it.id,
    name: it.name,
    sku: it.sku,
    available: it.available,
  }));

  return (
    <>
      <PageHeader
        title={`Edit ${order.soNumber}`}
        description="Change the customer, notes or line items while the order is open."
      />
      <SalesOrderForm
        action={editSalesOrderAction.bind(null, id)}
        customers={customers}
        items={itemOptions}
        initial={{
          customerId: order.customerId,
          note: order.notes,
          lines: order.lines.map((l) => ({
            itemId: l.itemId,
            quantity: toNumber(l.quantity),
          })),
        }}
        submitLabel="Save changes"
        backHref={`/sales-orders/${id}`}
      />
    </>
  );
}
