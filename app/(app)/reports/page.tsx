import Link from "next/link";
import { TrendingUp, PackageX, ClipboardList, ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";

const REPORTS = [
  {
    href: "/reports/sales",
    title: "Sales — units sold",
    description: "What sold, by item and category, over a period. Top sellers.",
    icon: TrendingUp,
  },
  {
    href: "/reports/non-moving",
    title: "Non-moving / dead stock",
    description:
      "Items with no sales in the last 30/60/90 days, with current on-hand.",
    icon: PackageX,
  },
  {
    href: "/reports/adjustments",
    title: "Adjustments & losses",
    description:
      "Manual stock adjustments by reason (damage, loss, theft, write-off…).",
    icon: ClipboardList,
  },
];

export default function ReportsPage() {
  return (
    <>
      <PageHeader
        title="Reports"
        description="Quantity and activity reports. Each has date filters and CSV export."
      />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {REPORTS.map((r) => {
          const Icon = r.icon;
          return (
            <Link key={r.href} href={r.href} className="group">
              <Card className="h-full transition-colors hover:bg-accent">
                <CardContent className="flex items-start gap-3 py-5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium">{r.title}</p>
                      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {r.description}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>
    </>
  );
}
