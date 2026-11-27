import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import type { ColumnDef } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { api, unwrap } from "@/api/client";
import { errorMessage } from "@/api/errors";
import type { ContentStatus, ProjectListItem } from "@/api/types";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, PageHeader } from "@/components/ui/card";
import { useConfirm } from "@/components/ui/confirm";
import { DataTable } from "@/components/ui/data-table";
import { Input, Select } from "@/components/ui/field";
import { Pagination } from "@/components/ui/pagination";
import { SortableList } from "@/components/ui/sortable";
import { Loading } from "@/components/ui/spinner";
import { runForEach } from "@/features/editor/bulk";
import { projectListOptions, projectOrderOptions, type ProjectSearch } from "@/features/projects/queries";
import { categories } from "@/features/projects/schema";
import { cx, formatDateTime, humanize } from "@/lib/format";
import { useDebounced } from "@/lib/hooks";

const statuses: ContentStatus[] = ["Draft", "Scheduled", "Published", "Archived"];

export const Route = createFileRoute("/_app/projects/")({
  validateSearch: (search: Record<string, unknown>): ProjectSearch => ({
    page: typeof search.page === "number" && search.page > 1 ? search.page : undefined,
    search: typeof search.search === "string" && search.search ? search.search : undefined,
    status: statuses.find((x) => x === search.status),
    category: categories.find((x) => x === search.category),
    sort: typeof search.sort === "string" ? search.sort : undefined,
    view: search.view === "order" ? "order" : undefined,
  }),
  component: Projects,
});

const columns: ColumnDef<ProjectListItem, unknown>[] = [
  {
    id: "title",
    header: "Title",
    enableHiding: false,
    meta: { sortKey: "title", className: "min-w-56" },
    cell: ({ row }) => (
      <span className="flex flex-wrap items-center gap-2">
        <Link
          to="/projects/$id"
          params={{ id: row.original.id }}
          className="hover:text-accent font-medium underline-offset-2 hover:underline"
        >
          {row.original.title}
        </Link>
        {row.original.needsClientApproval && <Badge tone="warning">Needs approval</Badge>}
        {row.original.isFeatured && <Badge tone="accent">Featured</Badge>}
      </span>
    ),
  },
  {
    id: "status",
    header: "Status",
    meta: { label: "Status", sortKey: "status" },
    cell: ({ row }) => <StatusBadge status={row.original.status} />,
  },
  {
    id: "category",
    header: "Category",
    meta: { label: "Category", sortKey: "category" },
    cell: ({ row }) => humanize(row.original.category),
  },
  {
    id: "year",
    header: "Year",
    meta: { label: "Year", sortKey: "year" },
    cell: ({ row }) => row.original.year,
  },
  {
    id: "updatedAt",
    header: "Updated",
    meta: { label: "Updated", sortKey: "updatedAt", className: "whitespace-nowrap" },
    cell: ({ row }) => formatDateTime(row.original.updatedAt),
  },
];

function Projects() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const ordering = search.view === "order";

  const newProject = (
    <Button asChild variant="primary">
      <Link to="/projects/$id" params={{ id: "new" }}>
        <Plus aria-hidden className="size-4" />
        New project
      </Link>
    </Button>
  );

  return (
    <>
      <PageHeader title="Projects" description="Your work and case studies." actions={newProject} />
      <div role="group" aria-label="View" className="border-line mb-3 inline-flex rounded-md border p-0.5">
        {[
          ["List", undefined],
          ["Website order", "order"],
        ].map(([label, view]) => (
          <button
            key={label}
            type="button"
            aria-pressed={search.view === view}
            onClick={() => void navigate({ search: view ? { view: "order" } : {} })}
            className={cx("rounded px-3 py-1.5 text-sm", search.view === view && "bg-surface font-semibold")}
          >
            {label}
          </button>
        ))}
      </div>
      {ordering ? <OrderList /> : <ProjectTable newProject={newProject} />}
    </>
  );
}

