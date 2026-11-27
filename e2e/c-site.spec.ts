import { ADMIN_URL, API_URL } from "./env";
import { api, checkAccessibility, expect, expectNoSideScroll, go, test } from "./support";

test("read a message, add notes, mark it as spam and delete it", async ({ app, request }) => {
  const sent = await request.post(`${API_URL}/api/v1/public/contact`, {
    data: {
      name: "Jordan Example",
      email: "jordan@example.com",
      subject: "Freelance",
      message: "Hello, I would like a new website for my shop.",
    },
  });
  expect(sent.status()).toBe(202);

  // Coming from another screen loads the dashboard again.
  await go(app, "/trash");
  await go(app, "/");
  await expect(app.getByRole("link", { name: "Jordan Example" })).toBeVisible();
  await checkAccessibility(app, "dashboard");

  await go(app, "/messages");
  await expect(app.getByRole("link", { name: /Jordan Example/ })).toBeVisible();
  await checkAccessibility(app, "messages");
  await app.getByRole("link", { name: /Jordan Example/ }).click();
  await expect(app.getByRole("heading", { name: "Message from Jordan Example" })).toBeVisible();
  await expect(app.getByText("Hello, I would like a new website for my shop.")).toBeVisible();
  await expect(app.getByRole("link", { name: "Reply by email" })).toHaveAttribute(
    "href",
    /^mailto:jordan@example\.com\?subject=/,
  );
  await app.getByLabel("Private notes").fill("Call on Monday.");
  await app.getByRole("button", { name: "Save notes" }).click();
  await expect(app.getByText("Notes saved.")).toBeVisible();
  await checkAccessibility(app, "message");

  const download = app.waitForEvent("download");
  await app.getByRole("button", { name: "Export data" }).click();
  expect((await download).suggestedFilename()).toMatch(/^message-.*\.json$/);

  await app.getByRole("button", { name: "Mark as spam" }).click();
  await expect(app.getByText("Marked as spam.")).toBeVisible();
  await app.getByRole("button", { name: "Delete" }).click();
  await expect(app.getByRole("dialog")).toContainText("Jordan Example");
  await app.getByRole("button", { name: "Delete message" }).click();
  await expect(app.getByText("No messages here")).toBeVisible();
});

test("edit pages and the CV", async ({ app, request }) => {
  for (const key of ["now", "uses", "about"]) {
    await go(app, `/pages/${key}`);
    await expect(app.getByLabel("Title", { exact: true })).toBeVisible();
    await checkAccessibility(app, `page-${key}`);
  }
  await app.getByLabel("Title", { exact: true }).fill("About me");
  await app.keyboard.press("ControlOrMeta+s");
  await expect(app.getByText(/Saved at/)).toBeVisible();

  await go(app, "/cv");
  await expect(app.getByRole("link", { name: "Download PDF preview" })).toHaveAttribute("href", /\/cv\.pdf$/);
  await app.getByLabel("Headline").fill("Computer Engineer and Designer");
  await app.getByRole("button", { name: "Save profile" }).click();
  await expect(app.getByText("Profile saved.")).toBeVisible();

  await app.getByRole("button", { name: /^Experience/ }).click();
  await app.getByRole("button", { name: "Add experience" }).click();
  await app.getByRole("button", { name: "Save experience" }).click();
  await expect(app.getByText("This field is required.")).toBeVisible();
  await app.getByLabel("Organization").fill("Test Studio");
  await app.getByRole("button", { name: "Add experience" }).click();
  await app.getByLabel("Organization").nth(1).fill("Second Studio");
  await app.getByRole("button", { name: "Save experience" }).click();
  await expect(app.getByText("Experience saved.")).toBeVisible();
  await checkAccessibility(app, "cv");

  await app.getByRole("button", { name: "Move Second Studio", exact: true }).focus();
  await app.keyboard.press("Space");
  await app.waitForTimeout(150);
  await app.keyboard.press("ArrowUp");
  await app.waitForTimeout(150);
  await app.keyboard.press("Space");
  await app.getByRole("button", { name: "Save experience" }).click();
  await expect
    .poll(async () => (await api(request, "get", "/admin/cv")).experience[0].organization)
    .toBe("Second Studio");
});

