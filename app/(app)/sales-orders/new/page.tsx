import Link from "next/link";
import { getPrisma } from "@/lib/prisma";
import { getItemsWithStock } from "@/lib/queries";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { SalesOrderForm } from "../so-form";
import { createSalesOrderAction } from "../actions";

export default async function NewSalesOrderPage() {
  const prisma = await getPrisma();
  const [customers, items] = await Promise.all([
    prisma.customer.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    getItemsWithStock(),
  ]);

  const itemOptions = items.map((it) => ({
    id: it.id,
    name: it.name,
    sku: it.sku,
    available: it.available,
  }));

  if (items.length === 0) {
    return (
      <>
        <PageHeader title="New sales order" />
        <EmptyState
          title="No items yet"
          description="Add items before creating a sales order."
        >
          <Link href="/items/new" className={buttonVariants()}>
            Add item
          </Link>
        </EmptyState>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="New sales order"
        description="Reserves stock against the order. Stock is deducted when you finalize the sale."
      />
      <SalesOrderForm
        action={createSalesOrderAction}
        customers={customers}
        items={itemOptions}
        submitLabel="Create sales order"
        helpText="This reserves stock (Committed) — nothing leaves on-hand until you finalize the sale. Available = on-hand minus what other open orders already reserved. Ordering beyond available is allowed (backorder)."
      />
    </>
  );
}
