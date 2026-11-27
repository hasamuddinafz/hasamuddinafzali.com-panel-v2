import { z } from "zod";
import type { Post, Schemas } from "@/api/types";

export const slugRule = z
  .string()
  .max(160, "Use at most 160 characters.")
  .regex(/^([a-z0-9]+(-[a-z0-9]+)*)?$/, "Use lower case letters, numbers and single hyphens.");

export const postSchema = z.object({
  title: z.string().trim().min(1, "Enter a title.").max(200, "Use at most 200 characters."),
  slug: slugRule,
  excerpt: z.string().max(500, "Use at most 500 characters."),
  bodyMdx: z.string().max(200_000, "The text is too long."),
  coverMediaId: z.string().nullable(),
  tagIds: z.array(z.string()).max(12, "Use at most 12 tags."),
  seoTitle: z.string().max(70, "Use at most 70 characters."),
  seoDescription: z.string().max(170, "Use at most 170 characters."),
  ogImageMediaId: z.string().nullable(),
  isFeatured: z.boolean(),
});

export type PostValues = z.infer<typeof postSchema>;

export const emptyPost: PostValues = {
  title: "",
  slug: "",
  excerpt: "",
  bodyMdx: "",
  coverMediaId: null,
  tagIds: [],
  seoTitle: "",
  seoDescription: "",
  ogImageMediaId: null,
  isFeatured: false,
};

export const toPostValues = (post: Post): PostValues => ({
  title: post.title,
  slug: post.slug,
  excerpt: post.excerpt,
  bodyMdx: post.bodyMdx,
  coverMediaId: post.coverMediaId,
  tagIds: post.tags.map((x) => x.id),
  seoTitle: post.seoTitle ?? "",
  seoDescription: post.seoDescription ?? "",
  ogImageMediaId: post.ogImageMediaId,
  isFeatured: post.isFeatured,
});

export const toPostInput = (values: PostValues): Schemas["PostInput"] => ({
  ...values,
  slug: values.slug || null,
  seoTitle: values.seoTitle || null,
  seoDescription: values.seoDescription || null,
});
