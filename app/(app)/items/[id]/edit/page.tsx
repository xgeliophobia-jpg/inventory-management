import { notFound } from "next/navigation";
import { getPrisma } from "@/lib/prisma";
import { PageHeader } from "@/components/page-header";
import { ItemForm } from "../../item-form";
import { updateItem } from "../../actions";

export default async function EditItemPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const prisma = await getPrisma();
  const [item, categories] = await Promise.all([
    prisma.item.findUnique({ where: { id } }),
    prisma.category.findMany({ orderBy: { name: "asc" } }),
  ]);
  if (!item) notFound();

  const action = updateItem.bind(null, id);

  return (
    <>
      <PageHeader title={`Edit ${item.name}`} description={item.sku} />
      <ItemForm
        action={action}
        categories={categories}
        submitLabel="Save changes"
        item={{
          sku: item.sku,
          name: item.name,
          type: item.type,
          unitOfMeasure: item.unitOfMeasure,
          categoryId: item.categoryId,
          description: item.description,
        }}
      />
    </>
  );
}
