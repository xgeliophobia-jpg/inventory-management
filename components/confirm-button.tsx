"use client";

import { Button, type ButtonProps } from "@/components/ui/button";

/** A submit button that asks for confirmation before submitting its form. */
export function ConfirmButton({
  message,
  children,
  ...props
}: ButtonProps & { message: string }) {
  return (
    <Button
      type="submit"
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
      {...props}
    >
      {children}
    </Button>
  );
}