test("settings, navigation, redirects, users, security and the audit log", async ({ app }) => {
  await go(app, "/settings");
  await app.getByLabel("Tagline").fill("Set by a test.");
  await app.getByRole("button", { name: "Save settings" }).first().click();
  await expect(app.getByText("Settings saved.")).toBeVisible();
  await checkAccessibility(app, "settings");
  const backup = app.waitForEvent("response", (r) => r.url().endsWith("/admin/backup"));
  await app.getByRole("button", { name: "Download backup" }).click();
  // The Docker image has pg_dump. A development machine without it gets a clear problem instead.
  expect(process.env.E2E_EXTERNAL === "1" ? [200] : [200, 409]).toContain((await backup).status());

  await go(app, "/settings/navigation");
  await app.getByRole("button", { name: "Add link" }).first().click();
  await app
    .getByRole("textbox", { name: /Label of link/ })
    .last()
    .fill("Lab");
  await app
    .getByRole("textbox", { name: /Path of link/ })
    .last()
    .fill("/lab");
  await app.getByRole("button", { name: "Save navigation" }).click();
  await expect(app.getByText("Navigation saved.")).toBeVisible();
  await checkAccessibility(app, "navigation");

  await go(app, "/settings/redirects");
  await app.getByRole("button", { name: "New redirect" }).first().click();
  await app.getByLabel("Old path").fill("/old-page");
  await app.getByLabel("New address").fill("/work");
  await checkAccessibility(app, "redirect-form");
  await app.getByRole("button", { name: "Save redirect" }).click();
  await expect(app.getByText("/old-page")).toBeVisible();
  await checkAccessibility(app, "redirects");

  await go(app, "/settings/users");
  await app.getByRole("button", { name: "New user" }).click();
  await app.getByLabel("Name").fill("Helper");
  await app.getByLabel("Email").fill("helper@localhost.test");
  await app.getByLabel("Password", { exact: true }).fill("Helper-passphrase-1");
  await checkAccessibility(app, "user-form");
  await app.getByRole("button", { name: "Save user" }).click();
  await expect(app.getByText("helper@localhost.test")).toBeVisible();
  await checkAccessibility(app, "users");
  await app.getByRole("button", { name: "Remove Helper" }).click();
  await app.getByRole("button", { name: "Remove user" }).click();
  await expect(app.getByText("helper@localhost.test")).toBeHidden();

  await go(app, "/settings/security");
  await expect(app.getByText("This session")).toBeVisible();
  await checkAccessibility(app, "security");

  await go(app, "/audit-log");
  await app.getByLabel("Filter by item type").selectOption("Redirect");
  await expect(app.locator("main ol").getByText("Created").first()).toBeVisible();
  await app.getByText("Details").first().click();
  await checkAccessibility(app, "audit-log");

  await go(app, "/nothing-here");
  await expect(app.getByRole("heading", { name: "Page not found" })).toBeVisible();
});

test("command palette, theme and sidebar by keyboard", async ({ app }) => {
  await go(app, "/");
  await app.keyboard.press("ControlOrMeta+k");
  const palette = app.getByRole("dialog", { name: "Command palette" });
  await expect(palette).toBeVisible();
  await checkAccessibility(app, "command-palette");
  await app.keyboard.type("redirects");
  await app.keyboard.press("Enter");
  await expect(app.getByRole("heading", { name: "Redirects", level: 1 })).toBeVisible();

  await app.keyboard.press("ControlOrMeta+k");
  await app.keyboard.type("Alpha project");
  await app.getByRole("option", { name: "Alpha project" }).click();
  await expect(app.getByRole("heading", { name: "Edit project" })).toBeVisible();

  await app.getByRole("button", { name: "Use dark theme" }).click();
  await expect(app.locator("html")).toHaveAttribute("data-theme", "dark");
  await app.getByRole("button", { name: "Use light theme" }).click();

  await app.getByRole("button", { name: "Close the sidebar" }).click();
  await expect(app.getByRole("link", { name: "Dashboard" })).toBeVisible();
  await checkAccessibility(app, "sidebar-closed");
  await app.getByRole("button", { name: "Open the sidebar" }).click();

  await app.reload();
  await expect(app.locator("main h1")).toBeVisible();
  await app.keyboard.press("Tab");
  await expect(app.getByRole("link", { name: "Skip to content" })).toBeFocused();
  await app.keyboard.press("Enter");
  await expect(app.locator("main")).toBeFocused();
});

test("every screen works on a phone", async ({ app, request, browser }) => {
  await app.setViewportSize({ width: 375, height: 760 });
  // Screens of single items, with real ids.
  await request.post(`${API_URL}/api/v1/public/contact`, {
    data: {
      name: "Phone Reader",
      email: "phone@example.com",
      subject: "Other",
      message:
        "A long message to read on a small screen, with a verylongwordthatmustwrapsomewhereonthephone.",
    },
  });
  const post = (await api(request, "get", "/admin/posts?pageSize=1")).items[0].id;
  const project = (await api(request, "get", "/admin/projects?pageSize=1")).items[0].id;
  const message = (await api(request, "get", "/admin/messages?pageSize=1")).messages.items[0].id;
  const screens = [
    `/posts/${post}`,
    `/projects/${project}`,
    `/messages/${message}`,
    "/pages/uses",
    "/pages/about",
    "/",
    "/posts",
    "/posts/new",
    "/projects",
    "/projects/new",
    "/pages/now",
    "/cv",
    "/media",
    "/messages",
    "/settings",
    "/settings/redirects",
    "/settings/navigation",
    "/settings/users",
    "/settings/security",
    "/audit-log",
    "/trash",
  ];

  for (const path of screens) {
    await go(app, path);
    await expect(app.locator("main h1")).toBeVisible();
    await expect(app.locator("main .animate-spin")).toHaveCount(0);
    await expectNoSideScroll(app, path);
    const shots = process.env.E2E_SHOTS;
    const name = path.replace(/\/[0-9a-f-]{36}/, "-item").replace(/\//g, "-");
    if (shots) await app.screenshot({ path: `${shots}/phone${name}.png` });
  }

  await go(app, "/media");
  await app.getByRole("button", { name: /blue-block/ }).click();
  await expect(app.getByRole("dialog").getByLabel("Alt text")).toBeVisible();
  await expectNoSideScroll(app, "media detail");
  await app.keyboard.press("Escape");

  // The sign in screen, on a new phone sized browser.
  const guest = await browser.newContext({ viewport: { width: 375, height: 760 } });
  const login = await guest.newPage();
  await login.goto(`${ADMIN_URL}/login`);
  await expect(login.getByRole("button", { name: "Sign in" })).toBeVisible();
  await expectNoSideScroll(login, "login");
  await guest.close();

  await go(app, "/");
  await app.getByRole("button", { name: "Open the menu" }).click();
  await checkAccessibility(app, "phone-menu");
  await app.getByRole("dialog").getByRole("link", { name: "Messages" }).click();
  await expect(app.getByRole("heading", { name: "Messages", level: 1 })).toBeVisible();
});
