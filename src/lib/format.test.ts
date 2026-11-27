import { safeRedirect } from "@/features/auth/api";
import {
  formatBytes,
  formatDate,
  formatRelative,
  humanize,
  slugify,
  textStats,
  toLocalInput,
} from "./format";

describe("format", () => {
  it("counts words and minutes like the server", () => {
    expect(textStats("")).toEqual({ words: 0, minutes: 1 });
    expect(textStats(Array(201).fill("word").join(" "))).toEqual({ words: 201, minutes: 2 });
  });

  it("makes slugs", () => {
    expect(slugify("  Karabük Teknokent!  ")).toBe("karabuk-teknokent");
    expect(slugify("Don't stop .NET")).toBe("dont-stop-net");
    expect(slugify("!!!")).toBe("");
  });

  it("shows sizes", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatBytes(15 * 1024 * 1024)).toBe("15 MB");
  });

  it("shows dates and times", () => {
    const now = new Date("2026-11-27T12:00:00Z").getTime();
    expect(formatDate(null)).toBe("Not set");
    expect(formatRelative("2026-11-27T11:59:50Z", now)).toBe("just now");
    expect(formatRelative("2026-11-27T09:00:00Z", now)).toContain("3");
    expect(toLocalInput(new Date())).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/);
  });

  it("writes readable names without dashes", () => {
    expect(humanize("login_failed")).toBe("Login failed");
    expect(humanize("JobOpportunity")).toBe("Job opportunity");
  });

  it("redirects only inside the app", () => {
    expect(safeRedirect("/posts?page=2")).toBe("/posts?page=2");
    for (const bad of ["https://evil.example", "//evil.example", "/\\evil.example", "/login", 5, undefined]) {
      expect(safeRedirect(bad)).toBe("/");
    }
  });
});
