import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api, unwrap } from "@/api/client";
import { errorMessage } from "@/api/errors";
import type { Schemas } from "@/api/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, PageHeader } from "@/components/ui/card";
import { useConfirm } from "@/components/ui/confirm";
import { Loading } from "@/components/ui/spinner";
import { formatDateTime } from "@/lib/format";
import { useIsOwner } from "@/lib/hooks";

export const Route = createFileRoute("/_app/trash")({ component: Trash });

type Item = Schemas["TrashItemDto"];

function Trash() {
  const owner = useIsOwner();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["trash"],
    queryFn: () => unwrap(api.GET("/api/v1/admin/trash")),
    refetchOnMount: "always",
  });

  const refresh = () => queryClient.invalidateQueries();
  const restore = useMutation({
    mutationFn: (item: Item) =>
      unwrap(
        api.POST("/api/v1/admin/trash/{type}/{id}/restore", {
          params: { path: { type: item.type, id: item.id } },
        }),
      ),
    onSuccess: (_, item) => {
      toast.success(`"${item.title}" was restored as a draft.`);
      return refresh();
    },
  });
  const purge = useMutation({
    mutationFn: (item: Item) =>
      unwrap(
        api.DELETE("/api/v1/admin/trash/{type}/{id}", { params: { path: { type: item.type, id: item.id } } }),
      ),
    onSuccess: (_, item) => {
      toast.success(`"${item.title}" was deleted for good.`);
      return refresh();
    },
  });

  return (
    <>
      <PageHeader
        title="Trash"
        description="Deleted posts and projects stay here until you delete them for good."
      />
      {query.isPending ? (
        <Loading label="Loading trash" />
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />
      ) : query.data.length === 0 ? (
        <EmptyState title="The trash is empty" text="Posts and projects you delete will appear here." />
      ) : (
        <ul className="border-line bg-raised divide-line divide-y rounded-lg border">
          {query.data.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{item.title}</p>
                <p className="text-muted text-xs">Deleted {formatDateTime(item.deletedAt)}</p>
              </div>
              <Badge>{item.type}</Badge>
              <Button
                size="sm"
                aria-label={`Restore ${item.title}`}
                disabled={restore.isPending}
                onClick={() => restore.mutate(item)}
              >
                <RotateCcw aria-hidden className="size-4" />
                Restore
              </Button>
              {owner && (
                <Button
                  size="sm"
                  variant="danger"
                  aria-label={`Delete ${item.title} for good`}
                  disabled={purge.isPending}
                  onClick={async () => {
                    const ok = await confirm({
                      title: "Delete for good?",
                      message: `"${item.title}" and its history are deleted. This cannot be undone.`,
                      confirmLabel: "Delete for good",
                      danger: true,
                    });
                    if (ok) purge.mutate(item);
                  }}
                >
                  <Trash2 aria-hidden className="size-4" />
                  Delete
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
