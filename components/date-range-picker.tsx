"use client";

import { useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const PRESETS = [
  { key: "today", label: "Today" },
  { key: "week", label: "This week" },
  { key: "month", label: "This month" },
];

export function DateRangePicker({
  preset,
  from,
  to,
}: {
  preset: string;
  from: string;
  to: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [cFrom, setCFrom] = useState(from);
  const [cTo, setCTo] = useState(to);

  function goPreset(p: string) {
    router.push(`${pathname}?preset=${p}`);
  }
  function applyCustom() {
    if (!cFrom) return;
    const sp = new URLSearchParams({ preset: "custom", from: cFrom });
    if (cTo) sp.set("to", cTo);
    router.push(`${pathname}?${sp.toString()}`);
  }

  return (
    <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex flex-wrap gap-1">
        {PRESETS.map((p) => (
          <button
            key={p.key}
            onClick={() => goPreset(p.key)}
            className={cn(
              buttonVariants({
                variant: preset === p.key ? "secondary" : "ghost",
                size: "sm",
              }),
            )}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="flex items-end gap-2">
        <div className="flex flex-col gap-1">
          <label className="text-xs text-muted-foreground">From</label>
          <Input
            type="date"
            value={cFrom}
            onChange={(e) => setCFrom(e.target.value)}
            className="w-40"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-muted-foreground">To</label>
          <Input
            type="date"
            value={cTo}
            onChange={(e) => setCTo(e.target.value)}
            className="w-40"
          />
        </div>
        <Button variant="outline" size="sm" onClick={applyCustom}>
          Apply
        </Button>
      </div>
    </div>
  );
}
