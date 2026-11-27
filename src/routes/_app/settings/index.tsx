import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { api, unwrap } from "@/api/client";
import { errorMessage } from "@/api/errors";
import { ErrorState } from "@/components/ui/card";
import { Loading } from "@/components/ui/spinner";
import { SettingsForm } from "@/features/settings/SettingsForm";
import { requireOwner } from "@/lib/guards";

export const Route = createFileRoute("/_app/settings/")({ beforeLoad: requireOwner, component: Settings });

function Settings() {
  const query = useQuery({
    queryKey: ["settings"],
    queryFn: () => unwrap(api.GET("/api/v1/admin/settings")),
    refetchOnMount: "always",
  });

  if (!query.isFetchedAfterMount) return <Loading label="Loading settings" />;
  if (!query.data)
    return <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />;

  return <SettingsForm settings={query.data} />;
}
