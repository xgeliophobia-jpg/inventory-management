# Inventory Management

An **inventory-only** system for a manufacturing business: raw materials + finished goods
tracked as **quantities** (no money — costs, prices and revenue live in separate accounting
software). One global stock pool per item, grouped by category, with a manual stock journal,
production, and a reserve-then-sell order flow. Small-team logins with admin/staff roles.

**Stack:** Next.js 15 (App Router, TypeScript) · Prisma + PostgreSQL · Auth.js · Tailwind v4.
Runs 100% locally with no Docker and no system Postgres install.

## Features

- **Items** — raw materials & finished goods, organized under collapsible **categories** (click a category to see its items); archive/restore keeps discontinued items without losing their history.
- **Stock** — **On-hand · Committed · Available** per item, grouped by category, plus a full movement audit log.
- **Manual stock journal** — adjust any item (add/remove or set-to) with a reason code (damage, loss, theft, found, write-off, recount, other) and note.
- **Production** — record finished goods produced (single entry or daily import); adds stock.
- **Sales Orders** — what a customer has ordered. An order **reserves** stock (Committed) but does not move on-hand, so you always see **Available = On-hand − Committed** and avoid overselling. Over-available quantities warn but are allowed.
- **Sales** — the finalized transaction: what actually left stock. Deducts on-hand and fulfils its sales order (fully or partially). Can also be a standalone/walk-in sale. Voiding a sale restores stock and rolls back fulfilment.
- **Excel/CSV import** — on Items, Customers, Stock levels, Sales orders, and Production. Download a template, upload, preview with per-row validation, then confirm.
- **Searchable dropdowns** — every item/customer picker is type-to-filter.
- **Email notifications** — chosen recipients (managed in Admin, per company) are emailed when a sales order is **created** and when it's **completed**. SMTP via nodemailer; set `SMTP_*` in `.env` to send, or leave unset for **preview mode** (emails logged to the console). With no recipients set, emails go to the admins.
- **Admin** — team members (Admin/Staff), email-notification recipients, and categories.
- **Parked for later** — Dashboard, Alerts, Reports and Non-moving are shown in the nav but disabled until we decide what they should do.

Every stock change flows through one transactional service (`lib/stock.ts`), so the ledger
and on-hand balances can never drift. Covered by unit tests (`npm test`).

## Prerequisites

- Node.js 20.6+ (tested on v24)
- Nothing else — PostgreSQL runs via the `embedded-postgres` package.

## Running it (local)

Open **two terminals** in this folder.

**Terminal 1 — the database** (leave it running):

```bash
npm run db:start
```

**Terminal 2 — first-time setup, then the app:**

```bash
npm run setup   # generates client, runs migrations, loads demo data (first time only)
npm run dev     # starts the app at http://localhost:3000
```

On later runs you only need `npm run db:start` (terminal 1) and `npm run dev` (terminal 2).

### Demo logins

| Role  | Email             | Password   |
| ----- | ----------------- | ---------- |
| Admin | admin@demo.test   | admin123   |
| Staff | staff@demo.test   | staff123   |

## Useful scripts

| Script              | What it does                                              |
| ------------------- | -------------------------------------------------------- |
| `npm run db:start`  | Start the local embedded PostgreSQL server (port 5433)   |
| `npm run db:migrate`| Create/apply a migration after editing the schema        |
| `npm run db:seed`   | Reload demo data (wipes existing data first)             |
| `npm run db:reset`  | Drop, re-migrate, and re-seed the database               |
| `npm run setup`     | generate + migrate + seed in one go                      |
| `npm run company:add "Name"` | Create a new company (separate database) + admin |
| `npm run dev`       | Start the Next.js dev server                             |
| `npm run build`     | Production build (type-check gate)                       |
| `npm test`          | Run unit tests                                           |

## Companies (editions)

Each **company** is a **completely separate database** on the same local Postgres server —
isolated data and isolated logins (treat them as different businesses). The original database is
registered as **"Main"**. Companies are listed in `companies.json` at the project root.

- **Add a company:** `npm run company:add "Acme Textiles"` (optionally
  `"Acme Textiles" admin@acme.test somePassword`). It creates the database, runs all migrations,
  seeds one admin, and registers it. Restart the app afterwards (`npm run db:start` recreates any
  missing company databases on boot).
- **Use it:** pick the company on the **login** screen. The active company shows in the sidebar;
  **Switch company** signs you out so you can choose another. Each company has its own users.

## Project layout

