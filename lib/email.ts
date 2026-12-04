// Email notifications (SMTP via nodemailer).
//
// Configure SMTP in .env (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM,
// SMTP_SECURE). If SMTP_HOST is not set, the app runs in PREVIEW mode: emails
// are logged to the server console instead of sent, so you can see them before
// plugging in a real mail service.
//
// Recipients are the active Admins/Managers of the current company (internal
// team notifications). All senders swallow errors — a failed email never blocks
// or rolls back the order it was triggered by. Built to be reused by future
// weekly/monthly report emails.

import nodemailer from "nodemailer";
import { getPrisma } from "@/lib/prisma";
import { getCompany } from "@/lib/companies";
import { toNumber, formatQty } from "@/lib/format";
import { buildReportExport, toCsv, type ReportParams } from "@/lib/reports";

type Attachment = {
  filename: string;
  content: Buffer;
  cid?: string;
  contentType?: string;
};
type Mail = {
  to: string[];
  subject: string;
  text: string;
  html: string;
  attachments?: Attachment[];
};

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function buildTransport() {
  const host = process.env.SMTP_HOST;
  if (!host) return null; // preview mode
  return nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === "true",
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
      : undefined,
  });
}

/** Send (or, in preview mode, log) one email. Never throws. */
export async function sendMail(mail: Mail, fromName = "Inventory"): Promise<void> {
  if (mail.to.length === 0) return;
  const from =
    process.env.SMTP_FROM || process.env.SMTP_USER || "inventory@localhost";
  const fromHeader = `"${fromName}" <${from}>`;
  try {
    const transport = buildTransport();
    if (!transport) {
      console.log("\n──── EMAIL (preview — set SMTP_HOST in .env to send) ────");
      console.log("From:   ", fromHeader);
      console.log("To:     ", mail.to.join(", "));
      console.log("Subject:", mail.subject);
      console.log(mail.text);
      console.log("─────────────────────────────────────────────────────────\n");
      return;
    }
    await transport.sendMail({
      from: fromHeader,
      to: mail.to,
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
      attachments: mail.attachments,
    });
  } catch (e) {
    console.error("sendMail failed:", e);
  }
}

async function activeCompanyName(): Promise<string> {
  try {
    const { cookies } = await import("next/headers");
    const slug = (await cookies()).get("company")?.value;
    return getCompany(slug)?.name ?? "Inventory";
  } catch {
    return "Inventory";
  }
}

/**
 * Who receives notification emails for the current company: the configured
 * recipient list (managed in Admin). If none are configured, falls back to the
 * active admins so notifications never silently stop.
 */
async function recipients(): Promise<string[]> {
  const prisma = await getPrisma();
  const configured = await prisma.notificationRecipient.findMany({
    select: { email: true },
    orderBy: { email: "asc" },
  });
  if (configured.length > 0) return configured.map((r) => r.email);

  const admins = await prisma.user.findMany({
    where: { isActive: true, role: "ADMIN" },
    select: { email: true },
  });
  return admins.map((u) => u.email).filter((e): e is string => !!e);
}

/**
 * The current company's logo as a CID attachment for embedding in email HTML
 * (referenced as <img src="cid:logo">). Returns null when no logo is uploaded.
 * Guarded — never throws, so a missing/broken logo can't block an email.
 */
async function companyLogoAttachment(): Promise<Attachment | null> {
  try {
    const prisma = await getPrisma();
    const branding = await prisma.companyBranding.findUnique({
      where: { id: "singleton" },
    });
    if (!branding?.logo) return null;
    const ext = branding.logoMime?.split("/")[1]?.split("+")[0] || "png";
    return {
      filename: `logo.${ext}`,
      content: Buffer.from(branding.logo),
      cid: "logo",
      contentType: branding.logoMime ?? undefined,
    };
  } catch {
    return null;
  }
}

/** Wrap an email body in a simple branded shell (logo header when present). */
function wrapHtml(bodyHtml: string, hasLogo: boolean): string {
  const header = hasLogo
    ? `<p style="margin:0 0 16px"><img src="cid:logo" alt="" style="max-height:56px;max-width:220px"/></p>`
    : "";
  return `<div style="font-family:system-ui,Segoe UI,Arial,sans-serif;font-size:14px;color:#111">${header}${bodyHtml}</div>`;
}

type OrderLine = {
  quantity: Parameters<typeof toNumber>[0];
  quantityFulfilled: Parameters<typeof toNumber>[0];
  item: { name: string; sku: string; unitOfMeasure: string };
};

function linesText(lines: OrderLine[], qty: (l: OrderLine) => number): string {
  return lines
    .map(
      (l) =>
        `  • ${l.item.name} (${l.item.sku}) — ${qty(l)} ${l.item.unitOfMeasure}`,
    )
    .join("\n");
}

