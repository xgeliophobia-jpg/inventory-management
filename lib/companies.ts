// Company registry for the multi-company ("editions") feature.
//
// Each company is a SEPARATE database on the same embedded Postgres server.
// The registry is a small JSON file at the project root (companies.json); the
// first entry is the original database ("Main"). This module is server-only
// (it reads the filesystem) — never import it into a client component.

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";

export type Company = { slug: string; name: string; dbName: string };

const FILE = path.join(process.cwd(), "companies.json");

function defaultCompanies(): Company[] {
  return [
    { slug: "main", name: "Main", dbName: process.env.EMBEDDED_PG_DATABASE || "inventory" },
  ];
}

/** All registered companies (falls back to just "Main" if the file is absent). */
export function listCompanies(): Company[] {
  try {
    if (!existsSync(FILE)) return defaultCompanies();
    const parsed = JSON.parse(readFileSync(FILE, "utf8"));
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.filter(
        (c) => c && typeof c.slug === "string" && typeof c.dbName === "string",
      );
    }
    return defaultCompanies();
  } catch {
    return defaultCompanies();
  }
}

export function getCompany(slug?: string | null): Company | undefined {
  if (!slug) return undefined;
  return listCompanies().find((c) => c.slug === slug);
}

export function defaultCompany(): Company {
  return listCompanies()[0] ?? defaultCompanies()[0];
}

export function slugify(name: string): string {
  const s = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return s || "company";
}

/**
 * Build a Postgres connection URL for a database on the configured server.
 *
 * Locally this targets the embedded Postgres (no SSL). For a managed/cloud
 * Postgres (Neon, Supabase, Vercel Postgres) set `EMBEDDED_PG_SSLMODE=require`
 * and, if the provider needs extra connection params, `EMBEDDED_PG_PARAMS`
 * (e.g. "connection_limit=5"). Credentials are URL-encoded so cloud passwords
 * with special characters work.
 */
export function dbUrlForName(dbName: string): string {
  const user = encodeURIComponent(process.env.EMBEDDED_PG_USER || "postgres");
  const password = encodeURIComponent(process.env.EMBEDDED_PG_PASSWORD || "postgres");
  const port = process.env.EMBEDDED_PG_PORT || "5433";
  const host = process.env.EMBEDDED_PG_HOST || "localhost";

  const params = new URLSearchParams({ schema: "public" });
  const sslmode = process.env.EMBEDDED_PG_SSLMODE; // e.g. "require" on cloud Postgres
  if (sslmode) params.set("sslmode", sslmode);

  let url = `postgresql://${user}:${password}@${host}:${port}/${dbName}?${params.toString()}`;
  const extra = process.env.EMBEDDED_PG_PARAMS; // e.g. "connection_limit=5"
  if (extra) url += `&${extra}`;
  return url;
}

/** Work out a new company's slug/dbName without writing anything. */
export function computeCompany(name: string): Company {
  const companies = listCompanies();
  const base = slugify(name);
  let slug = base;
  let i = 2;
  while (companies.some((c) => c.slug === slug)) slug = `${base}-${i++}`;
  const dbName = `inventory_${slug.replace(/-/g, "_")}`;
  return { slug, name: name.trim(), dbName };
}

/** Append a company to the registry file. */
export function saveCompany(company: Company): void {
  const companies = listCompanies();
  if (companies.some((c) => c.slug === company.slug)) return;
  writeFileSync(
    FILE,
    JSON.stringify([...companies, company], null, 2) + "\n",
    "utf8",
  );
}

/** Register a new company (compute + save). Returns it. */
export function addCompany(name: string): Company {
  const company = computeCompany(name);
  saveCompany(company);
  return company;
}
