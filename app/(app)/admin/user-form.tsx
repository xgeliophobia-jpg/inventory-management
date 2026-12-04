"use client";

import { useActionState, useEffect, useRef } from "react";
import { createUser } from "./actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { SubmitButton } from "@/components/ui/submit-button";

export function UserForm() {
  const [state, action] = useActionState(createUser, undefined);
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);

  return (
    <form
      ref={ref}
      action={action}
      className="grid grid-cols-1 gap-3 sm:grid-cols-2"
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="u-name">Name</Label>
        <Input id="u-name" name="name" required />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="u-email">Email</Label>
        <Input id="u-email" name="email" type="email" required />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="u-password">Password</Label>
        <Input id="u-password" name="password" type="password" required />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="u-role">Role</Label>
        <Select id="u-role" name="role" defaultValue="STAFF">
          <option value="STAFF">Staff</option>
          <option value="ADMIN">Admin</option>
        </Select>
      </div>
      {state?.error && (
        <p className="text-sm text-destructive sm:col-span-2">{state.error}</p>
      )}
      <div className="sm:col-span-2">
        <SubmitButton>Add user</SubmitButton>
      </div>
    </form>
  );
}
