import Link from "next/link";
import { Plus, Upload } from "lucide-react";
import { getPrisma } from "@/lib/prisma";
import { PageHeader } from "@/components/page-header";
import { buttonVariants } from "@/components/ui/button";
import { ContactList } from "@/components/contact-list";
import { setCustomerActive } from "./actions";

export default async function CustomersPage() {
  const prisma = await getPrisma();
  const rows = await prisma.customer.findMany({ orderBy: { name: "asc" } });
  return (
    <>
      <PageHeader title="Customers" description="Who you sell finished goods to.">
        <Link
          href="/customers/import"
          className={buttonVariants({ variant: "outline" })}
        >
          <Upload className="h-4 w-4" /> Import
        </Link>
        <Link href="/customers/new" className={buttonVariants()}>
          <Plus className="h-4 w-4" /> New customer
        </Link>
      </PageHeader>
      <ContactList
        rows={rows}
        baseHref="/customers"
        setActive={setCustomerActive}
        emptyLabel="No customers yet"
      />
    </>
  );
}
