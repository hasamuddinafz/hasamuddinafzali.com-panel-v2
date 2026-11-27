const dateTime = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeStyle: "short" });
const date = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium" });
const relative = new Intl.RelativeTimeFormat("en-CA", { numeric: "auto" });

export const formatDateTime = (value?: string | null) =>
  value ? dateTime.format(new Date(value)) : "Not set";

export const formatDate = (value?: string | null) => (value ? date.format(new Date(value)) : "Not set");

export function formatRelative(value: string, now = Date.now()): string {
  const seconds = Math.round((new Date(value).getTime() - now) / 1000);
  const steps: [Intl.RelativeTimeFormatUnit, number][] = [
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ];

  if (Math.abs(seconds) >= 86400 * 30) return formatDate(value);

  for (const [unit, size] of steps) {
    if (Math.abs(seconds) >= size) return relative.format(Math.round(seconds / size), unit);
  }

  return "just now";
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let unit = 0;

  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }

  return `${value.toFixed(value < 10 ? 1 : 0)} ${units[unit]}`;
}

/** The same rule as the server: 200 words each minute, at least one minute. */
export function textStats(text: string) {
  const words = text.split(/\s+/).filter(Boolean).length;
  return { words, minutes: Math.max(1, Math.ceil(words / 200)) };
}

/** A value for a datetime-local input, in the browser's time zone. */
export function toLocalInput(value: Date): string {
  const shifted = new Date(value.getTime() - value.getTimezoneOffset() * 60_000);
  return shifted.toISOString().slice(0, 16);
}

const labels: Record<string, string> = {
  JobOpportunity: "Job opportunity",
  Freelance: "Freelance",
  Other: "Other",
  DevOps: "DevOps",
  SiteSettings: "Site settings",
  ContactMessage: "Message",
  MediaAsset: "Media file",
  NavItem: "Menu link",
  CvProfile: "CV profile",
  CvExperience: "CV experience",
  CvEducation: "CV education",
  CvSkillGroup: "CV skills",
  CvLanguage: "CV language",
  CvPublication: "CV publication",
  CvCertificate: "CV certificate",
  CvProject: "CV project",
};

/** "login_failed" and "JobOpportunity" become readable words. */
export function humanize(value: string): string {
  const known = labels[value];
  if (known) return known;
  const words = value.replace(/_/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2");
  return words.charAt(0).toUpperCase() + words.slice(1).toLowerCase();
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ı/g, "i")
    .replace(/['’.]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 160);
}

export const cx = (...classes: (string | false | null | undefined)[]) => classes.filter(Boolean).join(" ");
