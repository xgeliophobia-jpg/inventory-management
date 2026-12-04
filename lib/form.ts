// Shared types/helpers for server-action-backed forms.

export type ActionState = { error?: string; ok?: boolean } | undefined;

/** Turn a thrown error into a user-facing message. */
export function errorMessage(e: unknown): string {
  if (e instanceof Error) return e.message;
  return "Something went wrong. Please try again.";
}

/** Prisma unique-constraint violation code. */
export function isUniqueViolation(e: unknown): boolean {
  return (
    typeof e === "object" &&
    e !== null &&
    "code" in e &&
    (e as { code?: string }).code === "P2002"
  );
}
