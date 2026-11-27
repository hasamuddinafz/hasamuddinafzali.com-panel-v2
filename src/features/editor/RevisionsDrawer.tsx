import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { errorMessage } from "@/api/errors";
import type { Schemas } from "@/api/types";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { Dialog } from "@/components/ui/dialog";
import { Loading } from "@/components/ui/spinner";
import { formatDateTime } from "@/lib/format";
import { MarkdownPreview } from "./MarkdownPreview";

type Props = {
  queryKey: readonly unknown[];
  load: () => Promise<Schemas["RevisionSummaryDto"][]>;
  loadOne: (revisionId: string) => Promise<Schemas["RevisionDto"]>;
  onRestore: (revisionId: string) => void;
};

/** Earlier versions of the text. Restoring one keeps the current text in the list. */
export function RevisionsDrawer({
  open,
  onOpenChange,
  ...props
}: Props & { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      side
      title="Revisions"
      description="The last 30 saved versions."
    >
      <Revisions
        {...props}
        onRestore={(id) => {
          onOpenChange(false);
          props.onRestore(id);
        }}
      />
    </Dialog>
  );
}

function Revisions({ queryKey, load, loadOne, onRestore }: Props) {
  const confirm = useConfirm();
  const [viewing, setViewing] = useState<string | null>(null);
  const list = useQuery({ queryKey, queryFn: load, staleTime: 0 });
  const detail = useQuery({
    queryKey: [...queryKey, viewing],
    queryFn: () => loadOne(viewing!),
    enabled: viewing !== null,
  });

  if (list.isPending) return <Loading label="Loading revisions" />;
  if (list.isError) return <p role="alert">{errorMessage(list.error)}</p>;
  if (list.data.length === 0)
    return <p className="text-muted text-sm">Save the item to start its history.</p>;

  return (
    <ol className="flex flex-col gap-2">
      {list.data.map((revision) => (
        <li key={revision.id} className="border-line rounded-md border p-3">
          <p className="text-sm font-medium break-words">{revision.title}</p>
          <p className="text-muted font-mono text-xs">
            {formatDateTime(revision.createdAt)}, {revision.wordCount} words
          </p>
          <div className="mt-2 flex gap-2">
            <Button
              size="sm"
              aria-expanded={viewing === revision.id}
              onClick={() => setViewing(viewing === revision.id ? null : revision.id)}
            >
              {viewing === revision.id ? "Hide" : "View"}
            </Button>
            <Button
              size="sm"
              onClick={async () => {
                const ok = await confirm({
                  title: "Restore this version?",
                  message: `The text of "${revision.title}" from ${formatDateTime(revision.createdAt)} will replace the current text.`,
                  confirmLabel: "Restore",
                });
                if (ok) onRestore(revision.id);
              }}
            >
              Restore
            </Button>
          </div>
          {viewing === revision.id && (
            <div className="border-line mt-3 border-t pt-2">
              {detail.data ? (
                <MarkdownPreview source={detail.data.bodyMdx} />
              ) : (
                <Loading label="Loading version" />
              )}
            </div>
          )}
        </li>
      ))}
    </ol>
  );
}
