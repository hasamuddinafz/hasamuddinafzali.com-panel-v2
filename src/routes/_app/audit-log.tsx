import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { api, unwrap } from "@/api/client";
import { errorMessage } from "@/api/errors";
import { Badge, type Tone } from "@/components/ui/badge";
import { EmptyState, ErrorState, PageHeader } from "@/components/ui/card";
import { Select } from "@/components/ui/field";
import { Pagination } from "@/components/ui/pagination";
import { Loading } from "@/components/ui/spinner";
import { requireOwner } from "@/lib/guards";
import { formatDateTime, humanize } from "@/lib/format";

const entities = [
  "Post",
  "Project",
  "Page",
  "Tag",
  "MediaAsset",
  "ContactMessage",
  "SiteSettings",
  "Redirect",
  "NavItem",
  "User",
  "CvProfile",
  "CvExperience",
  "CvEducation",
  "CvSkillGroup",
  "CvLanguage",
  "CvPublication",
  "CvCertificate",
  "CvProject",
  "Website",
  "Database",
  "Content",
];
const actions = [
  "created",
  "updated",
  "deleted",
  "login_succeeded",
  "login_failed",
  "logout",
  "token_reuse",
  "revalidate",
  "backup",
  "export",
  "import",
];
const tones: Record<string, Tone> = {
  created: "success",
  deleted: "danger",
  login_failed: "warning",
  token_reuse: "danger",
};

type Search = { page?: number; entityType?: string; action?: string };

export const Route = createFileRoute("/_app/audit-log")({
  beforeLoad: requireOwner,
  validateSearch: (search: Record<string, unknown>): Search => ({
    page: typeof search.page === "number" && search.page > 1 ? search.page : undefined,
    entityType: entities.find((x) => x === search.entityType),
    action: actions.find((x) => x === search.action),
  }),
  component: AuditLog,
});

function AuditLog() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const query = useQuery({
    queryKey: ["audit", search],
    queryFn: () =>
      unwrap(api.GET("/api/v1/admin/audit-logs", { params: { query: { ...search, pageSize: 50 } } })),
    placeholderData: keepPreviousData,
    refetchOnMount: "always",
  });

  const filter = (label: string, key: "entityType" | "action", options: string[], all: string) => (
    <Select
      aria-label={label}
      className="w-auto"
      value={search[key] ?? ""}
      onChange={(event) =>
        void navigate({
          search: (current) => ({ ...current, page: undefined, [key]: event.target.value || undefined }),
        })
      }
    >
      <option value="">{all}</option>
      {options.map((x) => (
        <option key={x} value={x}>
          {humanize(x)}
        </option>
      ))}
    </Select>
  );

  return (
    <>
      <PageHeader title="Audit log" description="Every change and every sign in." />
      <div className="mb-3 flex flex-wrap gap-2">
        {filter("Filter by item type", "entityType", entities, "All item types")}
        {filter("Filter by action", "action", actions, "All actions")}
      </div>
      {query.isPending ? (
        <Loading label="Loading the log" />
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />
      ) : query.data.items.length === 0 ? (
        <EmptyState title="No entries" text="Nothing matches these filters yet." />
      ) : (
        <>
          <ol className="border-line bg-raised divide-line divide-y rounded-lg border">
            {query.data.items.map((entry) => (
              <li key={entry.id} className="p-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={tones[entry.action] ?? "neutral"}>{humanize(entry.action)}</Badge>
                  <span className="font-medium">{humanize(entry.entityType)}</span>
                  <span className="text-muted">by {entry.userName ?? "a visitor or the system"}</span>
                  <span className="text-muted ml-auto font-mono text-xs">
                    {formatDateTime(entry.createdAt)}
                  </span>
                </div>
                {entry.changes && (
                  <details className="mt-1">
                    <summary className="text-muted text-xs">Details</summary>
                    <pre className="bg-surface mt-1 max-h-60 overflow-auto rounded p-2 font-mono text-xs whitespace-pre-wrap">
                      {JSON.stringify(JSON.parse(entry.changes), null, 2)}
                    </pre>
                  </details>
                )}
              </li>
            ))}
          </ol>
          <Pagination
            page={query.data.page}
            pageSize={query.data.pageSize}
            total={query.data.total}
            onPage={(page) => void navigate({ search: (current) => ({ ...current, page }) })}
          />
        </>
      )}
    </>
  );
}
