import { readFileSync, writeFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import {
  test as base,
  expect,
  type APIRequestContext,
  type BrowserContext,
  type Page,
} from "@playwright/test";
import * as OTPAuth from "otpauth";
import { API_URL, OWNER_EMAIL, OWNER_PASSWORD } from "./env";

// Not inside test-results of a single test, because Playwright empties those folders.
export const ACCOUNT_FILE = "test-results/account.json";

type Account = { secret: string; recoveryCodes: string[]; apiToken: string };

export const account = (): Account => JSON.parse(readFileSync(ACCOUNT_FILE, "utf8")) as Account;

export const totpCode = (secret: string) =>
  new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32(secret), digits: 6, period: 30 }).generate();

/** Each recovery code works once, also after a failed test starts a new worker. */
export function nextRecoveryCode(): string {
  const data = account();
  const code = data.recoveryCodes.shift()!;
  writeFileSync(ACCOUNT_FILE, JSON.stringify(data));
  return code;
}

export async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(OWNER_EMAIL);
  await page.getByLabel("Password").fill(OWNER_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("button", { name: "Use a recovery code" }).click();
  await page.getByLabel("Recovery code").fill(nextRecoveryCode());
  await page.getByRole("button", { name: "Verify" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard", level: 1 })).toBeVisible();
}

/** Calls the API directly to prepare data. */
export async function api(
  request: APIRequestContext,
  method: "get" | "post" | "put",
  path: string,
  data?: unknown,
) {
  const response = await request[method](`${API_URL}/api/v1${path}`, {
    headers: { Authorization: `Bearer ${account().apiToken}` },
    data,
  });
  expect(response.ok(), `${method} ${path}: ${response.status()} ${await response.text()}`).toBeTruthy();
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

/** Fails on serious and critical accessibility problems, in the light and the dark theme. */
export async function checkAccessibility(page: Page, name: string) {
  for (const theme of ["light", "dark"]) {
    await page.evaluate((value) => {
      document.documentElement.dataset.theme = value;
    }, theme);
    // Wait for colour transitions to end before colours are measured.
    await page.waitForTimeout(250);

    const results = await new AxeBuilder({ page }).analyze();
    const serious = results.violations
      .filter((x) => x.impact === "serious" || x.impact === "critical")
      .map((x) => ({ id: x.id, help: x.help, nodes: x.nodes.slice(0, 4).map((n) => n.target.join(" ")) }));
    expect(serious, `${name} in the ${theme} theme`).toEqual([]);

    const shots = process.env.E2E_SHOTS;
    if (shots) await page.screenshot({ path: `${shots}/${name}-${theme}.png`, fullPage: true });
  }

  await page.evaluate(() => {
    document.documentElement.dataset.theme = "light";
  });
}

/** The page must never scroll sideways. */
export async function expectNoSideScroll(page: Page, name: string) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, `${name} scrolls sideways`).toBeLessThanOrEqual(0);
}

type Fixtures = { app: Page };
type WorkerFixtures = { signedIn: { context: BrowserContext; page: Page; problems: string[] } };

/**
 * One signed in browser for the whole run. A new browser for each test would reuse an old
 * refresh cookie, which the server rightly treats as theft.
 */
export const test = base.extend<Fixtures, WorkerFixtures>({
  signedIn: [
    async ({ browser }, use) => {
      const context = await browser.newContext({ locale: "en-CA", viewport: { width: 1280, height: 800 } });
      const page = await context.newPage();
      const problems: string[] = [];
      page.on("pageerror", (error) => problems.push(`error: ${error.message}`));
      page.on("console", (message) => {
        if (/Content Security Policy/i.test(message.text())) problems.push(message.text());
      });
      await signIn(page);
      await use({ context, page, problems });
      await context.close();
    },
    { scope: "worker" },
  ],
  app: async ({ signedIn }, use) => {
    await signedIn.page.setViewportSize({ width: 1280, height: 800 });
    await use(signedIn.page);
    expect(signedIn.problems).toEqual([]);
  },
});

export { expect };

/** Goes to a screen inside the app, without loading the page again. */
export async function go(page: Page, path: string) {
  await page.evaluate((to) => {
    window.history.pushState({}, "", to);
    window.dispatchEvent(new PopStateEvent("popstate"));
  }, path);
}
