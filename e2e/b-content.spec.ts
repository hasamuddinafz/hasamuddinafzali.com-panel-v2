import { api, checkAccessibility, expect, go, test } from "./support";

// A 1x1 pixel is too small to see, so a real picture is drawn in the browser.
async function picture(page: import("@playwright/test").Page, colour: string) {
  const data = await page.evaluate((fill) => {
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 400;
    const context = canvas.getContext("2d")!;
    context.fillStyle = fill;
    context.fillRect(0, 0, 640, 400);
    return canvas.toDataURL("image/png").split(",")[1]!;
  }, colour);
  return Buffer.from(data, "base64");
}

test("upload media, describe it and keep it while it is used", async ({ app }) => {
  await go(app, "/media");
  await expect(app.getByRole("heading", { name: "Media", level: 1 })).toBeVisible();

  await app.locator('input[type="file"]').setInputFiles({
    name: "blue-block.png",
    mimeType: "image/png",
    buffer: await picture(app, "#1f4fff"),
  });
  await expect(app.getByText("File uploaded.")).toBeVisible();
  // The picture itself must load, not only its blurred stand in.
  await expect
    .poll(() =>
      app.getByRole("img", { name: "blue-block.png" }).evaluate((x: HTMLImageElement) => x.naturalWidth),
    )
    .toBeGreaterThan(0);
  await checkAccessibility(app, "media-grid");

  await app.getByRole("button", { name: /blue-block\.png/ }).click();
  const dialog = app.getByRole("dialog");
  await dialog.getByLabel("Alt text").fill("A blue block");
  await dialog.getByRole("button", { name: "Save details" }).click();
  await expect(app.getByText("Details saved.")).toBeVisible();
  await expect(dialog.getByText("This file is not used anywhere.")).toBeVisible();
  await checkAccessibility(app, "media-detail");
  await app.keyboard.press("Escape");

  await app.getByRole("button", { name: "List view" }).click();
  await expect(app.getByText("A blue block")).toBeVisible();
  await checkAccessibility(app, "media-list");

  await app.locator('input[type="file"]').setInputFiles({
    name: "not-an-image.png",
    mimeType: "image/png",
    buffer: Buffer.from("<svg onload=alert(1)>"),
  });
  await expect(app.getByText(/not-an-image\.png: Use a JPG/)).toBeVisible();
});

