import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: [["html", { open: "never" }], ["list"]],
  use: {
    baseURL: "https://www.saucedemo.com",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    {
      name: "setup",
      testMatch: /auth\.setup\.ts/,
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "authenticated",
      testMatch: /ui\/(inventory|checkout)\.spec\.ts/,
      dependencies: ["setup"],
      use: {
        ...devices["Desktop Chrome"],
        storageState: ".auth/standard.json",
      },
    },
    {
      name: "login",
      testMatch: /ui\/login\.spec\.ts/,
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "api",
      testMatch: /api\/.*\.spec\.ts/,
      use: {
        baseURL: "https://restful-booker.herokuapp.com",
      },
    },
    {
      name: "legacy",
      testMatch: /legacy\/legacy\.spec\.ts/,
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
