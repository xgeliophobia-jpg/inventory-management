import { PageHeader } from "@/components/page-header";
import { ImportWizard } from "@/components/import-wizard";
import {
  parseProductionImport,
  commitProductionImport,
} from "@/app/(app)/imports/actions";

export default function ImportProductionPage() {
  return (
    <>
      <PageHeader
        title="Import production"
        description="Record a day's production from an Excel or CSV file."
      />
      <ImportWizard
        description="Columns: SKU, Quantity, Date (optional, e.g. 2026-11-06). Each row adds finished-goods stock."
        templateHref="/api/templates/production"
        backHref="/production"
        parseAction={parseProductionImport}
        commitAction={commitProductionImport}
      />
    </>
  );
}
