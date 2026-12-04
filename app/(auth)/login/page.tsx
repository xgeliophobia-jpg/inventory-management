import { listCompanies } from "@/lib/companies";
import { LoginForm } from "./login-form";

export default function LoginPage() {
  const companies = listCompanies().map((c) => ({ slug: c.slug, name: c.name }));

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4">
      <LoginForm companies={companies} />
    </main>
  );
}
