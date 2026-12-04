import Link from "next/link";
import { Download, FileText } from "lucide-react";
import { resolveRange, isoDate } from "@/lib/date-range";
import { adjustmentsReport } from "@/lib/reports";
import { formatQty, formatDateTime } from "@/lib/format";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { DateRangePicker } from "@/components/date-range-picker";
import { SendEmailButton } from "@/components/send-email-button";
import { sendReportEmailAction } from "../actions";

const REASON_LABELS: Record<string, string> = {
  DAMAGE: "Damage",
  LOSS: "Loss",
  THEFT: "Theft",
  FOUND: "Found",
  WRITE_OFF: "Write-off",
  RECOUNT: "Recount",
  OTHER: "Other",
};

export default async function AdjustmentsReportPage({
  searchParams,
}: {
  searchParams: Promise<{ preset?: string; from?: string; to?: string }>;
}) {
  const sp = await searchParams;
  const range = resolveRange(sp);
  const { rows, summary } = await adjustmentsReport(range);

  const qs = new URLSearchParams();
  if (sp.preset) qs.set("preset", String(sp.preset));
  if (sp.from) qs.set("from", String(sp.from));
  if (sp.to) qs.set("to", String(sp.to));
  const q = qs.toString();

  return (
    <>
      <PageHeader title="Adjustments & losses" description={range.label}>
        <Link
          href={`/print/report/adjustments${q ? `?${q}` : ""}`}
          target="_blank"
          rel="noopener"
          className={buttonVariants({ variant: "outline" })}
        >
          <FileText className="h-4 w-4" /> Export preview
        </Link>
        <Link
          href={`/api/reports/adjustments?${q}`}
          className={buttonVariants({ variant: "outline" })}
        >
          <Download className="h-4 w-4" /> Export CSV
        </Link>
        <SendEmailButton
          action={sendReportEmailAction.bind(null, "adjustments", sp)}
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
          title="No adjustments in this period"
          description="Manual stock journal entries will show here."
        />
      ) : (
        <>
          <Card className="mb-4">
            <CardContent className="flex flex-wrap gap-4 py-4">
              {summary.map((s) => (
                <div key={s.reason}>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">
                    {REASON_LABELS[s.reason] ?? s.reason}
                  </p>
                  <p
                    className={
                      "text-lg font-semibold " +
                      (s.units < 0 ? "text-destructive" : "text-success")
                    }
                  >
                    {s.units > 0 ? "+" : ""}
                    {formatQty(s.units)}
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <Table>
              <THead>
                <TR>
                  <TH>When</TH>
                  <TH>Item</TH>
                  <TH>Reason</TH>
                  <TH className="text-right">Change</TH>
                  <TH>Note</TH>
                  <TH>By</TH>
                </TR>
              </THead>
              <TBody>
                {rows.map((r) => (
                  <TR key={r.id}>
                    <TD className="whitespace-nowrap text-xs text-muted-foreground">
                      {formatDateTime(r.when)}
                    </TD>
                    <TD className="font-medium">
                      {r.name}
                      <span className="ml-2 font-mono text-xs text-muted-foreground">
                        {r.sku}
                      </span>
                    </TD>
                    <TD>
                      <Badge variant="outline">
                        {REASON_LABELS[r.reason] ?? r.reason}
                      </Badge>
                    </TD>
                    <TD
                      className={
                        "text-right font-medium " +
                        (r.quantity < 0 ? "text-destructive" : "text-success")
                      }
                    >
                      {r.quantity > 0 ? "+" : ""}
                      {formatQty(r.quantity)}
                    </TD>
                    <TD className="max-w-48 truncate text-xs text-muted-foreground">
                      {r.note ?? "—"}
                    </TD>
                    <TD className="text-xs text-muted-foreground">
                      {r.by ?? "—"}
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </Card>
        </>
      )}
    </>
  );
}
