import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import type { ColumnDef } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { api, unwrap } from "@/api/client";
import { errorMessage } from "@/api/errors";
import type { ContentStatus, PostListItem } from "@/api/types";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, PageHeader } from "@/components/ui/card";
import { useConfirm } from "@/components/ui/confirm";
import { DataTable } from "@/components/ui/data-table";
import { Input, Select } from "@/components/ui/field";
import { Pagination } from "@/components/ui/pagination";
import { Loading } from "@/components/ui/spinner";
import { runForEach } from "@/features/editor/bulk";
import { postListOptions, tagsOptions, type PostSearch } from "@/features/posts/queries";
import { formatDateTime } from "@/lib/format";
import { useDebounced } from "@/lib/hooks";

const statuses: ContentStatus[] = ["Draft", "Scheduled", "Published", "Archived"];

export const Route = createFileRoute("/_app/posts/")({
  validateSearch: (search: Record<string, unknown>): PostSearch => ({
    page: typeof search.page === "number" && search.page > 1 ? search.page : undefined,
    search: typeof search.search === "string" && search.search ? search.search : undefined,
    status: statuses.find((x) => x === search.status),
    tag: typeof search.tag === "string" && search.tag ? search.tag : undefined,
    sort: typeof search.sort === "string" ? search.sort : undefined,
  }),
  component: Posts,
});

const columns: ColumnDef<PostListItem, unknown>[] = [
  {
    id: "title",
    header: "Title",
    enableHiding: false,
    meta: { sortKey: "title", className: "min-w-56" },
    cell: ({ row }) => (
      <Link
        to="/posts/$id"
        params={{ id: row.original.id }}
        className="hover:text-accent font-medium underline-offset-2 hover:underline"
      >
        {row.original.title}
      </Link>
    ),
  },
  {
    id: "status",
    header: "Status",
    meta: { label: "Status", sortKey: "status" },
    cell: ({ row }) => <StatusBadge status={row.original.status} />,
  },
  {
    id: "tags",
    header: "Tags",
    meta: { label: "Tags" },
    cell: ({ row }) => (
      <div className="flex flex-wrap gap-1">
        {row.original.tags.map((tag) => (
          <Badge key={tag.id}>{tag.name}</Badge>
        ))}
      </div>
    ),
  },
  {
    id: "publishedAt",
    header: "Published",
    meta: { label: "Published", sortKey: "publishedAt", className: "whitespace-nowrap" },
    cell: ({ row }) =>
      row.original.status === "Scheduled"
        ? formatDateTime(row.original.scheduledFor)
        : formatDateTime(row.original.publishedAt),
  },
  {
    id: "updatedAt",
    header: "Updated",
    meta: { label: "Updated", sortKey: "updatedAt", className: "whitespace-nowrap" },
    cell: ({ row }) => formatDateTime(row.original.updatedAt),
  },
  {
    id: "reading",
    header: "Read time",
    meta: { label: "Read time", className: "whitespace-nowrap" },
    cell: ({ row }) => `${row.original.readingTimeMinutes} min`,
  },
];

