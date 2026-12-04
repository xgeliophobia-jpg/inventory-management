import Link from "next/link";
import { Download, FileText } from "lucide-react";
import { resolveRange, isoDate } from "@/lib/date-range";
import { salesByItem } from "@/lib/reports";
import { formatQty, formatDate } from "@/lib/format";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { DateRangePicker } from "@/components/date-range-picker";
import { SendEmailButton } from "@/components/send-email-button";
import { sendReportEmailAction } from "../actions";

export default async function SalesReportPage({
  searchParams,
}: {
  searchParams: Promise<{ preset?: string; from?: string; to?: string }>;
}) {
  const sp = await searchParams;
  const range = resolveRange(sp);
  const rows = await salesByItem(range);
  const total = rows.reduce((s, r) => s + r.units, 0);

  const qs = new URLSearchParams();
  if (sp.preset) qs.set("preset", String(sp.preset));
  if (sp.from) qs.set("from", String(sp.from));
  if (sp.to) qs.set("to", String(sp.to));
  const q = qs.toString();

  return (
    <>
      <PageHeader title="Sales — units sold" description={range.label}>
        <Link
          href={`/print/report/sales${q ? `?${q}` : ""}`}
          target="_blank"
          rel="noopener"
          className={buttonVariants({ variant: "outline" })}
        >
          <FileText className="h-4 w-4" /> Export preview
        </Link>
        <Link
          href={`/api/reports/sales?${q}`}
          className={buttonVariants({ variant: "outline" })}
        >
          <Download className="h-4 w-4" /> Export CSV
        </Link>
        <SendEmailButton
          action={sendReportEmailAction.bind(null, "sales", sp)}
          title="Email this report to the team"
          hint="The report table is in the email and the full data is attached as CSV. Goes to the notification recipients set in Admin."
        />
      </PageHeader>

      <DateRangePicker
        preset={range.preset}
        from={isoDate(range.from)}
        to={isoDate(range.to)}
      />

      {rows.length === 0 ? (
        <EmptyState
          title="No sales in this period"
          description="Try a different date range."
        />
      ) : (
        <Card>
          <Table>
            <THead>
              <TR>
                <TH>Item</TH>
                <TH>SKU</TH>
                <TH>Category</TH>
                <TH className="text-right">Units sold</TH>
                <TH>Last sold</TH>
              </TR>
            </THead>
            <TBody>
              {rows.map((r) => (
                <TR key={r.itemId}>
                  <TD className="font-medium">{r.name}</TD>
                  <TD className="font-mono text-xs">{r.sku}</TD>
                  <TD className="text-muted-foreground">{r.category}</TD>
                  <TD className="text-right font-medium">
                    {formatQty(r.units)} {r.unit}
                  </TD>
                  <TD className="text-muted-foreground">
                    {formatDate(r.lastSold)}
                  </TD>
                </TR>
              ))}
              <TR>
                <TD className="font-semibold" colSpan={3}>
                  Total
                </TD>
                <TD className="text-right font-semibold">{formatQty(total)}</TD>
                <TD></TD>
              </TR>
            </TBody>
          </Table>
        </Card>
      )}
    </>
  );
}
