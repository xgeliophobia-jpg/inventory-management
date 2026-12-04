import { PageHeader } from "@/components/page-header";
import { ContactForm } from "@/components/contact-form";
import { createCustomer } from "../actions";

export default function NewCustomerPage() {
  return (
    <>
      <PageHeader title="New customer" />
      <ContactForm
        action={createCustomer}
        submitLabel="Create customer"
        cancelHref="/customers"
      />
    </>
  );
}
