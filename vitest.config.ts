import { defineConfig } from "vitest/config";
import path from "node:path";
export default defineConfig({
  test: { include: ["tests/**/*.test.ts"], alias: { "server-only": path.resolve("tests/stub-server-only.ts") } },
});
