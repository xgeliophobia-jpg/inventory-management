// Resolve a report date range from URL search params.
// Presets: today, week (since Monday), month (since the 1st), custom (from/to).

export type DateRange = {
  from: Date;
  to: Date;
  label: string;
  preset: string;
};

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
function endOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}
function iso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function resolveRange(params: {
  preset?: string;
  from?: string;
  to?: string;
}): DateRange {
  const preset = params.preset || "month";
  const now = new Date();

  if (preset === "custom" && params.from) {
    const from = startOfDay(new Date(params.from));
    if (!isNaN(from.getTime())) {
      const toRaw = params.to ? new Date(params.to) : now;
      const to = isNaN(toRaw.getTime()) ? endOfDay(now) : endOfDay(toRaw);
      return { from, to, label: `${iso(from)} – ${iso(to)}`, preset: "custom" };
    }
  }

  if (preset === "today") {
    return { from: startOfDay(now), to: endOfDay(now), label: "Today", preset };
  }

  if (preset === "week") {
    const d = new Date(now);
    const mondayOffset = (d.getDay() + 6) % 7; // 0 = Monday
    d.setDate(d.getDate() - mondayOffset);
    return { from: startOfDay(d), to: endOfDay(now), label: "This week", preset };
  }

  // month (default)
  const first = new Date(now.getFullYear(), now.getMonth(), 1);
  return {
    from: startOfDay(first),
    to: endOfDay(now),
    label: "This month",
    preset: "month",
  };
}

/** Default "from" value (yyyy-mm-dd) for the custom date inputs. */
export function isoDate(d: Date): string {
  return iso(d);
}