test("create a post, autosave it, preview it and publish it", async ({ app, request }) => {
  await go(app, "/posts");
  await expect(app.getByRole("heading", { name: "Posts", level: 1 })).toBeVisible();
  await checkAccessibility(app, "posts");
  await app.getByRole("link", { name: "New post" }).first().click();
  await expect(app.getByRole("heading", { name: "New post" })).toBeVisible();
  await checkAccessibility(app, "post-new");

  await app.getByLabel("Title", { exact: true }).fill("Writing from the end to end test");
  const body = app.getByRole("textbox", { name: "Body text" });
  await body.click();
  await app.keyboard.type("Hello from the test.\n\nThis text is saved on its own.");
  await expect(app.getByRole("region", { name: "Preview" })).toContainText("Hello from the test.");
  await expect(app.getByText(/\d+ words, 1 min read/)).toBeVisible();

  // Autosave runs every 10 seconds and gives the draft its own address.
  await expect(app).toHaveURL(/\/posts\/[0-9a-f-]{36}/, { timeout: 20_000 });
  await expect(app.getByText(/Saved at/)).toBeVisible();
  const id = app.url().split("/").pop()!;

  // Typing goes on in the same editor.
  await body.click();
  await app.keyboard.type(" More words.");
  await expect(app.getByText("Unsaved changes")).toBeVisible();
  await app.keyboard.press("ControlOrMeta+s");
  await expect(app.getByText(/Saved at/)).toBeVisible();
  expect((await api(request, "get", `/admin/posts/${id}`)).bodyMdx).toContain("More words.");

  await app.getByRole("button", { name: "Choose Cover image" }).click();
  await app
    .getByRole("dialog")
    .getByRole("button", { name: /blue-block/ })
    .click();
  await app.getByRole("button", { name: "Use image" }).click();
  await app.getByRole("textbox", { name: "New tag name" }).fill("Testing");
  await app.getByRole("button", { name: "Add tag" }).click();
  await expect(app.getByRole("checkbox", { name: "Testing" })).toBeChecked();
  await app.getByLabel("Search title").fill("A search title");
  await checkAccessibility(app, "post-editor");

  // No website runs during the tests, so a stand in page answers for it.
  await app.context().route(/\/api\/preview\?/, (route) => route.fulfill({ body: "Preview" }));
  const popup = app.waitForEvent("popup");
  await app.getByRole("button", { name: "Preview", exact: true }).first().click();
  const preview = await popup;
  await expect.poll(() => preview.url()).toContain("/api/preview?token=");
  await preview.close();

  await app.keyboard.press("ControlOrMeta+Enter");
  await expect(app.getByText("The post is published.")).toBeVisible();
  await expect(app.getByRole("button", { name: "Unpublish" })).toBeVisible();
  const publicPost = await request.get(
    `http://localhost:5080/api/v1/public/posts/writing-from-the-end-to-end-test`,
  );
  expect(publicPost.status()).toBe(200);

  await app.getByRole("button", { name: "More actions" }).click();
  await app.getByRole("menuitem", { name: "Revisions" }).click();
  await expect(app.getByRole("dialog").getByRole("button", { name: "View" }).first()).toBeVisible();
  await checkAccessibility(app, "post-revisions");
  await app.keyboard.press("Escape");

  // A change from elsewhere is noticed.
  const current = await api(request, "get", `/admin/posts/${id}`);
  await api(request, "put", `/admin/posts/${id}`, {
    version: current.version,
    input: { title: "Changed elsewhere", bodyMdx: "Other." },
  });
  await app.getByLabel("Title", { exact: true }).fill("My late change");
  await app.getByRole("button", { name: "Save", exact: true }).click();
  await expect(
    app.getByText("This was changed somewhere else. Reload to see the latest version."),
  ).toBeVisible();
  await app.getByRole("button", { name: "Reload" }).click();
  await app.getByRole("dialog").getByRole("button", { name: "Reload" }).click();
  await expect(app.getByLabel("Title", { exact: true })).toHaveValue("Changed elsewhere");

  // Leaving with unsaved text asks first.
  await app.getByLabel("Title", { exact: true }).fill("Not saved");
  await app.getByRole("link", { name: "All posts" }).click();
  await expect(app.getByRole("dialog", { name: "Leave without saving?" })).toBeVisible();
  await app.getByRole("button", { name: "Leave" }).click();
  await expect(app.getByRole("heading", { name: "Posts", level: 1 })).toBeVisible();
  await expect(app.getByRole("link", { name: "Changed elsewhere" })).toBeVisible();

  // Move to the trash and bring it back.
  await app.getByRole("link", { name: "Changed elsewhere" }).click();
  await app.getByRole("button", { name: "More actions" }).click();
  await app.getByRole("menuitem", { name: "Move to trash" }).click();
  await expect(app.getByRole("dialog")).toContainText("Changed elsewhere");
  await app.getByRole("dialog").getByRole("button", { name: "Move to trash" }).click();
  await expect(app.getByRole("heading", { name: "Posts", level: 1 })).toBeVisible();
  await go(app, "/trash");
  await expect(app.getByText("Changed elsewhere", { exact: true })).toBeVisible();
  await checkAccessibility(app, "trash");
  await app.getByRole("button", { name: "Restore Changed elsewhere" }).click();
  await expect(app.getByText("The trash is empty")).toBeVisible();
});

