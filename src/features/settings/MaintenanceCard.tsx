import { useMutation } from "@tanstack/react-query";
import { DatabaseBackup, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { api, unwrap } from "@/api/client";
import { authFetch } from "@/api/client";
import { ApiError, type ProblemBody } from "@/api/errors";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { downloadBlob } from "@/lib/download";
import { API_URL } from "@/lib/env";

async function backup() {
  const response = await authFetch(new Request(`${API_URL}/api/v1/admin/backup`, { method: "POST" }));

  if (!response.ok) {
    throw new ApiError(response.status, (await response.json().catch(() => undefined)) as ProblemBody);
  }

  const name = /filename="?([^";]+)/.exec(response.headers.get("Content-Disposition") ?? "")?.[1];
  downloadBlob(name ?? "afzali-backup.dump", await response.blob());
}

export function MaintenanceCard() {
  const download = useMutation({
    mutationFn: backup,
    onSuccess: () => toast.success("The backup was downloaded."),
  });
  const refresh = useMutation({
    mutationFn: () => unwrap(api.POST("/api/v1/admin/revalidate")),
    onSuccess: (result) =>
      result.succeeded ? toast.success("The website was refreshed.") : toast.error(result.summary),
  });

  return (
    <Card title="Maintenance">
      <div className="flex flex-col gap-3">
        <p className="text-muted text-sm">
          A backup holds your whole database, including messages. Keep the file in a safe place.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button busy={download.isPending} onClick={() => download.mutate()}>
            <DatabaseBackup aria-hidden className="size-4" />
            Download backup
          </Button>
          <Button busy={refresh.isPending} onClick={() => refresh.mutate()}>
            <RefreshCw aria-hidden className="size-4" />
            Refresh website
          </Button>
        </div>
      </div>
    </Card>
  );
}
