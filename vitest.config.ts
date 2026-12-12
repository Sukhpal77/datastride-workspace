import { defineConfig } from "vitest/config";
export default defineConfig({
  test: {
    include: ["tests/**/*.test.{ts,tsx}"],
    silent: true,
    testTimeout: 60000,
    hookTimeout: 900000,
    fileParallelism: false,
  },
});
