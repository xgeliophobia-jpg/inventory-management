import { formatQty } from "@/lib/format";

/** Grouped daily bars: produced vs sold over a short window (no chart library). */
export function MiniTrend({
  data,
}: {
  data: { date: string; produced: number; sold: number }[];
}) {
  const max = Math.max(1, ...data.map((d) => Math.max(d.produced, d.sold)));
  return (
    <div>
      <div className="flex h-32 items-end gap-1">
        {data.map((d) => (
          <div
            key={d.date}
            className="flex flex-1 items-end justify-center gap-0.5"
            title={`${d.date} — produced ${formatQty(d.produced)}, sold ${formatQty(d.sold)}`}
          >
            <div
              className="w-1/2 rounded-t bg-primary"
              style={{ height: `${(d.produced / max) * 100}%` }}
            />
            <div
              className="w-1/2 rounded-t bg-emerald-500"
              style={{ height: `${(d.sold / max) * 100}%` }}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex items-center gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-primary" /> Produced
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-emerald-500" /> Sold
        </span>
      </div>
    </div>
  );
}
