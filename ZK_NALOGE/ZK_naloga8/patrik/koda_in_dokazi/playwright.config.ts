import { defineConfig, devices } from "@playwright/test";
import { tmpdir } from "node:os";
import { resolve } from "node:path";

// Skupni testing/.env: TEST_EMAIL, TEST_PASSWORD, DATABASE_URL, BASE_URL.
process.loadEnvFile(resolve(__dirname, "../../../testing/.env"));

export default defineConfig({
  testDir: ".",
  testMatch: process.env.SPEC ?? "*.spec.ts",
  outputDir: resolve(tmpdir(), "quizio-naloga8-patrik"),
  workers: 1,
  retries: 0,
  timeout: 180_000,
  expect: { timeout: 15_000 },
  reporter: [["list"]],
  use: {
    ...devices["Desktop Chrome"],
    baseURL: process.env.BASE_URL ?? "http://localhost:3000",
    headless: true,
    viewport: { width: 1440, height: 1000 },
  },
});
