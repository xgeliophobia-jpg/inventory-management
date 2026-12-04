import path from "node:path";

// Load DATABASE_URL (and friends) before the Prisma client connects.
try {
  process.loadEnvFile(path.resolve(".env"));
} catch {
  // env already present
}
