import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { errorMessage } from "@/api/errors";
import { ErrorState } from "@/components/ui/card";
import { Loading } from "@/components/ui/spinner";
import { useEditorSession } from "@/features/editor/useEditorSession";
import { ProjectEditor } from "@/features/projects/ProjectEditor";
import { projectOptions } from "@/features/projects/queries";

export const Route = createFileRoute("/_app/projects/$id")({ component: ProjectScreen });

function ProjectScreen() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const session = useEditorSession(id);
  const query = useQuery({
    ...projectOptions(id),
    enabled: id !== "new" && !session.startedNew,
    refetchOnMount: "always",
  });

  if (!session.startedNew && !query.isFetchedAfterMount) return <Loading label="Loading project" />;
  if (!session.startedNew && !query.data) {
    return <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />;
  }

  return (
    <ProjectEditor
      key={session.key}
      initial={session.startedNew ? undefined : query.data}
      onCreated={(created) => {
        session.adopt(created);
        void navigate({ to: "/projects/$id", params: { id: created }, replace: true, ignoreBlocker: true });
      }}
    />
  );
}
