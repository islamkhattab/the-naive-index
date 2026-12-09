/**
 * Hub-owned (collisions.md C13). Runs against the static export, as Cloudflare Pages serves it.
 * Each stream previews on its own PORT (s1=3001 … s5=3005, collisions.md C14).
 * Projects: desktop 1280, mobile 390 (PRD §12), and screenshot (evidence PNGs, `npm run screenshot`).
 */
import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.PORT ?? 3100);
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", testIgnore: /screenshot\.spec\.ts/, use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } },
    { name: "mobile", testIgnore: /screenshot\.spec\.ts/, use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
    { name: "screenshot", testMatch: /screenshot\.spec\.ts/, use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: {
    command: `npm run build && node scripts/serve-out.mjs ${port}`,
    url: baseURL,
    // Never reuse: a leftover server on the port serves an old build (s3 round-2 false FAIL).
    // Opt in with PW_REUSE_SERVER=1 for a quick local loop.
    reuseExistingServer: process.env.PW_REUSE_SERVER === "1",
    timeout: 180_000,
  },
});
