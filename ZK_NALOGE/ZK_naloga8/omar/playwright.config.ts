import { resolve } from "node:path";
import { tmpdir } from "node:os";
import { defineConfig, devices } from "../../../testing/functional_testing/node_modules/@playwright/test";

process.loadEnvFile(resolve(__dirname, "../../../testing/functional_testing/omar/.env"));

export default defineConfig({
  testDir: ".",
  testMatch: "*.spec.ts",
  outputDir: resolve(tmpdir(), "quizio-naloga8-playwright"),
  workers: 1,
  retries: 0,
  reporter: "line",
  use: {
    ...devices["Desktop Chrome"],
    baseURL: "http://localhost:3000",
    headless: true,
  },
});
