import Link from "next/link";
import { Download, FileText } from "lucide-react";
import { nonMovingItems } from "@/lib/reports";
import { formatQty, formatDate } from "@/lib/format";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { SendEmailButton } from "@/components/send-email-button";
import { sendReportEmailAction } from "../actions";

const WINDOWS = [30, 60, 90];

export default async function NonMovingReportPage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string }>;
}) {
  const sp = await searchParams;
  const days = WINDOWS.includes(Number(sp.days)) ? Number(sp.days) : 30;
  const rows = await nonMovingItems(days);

  return (
    <>
      <PageHeader
        title="Non-moving / dead stock"
        description={`Active items with no sales in the last ${days} days.`}
      >
        <Link
          href={`/print/report/non-moving?days=${days}`}
          target="_blank"
          rel="noopener"
          className={buttonVariants({ variant: "outline" })}
        >
          <FileText className="h-4 w-4" /> Export preview
        </Link>
        <Link
          href={`/api/reports/non-moving?days=${days}`}
          className={buttonVariants({ variant: "outline" })}
        >
          <Download className="h-4 w-4" /> Export CSV
        </Link>
        <SendEmailButton
          action={sendReportEmailAction.bind(null, "non-moving", { days: String(days) })}
          title="Email this report to the team"
          hint="The report table is in the email and the full data is attached as CSV. Goes to the notification recipients set in Admin."
        />
      </PageHeader>

      <div className="mb-4 flex gap-1">
        {WINDOWS.map((w) => (
          <Link
            key={w}
            href={`/reports/non-moving?days=${w}`}
            className={buttonVariants({
              variant: days === w ? "secondary" : "ghost",
              size: "sm",
            })}
          >
            {w} days
          </Link>
        ))}
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title="Nothing is dead stock"
          description={`Every active item has sold within the last ${days} days.`}
        />
      ) : (
        <Card>
          <Table>
            <THead>
              <TR>
                <TH>Item</TH>
                <TH>SKU</TH>
                <TH>Category</TH>
                <TH className="text-right">On hand</TH>
                <TH>Last sold</TH>
              </TR>
            </THead>
            <TBody>
              {rows.map((r) => (
                <TR key={r.id}>
                  <TD className="font-medium">{r.name}</TD>
                  <TD className="font-mono text-xs">{r.sku}</TD>
                  <TD className="text-muted-foreground">{r.category}</TD>
                  <TD className="text-right font-medium">
                    {formatQty(r.onHand)} {r.unit}
                  </TD>
                  <TD className="text-muted-foreground">
                    {r.lastSold ? (
                      formatDate(r.lastSold)
                    ) : (
                      <Badge variant="secondary">Never</Badge>
                    )}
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
