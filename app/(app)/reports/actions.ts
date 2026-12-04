"use server";

import { requireUser } from "@/lib/auth-helpers";
import { sendReportEmail } from "@/lib/email";
import { type ActionState, errorMessage } from "@/lib/form";
import { type ReportParams } from "@/lib/reports";

export async function sendReportEmailAction(
  report: string,
  sp: ReportParams,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireUser();
  const message = String(formData.get("message") ?? "").trim() || undefined;
  try {
    await sendReportEmail(report, sp, message);
  } catch (e) {
    return { error: errorMessage(e) };
  }
  return { ok: true };
}
