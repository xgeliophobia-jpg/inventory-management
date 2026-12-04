// Shared import engine: parse an uploaded Excel/CSV file into rows, validate
// each row, and build a preview. Used by every entity's import screen.

import ExcelJS from "exceljs";

export type PreviewRow = {
  line: number; // 1-based spreadsheet row (data starts at line 2)
  cells: string[]; // raw values in column order, for display
  ok: boolean;
  error?: string;
  data?: unknown; // parsed payload (ok rows only), sent to the commit action
};

export type ImportPreview = {
  columns: string[];
  rows: PreviewRow[];
  validCount: number;
  invalidCount: number;
  fileError?: string;
};

export type ImportResult = { imported: number; skipped: number; error?: string };

type Matrix = string[][];

function matrixToRows(matrix: Matrix): {
  headers: string[];
  rows: Record<string, string>[];
} {
  if (matrix.length === 0) return { headers: [], rows: [] };
  const headers = matrix[0].map((h) => (h ?? "").toString().trim());
  const rows = matrix
    .slice(1)
    .filter((r) => r.some((c) => (c ?? "").toString().trim() !== ""))
    .map((r) => {
      const obj: Record<string, string> = {};
      headers.forEach((h, i) => {
        obj[h] = (r[i] ?? "").toString().trim();
      });
      return obj;
    });
  return { headers, rows };
}

function csvToMatrix(text: string): Matrix {
  const clean = text.replace(/^﻿/, "");
  const rows: Matrix = [];
  let cur: string[] = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i];
    if (inQuotes) {
      if (c === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ",") {
      cur.push(field);
      field = "";
    } else if (c === "\r") {
      // ignore
    } else if (c === "\n") {
      cur.push(field);
      rows.push(cur);
      cur = [];
      field = "";
    } else {
      field += c;
    }
  }
  if (field !== "" || cur.length) {
    cur.push(field);
    rows.push(cur);
  }
  return rows;
}

export async function readRows(
  file: File,
): Promise<{ headers: string[]; rows: Record<string, string>[] }> {
  const buf = Buffer.from(await file.arrayBuffer());
  if (file.name.toLowerCase().endsWith(".csv")) {
    return matrixToRows(csvToMatrix(buf.toString("utf8")));
  }
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf as unknown as Parameters<typeof wb.xlsx.load>[0]);
  const ws = wb.worksheets[0];
  if (!ws) return { headers: [], rows: [] };
  const matrix: Matrix = [];
  ws.eachRow({ includeEmpty: false }, (row) => {
    const cells: string[] = [];
    row.eachCell({ includeEmpty: true }, (cell, col) => {
      cells[col - 1] = (cell.text ?? "").toString().trim();
    });
    matrix.push(cells);
  });
  return matrixToRows(matrix);
}

/** Validate every row against `validate` and assemble a preview. */
export function buildPreview(
  columns: string[],
  fileHeaders: string[],
  rows: Record<string, string>[],
  validate: (raw: Record<string, string>) => { data: unknown } | { error: string },
): ImportPreview {
  // Require the key columns to be present (first column is the identifier).
  const missing = columns.filter((c) => !fileHeaders.includes(c));
  if (missing.length === columns.length) {
    return {
      columns,
      rows: [],
      validCount: 0,
      invalidCount: 0,
      fileError: `The file headers don't match. Expected columns: ${columns.join(", ")}.`,
    };
  }

  const previewRows: PreviewRow[] = rows.map((raw, i) => {
    const cells = columns.map((c) => raw[c] ?? "");
    const res = validate(raw);
    if ("error" in res) {
      return { line: i + 2, cells, ok: false, error: res.error };
    }
    return { line: i + 2, cells, ok: true, data: res.data };
  });

  return {
    columns,
    rows: previewRows,
    validCount: previewRows.filter((r) => r.ok).length,
    invalidCount: previewRows.filter((r) => !r.ok).length,
  };
}

/** Build an .xlsx template buffer with a header row and an example row. */
export async function buildTemplateXlsx(
  headers: string[],
  example: (string | number)[],
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Template");
  ws.addRow(headers);
  ws.getRow(1).font = { bold: true };
  ws.addRow(example);
  ws.columns.forEach((c) => {
    c.width = 18;
  });
  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}
