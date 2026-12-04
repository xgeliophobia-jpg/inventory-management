import { notFound } from "next/navigation";
import { getPrisma } from "@/lib/prisma";
import { PageHeader } from "@/components/page-header";
import { ContactForm } from "@/components/contact-form";
import { updateCustomer } from "../../actions";

export default async function EditCustomerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const prisma = await getPrisma();
  const c = await prisma.customer.findUnique({ where: { id } });
  if (!c) notFound();

  return (
    <>
      <PageHeader title={`Edit ${c.name}`} />
      <ContactForm
        action={updateCustomer.bind(null, id)}
        submitLabel="Save changes"
        cancelHref="/customers"
        values={{
          name: c.name,
          contactName: c.contactName,
          email: c.email,
          phone: c.phone,
          address: c.address,
          notes: c.notes,
        }}
      />
    </>
  );
}
