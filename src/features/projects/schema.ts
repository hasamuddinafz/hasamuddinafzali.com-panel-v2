import { z } from "zod";
import type { Project, ProjectCategory, Schemas } from "@/api/types";
import { slugRule } from "@/features/posts/schema";

export const categories: ProjectCategory[] = ["Web", "Design", "DevOps", "Research"];

const category = z.enum(["Web", "Design", "DevOps", "Research"]);

const short = z.string().max(120, "Use at most 120 characters.");

const url = z
  .string()
  .max(500, "Use at most 500 characters.")
  .refine(
    (value) => !value || /^https?:\/\/\S+$/.test(value),
    "Enter a full web address that starts with https://",
  );

/** One item on each line. */
export const toLines = (text: string) =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

export const projectSchema = z
  .object({
    title: z.string().trim().min(1, "Enter a title.").max(200, "Use at most 200 characters."),
    slug: slugRule,
    summary: z.string().max(500, "Use at most 500 characters."),
    bodyMdx: z.string().max(200_000, "The text is too long."),
    category,
    otherCategories: z.array(category),
    role: short,
    year: short,
    statusLabel: short,
    stack: z
      .string()
      .refine((v) => toLines(v).length <= 40, "Use at most 40 items.")
      .refine((v) => toLines(v).every((x) => x.length <= 80), "Each item can have 80 characters."),
    liveUrl: url,
    liveUrlLabel: short,
    repoUrl: url,
    coverMediaId: z.string().nullable(),
    galleryIds: z.array(z.string()).max(40, "Use at most 40 images."),
    needsClientApproval: z.boolean(),
    isFeatured: z.boolean(),
    seoTitle: z.string().max(70, "Use at most 70 characters."),
    seoDescription: z.string().max(170, "Use at most 170 characters."),
    ogImageMediaId: z.string().nullable(),
    problem: z.string().max(2000, "Use at most 2000 characters."),
    approach: z
      .string()
      .refine((v) => toLines(v).length <= 20, "Use at most 20 steps.")
      .refine((v) => toLines(v).every((x) => x.length <= 500), "Each step can have 500 characters."),
    outcome: z.string().max(2000, "Use at most 2000 characters."),
    compare: z.boolean(),
    beforeMediaId: z.string(),
    afterMediaId: z.string(),
    beforeLabel: z.string().max(60, "Use at most 60 characters."),
    afterLabel: z.string().max(60, "Use at most 60 characters."),
    compareAlt: z.string().max(300, "Use at most 300 characters."),
    compareCaption: z.string().max(500, "Use at most 500 characters."),
  })
  .superRefine((values, context) => {
    if (!values.compare) return;
    const required = [
      ["beforeMediaId", "Choose the first image."],
      ["afterMediaId", "Choose the second image."],
      ["beforeLabel", "Enter a label."],
      ["afterLabel", "Enter a label."],
      ["compareAlt", "Describe the images."],
    ] as const;

    for (const [field, message] of required) {
      if (!values[field].trim()) context.addIssue({ code: "custom", path: [field], message });
    }
  });

export type ProjectValues = z.infer<typeof projectSchema>;

export const emptyProject: ProjectValues = {
  title: "",
  slug: "",
  summary: "",
  bodyMdx: "",
  category: "Web",
  otherCategories: [],
  role: "",
  year: "",
  statusLabel: "",
  stack: "",
  liveUrl: "",
  liveUrlLabel: "",
  repoUrl: "",
  coverMediaId: null,
  galleryIds: [],
  needsClientApproval: false,
  isFeatured: false,
  seoTitle: "",
  seoDescription: "",
  ogImageMediaId: null,
  problem: "",
  approach: "",
  outcome: "",
  compare: false,
  beforeMediaId: "",
  afterMediaId: "",
  beforeLabel: "Before",
  afterLabel: "After",
  compareAlt: "",
  compareCaption: "",
};

export const toProjectValues = (p: Project): ProjectValues => ({
  title: p.title,
  slug: p.slug,
  summary: p.summary,
  bodyMdx: p.bodyMdx,
  category: p.category,
  otherCategories: p.otherCategories,
  role: p.role ?? "",
  year: p.year ?? "",
  statusLabel: p.statusLabel ?? "",
  stack: p.stack.join("\n"),
  liveUrl: p.liveUrl ?? "",
  liveUrlLabel: p.liveUrlLabel ?? "",
  repoUrl: p.repoUrl ?? "",
  coverMediaId: p.coverMediaId,
  galleryIds: p.galleryIds,
  needsClientApproval: p.needsClientApproval,
  isFeatured: p.isFeatured,
  seoTitle: p.seoTitle ?? "",
  seoDescription: p.seoDescription ?? "",
  ogImageMediaId: p.ogImageMediaId,
  problem: p.problem ?? "",
  approach: p.approach.join("\n"),
  outcome: p.outcome ?? "",
  compare: !!p.comparison,
  beforeMediaId: p.comparison?.beforeMediaId ?? "",
  afterMediaId: p.comparison?.afterMediaId ?? "",
  beforeLabel: p.comparison?.beforeLabel ?? "Before",
  afterLabel: p.comparison?.afterLabel ?? "After",
  compareAlt: p.comparison?.alt ?? "",
  compareCaption: p.comparison?.caption ?? "",
});

export function toProjectInput(values: ProjectValues): Schemas["ProjectInput"] {
  const {
    compare,
    beforeMediaId,
    afterMediaId,
    beforeLabel,
    afterLabel,
    compareAlt,
    compareCaption,
    ...rest
  } = values;
  const optional = (text: string) => text.trim() || null;

  return {
    ...rest,
    slug: optional(rest.slug),
    role: optional(rest.role),
    year: optional(rest.year),
    statusLabel: optional(rest.statusLabel),
    stack: toLines(rest.stack),
    liveUrl: optional(rest.liveUrl),
    liveUrlLabel: optional(rest.liveUrlLabel),
    repoUrl: optional(rest.repoUrl),
    seoTitle: optional(rest.seoTitle),
    seoDescription: optional(rest.seoDescription),
    problem: optional(rest.problem),
    approach: toLines(rest.approach),
    outcome: optional(rest.outcome),
    comparison:
      compare && beforeMediaId && afterMediaId
        ? {
            beforeMediaId,
            afterMediaId,
            beforeLabel,
            afterLabel,
            alt: compareAlt,
            caption: optional(compareCaption),
          }
        : null,
  };
}
