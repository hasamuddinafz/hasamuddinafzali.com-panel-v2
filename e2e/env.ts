/** Where the tests run, and the test account. Both values are only for a local test stack. */
export const ADMIN_URL = process.env.E2E_ADMIN_URL ?? "http://localhost:5173";
export const API_URL = process.env.E2E_API_URL ?? "http://localhost:5080";
export const OWNER_EMAIL = process.env.E2E_OWNER_EMAIL ?? "e2e-owner@localhost.test";
export const OWNER_PASSWORD = process.env.E2E_OWNER_PASSWORD ?? "E2e-local-passphrase-1";