function ProjectTable({ newProject }: { newProject: React.ReactNode }) {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const [text, setText] = useState(search.search ?? "");
  const term = useDebounced(text.trim());
  const list = useQuery(projectListOptions(search));
  const filtered = !!(search.search || search.status || search.category);

  const update = (next: Partial<ProjectSearch>) =>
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
    mutationFn: ({ items, kind }: { items: ProjectListItem[]; kind: "publish" | "unpublish" | "delete" }) =>
      runForEach(
        items,
        (x) => x.title,
        (x) =>
          kind === "delete"
            ? unwrap(api.DELETE("/api/v1/admin/projects/{id}", { params: { path: { id: x.id } } }))
            : unwrap(api.POST(`/api/v1/admin/projects/{id}/${kind}`, { params: { path: { id: x.id } } })),
      ),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["projects"] }),
  });

  const ask = async (
    items: ProjectListItem[],
    kind: "publish" | "unpublish" | "delete",
    clear: () => void,
  ) => {
    const names =
      items
        .slice(0, 5)
        .map((x) => `"${x.title}"`)
        .join(", ") + (items.length > 5 ? " and more" : "");
    const words = {
      publish: ["Publish these projects?", `These go online: ${names}.`, "Publish"],
      unpublish: ["Unpublish these projects?", `These go back to drafts: ${names}.`, "Unpublish"],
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

  if (list.isPending) return <Loading label="Loading projects" />;
  if (list.isError)
    return <ErrorState message={errorMessage(list.error)} onRetry={() => void list.refetch()} />;

  if (list.data.total === 0 && !filtered) {
    return <EmptyState title="No projects yet" text="Add a project to show your work." action={newProject} />;
  }

  return (
    <>
      <DataTable
        name="Projects"
        data={list.data.items}
        columns={columns}
        sort={search.sort}
        onSort={(sort) => update({ sort })}
        toolbar={
          <>
            <Input
              type="search"
              aria-label="Search projects"
              placeholder="Search projects"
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
              {statuses.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </Select>
            <Select
              aria-label="Filter by category"
              className="w-auto"
              value={search.category ?? ""}
              onChange={(event) => update({ category: categories.find((x) => x === event.target.value) })}
            >
              <option value="">All categories</option>
              {categories.map((x) => (
                <option key={x} value={x}>
                  {humanize(x)}
                </option>
              ))}
            </Select>
          </>
        }
        bulkActions={(selected, clear) => (
          <>
            <Button size="sm" disabled={bulk.isPending} onClick={() => void ask(selected, "publish", clear)}>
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
        <p className="text-muted mt-4 text-center text-sm">No projects match these filters.</p>
      )}
      <Pagination
        page={list.data.page}
        pageSize={list.data.pageSize}
        total={list.data.total}
        onPage={(page) => void navigate({ search: (current) => ({ ...current, page }) })}
      />
    </>
  );
}

function OrderList() {
  const queryClient = useQueryClient();
  const list = useQuery(projectOrderOptions);

  const reorder = useMutation({
    mutationFn: (items: ProjectListItem[]) =>
      unwrap(api.PUT("/api/v1/admin/projects/reorder", { body: { ids: items.map((x) => x.id) } })),
    // The list moves at once and goes back if saving fails.
    onMutate: async (items) => {
      await queryClient.cancelQueries({ queryKey: ["projects", "order"] });
      queryClient.setQueryData(["projects", "order"], items);
    },
    onSuccess: () => toast.success("The new order is saved."),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["projects"] }),
  });

  if (list.isPending) return <Loading label="Loading projects" />;
  if (list.isError)
    return <ErrorState message={errorMessage(list.error)} onRetry={() => void list.refetch()} />;
  if (list.data.length === 0) {
    return <EmptyState title="No projects yet" text="Add a project, then set the order here." />;
  }

  return (
    <>
      <p className="text-muted mb-3 text-sm">
        Drag a project to change the order on the website. It saves at once.
      </p>
      <SortableList
        items={list.data}
        getId={(x) => x.id}
        getName={(x) => x.title}
        onReorder={(items) => reorder.mutate(items)}
      >
        {(project, index, handle) => (
          <div className="border-line bg-raised flex items-center gap-2 rounded-md border p-2">
            {handle}
            <span className="text-muted w-6 font-mono text-xs">{index + 1}</span>
            <Link
              to="/projects/$id"
              params={{ id: project.id }}
              className="min-w-0 flex-1 truncate text-sm font-medium"
            >
              {project.title}
            </Link>
            <StatusBadge status={project.status} />
          </div>
        )}
      </SortableList>
    </>
  );
}
