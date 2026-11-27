import { expect, test } from "@playwright/test";
import { OWNER_EMAIL, OWNER_PASSWORD } from "./env";
import { account, api, checkAccessibility, totpCode } from "./support";

test("sign in with password and app code, then sign out", async ({ page }) => {
  await page.goto("/posts");
  await expect(page).toHaveURL(/\/login\?redirect=/);
  await checkAccessibility(page, "login");

  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Enter your email.")).toBeVisible();

  await page.getByLabel("Email").fill(OWNER_EMAIL);
  await page.getByLabel("Password").fill("Wrong-passphrase-1");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert")).toHaveText("The email or password is not correct.");

  await page.getByLabel("Password").fill(OWNER_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/login\/2fa/);
  await checkAccessibility(page, "login-2fa");

  await page.getByLabel("Six digit code").fill("000000");
  await page.getByRole("button", { name: "Verify" }).click();
  await expect(page.getByRole("alert")).toContainText("The code is not correct.");

  // The code of the current 30 seconds may already be used by the setup, so wait for a new one.
  const first = totpCode(account().secret);
  await expect.poll(() => totpCode(account().secret), { timeout: 35_000, intervals: [1000] }).not.toBe(first);
  await page.getByLabel("Six digit code").fill(totpCode(account().secret));
  await page.getByRole("button", { name: "Verify" }).click();

  // Back to the screen that was asked for.
  await expect(page.getByRole("heading", { name: "Posts", level: 1 })).toBeVisible();
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain("eyJ");

  // The session survives a reload because of the refresh cookie.
  await page.reload();
  await expect(page.getByRole("heading", { name: "Posts", level: 1 })).toBeVisible();
  const cookie = (await page.context().cookies("http://localhost:5080/api/v1/auth/refresh")).find(
    (x) => x.name === "afzali_refresh",
  );
  expect(cookie).toMatchObject({ httpOnly: true, secure: true, sameSite: "Strict", path: "/api/v1/auth" });

  await page.getByRole("button", { name: /^Account/ }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await page.goto("/");
  await expect(page).toHaveURL(/\/login/);
});

test("a new owner must set up two step sign in", async ({ page, request }) => {
  const email = `second-${Date.now()}@localhost.test`;
  await api(request, "post", "/admin/users", {
    email,
    displayName: "Second Owner",
    role: "Owner",
    password: OWNER_PASSWORD,
  });

  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(OWNER_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Protect your account" })).toBeVisible();
  await page.goto("/posts");
  await expect(page).toHaveURL(/setup-2fa/);
  await checkAccessibility(page, "setup-2fa-start");

  await page.getByRole("button", { name: "Start setup" }).click();
  const secret = await page.getByTestId("totp-secret").innerText();
  await checkAccessibility(page, "setup-2fa-scan");
  await page.getByLabel("2. Enter the six digit code").fill(totpCode(secret));
  await page.getByRole("button", { name: "Turn on two step sign in" }).click();
  await expect(page.getByRole("list", { name: "Recovery codes" }).getByRole("listitem")).toHaveCount(10);
  await checkAccessibility(page, "setup-2fa-codes");
  await page.getByLabel("I saved my recovery codes").check();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard", level: 1 })).toBeVisible();
});
