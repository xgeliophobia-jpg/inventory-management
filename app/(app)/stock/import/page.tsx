import { PageHeader } from "@/components/page-header";
import { ImportWizard } from "@/components/import-wizard";
import { parseStockImport, commitStockImport } from "@/app/(app)/imports/actions";

export default function ImportStockPage() {
  return (
    <>
      <PageHeader
        title="Import stock levels"
        description="Set on-hand quantities from an Excel or CSV file."
      />
      <ImportWizard
        description="Columns: SKU, Quantity. Each row SETS the on-hand quantity for that item (recorded as an adjustment). The SKU must already exist."
        templateHref="/api/templates/stock"
        backHref="/stock"
        parseAction={parseStockImport}
        commitAction={commitStockImport}
      />
    </>
  );
}
