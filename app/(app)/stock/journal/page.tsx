import { getPrisma } from "@/lib/prisma";
import { getItemOptions } from "@/lib/queries";
import { toNumber, formatDateTime } from "@/lib/format";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/empty-state";
import { JournalForm } from "./journal-form";

const REASON_LABELS: Record<string, string> = {
  RECOUNT: "Recount",
  DAMAGE: "Damage",
  LOSS: "Loss",
  THEFT: "Theft",
  FOUND: "Found",
  WRITE_OFF: "Write-off",
  OTHER: "Other",
};

export default async function JournalPage() {
  const prisma = await getPrisma();
  const [items, entries] = await Promise.all([
    getItemOptions(),
    prisma.stockMovement.findMany({
      where: { type: "ADJUSTMENT" },
      include: { item: true, user: true },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
  ]);

  return (
    <>
      <PageHeader
        title="Stock journal"
        description="Manually adjust stock for any item, with a reason."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[360px_1fr]">
        <JournalForm items={items} />

        <Card>
          <CardHeader>
            <CardTitle>Adjustment history</CardTitle>
          </CardHeader>
          <CardContent>
            {entries.length === 0 ? (
              <EmptyState title="No manual adjustments yet" />
            ) : (
              <Table>
                <THead>
                  <TR>
                    <TH>When</TH>
                    <TH>Item</TH>
                    <TH>Reason</TH>
                    <TH className="text-right">Change</TH>
                    <TH>By</TH>
                  </TR>
                </THead>
                <TBody>
                  {entries.map((e) => {
                    const qty = toNumber(e.quantity);
                    return (
                      <TR key={e.id}>
                        <TD className="whitespace-nowrap text-xs text-muted-foreground">
                          {formatDateTime(e.createdAt)}
                        </TD>
                        <TD className="font-medium">{e.item.name}</TD>
                        <TD>
                          <Badge variant="outline">
                            {REASON_LABELS[e.reasonCode ?? "OTHER"] ??
                              e.reasonCode}
                          </Badge>
                        </TD>
                        <TD
                          className={
                            "text-right font-medium " +
                            (qty < 0 ? "text-destructive" : "text-success")
                          }
                        >
                          {qty > 0 ? "+" : ""}
                          {qty}
                        </TD>
                        <TD className="text-xs text-muted-foreground">
                          {e.user?.name ?? "—"}
                        </TD>
                      </TR>
                    );
                  })}
                </TBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
