"use client";

import { useActionState } from "react";
import { Boxes } from "lucide-react";
import { authenticate } from "./actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { SubmitButton } from "@/components/ui/submit-button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function LoginForm({
  companies,
}: {
  companies: { slug: string; name: string }[];
}) {
  const [errorMessage, formAction] = useActionState(authenticate, undefined);
  const single = companies.length === 1;

  return (
    <Card className="w-full max-w-sm">
      <CardHeader className="items-center text-center">
        <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <Boxes className="h-6 w-6" />
        </div>
        <CardTitle className="text-lg">Inventory Management</CardTitle>
        <CardDescription>Sign in to continue</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="flex flex-col gap-4">
          {single ? (
            <input type="hidden" name="company" value={companies[0].slug} />
          ) : (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="company">Company</Label>
              <Select id="company" name="company" defaultValue={companies[0]?.slug}>
                {companies.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              placeholder="admin@demo.test"
              required
              autoComplete="email"
              autoFocus
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              name="password"
              type="password"
              placeholder="••••••••"
              required
              autoComplete="current-password"
            />
          </div>

          {errorMessage && (
            <p className="text-sm text-destructive">{errorMessage}</p>
          )}

          <SubmitButton pendingText="Signing in…" className="mt-1 w-full">
            Sign in
          </SubmitButton>
        </form>

      </CardContent>
    </Card>
  );
}
