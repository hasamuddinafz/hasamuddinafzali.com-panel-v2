import { useQuery } from "@tanstack/react-query";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { api, unwrap } from "@/api/client";
import { errorMessage } from "@/api/errors";
import { ErrorState } from "@/components/ui/card";
import { Loading } from "@/components/ui/spinner";
import { PageEditor } from "@/features/pages/PageEditor";

const names: Record<string, string> = { now: "Now", uses: "Uses", about: "About" };

export const Route = createFileRoute("/_app/pages/$key")({
  beforeLoad: ({ params }) => {
    if (!(params.key in names)) throw notFound();
  },
  component: PageScreen,
});

function PageScreen() {
  const { key } = Route.useParams();
  const query = useQuery({
    queryKey: ["pages", key],
    queryFn: () => unwrap(api.GET("/api/v1/admin/pages/{key}", { params: { path: { key } } })),
    refetchOnMount: "always",
  });

  if (!query.isFetchedAfterMount) return <Loading label="Loading page" />;
  if (!query.data)
    return <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />;

  return <PageEditor key={key} page={query.data} name={names[key]!} />;
}
