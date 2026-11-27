import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ImagePlus, NotebookPen, RefreshCw, BriefcaseBusiness } from "lucide-react";
import { toast } from "sonner";
import { api, unwrap } from "@/api/client";
import { errorMessage } from "@/api/errors";
import type { PostListItem, Schemas } from "@/api/types";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, ErrorState, PageHeader } from "@/components/ui/card";
import { Loading } from "@/components/ui/spinner";
import { StatusChart } from "@/features/dashboard/StatusChart";
import { formatBytes, formatDateTime, formatRelative, humanize } from "@/lib/format";
import { useIsOwner } from "@/lib/hooks";

export const Route = createFileRoute("/_app/")({ component: Dashboard });

function Stat({
  label,
  value,
  to,
}: {
  label: string;
  value: number | string;
  to: "/posts" | "/projects" | "/media" | "/messages";
}) {
  return (
    <Link
      to={to}
      className="border-line bg-raised hover:border-accent rounded-lg border p-4 transition-colors duration-150"
    >
      <p className="label-mono">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
    </Link>
  );
}

function PostRows({
  posts,
  empty,
  when,
}: {
  posts: PostListItem[];
  empty: string;
  when: (post: PostListItem) => string;
}) {
  if (posts.length === 0) return <p className="text-muted text-sm">{empty}</p>;

  return (
    <ul className="divide-line divide-y">
      {posts.map((post) => (
        <li key={post.id} className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
          <div className="min-w-0">
            <Link
              to="/posts/$id"
              params={{ id: post.id }}
              className="hover:text-accent block truncate text-sm font-medium"
            >
              {post.title}
            </Link>
            <p className="text-muted text-xs">{when(post)}</p>
          </div>
          <StatusBadge status={post.status} />
        </li>
      ))}
    </ul>
  );
}

function JobResult({ event }: { event: Schemas["SystemEventDto"] }) {
  return (
    <div className="flex items-start gap-2 text-sm">
      <Badge tone={event.succeeded ? "success" : "danger"}>{event.succeeded ? "Worked" : "Failed"}</Badge>
      <div className="min-w-0">
        <p className="break-words">{event.summary}</p>
        <p className="text-muted text-xs">
          {humanize(event.kind)}, {formatDateTime(event.at)}
        </p>
      </div>
    </div>
  );
}

function Dashboard() {
  const owner = useIsOwner();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["dashboard"],
    queryFn: () => unwrap(api.GET("/api/v1/admin/dashboard")),
    refetchOnMount: "always",
    refetchInterval: 60_000,
  });

  const refresh = useMutation({
    mutationFn: () => unwrap(api.POST("/api/v1/admin/revalidate")),
    onSuccess: (result) => {
      if (result.succeeded) toast.success("The website was refreshed.");
      else toast.error(result.summary);
      return queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  if (query.isPending) return <Loading label="Loading dashboard" />;
  if (query.isError)
    return <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />;

  const data = query.data;
  const published = data.posts.published + data.projects.published;

  return (
    <>
      <PageHeader title="Dashboard" description={`${published} items are online.`} />

      <section aria-label="Quick actions" className="mb-4 flex flex-wrap gap-2">
        <Button asChild variant="primary">
          <Link to="/posts/$id" params={{ id: "new" }}>
            <NotebookPen aria-hidden className="size-4" />
            New post
          </Link>
        </Button>
        <Button asChild>
          <Link to="/projects/$id" params={{ id: "new" }}>
            <BriefcaseBusiness aria-hidden className="size-4" />
            New project
          </Link>
        </Button>
        <Button asChild>
          <Link to="/media">
            <ImagePlus aria-hidden className="size-4" />
            Upload media
          </Link>
        </Button>
        {owner && (
          <Button busy={refresh.isPending} onClick={() => refresh.mutate()}>
            {!refresh.isPending && <RefreshCw aria-hidden className="size-4" />}
            Refresh website
          </Button>
        )}
      </section>

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Posts" value={Object.values(data.posts).reduce((a, b) => a + b, 0)} to="/posts" />
        <Stat
          label="Projects"
          value={Object.values(data.projects).reduce((a, b) => a + b, 0)}
          to="/projects"
        />
        <Stat label="Media files" value={data.mediaFiles} to="/media" />
        <Stat label="New messages" value={data.messages.new} to="/messages" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Recent messages">
          {data.recentMessages.length === 0 ? (
            <p className="text-muted text-sm">No messages yet.</p>
          ) : (
            <ul className="divide-line divide-y">
              {data.recentMessages.map((message) => (
                <li
                  key={message.id}
                  className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <Link
                      to="/messages/$id"
                      params={{ id: message.id }}
                      className="hover:text-accent block truncate text-sm font-medium"
                    >
                      {message.name}
                    </Link>
                    <p className="text-muted truncate text-xs">{message.preview}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <StatusBadge status={message.status} />
                    <span className="text-muted text-xs">{formatRelative(message.createdAt)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Recent posts">
          <PostRows
            posts={data.recentPosts}
            empty="No posts yet."
            when={(x) => `Changed ${formatRelative(x.updatedAt)}`}
          />
        </Card>
        <Card title="Drafts">
          <PostRows
            posts={data.drafts}
            empty="No drafts."
            when={(x) => `Changed ${formatRelative(x.updatedAt)}`}
          />
        </Card>
        <Card title="Scheduled">
          <PostRows
            posts={data.scheduled}
            empty="Nothing is scheduled."
            when={(x) => `Goes online ${formatDateTime(x.scheduledFor)}`}
          />
        </Card>
        <Card title="Content by status">
          <StatusChart posts={data.posts} projects={data.projects} />
        </Card>
        <Card title="System">
          <div className="flex flex-col gap-4">
            <div>
              <h3 className="label-mono mb-1.5">Last website refresh</h3>
              {data.lastRevalidation ? (
                <JobResult event={data.lastRevalidation} />
              ) : (
                <p className="text-muted text-sm">The website has not been refreshed yet.</p>
              )}
            </div>
            <div>
              <h3 className="label-mono mb-1.5">Failed jobs, last 7 days</h3>
              {data.failedJobs.length === 0 ? (
                <p className="text-muted text-sm">No failed jobs.</p>
              ) : (
                <ul className="flex max-h-56 flex-col gap-2 overflow-y-auto">
                  {data.failedJobs.map((job, index) => (
                    <li key={`${job.at}-${index}`}>
                      <JobResult event={job} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <p className="text-sm">
              <span className="label-mono mr-2">Database size</span>
              {formatBytes(data.databaseSizeBytes)}
            </p>
          </div>
        </Card>
      </div>
    </>
  );
}
