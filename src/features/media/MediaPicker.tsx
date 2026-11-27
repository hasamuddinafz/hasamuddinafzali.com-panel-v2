import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { errorMessage } from "@/api/errors";
import type { Media } from "@/api/types";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/field";
import { Pagination } from "@/components/ui/pagination";
import { Loading } from "@/components/ui/spinner";
import { cx } from "@/lib/format";
import { useDebounced } from "@/lib/hooks";
import { Dropzone } from "./Dropzone";
import { mediaListOptions, useUpload } from "./queries";
import { Thumbnail } from "./Thumbnail";

/** Chooses images from the media library, with upload in the same place. */
export function MediaPicker({
  open,
  onOpenChange,
  onPick,
  multiple = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPick: (media: Media[]) => void;
  multiple?: boolean;
}) {
  const [selected, setSelected] = useState<Media[]>([]);
  const close = (next: boolean) => {
    if (!next) setSelected([]);
    onOpenChange(next);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={close}
      size="xl"
      title={multiple ? "Choose images" : "Choose an image"}
      footer={
        <>
          <Button onClick={() => close(false)}>Cancel</Button>
          <Button
            variant="primary"
            disabled={selected.length === 0}
            onClick={() => {
              onPick(selected);
              close(false);
            }}
          >
            {multiple && selected.length > 1 ? `Use ${selected.length} images` : "Use image"}
          </Button>
        </>
      }
    >
      <PickerBody selected={selected} setSelected={setSelected} multiple={multiple} />
    </Dialog>
  );
}

function PickerBody({
  selected,
  setSelected,
  multiple,
}: {
  selected: Media[];
  setSelected: (update: (current: Media[]) => Media[]) => void;
  multiple: boolean;
}) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const term = useDebounced(search);
  const list = useQuery(
    mediaListOptions({ page, search: term || undefined, imagesOnly: true, pageSize: 18 }),
  );
  const upload = useUpload();

  const toggle = (media: Media) =>
    setSelected((current) => {
      if (current.some((x) => x.id === media.id)) return current.filter((x) => x.id !== media.id);
      return multiple ? [...current, media] : [media];
    });

  return (
    <div className="flex flex-col gap-3">
      <Input
        type="search"
        aria-label="Search images"
        placeholder="Search by name or alt text"
        value={search}
        onChange={(event) => {
          setSearch(event.target.value);
          setPage(1);
        }}
      />
      <Dropzone busy={upload.isPending} onFiles={(files) => upload.mutate({ files })} />
      {list.isPending ? (
        <Loading label="Loading images" />
      ) : list.isError ? (
        <ErrorState message={errorMessage(list.error)} onRetry={() => void list.refetch()} />
      ) : list.data.items.length === 0 ? (
        <EmptyState title="No images found" text="Upload an image above, or change the search." />
      ) : (
        <>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {list.data.items.map((media) => {
              const active = selected.some((x) => x.id === media.id);

              return (
                <li key={media.id}>
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggle(media)}
                    className={cx(
                      "block w-full overflow-hidden rounded-md border-2 text-left",
                      active ? "border-accent" : "border-transparent",
                    )}
                  >
                    <Thumbnail media={media} className="aspect-square w-full" />
                    <span className="block truncate px-1 py-1 text-xs">{media.fileName}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <Pagination page={page} pageSize={18} total={list.data.total} onPage={setPage} />
        </>
      )}
    </div>
  );
}
