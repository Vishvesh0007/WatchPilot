// Prisma 7 configuration: connection URL lives here, not in schema.prisma.
// Verify against current Prisma docs when installing (https://pris.ly/d/config-datasource).
import "dotenv/config";
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations", seed: "tsx prisma/seed/index.ts" },
  datasource: { url: env("DATABASE_URL_UNPOOLED") },
});
