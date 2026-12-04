import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmButton } from "@/components/confirm-button";
import { EmptyState } from "@/components/empty-state";

export type ContactRow = {
  id: string;
  name: string;
  contactName: string | null;
  email: string | null;
  phone: string | null;
  isActive: boolean;
};

export function ContactList({
  rows,
  baseHref,
  setActive,
  emptyLabel,
}: {
  rows: ContactRow[];
  baseHref: string;
  setActive: (id: string, isActive: boolean) => Promise<void>;
  emptyLabel: string;
}) {
  if (rows.length === 0) {
    return <EmptyState title={emptyLabel} />;
  }
  return (
    <Card>
      <Table>
        <THead>
          <TR>
            <TH>Name</TH>
            <TH>Contact</TH>
            <TH>Email</TH>
            <TH>Phone</TH>
            <TH></TH>
          </TR>
        </THead>
        <TBody>
          {rows.map((r) => (
            <TR key={r.id}>
              <TD className="font-medium">
                {r.name}
                {!r.isActive && (
                  <Badge variant="secondary" className="ml-2">
                    Archived
                  </Badge>
                )}
              </TD>
              <TD className="text-muted-foreground">{r.contactName ?? "—"}</TD>
              <TD className="text-muted-foreground">{r.email ?? "—"}</TD>
              <TD className="text-muted-foreground">{r.phone ?? "—"}</TD>
              <TD>
                <div className="flex justify-end gap-1">
                  <Link
                    href={`${baseHref}/${r.id}/edit`}
                    className={buttonVariants({ variant: "outline", size: "sm" })}
                  >
                    Edit
                  </Link>
                  {r.isActive ? (
                    <form action={setActive.bind(null, r.id, false)}>
                      <ConfirmButton
                        variant="ghost"
                        size="sm"
                        message={`Archive ${r.name}?`}
                      >
                        Archive
                      </ConfirmButton>
                    </form>
                  ) : (
                    <form action={setActive.bind(null, r.id, true)}>
                      <Button variant="ghost" size="sm" type="submit">
                        Restore
                      </Button>
                    </form>
                  )}
                </div>
              </TD>
            </TR>
          ))}
        </TBody>
      </Table>
    </Card>
  );
}
