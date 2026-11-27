import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { formatDateTime } from "@/lib/format";
import type { SaveState } from "./useDocumentEditor";

export function SaveStatus({
  state,
  dirty,
  savedAt,
}: {
  state: SaveState;
  dirty: boolean;
  savedAt: Date | null;
}) {
  return (
    <span role="status" className="text-muted inline-flex items-center gap-1.5 font-mono text-xs">
      {state === "saving" ? (
        <>
          <Spinner className="size-3.5" />
          Saving
        </>
      ) : dirty ? (
        "Unsaved changes"
      ) : savedAt ? (
        `Saved at ${savedAt.toLocaleTimeString("en-CA", { hour: "2-digit", minute: "2-digit" })}`
      ) : (
        "No changes"
      )}
    </span>
  );
}

export function EditorNotices({
  conflict,
  onReload,
  backupAt,
  onRestore,
  onDiscard,
}: {
  conflict: boolean;
  onReload: () => void;
  backupAt?: string;
  onRestore: () => void;
  onDiscard: () => void;
}) {
  if (!conflict && !backupAt) return null;

  return (
    <div className="mb-4 flex flex-col gap-2">
      {conflict && (
        <Notice tone="danger">
          <span className="flex-1">This was changed somewhere else. Reload to see the latest version.</span>
          <Button size="sm" onClick={onReload}>
            Reload
          </Button>
        </Notice>
      )}
      {backupAt && (
        <Notice>
          <span className="flex-1">
            This browser kept unsaved changes from {formatDateTime(backupAt)}. Do you want them back?
          </span>
          <Button size="sm" variant="primary" onClick={onRestore}>
            Restore changes
          </Button>
          <Button size="sm" onClick={onDiscard}>
            Discard
          </Button>
        </Notice>
      )}
    </div>
  );
}
