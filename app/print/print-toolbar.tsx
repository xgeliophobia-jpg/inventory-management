"use client";

import { Printer } from "lucide-react";

/** Small on-screen toolbar (hidden when printing) for the export preview pages. */
export function PrintToolbar() {
  return (
    <div className="mb-6 flex items-center justify-between gap-3 print:hidden">
      <p className="text-xs text-neutral-500">
        Screenshot this page, or print it to PDF.
      </p>
      <button
        type="button"
        onClick={() => window.print()}
        className="inline-flex items-center gap-2 rounded-md bg-neutral-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-neutral-700"
      >
        <Printer className="h-4 w-4" /> Print / Save as PDF
      </button>
    </div>
  );
}
