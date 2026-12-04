import Link from "next/link";
import { Upload } from "lucide-react";
import { getPrisma } from "@/lib/prisma";
import { toNumber, formatDateTime } from "@/lib/format";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { ProductionForm } from "./production-form";

export default async function ProductionPage() {
  const prisma = await getPrisma();
  const [items, entries] = await Promise.all([
    prisma.item.findMany({
      where: { isActive: true, type: "FINISHED_GOOD" },
      orderBy: { name: "asc" },
      select: { id: true, name: true, sku: true },
    }),
    prisma.stockMovement.findMany({
      where: { type: "PRODUCTION" },
      include: { item: true, user: true },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
  ]);

  return (
    <>
      <PageHeader
        title="Production"
        description="Record finished goods produced. This adds them to stock."
      >
        <Link
          href="/production/import"
          className={buttonVariants({ variant: "outline" })}
        >
          <Upload className="h-4 w-4" /> Import
        </Link>
      </PageHeader>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[360px_1fr]">
        <ProductionForm items={items} />

        <Card>
          <CardHeader>
            <CardTitle>Production history</CardTitle>
          </CardHeader>
          <CardContent>
            {entries.length === 0 ? (
              <EmptyState title="No production recorded yet" />
            ) : (
              <Table>
                <THead>
                  <TR>
                    <TH>When</TH>
                    <TH>Item</TH>
                    <TH className="text-right">Qty</TH>
                    <TH>By</TH>
                  </TR>
                </THead>
                <TBody>
                  {entries.map((e) => (
                    <TR key={e.id}>
                      <TD className="whitespace-nowrap text-xs text-muted-foreground">
                        {formatDateTime(e.createdAt)}
                      </TD>
                      <TD className="font-medium">{e.item.name}</TD>
                      <TD className="text-right text-success">
                        +{toNumber(e.quantity)}
                      </TD>
                      <TD className="text-xs text-muted-foreground">
                        {e.user?.name ?? "—"}
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
