import { useWatch, type Control, type UseFormRegister } from "react-hook-form";
import type { Media } from "@/api/types";
import { Card } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/field";
import { ImageField } from "@/features/media/ImageField";
import { WEBSITE_URL } from "@/lib/env";

export type SeoValues = { seoTitle: string; seoDescription: string; title: string; slug: string };

/** The title, text and picture that search engines and social sites show. */
export function SeoPanel({
  control,
  register,
  image,
  onImage,
  basePath,
  fallbackDescription,
  errors,
}: {
  // The panel works with any form that has these fields.
  control: Control<SeoValues>;
  register: UseFormRegister<SeoValues>;
  image: Media | null;
  onImage: (media: Media | null) => void;
  basePath: string;
  fallbackDescription: string;
  errors: Partial<Record<keyof SeoValues | "ogImageMediaId", string>>;
}) {
  const [seoTitle, seoDescription, title, slug] = useWatch({
    control,
    name: ["seoTitle", "seoDescription", "title", "slug"],
  });

  return (
    <Card title="Search and sharing">
      <div className="flex flex-col gap-4">
        <div className="border-line bg-bg rounded-md border p-3">
          <p className="label-mono mb-1">Search preview</p>
          <p className="text-accent truncate text-sm font-medium">{seoTitle || title || "Title"}</p>
          <p className="text-success-text truncate text-xs">
            {WEBSITE_URL.replace(/^https?:\/\//, "")}
            {basePath}/{slug}
          </p>
          <p className="text-muted line-clamp-2 text-xs">
            {seoDescription || fallbackDescription || "Add a short description."}
          </p>
        </div>
        <Field label="Search title" count={seoTitle?.length} max={70} error={errors.seoTitle}>
          {(props) => <Input {...props} placeholder={title} {...register("seoTitle")} />}
        </Field>
        <Field
          label="Search description"
          count={seoDescription?.length}
          max={170}
          error={errors.seoDescription}
        >
          {(props) => <Textarea {...props} {...register("seoDescription")} />}
        </Field>
        <ImageField label="Sharing image" value={image} onChange={onImage} error={errors.ogImageMediaId} />
      </div>
    </Card>
  );
}
