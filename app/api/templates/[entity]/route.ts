import { currentUser } from "@/lib/auth-helpers";
import { buildTemplateXlsx } from "@/lib/import";
import {
  IMPORT_COLUMNS,
  IMPORT_EXAMPLES,
  type ImportEntity,
} from "@/lib/import-configs";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ entity: string }> },
) {
  const user = await currentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const { entity } = await params;
  const cols = IMPORT_COLUMNS[entity as ImportEntity];
  if (!cols) return new Response("Unknown template", { status: 404 });

  const buf = await buildTemplateXlsx(cols, IMPORT_EXAMPLES[entity as ImportEntity]);
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${entity}-template.xlsx"`,
    },
  });
}
