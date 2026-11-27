import { Upload } from "lucide-react";
import { useId, useState } from "react";
import { ACCEPTED_FILES } from "@/api/upload";
import { Spinner } from "@/components/ui/spinner";
import { cx } from "@/lib/format";

/** Drag files here, or choose them with the button. */
export function Dropzone({ onFiles, busy }: { onFiles: (files: File[]) => void; busy: boolean }) {
  const [over, setOver] = useState(false);
  const id = useId();

  return (
    <label
      htmlFor={id}
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        if (event.dataTransfer.files.length) onFiles([...event.dataTransfer.files]);
      }}
      className={cx(
        "has-focus-visible:outline-accent flex cursor-pointer flex-col items-center gap-2 rounded-lg border border-dashed px-4 py-6 text-center transition-colors duration-150 has-focus-visible:outline-2",
        over ? "border-accent bg-surface" : "border-line",
      )}
    >
      {busy ? <Spinner label="Uploading" /> : <Upload aria-hidden className="text-muted size-5" />}
      <span className="text-sm font-medium">{busy ? "Uploading" : "Drop files here or choose files"}</span>
      <span className="text-muted text-xs">JPG, PNG, WebP, AVIF, GIF or PDF, up to 15 MB each.</span>
      <input
        id={id}
        type="file"
        multiple
        accept={ACCEPTED_FILES}
        disabled={busy}
        className="sr-only"
        onChange={(event) => {
          if (event.target.files?.length) onFiles([...event.target.files]);
          event.target.value = "";
        }}
      />
    </label>
  );
}
