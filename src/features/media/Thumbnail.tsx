import { FileText } from "lucide-react";
import type { Media } from "@/api/types";
import { cx } from "@/lib/format";

/** The smallest WebP copy of an image, or an icon for other files. */
export function thumbnailUrl(media: Media): string | null {
  if (!media.mimeType.startsWith("image/")) return null;
  return (
    media.variants.filter((x) => x.format === "webp").sort((a, b) => a.width - b.width)[0]?.url ?? media.url
  );
}

export function Thumbnail({ media, className }: { media: Media; className?: string }) {
  const url = thumbnailUrl(media);

  return url ? (
    <img
      src={url}
      alt={media.altText || media.fileName}
      loading="lazy"
      crossOrigin="anonymous"
      className={cx("bg-surface object-cover", className)}
      style={
        media.blurDataUrl
          ? { backgroundImage: `url(${media.blurDataUrl})`, backgroundSize: "cover" }
          : undefined
      }
    />
  ) : (
    <span className={cx("bg-surface text-muted flex items-center justify-center", className)}>
      <FileText aria-hidden className="size-6" />
      <span className="sr-only">{media.fileName}</span>
    </span>
  );
}
