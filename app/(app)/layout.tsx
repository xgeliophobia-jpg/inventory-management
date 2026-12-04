import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth-helpers";
import { AppShell } from "@/components/app-shell/app-shell";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await currentUser();
  if (!user) redirect("/login");

  return (
    <AppShell
      user={{
        name: user.name,
        email: user.email,
        role: user.role,
        company: user.company,
      }}
    >
      {children}
    </AppShell>
  );
}
