import { Badge, type BadgeProps } from "@/components/ui/badge";

const MAP: Record<string, { label: string; variant: BadgeProps["variant"] }> = {
  // Sales orders
  OPEN: { label: "Open", variant: "default" },
  PARTIAL: { label: "Partially fulfilled", variant: "warning" },
  FULFILLED: { label: "Fulfilled", variant: "success" },
  // Sales
  COMPLETED: { label: "Completed", variant: "success" },
  VOID: { label: "Void", variant: "destructive" },
  // Shared
  CANCELLED: { label: "Cancelled", variant: "destructive" },
};

export function StatusBadge({ status }: { status: string }) {
  const s = MAP[status] ?? { label: status, variant: "outline" as const };
  return <Badge variant={s.variant}>{s.label}</Badge>;
}
