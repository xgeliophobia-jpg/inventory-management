import NextAuth from "next-auth";
import { authConfig } from "@/auth.config";

// Use the edge-safe config (no DB) to run the `authorized` callback on every
// matched request. The full auth.ts (with Credentials + Prisma) is used in
// server components / actions / route handlers.
export default NextAuth(authConfig).auth;

export const config = {
  // Protect everything except Next internals, the auth API, and static assets.
  matcher: ["/((?!api/auth|_next/static|_next/image|favicon.ico).*)"],
};