function linesHtml(lines: OrderLine[], qty: (l: OrderLine) => number): string {
  return `<ul>${lines
    .map(
      (l) =>
        `<li>${esc(l.item.name)} (${esc(l.item.sku)}) — ${qty(l)} ${esc(
          l.item.unitOfMeasure,
        )}</li>`,
    )
    .join("")}</ul>`;
}

/** Total units (all lines) and total KGS (only KGS-unit lines). */
function orderTotals(lines: OrderLine[], qty: (l: OrderLine) => number) {
  let units = 0;
  let kgs = 0;
  for (const l of lines) {
    const q = qty(l);
    units += q;
    if (l.item.unitOfMeasure.trim().toLowerCase() === "kgs") kgs += q;
  }
  return { units, kgs };
}

function totalsText(lines: OrderLine[], qty: (l: OrderLine) => number): string {
  const t = orderTotals(lines, qty);
  return `Total units: ${formatQty(t.units)}\nTotal KGS:   ${formatQty(t.kgs)}`;
}

function totalsHtml(lines: OrderLine[], qty: (l: OrderLine) => number): string {
  const t = orderTotals(lines, qty);
  return `<p><b>Total units:</b> ${formatQty(t.units)}<br/>
<b>Total KGS:</b> ${formatQty(t.kgs)}</p>`;
}

/** Notify the team that a sales order was created. */
export async function notifyOrderCreated(orderId: string): Promise<void> {
  try {
    const prisma = await getPrisma();
    const order = await prisma.salesOrder.findUnique({
      where: { id: orderId },
      include: { customer: true, createdBy: true, lines: { include: { item: true } } },
    });
    if (!order) return;
    const company = await activeCompanyName();
    const to = await recipients();
    const logo = await companyLogoAttachment();
    const customer = order.customer?.name ?? "Walk-in";
    const by = order.createdBy?.name ?? "—";
    const qty = (l: OrderLine) => toNumber(l.quantity);

    const subject = `[${company}] New sales order ${order.soNumber}`;
    const text = `A new sales order was created.

Order:       ${order.soNumber}
Customer:    ${customer}
Created by:  ${by}

Items ordered:
${linesText(order.lines, qty)}

${totalsText(order.lines, qty)}
`;
    const html = wrapHtml(
      `<p>A new sales order was created.</p>
<p><b>Order:</b> ${esc(order.soNumber)}<br/>
<b>Customer:</b> ${esc(customer)}<br/>
<b>Created by:</b> ${esc(by)}</p>
<p><b>Items ordered:</b></p>${linesHtml(order.lines, qty)}
${totalsHtml(order.lines, qty)}`,
      !!logo,
    );

    await sendMail(
      { to, subject, text, html, attachments: logo ? [logo] : undefined },
      company,
    );
  } catch (e) {
    console.error("notifyOrderCreated failed:", e);
  }
}

/** Notify the team that a sales order was finalized (completed). */
export async function notifyOrderCompleted(orderId: string): Promise<void> {
  try {
    const prisma = await getPrisma();
    const order = await prisma.salesOrder.findUnique({
      where: { id: orderId },
      include: {
        customer: true,
        lines: { include: { item: true } },
        sales: {
          where: { status: "COMPLETED" },
          include: { createdBy: true },
          orderBy: { saleDate: "desc" },
        },
      },
    });
    if (!order) return;
    const company = await activeCompanyName();
    const to = await recipients();
    const logo = await companyLogoAttachment();
    const customer = order.customer?.name ?? "Walk-in";
    const by = order.sales[0]?.createdBy?.name ?? "—";
    const qty = (l: OrderLine) => toNumber(l.quantityFulfilled);

    const subject = `[${company}] Sales order ${order.soNumber} completed`;
    const text = `A sales order was finalized (completed).

Order:         ${order.soNumber}
Customer:      ${customer}
Finalized by:  ${by}

Items sold:
${linesText(order.lines, qty)}

${totalsText(order.lines, qty)}
`;
    const html = wrapHtml(
      `<p>A sales order was finalized (completed).</p>
<p><b>Order:</b> ${esc(order.soNumber)}<br/>
<b>Customer:</b> ${esc(customer)}<br/>
<b>Finalized by:</b> ${esc(by)}</p>
<p><b>Items sold:</b></p>${linesHtml(order.lines, qty)}
${totalsHtml(order.lines, qty)}`,
      !!logo,
    );

    await sendMail(
      { to, subject, text, html, attachments: logo ? [logo] : undefined },
      company,
    );
  } catch (e) {
    console.error("notifyOrderCompleted failed:", e);
  }
}

/**
 * Send an order email to the internal team on demand, with an optional free-text
 * message from the sender. Used by the "Send email" button on the order page.
 * Unlike the auto-notifiers this surfaces failures (throws) so the UI can report
 * whether the send succeeded; the logo lookup is still guarded.
 */
