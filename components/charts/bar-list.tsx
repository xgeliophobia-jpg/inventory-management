import { formatQty } from "@/lib/format";

/** Horizontal bar list for "top movers" (no chart library). */
export function BarList({
  data,
}: {
  data: { name: string; sku: string; units: number }[];
}) {
  if (data.length === 0) {
    return <p className="text-sm text-muted-foreground">No data in this period.</p>;
  }
  const max = Math.max(1, ...data.map((d) => d.units));
  return (
    <div className="flex flex-col gap-2">
      {data.map((d) => (
        <div key={d.sku} className="flex items-center gap-3 text-sm">
          <div className="w-28 shrink-0 truncate" title={`${d.name} (${d.sku})`}>
            {d.name}
          </div>
          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: `${(d.units / max) * 100}%` }}
            />
          </div>
          <div className="w-14 shrink-0 text-right font-medium tabular-nums">
            {formatQty(d.units)}
          </div>
        </div>
      ))}
    </div>
  );
}
