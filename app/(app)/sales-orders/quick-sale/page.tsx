import Link from "next/link";
import { getPrisma } from "@/lib/prisma";
import { getItemsWithStock } from "@/lib/queries";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { SalesOrderForm } from "../so-form";
import { quickSaleAction } from "../actions";

export default async function QuickSalePage() {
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
    available: it.onHand,
  }));

  if (items.length === 0) {
    return (
      <>
        <PageHeader title="Quick sale" />
        <EmptyState
          title="No items yet"
          description="Add items before recording a sale."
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
        title="Quick sale"
        description="Walk-in / over-the-counter sale. Deducts stock immediately — no reservation step."
      />
      <SalesOrderForm
        action={quickSaleAction}
        customers={customers}
        items={itemOptions}
        submitLabel="Record quick sale"
        availabilityLabel="on hand"
        helpText="Customer is optional. This deducts on-hand stock right away and records a fulfilled order."
      />
    </>
  );
}
