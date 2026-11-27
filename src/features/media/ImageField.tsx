import { ImagePlus, X } from "lucide-react";
import { useState } from "react";
import type { Media } from "@/api/types";
import { Button } from "@/components/ui/button";
import { MediaPicker } from "./MediaPicker";
import { Thumbnail } from "./Thumbnail";

/** Chooses one image, such as a cover. */
export function ImageField({
  label,
  value,
  onChange,
  error,
}: {
  label: string;
  value: Media | null;
  onChange: (media: Media | null) => void;
  error?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      <legend className="mb-1.5 text-sm font-medium">{label}</legend>
      {value && (
        <figure className="border-line overflow-hidden rounded-md border">
          <Thumbnail media={value} className="aspect-video w-full" />
          <figcaption className="text-muted truncate px-2 py-1 text-xs">
            {value.altText || "No alt text. Add it in the media library."}
          </figcaption>
        </figure>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          onClick={() => setOpen(true)}
          aria-label={`${value ? "Change" : "Choose"} ${label}`}
        >
          <ImagePlus aria-hidden className="size-4" />
          {value ? "Change" : "Choose"}
        </Button>
        {value && (
          <Button size="sm" variant="ghost" onClick={() => onChange(null)} aria-label={`Remove ${label}`}>
            <X aria-hidden className="size-4" />
            Remove
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-danger-text text-xs">
          {error}
        </p>
      )}
      <MediaPicker open={open} onOpenChange={setOpen} onPick={(media) => onChange(media[0] ?? null)} />
    </fieldset>
  );
}
