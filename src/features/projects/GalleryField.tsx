import { ImagePlus, X } from "lucide-react";
import { useState } from "react";
import type { Media } from "@/api/types";
import { Button } from "@/components/ui/button";
import { SortableList } from "@/components/ui/sortable";
import { MediaPicker } from "@/features/media/MediaPicker";
import { Thumbnail } from "@/features/media/Thumbnail";

/** The images of a project, in the order they are shown. */
export function GalleryField({
  images,
  onChange,
  error,
}: {
  images: Media[];
  onChange: (images: Media[]) => void;
  error?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex flex-col gap-3">
      {images.length === 0 ? (
        <p className="text-muted text-sm">No images yet.</p>
      ) : (
        <SortableList
          items={images}
          getId={(x) => x.id}
          getName={(x) => x.altText || x.fileName}
          onReorder={onChange}
        >
          {(image, index, handle) => (
            <div className="border-line bg-bg flex items-center gap-2 rounded-md border p-1.5">
              {handle}
              <Thumbnail media={image} className="size-14 shrink-0 rounded" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm">{image.fileName}</p>
                <p className="text-muted truncate text-xs">{image.altText || "No alt text"}</p>
              </div>
              <Button
                size="icon"
                variant="ghost"
                aria-label={`Remove image ${index + 1}, ${image.fileName}, from the gallery`}
                onClick={() => onChange(images.filter((x) => x.id !== image.id))}
              >
                <X aria-hidden className="size-4" />
              </Button>
            </div>
          )}
        </SortableList>
      )}
      <Button size="sm" className="self-start" onClick={() => setOpen(true)}>
        <ImagePlus aria-hidden className="size-4" />
        Add images
      </Button>
      {error && (
        <p role="alert" className="text-danger-text text-xs">
          {error}
        </p>
      )}
      <MediaPicker
        open={open}
        onOpenChange={setOpen}
        multiple
        onPick={(picked) =>
          onChange([...images, ...picked.filter((x) => !images.some((y) => y.id === x.id))])
        }
      />
    </div>
  );
}
