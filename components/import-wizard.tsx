"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import {
  Download,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  Upload,
} from "lucide-react";
import type { ImportPreview, ImportResult } from "@/lib/import";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

export function ImportWizard({
  description,
  templateHref,
  backHref,
  parseAction,
  commitAction,
}: {
  description: string;
  templateHref: string;
  backHref: string;
  parseAction: (formData: FormData) => Promise<ImportPreview>;
  commitAction: (data: unknown[]) => Promise<ImportResult>;
}) {
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  function doPreview(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResult(null);
    const file = fileRef.current?.files?.[0];
    if (!file) {
      setError("Choose a file first.");
      return;
    }
    const fd = new FormData();
    fd.append("file", file);
    start(async () => {
      const p = await parseAction(fd);
      setPreview(p);
    });
  }

  function doImport() {
    if (!preview) return;
    const data = preview.rows.filter((r) => r.ok).map((r) => r.data);
    start(async () => {
      const res = await commitAction(data);
      setResult(res);
      setPreview(null);
    });
  }

  function reset() {
    setPreview(null);
    setResult(null);
    setError(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  // Step 3 — done
  if (result) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
          {result.error ? (
            <>
              <AlertCircle className="h-10 w-10 text-destructive" />
              <p className="font-medium">Import failed</p>
              <p className="text-sm text-muted-foreground">{result.error}</p>
            </>
          ) : (
            <>
              <CheckCircle2 className="h-10 w-10 text-success" />
              <p className="font-medium">
                Imported {result.imported} row{result.imported === 1 ? "" : "s"}
                {result.skipped > 0 && `, skipped ${result.skipped}`}
              </p>
            </>
          )}
          <div className="mt-2 flex gap-2">
            <Button variant="outline" onClick={reset}>
              Import another file
            </Button>
            <Link href={backHref} className={buttonVariants()}>
              Done
            </Link>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Step 2 — preview
  if (preview) {
    return (
      <div className="flex flex-col gap-4">
        {preview.fileError ? (
          <Card>
            <CardContent className="flex flex-col items-center gap-3 py-8 text-center">
              <AlertCircle className="h-8 w-8 text-destructive" />
              <p className="text-sm text-muted-foreground">
                {preview.fileError}
              </p>
              <Button variant="outline" onClick={reset}>
                Back
              </Button>
            </CardContent>
          </Card>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <Badge variant="success">{preview.validCount} valid</Badge>
              {preview.invalidCount > 0 && (
                <Badge variant="destructive">
                  {preview.invalidCount} with errors
                </Badge>
              )}
              <div className="ml-auto flex gap-2">
                <Button variant="outline" onClick={reset} disabled={pending}>
                  Cancel
                </Button>
                <Button
                  onClick={doImport}
                  disabled={pending || preview.validCount === 0}
                >
                  {pending
                    ? "Importing…"
                    : `Import ${preview.validCount} row${preview.validCount === 1 ? "" : "s"}`}
                </Button>
              </div>
            </div>

            <Card>
              <Table>
                <THead>
                  <TR>
                    <TH>Row</TH>
                    <TH>Status</TH>
                    {preview.columns.map((c) => (
                      <TH key={c}>{c}</TH>
                    ))}
                  </TR>
                </THead>
                <TBody>
                  {preview.rows.slice(0, 200).map((r) => (
                    <TR key={r.line}>
                      <TD className="text-xs text-muted-foreground">{r.line}</TD>
                      <TD>
                        {r.ok ? (
                          <Badge variant="success">OK</Badge>
                        ) : (
                          <Badge variant="destructive" title={r.error}>
                            {r.error}
                          </Badge>
                        )}
                      </TD>
                      {r.cells.map((cell, i) => (
                        <TD key={i} className="whitespace-nowrap">
                          {cell || <span className="text-muted-foreground">—</span>}
                        </TD>
                      ))}
                    </TR>
                  ))}
                </TBody>
              </Table>
            </Card>
            {preview.rows.length > 200 && (
              <p className="text-xs text-muted-foreground">
                Showing the first 200 of {preview.rows.length} rows. All valid
                rows will be imported.
              </p>
            )}
          </>
        )}
      </div>
    );
  }

  // Step 1 — upload
  return (
    <Card>
      <CardHeader>
        <CardTitle>Upload a file</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">{description}</p>
        <a href={templateHref} className={buttonVariants({ variant: "outline" })}>
          <Download className="h-4 w-4" /> Download template (.xlsx)
        </a>
        <form onSubmit={doPreview} className="flex flex-col gap-3">
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,.csv"
            className="block w-full text-sm file:mr-3 file:rounded-md file:border file:border-input file:bg-card file:px-3 file:py-1.5 file:text-sm file:font-medium hover:file:bg-accent"
          />
          {error && <p className="text-sm text-destructive">{error}</p>}
          <div className="flex items-center gap-2">
            <Button type="submit" disabled={pending}>
              <Upload className="h-4 w-4" />
              {pending ? "Reading…" : "Preview"}
            </Button>
            <Link
              href={backHref}
              className={buttonVariants({ variant: "ghost" })}
            >
              <ArrowLeft className="h-4 w-4" /> Back
            </Link>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
