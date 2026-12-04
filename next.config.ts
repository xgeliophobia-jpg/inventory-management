import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Prisma's client is generated to a custom path (lib/generated/prisma).
  // Without this, Next.js does not trace the query-engine binary into the
  // serverless functions on Vercel, so every database call fails at runtime
  // (which the login surfaces as "Invalid email or password").
  outputFileTracingIncludes: {
    "/**/*": ["./lib/generated/prisma/**/*"],
  },
};

export default nextConfig;