function Posts() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const [text, setText] = useState(search.search ?? "");
  const term = useDebounced(text.trim());
  const list = useQuery(postListOptions(search));
  const tags = useQuery(tagsOptions);
  const filtered = !!(search.search || search.status || search.tag);

  const update = (next: Partial<PostSearch>) =>
    void navigate({ search: (current) => ({ ...current, page: undefined, ...next }), replace: true });

  useEffect(() => {
    if (term !== (search.search ?? "")) {
      void navigate({
        search: (current) => ({ ...current, page: undefined, search: term || undefined }),
        replace: true,
      });
    }
  }, [term, search.search, navigate]);

  const bulk = useMutation({
    mutationFn: async ({
      items,
      kind,
    }: {
      items: PostListItem[];
      kind: "publish" | "unpublish" | "delete";
    }) => {
      await runForEach(
        items,
        (x) => x.title,
        (x) =>
          kind === "delete"
            ? unwrap(api.DELETE("/api/v1/admin/posts/{id}", { params: { path: { id: x.id } } }))
            : unwrap(api.POST(`/api/v1/admin/posts/{id}/${kind}`, { params: { path: { id: x.id } } })),
      );
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["posts"] }),
  });

  const ask = async (items: PostListItem[], kind: "publish" | "unpublish" | "delete", clear: () => void) => {
    const names =
      items
        .slice(0, 5)
        .map((x) => `"${x.title}"`)
        .join(", ") + (items.length > 5 ? " and more" : "");
    const words = {
      publish: ["Publish these posts?", `These go online: ${names}.`, "Publish"],
      unpublish: ["Unpublish these posts?", `These go back to drafts: ${names}.`, "Unpublish"],
      delete: ["Move to trash?", `These move to the trash: ${names}.`, "Move to trash"],
    }[kind] as [string, string, string];

    if (
      await confirm({
        title: words[0],
        message: words[1],
        confirmLabel: words[2],
        danger: kind !== "publish",
      })
    ) {
      bulk.mutate({ items, kind });
      clear();
    }
  };

  const newPost = useMemo(
    () => (
      <Button asChild variant="primary">
        <Link to="/posts/$id" params={{ id: "new" }}>
          <Plus aria-hidden className="size-4" />
          New post
        </Link>
      </Button>
    ),
    [],
  );

  return (
    <>
      <PageHeader title="Posts" description="Your blog." actions={newPost} />
      {list.isPending ? (
        <Loading label="Loading posts" />
      ) : list.isError ? (
        <ErrorState message={errorMessage(list.error)} onRetry={() => void list.refetch()} />
      ) : list.data.total === 0 && !filtered ? (
        <EmptyState
          title="No posts yet"
          text="Write your first post. It stays a draft until you publish it."
          action={newPost}
        />
      ) : (
        <>
          <DataTable
            name="Posts"
            data={list.data.items}
            columns={columns}
            sort={search.sort ?? "-updatedAt"}
            onSort={(sort) => update({ sort })}
            toolbar={
              <>
                <Input
                  type="search"
                  aria-label="Search posts"
                  placeholder="Search posts"
                  className="w-full sm:w-56"
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                />
                <Select
                  aria-label="Filter by status"
                  className="w-auto"
                  value={search.status ?? ""}
                  onChange={(event) =>
                    update({ status: (event.target.value || undefined) as ContentStatus | undefined })
                  }
                >
                  <option value="">All statuses</option>
                  {statuses.map((status) => (
                    <option key={status}>{status}</option>
                  ))}
                </Select>
                <Select
                  aria-label="Filter by tag"
                  className="w-auto"
                  value={search.tag ?? ""}
                  onChange={(event) => update({ tag: event.target.value || undefined })}
                >
                  <option value="">All tags</option>
                  {tags.data?.map((tag) => (
                    <option key={tag.id} value={tag.slug}>
                      {tag.name}
                    </option>
                  ))}
                </Select>
              </>
            }
            bulkActions={(selected, clear) => (
              <>
                <Button
                  size="sm"
                  disabled={bulk.isPending}
                  onClick={() => void ask(selected, "publish", clear)}
                >
                  Publish
                </Button>
                <Button
                  size="sm"
                  disabled={bulk.isPending}
                  onClick={() => void ask(selected, "unpublish", clear)}
                >
                  Unpublish
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  disabled={bulk.isPending}
                  onClick={() => void ask(selected, "delete", clear)}
                >
                  Move to trash
                </Button>
              </>
            )}
          />
          {list.data.total === 0 && (
            <p className="text-muted mt-4 text-center text-sm">No posts match these filters.</p>
          )}
          <Pagination
            page={list.data.page}
            pageSize={list.data.pageSize}
            total={list.data.total}
            onPage={(page) => void navigate({ search: (current) => ({ ...current, page }) })}
          />
        </>
      )}
    </>
  );
}
