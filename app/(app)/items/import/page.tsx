import { PageHeader } from "@/components/page-header";
import { ImportWizard } from "@/components/import-wizard";
import { parseItemsImport, commitItemsImport } from "@/app/(app)/imports/actions";

export default function ImportItemsPage() {
  return (
    <>
      <PageHeader
        title="Import items"
        description="Add or update items from an Excel or CSV file."
      />
      <ImportWizard
        description="Columns: SKU, Name, Type (Raw/Finished), Unit, Unit Cost, Selling Price, Category. Rows with an existing SKU are updated; new SKUs are created. Unknown categories are created automatically."
        templateHref="/api/templates/items"
        backHref="/items"
        parseAction={parseItemsImport}
        commitAction={commitItemsImport}
      />
    </>
  );
}
