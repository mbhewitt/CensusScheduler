import path from "path";

import { defineConfig, devices } from "@playwright/test";

const clientDir = path.resolve(__dirname, "..");

export default defineConfig({
  testDir: "./tests",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [["html", { open: "never" }], ["list"]],
  timeout: 30_000,
  expect: {
    timeout: 10_000,
  },
  use: {
    baseURL: "http://localhost:3000",
    // #907: setup routes take writes only as the publish of a draft. Specs
    // test those routes directly, so every request is sent as a publish;
    // 46-drafts makes its own contexts without it.
    extraHTTPHeaders: { "x-census-publish": "1" },
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    // Use a production build, not `next dev`. Dev compiles each route on its
    // first request, and under full-suite load those cold-compiles routinely
    // blow the per-action timeouts (a route's first test flakes while a later
    // one on the same route passes). `next build && next start` serves
    // pre-compiled routes so timing is stable across the whole suite.
    command: "npx next build && npx next start",
    cwd: clientDir,
    url: "http://localhost:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 300_000,
    // Defaults let the Okta sign-in regression tests run without external
    // setup. Real deployments override these via .env.production. Tests
    // never hit a real Okta tenant — they only assert that /api/auth/okta
    // builds the correct 302 against whatever issuer is configured.
    env: {
      NEXT_PUBLIC_OKTA_ENABLED: process.env.NEXT_PUBLIC_OKTA_ENABLED ?? "true",
      NEXT_PUBLIC_PIN_ENABLED: process.env.NEXT_PUBLIC_PIN_ENABLED ?? "true",
      OKTA_CLIENT_ID: process.env.OKTA_CLIENT_ID ?? "test-client-id",
      OKTA_ISSUER:
        process.env.OKTA_ISSUER ??
        "https://test-okta.example.com/oauth2/default",
      OKTA_REDIRECT_URI:
        process.env.OKTA_REDIRECT_URI ??
        "http://localhost:3000/api/auth/okta/callback",
      // SESSION_SECRET is the HMAC key for the census-session cookie. Tests
      // that need an authenticated session import e2e/helpers/session.ts,
      // which signs a cookie with this same value.
      SESSION_SECRET:
        process.env.SESSION_SECRET ?? "e2e-test-session-secret-not-for-prod",
      // Bearer for the machine routes under /api/cron (#875 spec 36)
      CRON_SECRET: process.env.CRON_SECRET ?? "e2e-cron-secret-not-for-prod",
      // test mail is only ever queued: nothing is handed to a mail server
      MAIL_WORKER_DISABLED: process.env.MAIL_WORKER_DISABLED ?? "1",
      // #753: two reminders on, the third left off so both states are tested
      SHIFT_REMINDER_EMAIL: "1",
      TRAINING_REMINDER_EMAIL: "1",
      // #734: survey answers are sealed with this (32 bytes, base64)
      ENTRY_DATA_KEY:
        process.env.ENTRY_DATA_KEY ??
        "ZTJlLWVudHJ5LWtleS1ub3QtZm9yLXByb2QtMDAwMDA=",
      // #762: uploaded photos go to local disk when Drive isn't configured
      PHOTOS_DIR: process.env.PHOTOS_DIR ?? "/tmp/census-e2e-photos/",
    },
  },
});
