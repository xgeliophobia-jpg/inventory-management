import { getPrisma } from "@/lib/prisma";
import { getItemOptions } from "@/lib/queries";
import { toNumber, formatDateTime } from "@/lib/format";
import type { Prisma } from "@/lib/generated/prisma";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { Combobox } from "@/components/ui/combobox";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/empty-state";

const MOVEMENT_LABELS: Record<string, string> = {
  RECEIPT: "Receipt",
  SALE: "Sale",
  ADJUSTMENT: "Adjustment",
  CONSUMPTION: "Consumption",
  PRODUCTION: "Production",
};

const TYPES = Object.keys(MOVEMENT_LABELS);

export default async function MovementsPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; item?: string }>;
}) {
  const sp = await searchParams;

  const where: Prisma.StockMovementWhereInput = {};
  if (sp.type && TYPES.includes(sp.type))
    where.type = sp.type as Prisma.StockMovementWhereInput["type"];
  if (sp.item) where.itemId = sp.item;

  const prisma = await getPrisma();
  const [items, movements] = await Promise.all([
    getItemOptions(),
    prisma.stockMovement.findMany({
      where,
      include: { item: true, user: true },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
  ]);

  return (
    <>
      <PageHeader
        title="Stock movements"
        description="The complete audit log of every stock change."
      />

      <Card className="mb-4 p-4">
        <form className="flex flex-wrap items-end gap-3" method="get">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="type">Type</Label>
            <Select id="type" name="type" defaultValue={sp.type ?? ""} className="w-44">
              <option value="">All types</option>
              {TYPES.map((t) => (
                <option key={t} value={t}>
                  {MOVEMENT_LABELS[t]}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex w-52 flex-col gap-1.5">
            <Label htmlFor="item">Item</Label>
            <Combobox
              id="item"
              name="item"
              defaultValue={sp.item ?? ""}
              placeholder="All items"
              options={[
                { value: "", label: "All items" },
                ...items.map((it) => ({ value: it.id, label: it.name })),
              ]}
            />
          </div>
          <Button type="submit" variant="outline">
            Filter
          </Button>
        </form>
      </Card>

      {movements.length === 0 ? (
        <EmptyState title="No movements match these filters" />
      ) : (
        <Card>
          <Table>
            <THead>
              <TR>
                <TH>When</TH>
                <TH>Item</TH>
                <TH>Type</TH>
                <TH className="text-right">Qty</TH>
                <TH>Note</TH>
                <TH>By</TH>
              </TR>
            </THead>
            <TBody>
              {movements.map((m) => {
                const qty = toNumber(m.quantity);
                return (
                  <TR key={m.id}>
                    <TD className="whitespace-nowrap text-xs text-muted-foreground">
                      {formatDateTime(m.createdAt)}
                    </TD>
                    <TD className="font-medium">{m.item.name}</TD>
                    <TD>
                      <Badge variant="outline">
                        {MOVEMENT_LABELS[m.type] ?? m.type}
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
                    <TD className="max-w-48 truncate text-xs text-muted-foreground">
                      {m.note ?? "—"}
                    </TD>
                    <TD className="text-xs text-muted-foreground">
                      {m.user?.name ?? "—"}
                    </TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
        </Card>
      )}
    </>
  );
}
