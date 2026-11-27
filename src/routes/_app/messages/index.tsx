import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { api, unwrap } from "@/api/client";
import { errorMessage } from "@/api/errors";
import type { MessageStatus } from "@/api/types";
import { StatusBadge } from "@/components/ui/badge";
import { EmptyState, ErrorState, PageHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/field";
import { Pagination } from "@/components/ui/pagination";
import { Loading } from "@/components/ui/spinner";
import { cx, formatRelative, humanize } from "@/lib/format";
import { useDebounced } from "@/lib/hooks";

const statuses: MessageStatus[] = ["New", "Read", "Replied", "Archived", "Spam"];

type Search = { page?: number; search?: string; status?: MessageStatus };

export const Route = createFileRoute("/_app/messages/")({
  validateSearch: (search: Record<string, unknown>): Search => ({
    page: typeof search.page === "number" && search.page > 1 ? search.page : undefined,
    search: typeof search.search === "string" && search.search ? search.search : undefined,
    status: statuses.find((x) => x === search.status),
  }),
  component: Inbox,
});

function Inbox() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [text, setText] = useState(search.search ?? "");
  const term = useDebounced(text.trim());
  const query = useQuery({
    queryKey: ["messages", "list", search],
    queryFn: () =>
      unwrap(api.GET("/api/v1/admin/messages", { params: { query: { ...search, pageSize: 20 } } })),
    placeholderData: keepPreviousData,
    refetchOnMount: "always",
    refetchInterval: 60_000,
  });

  useEffect(() => {
    if (term !== (search.search ?? "")) {
      void navigate({
        search: (current) => ({ ...current, page: undefined, search: term || undefined }),
        replace: true,
      });
    }
  }, [term, search.search, navigate]);

  const counts = query.data?.counts;
  const countFor = (status: MessageStatus) =>
    counts?.[status.toLowerCase() as "new" | "read" | "replied" | "archived" | "spam"];

  return (
    <>
      <PageHeader title="Messages" description="From the contact form on your website." />
      <nav aria-label="Message status" className="border-line mb-3 flex gap-1 overflow-x-auto border-b">
        {[undefined, ...statuses].map((status) => (
          <button
            key={status ?? "all"}
            type="button"
            aria-current={search.status === status ? "page" : undefined}
            onClick={() => void navigate({ search: { search: search.search, status } })}
            className={cx(
              "-mb-px border-b-2 px-3 py-2 text-sm whitespace-nowrap",
              search.status === status ? "border-accent font-semibold" : "text-muted border-transparent",
            )}
          >
            {status ? humanize(status) : "Inbox"}
            {status && !!countFor(status) && (
              <span className="ml-1.5 font-mono text-xs">{countFor(status)}</span>
            )}
          </button>
        ))}
      </nav>
      <Input
        type="search"
        aria-label="Search messages"
        placeholder="Search by name, email or text"
        className="mb-3 sm:w-80"
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      {query.isPending ? (
        <Loading label="Loading messages" />
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />
      ) : query.data.messages.items.length === 0 ? (
        <EmptyState title="No messages here" text="New messages from your website appear in the inbox." />
      ) : (
        <>
          <ul className="border-line bg-raised divide-line divide-y rounded-lg border">
            {query.data.messages.items.map((message) => (
              <li key={message.id}>
                <Link
                  to="/messages/$id"
                  params={{ id: message.id }}
                  className="hover:bg-surface flex flex-col gap-1 p-3"
                >
                  <span className="flex flex-wrap items-center gap-2">
                    <span
                      className={cx(
                        "min-w-0 truncate text-sm",
                        message.status === "New" ? "font-bold" : "font-medium",
                      )}
                    >
                      {message.name}
                    </span>
                    <StatusBadge status={message.status} />
                    <span className="text-muted ml-auto text-xs whitespace-nowrap">
                      {formatRelative(message.createdAt)}
                    </span>
                  </span>
                  <span className="text-muted truncate text-xs">
                    {humanize(message.subject)}, {message.email}
                  </span>
                  <span className="line-clamp-2 text-sm break-words">{message.preview}</span>
                </Link>
              </li>
            ))}
          </ul>
          <Pagination
            page={query.data.messages.page}
            pageSize={query.data.messages.pageSize}
            total={query.data.messages.total}
            onPage={(page) => void navigate({ search: (current) => ({ ...current, page }) })}
          />
        </>
      )}
    </>
  );
}
