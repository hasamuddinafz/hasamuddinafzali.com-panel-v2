import { z } from "zod";

export const pageSchema = z.object({
  title: z.string().trim().min(1, "Enter a title.").max(200, "Use at most 200 characters."),
  description: z.string().max(300, "Use at most 300 characters."),
  bodyMdx: z.string().max(200_000, "The text is too long."),
  dataJson: z
    .string()
    .max(50_000, "The data is too long.")
    .refine((value) => {
      if (!value.trim()) return true;
      try {
        const parsed: unknown = JSON.parse(value);
        return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed);
      } catch {
        return false;
      }
    }, "The extra data must be a JSON object."),
});

export type PageValues = z.infer<typeof pageSchema>;

/** Shows stored JSON on several lines, so it can be edited. */
export function prettyJson(json: string | null): string {
  if (!json) return "";
  try {
    return JSON.stringify(JSON.parse(json), null, 2);
  } catch {
    return json;
  }
}
