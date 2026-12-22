// Load .env via Node built-in loader (avoids requiring the dotenv package).
try {
  process.loadEnvFile?.();
} catch {
  // .env may not exist in CI or container environments where env vars are injected.
}
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "node --env-file-if-exists=.env prisma/seed.ts",
  },
  datasource: {
    url: process.env["DATABASE_URL"] || process.env["MERO_SHOP_DATABASE_URL"],
  },
});
