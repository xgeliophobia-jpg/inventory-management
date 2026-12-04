import { PageHeader } from "@/components/page-header";
import { ImportWizard } from "@/components/import-wizard";
import {
  parseCustomersImport,
  commitCustomersImport,
} from "@/app/(app)/imports/actions";

export default function ImportCustomersPage() {
  return (
    <>
      <PageHeader
        title="Import customers"
        description="Add customers from an Excel or CSV file."
      />
      <ImportWizard
        description="Columns: Name (required), Contact, Email, Phone, Address, Notes."
        templateHref="/api/templates/customers"
        backHref="/customers"
        parseAction={parseCustomersImport}
        commitAction={commitCustomersImport}
      />
    </>
  );
}
