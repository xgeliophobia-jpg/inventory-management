"use client";

import { useActionState, useEffect, useState } from "react";
import { Mail, X } from "lucide-react";
import type { ActionState } from "@/lib/form";
import { Button, buttonVariants } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { SubmitButton } from "@/components/ui/submit-button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

/**
 * A "Send email" button that opens a modal with an optional message box and
 * submits a (pre-bound) server action. Used for both orders and reports.
 */
export function SendEmailButton({
  action,
  title,
  hint,
  label = "Send email",
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  title: string;
  hint: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction] = useActionState(action, undefined);

  useEffect(() => {
    if (state?.ok && open) {
      const t = setTimeout(() => setOpen(false), 1500);
      return () => clearTimeout(t);
    }
  }, [state, open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={buttonVariants({ variant: "outline" })}
      >
        <Mail className="h-4 w-4" /> {label}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4 sm:items-center">
          <Card className="w-full max-w-md">
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>{title}</CardTitle>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-md p-1 text-muted-foreground hover:bg-accent"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </CardHeader>
            <CardContent>
              {state?.ok ? (
                <p className="py-4 text-sm text-success">
                  Email sent to the team ✓
                </p>
              ) : (
                <form action={formAction} className="flex flex-col gap-4">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="message">Message (optional)</Label>
                    <Textarea
                      id="message"
                      name="message"
                      rows={4}
                      placeholder="Add a note to include at the top of the email…"
                    />
                    <p className="text-xs text-muted-foreground">{hint}</p>
                  </div>
                  {state?.error && (
                    <p className="text-sm text-destructive">{state.error}</p>
                  )}
                  <div className="flex items-center gap-2">
                    <SubmitButton pendingText="Sending…">Send</SubmitButton>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setOpen(false)}
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </>
  );
}
