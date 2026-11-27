import { settingsSchema, toSettingsBody, toSettingsValues } from "./schema";

const stored = {
  siteName: "Name",
  tagline: "",
  contactEmail: null,
  socials: {},
  defaultSeoTitle: null,
  defaultSeoDescription: null,
  defaultOgImageMediaId: null,
  maintenanceMode: false,
  analyticsScript: null,
  profile: {
    roles: ["A"],
    timeZones: [{ city: "Toronto", zone: "America/Toronto" }],
    knowsAbout: [],
    location: { city: "Karabük", region: null, country: "Türkiye" },
  },
} as never;

it("keeps settings the same through the form", () => {
  const body = toSettingsBody(toSettingsValues(stored), 4);

  expect(body.version).toBe(4);
  expect(body.profile.timeZones).toEqual([{ city: "Toronto", zone: "America/Toronto" }]);
  expect(body.profile.location?.city).toBe("Karabük");
  expect(body.profile.studio).toBeNull();
});

it("explains a wrong time zone line", () => {
  const result = settingsSchema.safeParse({ ...toSettingsValues(stored), timeZones: "Toronto" });

  expect(result.error?.issues[0]?.message).toContain("City, Zone");
});