export async function sendOrderEmail(
  orderId: string,
  message?: string,
): Promise<void> {
  const prisma = await getPrisma();
  const order = await prisma.salesOrder.findUnique({
    where: { id: orderId },
    include: {
      customer: true,
      createdBy: true,
      lines: { include: { item: true } },
      sales: {
        where: { status: "COMPLETED" },
        include: { createdBy: true },
        orderBy: { saleDate: "desc" },
      },
    },
  });
  if (!order) throw new Error("Order not found.");

  const to = await recipients();
  if (to.length === 0) {
    throw new Error(
      "No recipients configured. Add email recipients in Admin first.",
    );
  }

  const company = await activeCompanyName();
  const logo = await companyLogoAttachment();
  const customer = order.customer?.name ?? "Walk-in";
  const fulfilled = order.status === "FULFILLED";
  const statusLabel = fulfilled
    ? "Completed"
    : order.status === "OPEN"
      ? "Open"
      : "Cancelled";
  // Show quantities sold once finalized, otherwise what was ordered.
  const qty = (l: OrderLine) =>
    fulfilled ? toNumber(l.quantityFulfilled) : toNumber(l.quantity);
  const itemsLabel = fulfilled ? "Items sold" : "Items ordered";
  const note = (message ?? "").trim();

  const subject = `[${company}] Sales order ${order.soNumber}`;
  const text = `${note ? note + "\n\n" : ""}Order:     ${order.soNumber}
Customer:  ${customer}
Status:    ${statusLabel}

${itemsLabel}:
${linesText(order.lines, qty)}

${totalsText(order.lines, qty)}
`;
  const html = wrapHtml(
    `${
      note
        ? `<p style="white-space:pre-wrap">${esc(note)}</p><hr style="border:none;border-top:1px solid #e5e5e5"/>`
        : ""
    }<p><b>Order:</b> ${esc(order.soNumber)}<br/>
<b>Customer:</b> ${esc(customer)}<br/>
<b>Status:</b> ${esc(statusLabel)}</p>
<p><b>${itemsLabel}:</b></p>${linesHtml(order.lines, qty)}
${totalsHtml(order.lines, qty)}`,
    !!logo,
  );

  await sendMail(
    { to, subject, text, html, attachments: logo ? [logo] : undefined },
    company,
  );
}

/** Render a report's headers + rows as an HTML table for the email body. */
function reportTableHtml(headers: string[], rows: (string | number | null)[][]): string {
  const th = headers.map((h) => `<th align="left" style="padding:4px 8px;border-bottom:2px solid #ddd">${esc(h)}</th>`).join("");
  const body = rows
    .map(
      (r) =>
        `<tr>${r
          .map((c) => `<td style="padding:4px 8px;border-bottom:1px solid #eee">${esc(String(c ?? ""))}</td>`)
          .join("")}</tr>`,
    )
    .join("");
  return `<table style="border-collapse:collapse;font-size:13px;width:100%"><thead><tr>${th}</tr></thead><tbody>${body}</tbody></table>`;
}

/**
 * Email a report (as an HTML table + attached CSV) to the team, with an optional
 * message. Throws on real failure so the UI can confirm. Reuses the shared
 * report builder so the emailed data matches the CSV download exactly.
 */
export async function sendReportEmail(
  report: string,
  sp: ReportParams,
  message?: string,
): Promise<void> {
  const exp = await buildReportExport(report, sp);
  if (!exp) throw new Error("Unknown report.");

  const to = await recipients();
  if (to.length === 0) {
    throw new Error(
      "No recipients configured. Add email recipients in Admin first.",
    );
  }

  const company = await activeCompanyName();
  const logo = await companyLogoAttachment();
  const note = (message ?? "").trim();
  const csv = toCsv(exp.headers, exp.rows);

  const subject = `[${company}] ${exp.title} — ${exp.label}`;
  const text = `${note ? note + "\n\n" : ""}${exp.title}
${exp.label}

${exp.rows.length} row(s). Full data is attached as ${exp.filename}.
`;
  const html = wrapHtml(
    `${
      note
        ? `<p style="white-space:pre-wrap">${esc(note)}</p><hr style="border:none;border-top:1px solid #e5e5e5"/>`
        : ""
    }<p><b>${esc(exp.title)}</b><br/>${esc(exp.label)}</p>
${reportTableHtml(exp.headers, exp.rows)}`,
    !!logo,
  );

  const attachments: Attachment[] = [
    { filename: exp.filename, content: Buffer.from(csv, "utf8"), contentType: "text/csv" },
  ];
  if (logo) attachments.push(logo);

  await sendMail({ to, subject, text, html, attachments }, company);
}
