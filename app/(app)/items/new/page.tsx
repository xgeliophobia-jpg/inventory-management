import { getPrisma } from "@/lib/prisma";
import { PageHeader } from "@/components/page-header";
import { ItemForm } from "../item-form";
import { createItem } from "../actions";

export default async function NewItemPage() {
  const prisma = await getPrisma();
  const categories = await prisma.category.findMany({
    orderBy: { name: "asc" },
  });
  return (
    <>
      <PageHeader title="New item" description="Add a raw material or finished good." />
      <ItemForm action={createItem} categories={categories} submitLabel="Create item" />
    </>
  );
}