```
prisma/schema.prisma   data model (single source of truth)
prisma/seed.ts         demo data
scripts/db-start.mjs   embedded Postgres launcher
lib/stock.ts           stock service — the one place stock ever changes
lib/prisma.ts          Prisma clients + getPrisma() (per-company routing)
lib/companies.ts       company registry (companies.json)
scripts/company-add.ts create a new company (separate database)
auth.ts, auth.config.ts, middleware.ts   authentication (Auth.js, admin/staff roles, company)
lib/queries.ts         shared read queries (on-hand / committed / available)
components/            UI primitives and shared components
app/(app)/             the application pages (items, stock, orders, admin)
tests/                 unit tests for the stock service
```

## Deploy to Vercel (recommended)

The simplest way to put this online: **Vercel** runs the Next.js app (with automatic HTTPS and
no server to manage), and a **managed Postgres** holds the data. This suits **personal, single-user
use** — the current setup. (Note: Vercel's free *Hobby* plan is for non-commercial use; move to
the **Pro** plan if a team starts relying on it.)

> **About "companies":** this app's multi-company feature just lets you keep **separate databases**
> for cleaner data — it's still one business. The main company works on Vercel with zero fuss;
> adding more "editions" later takes an extra manual step (see the end of this section).

### 1. Create a managed Postgres (Neon)

