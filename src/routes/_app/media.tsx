import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { LayoutGrid, List } from "lucide-react";
import { useEffect, useState } from "react";
import { errorMessage } from "@/api/errors";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, PageHeader } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/field";
import { Pagination } from "@/components/ui/pagination";
import { Loading } from "@/components/ui/spinner";
import { Dropzone } from "@/features/media/Dropzone";
import { MediaDetailDialog } from "@/features/media/MediaDetail";
import { mediaFoldersOptions, mediaListOptions, useUpload } from "@/features/media/queries";
import { Thumbnail } from "@/features/media/Thumbnail";
import { formatBytes, formatDate } from "@/lib/format";
import { useDebounced } from "@/lib/hooks";

type Search = { page?: number; search?: string; folder?: string; view?: "list" };

export const Route = createFileRoute("/_app/media")({
  validateSearch: (search: Record<string, unknown>): Search => ({
    page: typeof search.page === "number" && search.page > 1 ? search.page : undefined,
    search: typeof search.search === "string" && search.search ? search.search : undefined,
    folder: typeof search.folder === "string" && search.folder ? search.folder : undefined,
    view: search.view === "list" ? "list" : undefined,
  }),
  component: MediaScreen,
});

function MediaScreen() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [text, setText] = useState(search.search ?? "");
  const term = useDebounced(text.trim());
  const [selected, setSelected] = useState<string | null>(null);
  const list = useQuery(
    mediaListOptions({ page: search.page ?? 1, search: search.search, folder: search.folder, pageSize: 24 }),
  );
  const folders = useQuery(mediaFoldersOptions);
  const upload = useUpload();

  useEffect(() => {
    if (term !== (search.search ?? "")) {
      void navigate({
        search: (current) => ({ ...current, page: undefined, search: term || undefined }),
        replace: true,
      });
    }
  }, [term, search.search, navigate]);

  return (
    <>
      <PageHeader title="Media" description="Images and files for your website." />
      <div className="mb-4">
        <Dropzone
          busy={upload.isPending}
          onFiles={(files) => upload.mutate({ files, folder: search.folder })}
        />
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Input
          type="search"
          aria-label="Search files"
          placeholder="Search files"
          className="w-full sm:w-56"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <Select
          aria-label="Folder"
          className="w-auto"
          value={search.folder ?? ""}
          onChange={(event) =>
            void navigate({
              search: (current) => ({ ...current, page: undefined, folder: event.target.value || undefined }),
            })
          }
        >
          <option value="">All folders</option>
          {folders.data?.map((folder) => (
            <option key={folder}>{folder}</option>
          ))}
        </Select>
        <div role="group" aria-label="View" className="ml-auto flex gap-1">
          {(
            [
              ["Grid view", LayoutGrid, undefined],
              ["List view", List, "list"],
            ] as const
          ).map(([label, Icon, view]) => (
            <Button
              key={label}
              size="icon"
              variant={search.view === view ? "secondary" : "ghost"}
              aria-label={label}
              aria-pressed={search.view === view}
              onClick={() => void navigate({ search: (current) => ({ ...current, view }), replace: true })}
            >
              <Icon aria-hidden className="size-4" />
            </Button>
          ))}
        </div>
      </div>

      {list.isPending ? (
        <Loading label="Loading files" />
      ) : list.isError ? (
        <ErrorState message={errorMessage(list.error)} onRetry={() => void list.refetch()} />
      ) : list.data.items.length === 0 ? (
        <EmptyState
          title={search.search || search.folder ? "No files match" : "No files yet"}
          text={
            search.search || search.folder
              ? "Change the search or the folder."
              : "Upload your first image above."
          }
        />
      ) : search.view === "list" ? (
        <ul className="border-line bg-raised divide-line divide-y rounded-lg border">
          {list.data.items.map((media) => (
            <li key={media.id}>
              <button
                type="button"
                onClick={() => setSelected(media.id)}
                className="hover:bg-surface flex w-full items-center gap-3 p-2 text-left"
              >
                <Thumbnail media={media} className="size-12 shrink-0 rounded" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{media.fileName}</span>
                  <span className="text-muted block truncate text-xs">{media.altText || "No alt text"}</span>
                </span>
                <span className="text-muted hidden font-mono text-xs sm:block">
                  {formatBytes(media.sizeBytes)}
                </span>
                <span className="text-muted hidden font-mono text-xs md:block">
                  {formatDate(media.createdAt)}
                </span>
                <span className="text-muted font-mono text-xs whitespace-nowrap">
                  Used {media.usedByCount}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {list.data.items.map((media) => (
            <li key={media.id}>
              <button
                type="button"
                onClick={() => setSelected(media.id)}
                className="border-line bg-raised hover:border-accent block w-full overflow-hidden rounded-lg border text-left transition-colors duration-150"
              >
                <Thumbnail media={media} className="aspect-square w-full" />
                <span className="block truncate px-2 pt-1.5 text-xs font-medium">{media.fileName}</span>
                <span className="text-muted block px-2 pb-1.5 font-mono text-[0.65rem]">
                  Used {media.usedByCount}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {list.data && (
        <Pagination
          page={list.data.page}
          pageSize={list.data.pageSize}
          total={list.data.total}
          onPage={(page) => void navigate({ search: (current) => ({ ...current, page }) })}
        />
      )}
      <MediaDetailDialog id={selected} onClose={() => setSelected(null)} />
    </>
  );
}
