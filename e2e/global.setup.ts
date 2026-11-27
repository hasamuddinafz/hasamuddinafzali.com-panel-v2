import { mkdirSync, writeFileSync } from "node:fs";
import { expect, test as setup } from "@playwright/test";
import { API_URL, OWNER_EMAIL, OWNER_PASSWORD } from "./env";
import { ACCOUNT_FILE } from "./support";

/** Turns on two step sign in for the test owner and keeps the secret for the tests. */
setup("prepare the owner account", async ({ request }) => {
  const login = await request.post(`${API_URL}/api/v1/auth/login`, {
    data: { email: OWNER_EMAIL, password: OWNER_PASSWORD },
  });
  expect(login.status(), "the test owner needs a fresh database").toBe(200);
  const token = (await login.json()).accessToken as string;
  const headers = { Authorization: `Bearer ${token}` };

  const started = await request.post(`${API_URL}/api/v1/auth/2fa/setup`, { headers });
  expect(started.status()).toBe(200);
  const secret = (await started.json()).secret as string;

  const { totpCode } = await import("./support");
  const enabled = await request.post(`${API_URL}/api/v1/auth/2fa/enable`, {
    headers,
    data: { code: totpCode(secret) },
  });
  expect(enabled.status()).toBe(200);
  const recoveryCodes = (await enabled.json()).recoveryCodes as string[];

  // A token without the setup mark, used to prepare data for the tests.
  const refreshed = await request.post(`${API_URL}/api/v1/auth/refresh`);
  expect(refreshed.status()).toBe(200);

  mkdirSync("test-results", { recursive: true });
  writeFileSync(
    ACCOUNT_FILE,
    JSON.stringify({ secret, recoveryCodes, apiToken: (await refreshed.json()).accessToken }),
  );
});
