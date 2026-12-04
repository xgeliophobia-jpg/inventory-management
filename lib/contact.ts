import { z } from "zod";

export const contactSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  contactName: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : null)),
  email: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : null)),
  phone: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : null)),
  address: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : null)),
  notes: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : null)),
});

export function parseContact(formData: FormData) {
  return {
    name: formData.get("name"),
    contactName: formData.get("contactName") ?? undefined,
    email: formData.get("email") ?? undefined,
    phone: formData.get("phone") ?? undefined,
    address: formData.get("address") ?? undefined,
    notes: formData.get("notes") ?? undefined,
  };
}
