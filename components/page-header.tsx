import * as React from "react";
import { BackButton } from "@/components/back-button";

export function PageHeader({
  title,
  description,
  children,
  showBack = true,
}: {
  title: string;
  description?: string;
  children?: React.ReactNode;
  /** Show the "Back" control above the title (default true). */
  showBack?: boolean;
}) {
  return (
    <div className="mb-6">
      {showBack && <BackButton />}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
          {description && (
            <p className="mt-1 text-sm text-muted-foreground">{description}</p>
          )}
        </div>
        {children && <div className="flex items-center gap-2">{children}</div>}
      </div>
    </div>
  );
}
