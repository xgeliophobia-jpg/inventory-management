import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Preview",
};

// Minimal, chrome-free layout for export/screenshot preview pages. Always light
// so the sheet looks clean regardless of the app theme.
export default function PrintLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div
      style={{ colorScheme: "light" }}
      className="min-h-screen bg-neutral-100 py-8 text-neutral-900"
    >
      <div className="mx-auto w-full max-w-3xl rounded-lg bg-white p-8 shadow-sm print:max-w-none print:p-0 print:shadow-none">
        {children}
      </div>
    </div>
  );
}
