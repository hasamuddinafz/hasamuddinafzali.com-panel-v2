import { z } from "zod";
import type { Schemas } from "@/api/types";
import { toLines } from "@/features/projects/schema";

const text = (max: number) => z.string().max(max, `Use at most ${max} characters.`);
const url = text(300).refine(
  (value) => !value || /^https?:\/\/\S+$/.test(value),
  "Enter a full web address that starts with https://",
);
const lines = (max: number) =>
  z
    .string()
    .refine((v) => toLines(v).length <= max, `Use at most ${max} lines.`)
    .refine((v) => toLines(v).every((x) => x.length <= 80), "Each line can have 80 characters.");

export const settingsSchema = z.object({
  siteName: z.string().trim().min(1, "Enter the site name.").max(120, "Use at most 120 characters."),
  tagline: text(300),
  contactEmail: z
    .string()
    .max(254)
    .refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Enter a valid email address."),
  linkedIn: url,
  gitHub: url,
  behance: url,
  instagram: url,
  youTube: url,
  x: url,
  defaultSeoTitle: text(70),
  defaultSeoDescription: text(170),
  defaultOgImageMediaId: z.string().nullable(),
  maintenanceMode: z.boolean(),
  analyticsScript: text(4000),
  firstName: text(80),
  lastName: text(80),
  roles: lines(10),
  description: text(500),
  status: text(120),
  availability: text(200),
  locationCity: text(80),
  locationCountry: text(80),
  originCity: text(80),
  originCountry: text(80),
  destinationCity: text(80),
  destinationRegion: text(80),
  destinationCountry: text(80),
  studioName: text(80),
  studioUrl: url,
  timeZones: lines(6).refine(
    (v) => toLines(v).every((line) => /^[^,]+,\s*[A-Za-z_]+\/[A-Za-z_/+-]+$/.test(line)),
    "Write each line as City, Zone. For example Toronto, America/Toronto",
  ),
  knowsAbout: lines(60),
});

export type SettingsValues = z.infer<typeof settingsSchema>;

export function toSettingsValues(s: Schemas["SettingsDto"]): SettingsValues {
  const p = s.profile;

  return {
    siteName: s.siteName,
    tagline: s.tagline,
    contactEmail: s.contactEmail ?? "",
    linkedIn: s.socials.linkedIn ?? "",
    gitHub: s.socials.gitHub ?? "",
    behance: s.socials.behance ?? "",
    instagram: s.socials.instagram ?? "",
    youTube: s.socials.youTube ?? "",
    x: s.socials.x ?? "",
    defaultSeoTitle: s.defaultSeoTitle ?? "",
    defaultSeoDescription: s.defaultSeoDescription ?? "",
    defaultOgImageMediaId: s.defaultOgImageMediaId,
    maintenanceMode: s.maintenanceMode,
    analyticsScript: s.analyticsScript ?? "",
    firstName: p.firstName ?? "",
    lastName: p.lastName ?? "",
    roles: p.roles.join("\n"),
    description: p.description ?? "",
    status: p.status ?? "",
    availability: p.availability ?? "",
    locationCity: p.location?.city ?? "",
    locationCountry: p.location?.country ?? "",
    originCity: p.origin?.city ?? "",
    originCountry: p.origin?.country ?? "",
    destinationCity: p.destination?.city ?? "",
    destinationRegion: p.destination?.region ?? "",
    destinationCountry: p.destination?.country ?? "",
    studioName: p.studio?.name ?? "",
    studioUrl: p.studio?.url ?? "",
    timeZones: p.timeZones.map((z) => `${z.city}, ${z.zone}`).join("\n"),
    knowsAbout: p.knowsAbout.join("\n"),
  };
}

export function toSettingsBody(v: SettingsValues, version: number): Schemas["UpdateSettingsCommand"] {
  const optional = (value: string) => value.trim() || null;
  const place = (city: string, country: string, region = "") =>
    city.trim() && country.trim()
      ? { city: city.trim(), region: optional(region), country: country.trim() }
      : null;

  return {
    version,
    siteName: v.siteName,
    tagline: v.tagline,
    contactEmail: optional(v.contactEmail),
    socials: {
      linkedIn: optional(v.linkedIn),
      gitHub: optional(v.gitHub),
      behance: optional(v.behance),
      instagram: optional(v.instagram),
      youTube: optional(v.youTube),
      x: optional(v.x),
    },
    defaultSeoTitle: optional(v.defaultSeoTitle),
    defaultSeoDescription: optional(v.defaultSeoDescription),
    defaultOgImageMediaId: v.defaultOgImageMediaId,
    maintenanceMode: v.maintenanceMode,
    analyticsScript: optional(v.analyticsScript),
    profile: {
      firstName: optional(v.firstName),
      lastName: optional(v.lastName),
      roles: toLines(v.roles),
      description: optional(v.description),
      status: optional(v.status),
      availability: optional(v.availability),
      location: place(v.locationCity, v.locationCountry),
      origin: place(v.originCity, v.originCountry),
      destination: place(v.destinationCity, v.destinationCountry, v.destinationRegion),
      studio: v.studioName.trim() ? { name: v.studioName.trim(), url: optional(v.studioUrl) } : null,
      timeZones: toLines(v.timeZones).map((line) => {
        const [city = "", zone = ""] = line.split(",").map((x) => x.trim());
        return { city, zone };
      }),
      knowsAbout: toLines(v.knowsAbout),
    },
  };
}
