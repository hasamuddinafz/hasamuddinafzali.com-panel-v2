import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { errorMessage } from "@/api/errors";
import { ErrorState } from "@/components/ui/card";
import { Loading } from "@/components/ui/spinner";
import { useEditorSession } from "@/features/editor/useEditorSession";
import { PostEditor } from "@/features/posts/PostEditor";
import { postOptions } from "@/features/posts/queries";

// "/posts/new" is this route too, so the editor stays open after the first save.
export const Route = createFileRoute("/_app/posts/$id")({ component: PostScreen });

function PostScreen() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const session = useEditorSession(id);
  const query = useQuery({
    ...postOptions(id),
    enabled: id !== "new" && !session.startedNew,
    refetchOnMount: "always",
  });

  // An editor starts with fresh data, never with an old copy from the cache.
  if (!session.startedNew && !query.isFetchedAfterMount) return <Loading label="Loading post" />;
  if (!session.startedNew && !query.data) {
    return <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />;
  }

  return (
    <PostEditor
      key={session.key}
      initial={session.startedNew ? undefined : query.data}
      onCreated={(created) => {
        session.adopt(created);
        void navigate({ to: "/posts/$id", params: { id: created }, replace: true, ignoreBlocker: true });
      }}
    />
  );
}
