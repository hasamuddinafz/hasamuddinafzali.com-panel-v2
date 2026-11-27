import type { Schemas } from "@/api/types";

export type CvSectionName = Schemas["CvSection"];

export type FieldSpec = {
  name: string;
  label: string;
  kind?: "text" | "area" | "lines" | "number" | "url";
  required?: boolean;
  max?: number;
};

export type SectionSpec = {
  section: CvSectionName;
  key: "experience" | "education" | "skills" | "languages" | "publications" | "certificates" | "projects";
  title: string;
  one: string;
  titleField: string;
  fields: FieldSpec[];
};

const text = (name: string, label: string, extra: Partial<FieldSpec> = {}): FieldSpec => ({
  name,
  label,
  max: 200,
  ...extra,
});

export const sections: SectionSpec[] = [
  {
    section: "Experience",
    key: "experience",
    title: "Experience",
    one: "experience",
    titleField: "organization",
    fields: [
      text("organization", "Organization", { required: true }),
      text("title", "Role"),
      text("location", "Place"),
      text("period", "Period"),
      { name: "points", label: "What you did, one point on each line", kind: "lines", max: 500 },
    ],
  },
  {
    section: "Education",
    key: "education",
    title: "Education",
    one: "education",
    titleField: "degree",
    fields: [
      text("degree", "Degree", { required: true }),
      text("school", "School"),
      text("period", "Period"),
      { name: "details", label: "Details", kind: "area", max: 2000 },
    ],
  },
  {
    section: "Skills",
    key: "skills",
    title: "Skills",
    one: "skill group",
    titleField: "name",
    fields: [
      text("name", "Group name", { required: true }),
      { name: "items", label: "Skills, one on each line", kind: "lines", max: 200 },
    ],
  },
  {
    section: "Projects",
    key: "projects",
    title: "Selected projects",
    one: "project",
    titleField: "name",
    fields: [
      text("name", "Name", { required: true }),
      text("url", "Web address", { kind: "url", max: 500 }),
      { name: "description", label: "Short description", kind: "area", required: true, max: 2000 },
    ],
  },
  {
    section: "Publications",
    key: "publications",
    title: "Publications",
    one: "publication",
    titleField: "title",
    fields: [
      text("title", "Title", { required: true, max: 500 }),
      text("paperTitle", "Paper title", { max: 500 }),
      text("venue", "Published in", { required: true, max: 500 }),
      { name: "year", label: "Year", kind: "number" },
      text("doi", "DOI"),
      text("url", "Web address", { kind: "url", max: 500 }),
      text("coAuthors", "Co authors", { max: 500 }),
    ],
  },
  {
    section: "Certificates",
    key: "certificates",
    title: "Certificates",
    one: "certificate",
    titleField: "name",
    fields: [
      text("name", "Name", { required: true }),
      text("issuer", "Given by"),
      { name: "year", label: "Year", kind: "number" },
      text("url", "Web address", { kind: "url", max: 500 }),
    ],
  },
  {
    section: "Languages",
    key: "languages",
    title: "Languages",
    one: "language",
    titleField: "name",
    fields: [text("name", "Language", { required: true }), text("level", "Level")],
  },
];

/** An entry in the form. Every value is text, and the key keeps it apart from the others. */
export type Draft = { key: string; id: string | null; values: Record<string, string> };

type Item = Record<string, unknown> & { id?: string | null };

export function toDrafts(spec: SectionSpec, items: Item[]): Draft[] {
  return items.map((item) => ({
    key: item.id ?? crypto.randomUUID(),
    id: item.id ?? null,
    values: Object.fromEntries(
      spec.fields.map((field) => {
        const value = item[field.name];
        return [field.name, Array.isArray(value) ? value.join("\n") : value == null ? "" : String(value)];
      }),
    ),
  }));
}

export const newDraft = (spec: SectionSpec): Draft => ({
  key: crypto.randomUUID(),
  id: null,
  values: Object.fromEntries(spec.fields.map((field) => [field.name, ""])),
});

export function toItems(spec: SectionSpec, drafts: Draft[]): Item[] {
  return drafts.map((draft) => {
    const item: Item = { id: draft.id };

    for (const field of spec.fields) {
      const value = (draft.values[field.name] ?? "").trim();
      item[field.name] =
        field.kind === "lines"
          ? value
              .split("\n")
              .map((x) => x.trim())
              .filter(Boolean)
          : field.kind === "number"
            ? value
              ? Number(value)
              : null
            : field.required
              ? value
              : value || null;
    }

    return item;
  });
}

/** Messages by field, such as "0.organization". */
export function validate(spec: SectionSpec, drafts: Draft[]): Record<string, string> {
  const errors: Record<string, string> = {};

  drafts.forEach((draft, index) => {
    for (const field of spec.fields) {
      const value = (draft.values[field.name] ?? "").trim();
      const key = `${index}.${field.name}`;

      if (field.required && !value) errors[key] = "This field is required.";
      else if (field.kind === "url" && value && !/^https?:\/\/\S+$/.test(value))
        errors[key] = "Enter a full web address that starts with https://";
      else if (field.kind === "number" && value && !/^(19|20|21)\d\d$/.test(value))
        errors[key] = "Enter a valid year.";
      else if (
        field.max &&
        value.split(field.kind === "lines" ? "\n" : "\u0000").some((x) => x.length > field.max!)
      )
        errors[key] = `Use at most ${field.max} characters.`;
    }
  });

  return errors;
}
