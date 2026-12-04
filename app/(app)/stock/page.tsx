import Link from "next/link";
import { NotebookPen, Upload, ChevronRight } from "lucide-react";
import { getItemsWithStock, type ItemWithStock } from "@/lib/queries";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";

const UNCATEGORIZED = "Uncategorized";

export default async function StockPage() {
  const items = await getItemsWithStock();

  // Group items under their category; "Uncategorized" collects the rest.
  const groups = new Map<string, ItemWithStock[]>();
  for (const it of items) {
    const key = it.categoryName ?? UNCATEGORIZED;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(it);
  }
  const sortedGroups = [...groups.entries()].sort((a, b) => {
    if (a[0] === UNCATEGORIZED) return 1;
    if (b[0] === UNCATEGORIZED) return -1;
    return a[0].localeCompare(b[0]);
  });

  return (
    <>
      <PageHeader
        title="Stock"
        description="On-hand, committed and available quantities, grouped by category."
      >
        <Link
          href="/stock/import"
          className={buttonVariants({ variant: "outline" })}
        >
          <Upload className="h-4 w-4" /> Import
        </Link>
        <Link href="/stock/journal" className={buttonVariants()}>
          <NotebookPen className="h-4 w-4" /> Adjust stock
        </Link>
      </PageHeader>

      {items.length === 0 ? (
        <EmptyState
          title="No items yet"
          description="Create items, then record production or a manual adjustment to add stock."
        />
      ) : (
        <div className="flex flex-col gap-3">
          {sortedGroups.map(([name, rows]) => (
            <details key={name} className="group">
              <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg border border-border bg-card px-4 py-3 text-sm font-semibold shadow-sm transition-colors hover:bg-accent">
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90" />
                {name}
                <Badge variant="secondary" className="ml-1">
                  {rows.length}
                </Badge>
              </summary>
              <Card className="mt-2">
                <Table>
                  <THead>
                    <TR>
                      <TH>Item</TH>
                      <TH>SKU</TH>
                      <TH className="text-right">On hand</TH>
                      <TH className="text-right">Committed</TH>
                      <TH className="text-right">Available</TH>
                    </TR>
                  </THead>
                  <TBody>
                    {rows.map((it) => (
                      <TR key={it.id}>
                        <TD className="font-medium">{it.name}</TD>
                        <TD className="font-mono text-xs">{it.sku}</TD>
                        <TD className="text-right">
                          {it.onHand} {it.unitOfMeasure}
                        </TD>
                        <TD className="text-right text-muted-foreground">
                          {it.committed}
                        </TD>
                        <TD
                          className={
                            "text-right font-medium " +
                            (it.available < 0 ? "text-destructive" : "")
                          }
                        >
                          {it.available}
                        </TD>
                      </TR>
                    ))}
                  </TBody>
                </Table>
              </Card>
            </details>
          ))}
        </div>
      )}
    </>
  );
}
