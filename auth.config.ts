import type { NextAuthConfig } from "next-auth";
import type { Role } from "@/lib/generated/prisma";

// Edge-safe auth configuration (NO database / bcrypt imports here).
// Used by middleware and extended with the Credentials provider in auth.ts.
export const authConfig = {
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt",
  },
  callbacks: {
    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = !!auth?.user;
      const isOnLogin = nextUrl.pathname === "/login";

      if (isOnLogin) {
        // Already signed in? Skip the login page.
        if (isLoggedIn) {
          return Response.redirect(new URL("/dashboard", nextUrl));
        }
        return true;
      }

      // Everything else requires a session.
      return isLoggedIn;
    },
    jwt({ token, user }) {
      if (user) {
        token.id = user.id as string;
        token.role = user.role;
        token.name = user.name;
        const company = (user as { company?: { slug: string; name: string } })
          .company;
        if (company) token.company = company;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as Role;
        (
          session.user as { company?: { slug: string; name: string } }
        ).company = token.company as { slug: string; name: string } | undefined;
      }
      return session;
    },
  },
  providers: [], // real providers are added in auth.ts
} satisfies NextAuthConfig;
