import Link from "next/link";
import { Plus, Upload, Zap } from "lucide-react";
import { getPrisma } from "@/lib/prisma";
import { formatDate } from "@/lib/format";
import type { SalesOrderStatus } from "@/lib/generated/prisma";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { buttonVariants } from "@/components/ui/button";
import { StatusBadge } from "@/components/status-badge";
import { EmptyState } from "@/components/empty-state";

const TABS = [
  { key: "all", label: "All" },
  { key: "open", label: "Open" },
  { key: "fulfilled", label: "Fulfilled" },
  { key: "cancelled", label: "Cancelled" },
];

export default async function SalesOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status = "all" } = await searchParams;
  const statusFilter: SalesOrderStatus | undefined =
    status === "open"
      ? "OPEN"
      : status === "fulfilled"
        ? "FULFILLED"
        : status === "cancelled"
          ? "CANCELLED"
          : undefined;

  const prisma = await getPrisma();
  const sos = await prisma.salesOrder.findMany({
    where: statusFilter ? { status: statusFilter } : {},
    include: { customer: true, _count: { select: { lines: true } } },
    orderBy: { createdAt: "desc" },
  });

  return (
    <>
      <PageHeader
        title="Sales orders"
        description="What customers have ordered. An order reserves stock; finalize the sale to deduct it."
      >
        <Link
          href="/sales-orders/quick-sale"
          className={buttonVariants({ variant: "outline" })}
        >
          <Zap className="h-4 w-4" /> Quick sale
        </Link>
        <Link
          href="/sales-orders/import"
          className={buttonVariants({ variant: "outline" })}
        >
          <Upload className="h-4 w-4" /> Import
        </Link>
        <Link href="/sales-orders/new" className={buttonVariants()}>
          <Plus className="h-4 w-4" /> New sales order
        </Link>
      </PageHeader>

      <div className="mb-4 flex gap-1">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/sales-orders?status=${t.key}`}
            className={buttonVariants({
              variant: status === t.key ? "secondary" : "ghost",
              size: "sm",
            })}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {sos.length === 0 ? (
        <EmptyState
          title="No sales orders here"
          description="Create a sales order, or record a quick sale for a walk-in."
        >
          <Link href="/sales-orders/new" className={buttonVariants()}>
            <Plus className="h-4 w-4" /> New sales order
          </Link>
        </EmptyState>
      ) : (
        <Card>
          <Table>
            <THead>
              <TR>
                <TH>Number</TH>
                <TH>Customer</TH>
                <TH className="text-right">Lines</TH>
                <TH>Date</TH>
                <TH>Status</TH>
                <TH></TH>
              </TR>
            </THead>
            <TBody>
              {sos.map((so) => (
                <TR key={so.id}>
                  <TD className="font-mono text-xs">{so.soNumber}</TD>
                  <TD className="font-medium">
                    {so.customer?.name ?? "Walk-in"}
                  </TD>
                  <TD className="text-right text-muted-foreground">
                    {so._count.lines}
                  </TD>
                  <TD className="text-muted-foreground">
                    {formatDate(so.orderDate)}
                  </TD>
                  <TD>
                    <StatusBadge status={so.status} />
                  </TD>
                  <TD>
                    <Link
                      href={`/sales-orders/${so.id}`}
                      className={buttonVariants({
                        variant: "outline",
                        size: "sm",
                      })}
                    >
                      View
                    </Link>
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </Card>
      )}
    </>
  );
}
