import Link from "next/link";
import { getPrisma } from "@/lib/prisma";
import { getItemsWithStock } from "@/lib/queries";
import {
  recentActivity,
  producedVsSold,
  weekOverWeek,
  topMovers,
} from "@/lib/reports";
import { formatQty, formatDateTime } from "@/lib/format";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { BarList } from "@/components/charts/bar-list";
import { MiniTrend } from "@/components/charts/mini-trend";

const MOVE: Record<string, { label: string; cls: string }> = {
  PRODUCTION: { label: "Production", cls: "text-success" },
  SALE: { label: "Sale", cls: "text-destructive" },
  ADJUSTMENT: { label: "Adjustment", cls: "" },
  RECEIPT: { label: "Receipt", cls: "text-success" },
  CONSUMPTION: { label: "Consumption", cls: "text-destructive" },
};

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone?: "warn" | "bad";
}) {
  return (
    <Card>
      <CardContent className="py-4">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
        <p
          className={
            "mt-1 text-2xl font-semibold tabular-nums " +
            (tone === "bad" && value > 0
              ? "text-destructive"
              : tone === "warn" && value > 0
                ? "text-warning"
                : "")
          }
        >
          {formatQty(value)}
        </p>
      </CardContent>
    </Card>
  );
}

export default async function DashboardPage() {
  const prisma = await getPrisma();
  const [items, openOrders, activity, trend, wow, movers] = await Promise.all([
    getItemsWithStock(),
    prisma.salesOrder.count({ where: { status: "OPEN" } }),
    recentActivity(10),
    producedVsSold(14),
    weekOverWeek(),
    topMovers(30),
  ]);

  const onHand = items.reduce((s, i) => s + i.onHand, 0);
  const committed = items.reduce((s, i) => s + i.committed, 0);
  const available = items.reduce((s, i) => s + i.available, 0);
  const outOfStock = items.filter((i) => i.onHand <= 0).length;
  const oversold = items.filter((i) => i.available < 0).length;
  const needsAttention = items.filter((i) => i.available <= 0).slice(0, 8);

  return (
    <>
      <PageHeader title="Dashboard" description="At-a-glance overview." />

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <Stat label="Active items" value={items.length} />
        <Stat label="On hand" value={onHand} />
        <Stat label="Committed" value={committed} />
        <Stat label="Available" value={available} />
        <Stat label="Out of stock" value={outOfStock} tone="warn" />
        <Stat label="Oversold" value={oversold} tone="bad" />
        <Stat label="Open orders" value={openOrders} />
      </div>

      <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Produced vs sold — last 14 days</CardTitle>
            <p className="text-xs text-muted-foreground">
              This week: {formatQty(wow.thisWeek.produced)} made /{" "}
              {formatQty(wow.thisWeek.sold)} sold · Last week:{" "}
              {formatQty(wow.lastWeek.produced)} / {formatQty(wow.lastWeek.sold)}
            </p>
          </CardHeader>
          <CardContent>
            <MiniTrend data={trend} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Needs attention</CardTitle>
          </CardHeader>
          <CardContent>
            {needsAttention.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nothing out of stock. 🎉
              </p>
            ) : (
              <ul className="flex flex-col gap-2 text-sm">
                {needsAttention.map((i) => (
                  <li key={i.id} className="flex items-center justify-between gap-2">
                    <span className="truncate">{i.name}</span>
                    <span
                      className={
                        "shrink-0 tabular-nums " +
                        (i.available < 0 ? "text-destructive" : "text-warning")
                      }
                    >
                      {formatQty(i.available)} avail
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Top sold (30 days)</CardTitle>
          </CardHeader>
          <CardContent>
            <BarList data={movers.sold} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Top produced (30 days)</CardTitle>
          </CardHeader>
          <CardContent>
            <BarList data={movers.produced} />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>Recent activity</CardTitle>
          <Link
            href="/stock/movements"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            View all
          </Link>
        </CardHeader>
        <CardContent>
          {activity.length === 0 ? (
            <p className="text-sm text-muted-foreground">No activity yet.</p>
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>When</TH>
                  <TH>Item</TH>
                  <TH>Type</TH>
                  <TH className="text-right">Qty</TH>
                  <TH>By</TH>
                </TR>
              </THead>
              <TBody>
                {activity.map((a) => {
                  const m = MOVE[a.type] ?? { label: a.type, cls: "" };
                  return (
                    <TR key={a.id}>
                      <TD className="whitespace-nowrap text-xs text-muted-foreground">
                        {formatDateTime(a.when)}
                      </TD>
                      <TD className="font-medium">
                        {a.name}
                        <span className="ml-2 font-mono text-xs text-muted-foreground">
                          {a.sku}
                        </span>
                      </TD>
                      <TD>
                        <Badge variant="outline">{m.label}</Badge>
                      </TD>
                      <TD className={"text-right font-medium " + m.cls}>
                        {a.qty > 0 ? "+" : ""}
                        {formatQty(a.qty)}
                      </TD>
                      <TD className="text-xs text-muted-foreground">
                        {a.by ?? "—"}
                      </TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </>
  );
}
