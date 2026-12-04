"use client";

import { useActionState, useEffect, useRef } from "react";
import { uploadLogo, removeLogo } from "./actions";
import { SubmitButton } from "@/components/ui/submit-button";
import { ConfirmButton } from "@/components/confirm-button";

export function BrandingForm({
  hasLogo,
  version,
}: {
  hasLogo: boolean;
  version?: string;
}) {
  const [state, action] = useActionState(uploadLogo, undefined);
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);

  return (
    <div className="flex flex-col gap-4">
      {hasLogo && (
        <div className="flex items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/api/branding/logo?v=${encodeURIComponent(version ?? "")}`}
            alt="Company logo"
            className="max-h-16 max-w-56 rounded border border-border bg-card p-2"
          />
          <form action={removeLogo}>
            <ConfirmButton
              variant="ghost"
              size="sm"
              message="Remove the company logo?"
            >
              Remove
            </ConfirmButton>
          </form>
        </div>
      )}

      <form
        ref={ref}
        action={action}
        className="flex flex-col gap-2 sm:flex-row sm:items-start"
      >
        <div className="flex-1">
          <input
            name="logo"
            type="file"
            accept="image/png,image/jpeg,image/svg+xml,image/webp,image/gif"
            required
            className="block w-full text-sm text-muted-foreground file:mr-3 file:rounded-md file:border file:border-input file:bg-card file:px-3 file:py-1.5 file:text-sm file:font-medium hover:file:bg-accent"
          />
          {state?.error && (
            <p className="mt-1 text-sm text-destructive">{state.error}</p>
          )}
        </div>
        <SubmitButton pendingText="Uploading…">
          {hasLogo ? "Replace logo" : "Upload logo"}
        </SubmitButton>
      </form>
    </div>
  );
}
