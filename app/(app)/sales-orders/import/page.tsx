import { PageHeader } from "@/components/page-header";
import { ImportWizard } from "@/components/import-wizard";
import { parseSalesImport, commitSalesImport } from "@/app/(app)/imports/actions";

export default function ImportSalesPage() {
  return (
    <>
      <PageHeader
        title="Import sales orders"
        description="Create sales orders from an Excel or CSV file."
      />
      <ImportWizard
        description="One row per line item. Columns: Order Ref (groups lines into one order), Customer (must exist), SKU, Quantity, Note. This creates sales orders that reserve stock — nothing is deducted until you record a sale."
        templateHref="/api/templates/sales"
        backHref="/sales-orders"
        parseAction={parseSalesImport}
        commitAction={commitSalesImport}
      />
    </>
  );
}
