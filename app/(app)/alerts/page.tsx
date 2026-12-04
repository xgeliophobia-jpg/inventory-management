import { PageHeader } from "@/components/page-header";
import { ComingSoon } from "@/components/coming-soon";

export default function AlertsPage() {
  return (
    <>
      <PageHeader title="Alerts" description="Stock warnings." />
      <ComingSoon description="Alerts are parked. Reorder points have been removed for now; when we re-enable alerts we'll choose a new trigger for them." />
    </>
  );
}