test("create projects and reorder them", async ({ app, request }) => {
  // Autosave alone takes up to 10 seconds, so this long journey gets more time.
  test.setTimeout(120_000);
  for (const title of ["Alpha project", "Bravo project"]) {
    await api(request, "post", "/admin/projects", { title, category: "Web", summary: "For the order test." });
  }

  await go(app, "/projects");
  await expect(app.getByRole("link", { name: "Alpha project" })).toBeVisible();
  await checkAccessibility(app, "projects");

  await app.getByRole("button", { name: "Website order" }).click();
  const names = async () =>
    (await api(request, "get", "/admin/projects?pageSize=100")).items.map((x: { title: string }) => x.title);
  const before = await names();
  const last = before.at(-1)!;

  // Reorder with the keyboard: pick up, move up, drop.
  await app.getByRole("button", { name: `Move ${last}` }).focus();
  await app.keyboard.press("Space");
  await app.waitForTimeout(150);
  await app.keyboard.press("ArrowUp");
  await app.waitForTimeout(150);
  await app.keyboard.press("Space");
  await expect(app.getByText("The new order is saved.")).toBeVisible();
  await expect.poll(async () => (await names()).at(-2)).toBe(last);
  await checkAccessibility(app, "projects-order");

  // And with the mouse.
  const handle = app.getByRole("button", { name: `Move ${last}` });
  const target = app.getByRole("button", { name: `Move ${before[0]}` });
  const from = (await handle.boundingBox())!;
  const to = (await target.boundingBox())!;
  await app.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await app.mouse.down();
  await app.mouse.move(to.x + to.width / 2, to.y + 2, { steps: 12 });
  await app.mouse.up();
  await expect.poll(async () => (await names())[0]).toBe(last);

  await app.getByRole("button", { name: "List", exact: true }).click();
  await app.getByRole("link", { name: "Alpha project" }).click();
  await expect(app.getByRole("heading", { name: "Edit project" })).toBeVisible();
  await app.getByRole("button", { name: "Add images" }).click();
  await app
    .getByRole("dialog")
    .getByRole("button", { name: /blue-block/ })
    .click();
  await app.getByRole("button", { name: "Use image" }).click();
  await app.getByLabel("Show a before and after comparison").check();
  await app.getByLabel("Needs client approval").check();
  await checkAccessibility(app, "project-editor");
  await app.getByRole("button", { name: "Save", exact: true }).click();
  await expect(app.getByText("Please check the fields and try again.")).toBeVisible();
  await app.getByLabel("Show a before and after comparison").uncheck();
  await app.getByRole("button", { name: "Save", exact: true }).click();
  await expect(app.getByText(/Saved at/)).toBeVisible();
  await app.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(app.getByText("This project needs client approval before it can be published.")).toBeVisible();

  await go(app, "/projects/new");
  await expect(app.getByRole("heading", { name: "New project" })).toBeVisible();
  await checkAccessibility(app, "project-new");

  // A new project is saved on its own, then scheduled and previewed.
  await app.getByLabel("Title", { exact: true }).fill("Charlie project");
  await app.getByLabel("Summary").fill("Saved by autosave.");
  await expect(app).toHaveURL(/\/projects\/[0-9a-f-]{36}/, { timeout: 20_000 });
  const id = app.url().split("/").pop()!;
  await app.getByRole("button", { name: "More actions" }).click();
  await app.getByRole("menuitem", { name: "Schedule" }).click();
  await checkAccessibility(app, "schedule");
  await app.getByRole("dialog").getByRole("button", { name: "Schedule" }).click();
  await expect
    .poll(async () => (await api(request, "get", `/admin/projects/${id}`)).status)
    .toBe("Scheduled");

  await app.context().route(/\/api\/preview\?/, (route) => route.fulfill({ body: "Preview" }));
  const popup = app.waitForEvent("popup");
  await app.getByRole("button", { name: "Preview", exact: true }).first().click();
  const preview = await popup;
  await expect.poll(() => preview.url()).toContain("type=project");
  await preview.close();

  await app.getByRole("button", { name: "Publish now" }).click();
  await expect(app.getByText("The project is published.")).toBeVisible();
  await app.getByRole("button", { name: "More actions" }).click();
  await app.getByRole("menuitem", { name: "Revisions" }).click();
  await expect(app.getByRole("dialog").getByRole("button", { name: "Restore" }).first()).toBeVisible();
  await app.keyboard.press("Escape");
  await app.getByRole("button", { name: "More actions" }).click();
  await app.getByRole("menuitem", { name: "Move to trash" }).click();
  await app.getByRole("dialog").getByRole("button", { name: "Move to trash" }).click();
  await expect(app.getByRole("heading", { name: "Projects", level: 1 })).toBeVisible();
  await go(app, "/trash");
  await app.getByRole("button", { name: "Restore Charlie project" }).click();
  await expect(app.getByText('"Charlie project" was restored as a draft.')).toBeVisible();
  await expect.poll(async () => (await api(request, "get", `/admin/projects/${id}`)).status).toBe("Draft");
});
