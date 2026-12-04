import Link from "next/link";
import { Plus, Upload, ChevronRight } from "lucide-react";
import { getPrisma } from "@/lib/prisma";
import { getCommittedByItem } from "@/lib/queries";
import { toNumber } from "@/lib/format";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmButton } from "@/components/confirm-button";
import { EmptyState } from "@/components/empty-state";
import { setItemActive } from "./actions";

const UNCATEGORIZED = "Uncategorized";

export default async function ItemsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const { view = "active" } = await searchParams;
  const where =
    view === "archived"
      ? { isActive: false }
      : view === "all"
        ? {}
        : { isActive: true };

  const prisma = await getPrisma();
  const [items, committed] = await Promise.all([
    prisma.item.findMany({
      where,
      include: { category: true, stockLevel: true },
      orderBy: { name: "asc" },
    }),
    getCommittedByItem(),
  ]);

  const tabs = [
    { key: "active", label: "Active" },
    { key: "archived", label: "Archived" },
    { key: "all", label: "All" },
  ];

  // Group items under their category; "Uncategorized" collects the rest.
  const groups = new Map<string, typeof items>();
  for (const it of items) {
    const key = it.category?.name ?? UNCATEGORIZED;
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
        title="Items"
        description="Your master list, grouped by category. Click a category to see its items."
      >
        <Link
          href="/items/import"
          className={buttonVariants({ variant: "outline" })}
        >
          <Upload className="h-4 w-4" /> Import
        </Link>
        <Link href="/items/new" className={buttonVariants()}>
          <Plus className="h-4 w-4" /> New item
        </Link>
      </PageHeader>

      <div className="mb-4 flex gap-1">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={`/items?view=${t.key}`}
            className={buttonVariants({
              variant: view === t.key ? "secondary" : "ghost",
              size: "sm",
            })}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="No items yet"
          description="Create your first raw material or finished good."
        >
          <Link href="/items/new" className={buttonVariants()}>
            <Plus className="h-4 w-4" /> New item
          </Link>
        </EmptyState>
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
                      <TH>SKU</TH>
                      <TH>Name</TH>
                      <TH>Type</TH>
                      <TH className="text-right">On hand</TH>
                      <TH className="text-right">Committed</TH>
                      <TH className="text-right">Available</TH>
                      <TH></TH>
                    </TR>
                  </THead>
                  <TBody>
                    {rows.map((it) => {
                      const onHand = toNumber(it.stockLevel?.quantity);
                      const committedQty = committed.get(it.id) ?? 0;
                      const available = onHand - committedQty;
                      return (
                        <TR key={it.id}>
                          <TD className="font-mono text-xs">{it.sku}</TD>
                          <TD className="font-medium">
                            {it.name}
                            {!it.isActive && (
                              <Badge variant="secondary" className="ml-2">
                                Archived
                              </Badge>
                            )}
                          </TD>
                          <TD>
                            <Badge
                              variant={
                                it.type === "RAW_MATERIAL"
                                  ? "secondary"
                                  : "default"
                              }
                            >
                              {it.type === "RAW_MATERIAL" ? "Raw" : "Finished"}
                            </Badge>
                          </TD>
                          <TD className="text-right">
                            {onHand} {it.unitOfMeasure}
                          </TD>
                          <TD className="text-right text-muted-foreground">
                            {committedQty}
                          </TD>
                          <TD
                            className={
                              "text-right font-medium " +
                              (available < 0 ? "text-destructive" : "")
                            }
                          >
                            {available}
                          </TD>
                          <TD>
                            <div className="flex justify-end gap-1">
                              <Link
                                href={`/items/${it.id}/edit`}
                                className={buttonVariants({
                                  variant: "outline",
                                  size: "sm",
                                })}
                              >
                                Edit
                              </Link>
                              {it.isActive ? (
                                <form
                                  action={setItemActive.bind(null, it.id, false)}
                                >
                                  <ConfirmButton
                                    variant="ghost"
                                    size="sm"
                                    message={`Archive ${it.name}?`}
                                  >
                                    Archive
                                  </ConfirmButton>
                                </form>
                              ) : (
                                <form
                                  action={setItemActive.bind(null, it.id, true)}
                                >
                                  <Button variant="ghost" size="sm" type="submit">
                                    Restore
                                  </Button>
                                </form>
                              )}
                            </div>
                          </TD>
                        </TR>
                      );
                    })}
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
