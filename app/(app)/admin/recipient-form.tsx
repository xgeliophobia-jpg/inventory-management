"use client";

import { useActionState, useEffect, useRef } from "react";
import { addRecipient } from "./actions";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";

export function RecipientForm() {
  const [state, action] = useActionState(addRecipient, undefined);
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);

  return (
    <form
      ref={ref}
      action={action}
      className="flex flex-col gap-2 sm:flex-row sm:items-start"
    >
      <div className="flex-1">
        <Input
          name="email"
          type="email"
          placeholder="notify@example.com"
          required
        />
        {state?.error && (
          <p className="mt-1 text-sm text-destructive">{state.error}</p>
        )}
      </div>
      <SubmitButton>Add recipient</SubmitButton>
    </form>
  );
}
