import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Pencil, FileText } from "lucide-react";
import { getPrisma } from "@/lib/prisma";
import { toNumber, formatDate, formatDateTime } from "@/lib/format";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { ConfirmButton } from "@/components/confirm-button";
import { StatusBadge } from "@/components/status-badge";
import { SendEmailButton } from "@/components/send-email-button";
import { cancelSalesOrderAction, voidOrderSaleAction, sendOrderEmailAction } from "../actions";

export default async function SalesOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const prisma = await getPrisma();
  const so = await prisma.salesOrder.findUnique({
    where: { id },
    include: {
      customer: true,
      createdBy: true,
      lines: { include: { item: true } },
      sales: {
        where: { status: "COMPLETED" },
        include: { createdBy: true },
        orderBy: { saleDate: "desc" },
      },
    },
  });
  if (!so) notFound();

  const open = so.status === "OPEN";
  const fulfilled = so.status === "FULFILLED";
  const sale = so.sales[0] ?? null;

  return (
    <>
      <PageHeader
        title={`Sales order ${so.soNumber}`}
        description={so.customer?.name ?? "Walk-in"}
      >
        {open && (
          <>
            <Link
              href={`/sales-orders/${so.id}/finalize`}
              className={buttonVariants()}
            >
              <CheckCircle2 className="h-4 w-4" /> Finalize sale
            </Link>
            <Link
              href={`/sales-orders/${so.id}/edit`}
              className={buttonVariants({ variant: "outline" })}
            >
              <Pencil className="h-4 w-4" /> Edit
            </Link>
            <form action={cancelSalesOrderAction.bind(null, so.id)}>
              <ConfirmButton variant="outline" message="Cancel this order?">
                Cancel order
              </ConfirmButton>
            </form>
          </>
        )}
        {fulfilled && (
          <form action={voidOrderSaleAction.bind(null, so.id)}>
            <ConfirmButton
              variant="outline"
              message="Void this sale, return the stock to on-hand, and reopen the order?"
            >
              Void &amp; reopen
            </ConfirmButton>
          </form>
        )}
        <Link
          href={`/print/sales-order/${so.id}`}
          target="_blank"
          rel="noopener"
          className={buttonVariants({ variant: "outline" })}
        >
          <FileText className="h-4 w-4" /> Export preview
        </Link>
        <SendEmailButton
          action={sendOrderEmailAction.bind(null, so.id)}
          title="Email this order to the team"
          hint="The order summary (with totals) is included automatically. Goes to the notification recipients set in Admin."
        />
      </PageHeader>

      <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Field label="Status">
          <StatusBadge status={so.status} />
        </Field>
        <Field label="Order date">{formatDate(so.orderDate)}</Field>
        <Field label="Created by">{so.createdBy?.name ?? "—"}</Field>
        {sale && (
          <Field label="Finalized">
            {formatDateTime(sale.saleDate)}
            {sale.createdBy?.name ? ` · ${sale.createdBy.name}` : ""}
          </Field>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Line items</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <THead>
              <TR>
                <TH>Item</TH>
                <TH className="text-right">Ordered</TH>
                {open ? (
                  <TH className="text-right">Reserved</TH>
                ) : (
                  <TH className="text-right">Sold</TH>
                )}
              </TR>
            </THead>
            <TBody>
              {so.lines.map((l) => {
                const ordered = toNumber(l.quantity);
                const sold = toNumber(l.quantityFulfilled);
                return (
                  <TR key={l.id}>
                    <TD className="font-medium">
                      {l.item.name}
                      <span className="ml-2 font-mono text-xs text-muted-foreground">
                        {l.item.sku}
                      </span>
                    </TD>
                    <TD className="text-right">
                      {ordered} {l.item.unitOfMeasure}
                    </TD>
                    {open ? (
                      <TD className="text-right text-muted-foreground">
                        {ordered}
                      </TD>
                    ) : (
                      <TD className="text-right font-medium">
                        {fulfilled ? sold : "—"}
                        {fulfilled && sold !== ordered && (
                          <Badge variant="warning" className="ml-2">
                            {sold < ordered ? "short" : "over"}
                          </Badge>
                        )}
                      </TD>
                    )}
                  </TR>
                );
              })}
            </TBody>
          </Table>
          {fulfilled && sale && (
            <p className="mt-3 text-xs text-muted-foreground">
              Finalized as {sale.saleNumber}. Any ordered-but-unsold quantity was
              released back to available stock.
            </p>
          )}
        </CardContent>
      </Card>

      {so.notes && (
        <Card className="mt-4">
          <CardContent className="pt-5">
            <p className="text-sm text-muted-foreground">{so.notes}</p>
          </CardContent>
        </Card>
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
      <p className="text-xs uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <div className="mt-1 font-medium">{children}</div>
    </div>
  );
}
