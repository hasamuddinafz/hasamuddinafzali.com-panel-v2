import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, devices } from "@playwright/test";
import { API_URL, ADMIN_URL, OWNER_EMAIL, OWNER_PASSWORD } from "./e2e/env";

// With E2E_EXTERNAL=1 the API and the panel already run, for example from Docker Compose.
// Otherwise both are started here, with a fresh database in the development Postgres.
const external = process.env.E2E_EXTERNAL === "1";
const folder = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));
// The API repository, next to this one unless API_DIR says otherwise.
const webApi = path.resolve(folder("."), process.env.API_DIR ?? "../api", "src/Afzali.WebApi");

export default defineConfig({
  testDir: "./e2e",
  // The tests share one account and one database, so they run one after another.
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  timeout: 60_000,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL: ADMIN_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    locale: "en-CA",
  },
  projects: [
    { name: "setup", testMatch: /global\.setup\.ts/ },
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, dependencies: ["setup"] },
  ],
  webServer: external
    ? undefined
    : [
        {
          command: `node e2e/reset-db.mjs && dotnet run --project "${webApi}" --no-launch-profile`,
          url: `${API_URL}/health/ready`,
          timeout: 180_000,
          reuseExistingServer: false,
          env: {
            ASPNETCORE_ENVIRONMENT: "Development",
            ASPNETCORE_CONTENTROOT: webApi,
            ASPNETCORE_URLS: API_URL,
            DB_NAME: "afzali_e2e",
            ADMIN_URL: ADMIN_URL,
            API_PUBLIC_URL: API_URL,
            MEDIA_PATH: folder("./.e2e-data/media"),
            DP_KEYS_PATH: folder("./.e2e-data/keys"),
            SEED_OWNER_EMAIL: OWNER_EMAIL,
            SEED_OWNER_PASSWORD: OWNER_PASSWORD,
            // The tests sign in more often than a person would.
            RateLimits__login: "1000",
            "RateLimits__two-factor": "1000",
          },
        },
        {
          command: "corepack pnpm build && corepack pnpm preview",
          url: ADMIN_URL,
          timeout: 180_000,
          reuseExistingServer: false,
          env: { VITE_API_URL: API_URL },
        },
      ],
});