Use **[Neon](https://neon.tech)** (free tier is fine). In the Neon console:

- Create a project, then create a **database named `inventory`** (matches this app's main company).
- Open **Connection Details** and copy the **direct** connection string (the one **without**
  `-pooler` in the host). It looks like:
  `postgresql://USER:PASSWORD@ep-xxxx.region.aws.neon.tech/inventory?sslmode=require`

> Use the **direct** string, not the pooled one — this app uses interactive database transactions,
> which don't work through Neon's connection pooler. For single-user use the direct connection is
> perfect. (Supabase or Vercel Postgres work too; the same rule applies.)

### 2. Push the project to GitHub

Create a **private** repo and push this project to it.

### 3. Import into Vercel

Go to **vercel.com/new**, import the repo. Vercel auto-detects Next.js — leave the build settings
alone (the project's `vercel-build` script runs database migrations before building).

### 4. Set Environment Variables (in Vercel → Settings → Environment Variables)

From the Neon connection string above, the host/user/password/port are all the same — only split
them out:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | the full **direct** Neon URL, ending `/inventory?sslmode=require` |
| `EMBEDDED_PG_HOST` | the Neon host, e.g. `ep-xxxx.region.aws.neon.tech` |
| `EMBEDDED_PG_PORT` | `5432` |
| `EMBEDDED_PG_USER` | the Neon user |
| `EMBEDDED_PG_PASSWORD` | the Neon password |
| `EMBEDDED_PG_DATABASE` | `inventory` |
| `EMBEDDED_PG_SSLMODE` | `require` |
| `AUTH_SECRET` | run `openssl rand -base64 32` and paste the result |
| `AUTH_URL` | `https://<your-project>.vercel.app` (set after the first deploy gives you the URL) |
| `AUTH_TRUST_HOST` | `true` |
| `SMTP_HOST` | `smtp.gmail.com` |
| `SMTP_PORT` | `587` |
| `SMTP_SECURE` | `false` |
| `SMTP_USER` / `SMTP_FROM` | your sending Gmail address |
| `SMTP_PASS` | your Gmail app password |

Add them to **Production** (and Preview, if you use preview deploys).

### 5. Deploy

Trigger the deploy. The build runs `prisma migrate deploy`, which creates the schema in the empty
`inventory` database. When it finishes, open the `.vercel.app` URL — you'll get the login page.
(If you hadn't set `AUTH_URL` yet, set it to the real URL now and redeploy.)

### 6. Get your data + login in

The fresh database has the schema but **no users yet**, so you can't log in until you load data.
Bring over your existing items, orders, users and logo from your local machine:

```powershell
# On your LOCAL machine, with the embedded DB running (npm run db:start), dump it:
pg_dump "postgresql://postgres:postgres@localhost:5433/inventory" -Fc -f inventory.dump

# Restore it into Neon (paste your Neon DIRECT url, ending /inventory):
pg_restore --clean --if-exists -d "postgresql://USER:PASSWORD@ep-xxxx.region.aws.neon.tech/inventory?sslmode=require" inventory.dump
```

Now log in with your existing admin account. (`pg_dump`/`pg_restore` must be v18 to match the
embedded Postgres — tell me if you don't have them and I'll help another way.)

> **Prefer a clean slate instead?** Run `DATABASE_URL="<neon-direct-url>" npm run db:seed` locally
> to load demo data (login `admin@demo.test` / `admin123`), then change that password in Admin.

### Adding another "edition" (separate database) later

Because Vercel's filesystem is read-only, you can't run `npm run company:add` on the server. Do it
**locally, pointed at Neon**, then redeploy:

1. In the Neon console, create another database (e.g. `inventory_warehouse`).
2. Locally, with your Neon creds in `.env`, run `npm run company:add "Warehouse"` — it migrates the
   new DB and adds it to `companies.json`.
3. Commit `companies.json` and push — Vercel redeploys and the new edition appears on the login
   picker.

---

## Alternative: deploy to your own VPS

Prefer to self-host (e.g. for a team, or to avoid the Hobby-plan limit)? Run it on one Linux server
with Docker. The stack is three containers: **Postgres** (real, not the embedded one), the **app**,
and **Caddy** (the web front door). You run the steps below on the server; I can help troubleshoot.

> **Starting point:** IP-only HTTP (reachable at `http://<SERVER_IP>`), no domain yet. This is
> fine to get the team working today, but logins travel **unencrypted** over the internet.
> Upgrade to a domain + HTTPS as soon as you can — it's a one-line change (see the end).

### 1. Get a server

Any small VPS works — e.g. **Hetzner** (cheapest), **DigitalOcean**, or **Vultr**. Pick:

- **Ubuntu 24.04**, the smallest shared-CPU plan (1–2 vCPU, 2 GB RAM is plenty).
- Note the server's **public IP address** (shown in the provider's dashboard after it boots).

SSH in as root (the provider emails/shows you how): `ssh root@<SERVER_IP>`.

### 2. Install Docker

```bash
curl -fsSL https://get.docker.com | sh
```

### 3. Put the app on the server

Copy this project to the server (easiest: push it to a private GitHub repo and `git clone`
it; or use `scp` to copy the folder). Then `cd` into the project folder.

### 4. Configure secrets

```bash
cp .env.production.example .env.production
nano .env.production     # fill in every CHANGE_ME value
```

You must set:

- **`EMBEDDED_PG_PASSWORD`** — a strong database password (and paste the same password into
  the `DATABASE_URL` line).
- **`AUTH_SECRET`** — run `openssl rand -base64 32` and paste the result.
- **`AUTH_URL`** — `http://<SERVER_IP>` (your server's public IP).
- **`SMTP_*`** — the same email values you use locally, so order emails still send.

`.env.production` holds real secrets and is **gitignored** — never commit it.

### 5. Start everything

```bash
docker compose --env-file .env.production up -d --build
```

The first run builds the image, creates the database, applies all migrations for every company
in `companies.json`, and starts the app behind Caddy on port 80. Open `http://<SERVER_IP>` and
log in.

Handy commands:

```bash
docker compose --env-file .env.production logs -f app   # watch app logs
docker compose --env-file .env.production restart app    # restart after a change
docker compose --env-file .env.production down           # stop everything
```

### 6. Move your existing data over (optional)

A fresh server starts **empty** (the bootstrap only creates blank databases). To carry over
your current 90 items, orders, users and uploaded logo from the local machine:

```bash
# On your LOCAL machine (with the embedded DB running on :5433), dump it:
pg_dump "postgresql://postgres:postgres@localhost:5433/inventory" -Fc -f inventory.dump

# Copy the dump to the server:
scp inventory.dump root@<SERVER_IP>:/root/

# On the SERVER, restore it into the running db container:
docker compose --env-file .env.production cp inventory.dump db:/tmp/inventory.dump
docker compose --env-file .env.production exec db \
  pg_restore -U postgres -d inventory --clean --if-exists /tmp/inventory.dump
```

> `pg_dump`/`pg_restore` must be version 18+ to match the embedded Postgres. If you don't have
> them locally, tell me and I'll help you run the dump another way.

Create further companies on the server with:

```bash
docker compose --env-file .env.production exec app npm run company:add "Second Company"
```

### 7. Later: add a domain + HTTPS (strongly recommended)

Once you have a domain name:

1. Point an **A record** for it at your server's IP.
2. Edit the **`Caddyfile`**: replace `:80 {` with `your-domain.com {` (keep the
   `reverse_proxy app:3000` line).
3. Edit **`.env.production`**: change `AUTH_URL` to `https://your-domain.com`.
4. `docker compose --env-file .env.production up -d` — Caddy fetches a free HTTPS certificate
   automatically and renews it.

### Security notes

- Postgres is **not** published to the internet — only the app (on the internal Docker network)
  can reach it.
- Keep `AUTH_SECRET` and the database password long and random.
- IP-only HTTP is temporary; move to HTTPS (step 7) before relying on it for real use.
- `.env.production` and `companies.json` contain real config — keep them off public repos.
