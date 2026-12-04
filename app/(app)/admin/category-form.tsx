"use client";

import { useActionState, useEffect, useRef } from "react";
import { createCategory } from "./actions";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";

export function CategoryForm() {
  const [state, action] = useActionState(createCategory, undefined);
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);

  return (
    <form ref={ref} action={action} className="flex flex-col gap-2">
      <div className="flex gap-2">
        <Input name="name" placeholder="Category name" required />
        <SubmitButton>Add</SubmitButton>
      </div>
      {state?.error && <p className="text-sm text-destructive">{state.error}</p>}
    </form>
  );
}
