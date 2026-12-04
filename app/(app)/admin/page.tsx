import { redirect } from "next/navigation";
import { getPrisma } from "@/lib/prisma";
import { currentUser } from "@/lib/auth-helpers";
import { formatDate } from "@/lib/format";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/confirm-button";
import { UserForm } from "./user-form";
import { CategoryForm } from "./category-form";
import { RecipientForm } from "./recipient-form";
import { BrandingForm } from "./branding-form";
import {
  setUserRole,
  setUserActive,
  deleteCategory,
  removeRecipient,
} from "./actions";

export default async function AdminPage() {
  const me = await currentUser();
  if (!me) redirect("/login");
  if (me.role !== "ADMIN") redirect("/dashboard");

  const prisma = await getPrisma();
  const [users, categories, recipients, branding] = await Promise.all([
    prisma.user.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.category.findMany({
      orderBy: { name: "asc" },
      include: { _count: { select: { items: true } } },
    }),
    prisma.notificationRecipient.findMany({ orderBy: { email: "asc" } }),
    prisma.companyBranding.findUnique({ where: { id: "singleton" } }),
  ]);
  const hasLogo = !!branding?.logo;

  return (
    <>
      <PageHeader
        title="Admin"
        description="Manage team members, email notifications, and categories."
      />

      <div className="flex flex-col gap-6">
        {/* Users */}
        <Card>
          <CardHeader>
            <CardTitle>Team members</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            <UserForm />
            <Table>
              <THead>
                <TR>
                  <TH>Name</TH>
                  <TH>Email</TH>
                  <TH>Role</TH>
                  <TH>Added</TH>
                  <TH></TH>
                </TR>
              </THead>
              <TBody>
                {users.map((u) => {
                  const isMe = u.id === me.id;
                  return (
                    <TR key={u.id}>
                      <TD className="font-medium">
                        {u.name}
                        {!u.isActive && (
                          <Badge variant="secondary" className="ml-2">
                            Disabled
                          </Badge>
                        )}
                      </TD>
                      <TD className="text-muted-foreground">{u.email}</TD>
                      <TD>
                        <Badge
                          variant={u.role === "ADMIN" ? "default" : "secondary"}
                        >
                          {u.role}
                        </Badge>
                      </TD>
                      <TD className="text-muted-foreground">
                        {formatDate(u.createdAt)}
                      </TD>
                      <TD>
                        <div className="flex justify-end gap-1">
                          {!isMe && (
                            <form
                              action={setUserRole.bind(
                                null,
                                u.id,
                                u.role === "ADMIN" ? "STAFF" : "ADMIN",
                              )}
                            >
                              <Button variant="outline" size="sm" type="submit">
                                {u.role === "ADMIN" ? "Make staff" : "Make admin"}
                              </Button>
                            </form>
                          )}
                          {!isMe &&
                            (u.isActive ? (
                              <form action={setUserActive.bind(null, u.id, false)}>
                                <ConfirmButton
                                  variant="ghost"
                                  size="sm"
                                  message={`Disable ${u.name}?`}
                                >
                                  Disable
                                </ConfirmButton>
                              </form>
                            ) : (
                              <form action={setUserActive.bind(null, u.id, true)}>
                                <Button variant="ghost" size="sm" type="submit">
                                  Enable
                                </Button>
                              </form>
                            ))}
                        </div>
                      </TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          </CardContent>
        </Card>

        {/* Email notifications */}
        <Card>
          <CardHeader>
            <CardTitle>Email notifications</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            <p className="text-sm text-muted-foreground">
              These addresses are emailed when a sales order is created or
              completed. If the list is empty, notifications go to the admins.
            </p>
            <RecipientForm />
            {recipients.length > 0 && (
              <Table>
                <THead>
                  <TR>
                    <TH>Email</TH>
                    <TH></TH>
                  </TR>
                </THead>
                <TBody>
                  {recipients.map((r) => (
                    <TR key={r.id}>
                      <TD className="font-medium">{r.email}</TD>
                      <TD>
                        <div className="flex justify-end">
                          <form action={removeRecipient.bind(null, r.id)}>
                            <ConfirmButton
                              variant="ghost"
                              size="sm"
                              message={`Remove ${r.email} from notifications?`}
                            >
                              Remove
                            </ConfirmButton>
                          </form>
                        </div>
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* Branding */}
        <Card>
          <CardHeader>
            <CardTitle>Company logo</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            <p className="text-sm text-muted-foreground">
              Shown at the top of order emails. PNG, JPEG, SVG, WebP or GIF, up
              to 500&nbsp;KB.
            </p>
            <BrandingForm
              hasLogo={hasLogo}
              version={branding?.updatedAt?.getTime().toString()}
            />
          </CardContent>
        </Card>

        {/* Categories */}
        <Card>
          <CardHeader>
            <CardTitle>Categories</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            <CategoryForm />
            <Table>
              <THead>
                <TR>
                  <TH>Name</TH>
                  <TH className="text-right">Items</TH>
                  <TH></TH>
                </TR>
              </THead>
              <TBody>
                {categories.map((c) => (
                  <TR key={c.id}>
                    <TD className="font-medium">{c.name}</TD>
                    <TD className="text-right text-muted-foreground">
                      {c._count.items}
                    </TD>
                    <TD>
                      <div className="flex justify-end">
                        <form action={deleteCategory.bind(null, c.id)}>
                          <ConfirmButton
                            variant="ghost"
                            size="sm"
                            message={`Delete category "${c.name}"? Items keep their data but lose this category.`}
                          >
                            Delete
                          </ConfirmButton>
                        </form>
                      </div>
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
