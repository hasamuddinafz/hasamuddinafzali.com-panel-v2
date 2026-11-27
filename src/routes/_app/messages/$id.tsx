import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Archive,
  ArrowLeft,
  CheckCheck,
  Download,
  Mail,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { api, unwrap } from "@/api/client";
import { errorMessage } from "@/api/errors";
import type { Message, MessageStatus } from "@/api/types";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, ErrorState, PageHeader } from "@/components/ui/card";
import { useConfirm } from "@/components/ui/confirm";
import { Field, Textarea } from "@/components/ui/field";
import { Loading } from "@/components/ui/spinner";
import { downloadText } from "@/lib/download";
import { formatDateTime, humanize } from "@/lib/format";
import { useIsOwner, useShortcut } from "@/lib/hooks";

export const Route = createFileRoute("/_app/messages/$id")({ component: MessageScreen });

function MessageScreen() {
  const { id } = Route.useParams();
  const query = useQuery({
    queryKey: ["messages", "item", id],
    queryFn: () => unwrap(api.GET("/api/v1/admin/messages/{id}", { params: { path: { id } } })),
    refetchOnMount: "always",
    gcTime: 0,
  });

  return (
    <>
      <Link to="/messages" className="text-muted hover:text-ink mb-2 inline-flex items-center gap-1 text-sm">
        <ArrowLeft aria-hidden className="size-4" />
        All messages
      </Link>
      {query.isError ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />
      ) : query.data ? (
        <MessageView key={query.data.id} message={query.data} />
      ) : (
        <Loading label="Loading message" />
      )}
    </>
  );
}

function MessageView({ message }: { message: Message }) {
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const owner = useIsOwner();
  const [status, setStatus] = useState<MessageStatus>(message.status);
  const [notes, setNotes] = useState(message.notes);
  const [savedNotes, setSavedNotes] = useState(message.notes);
  const path = { path: { id: message.id } };

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["messages", "list"] }),
      queryClient.invalidateQueries({ queryKey: ["messages", "count"] }),
      queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
    ]);

  const changeStatus = useMutation({
    mutationFn: (next: MessageStatus) =>
      unwrap(api.PUT("/api/v1/admin/messages/{id}/status", { params: path, body: { status: next } })),
    onSuccess: (_, next) => {
      setStatus(next);
      toast.success(`Marked as ${humanize(next).toLowerCase()}.`);
      return refresh();
    },
  });
  const saveNotes = useMutation({
    mutationFn: (value: string) =>
      unwrap(api.PUT("/api/v1/admin/messages/{id}/notes", { params: path, body: { notes: value } })),
    onSuccess: (_, value) => {
      setSavedNotes(value);
      toast.success("Notes saved.");
    },
  });
  const exportData = useMutation({
    mutationFn: () => unwrap(api.GET("/api/v1/admin/messages/{id}/export", { params: path })),
    onSuccess: (data) => downloadText(`message-${message.id}.json`, JSON.stringify(data, null, 2)),
  });
  const remove = useMutation({
    mutationFn: () => unwrap(api.DELETE("/api/v1/admin/messages/{id}", { params: path })),
    onSuccess: async () => {
      toast.success("The message was deleted.");
      await refresh();
      await navigate({ to: "/messages" });
    },
  });

  useShortcut("mod+s", () => saveNotes.mutate(notes), owner && notes !== savedNotes);

  const replySubject = encodeURIComponent(
    `Re: your message about ${humanize(message.subject).toLowerCase()}`,
  );

  return (
    <>
      <PageHeader
        title={`Message from ${message.name}`}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <StatusBadge status={status} />
            <span>{humanize(message.subject)}</span>
            <span>{formatDateTime(message.createdAt)}</span>
          </span>
        }
        actions={
          <Button asChild variant="primary">
            <a
              href={`mailto:${encodeURIComponent(message.email).replace("%40", "@")}?subject=${replySubject}`}
            >
              <Mail aria-hidden className="size-4" />
              Reply by email
            </a>
          </Button>
        }
      />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-4">
          <Card title={message.email}>
            <p className="text-sm leading-7 break-words whitespace-pre-wrap">{message.message}</p>
          </Card>
          {owner && (
            <Card title="Your notes">
              <form
                className="flex flex-col gap-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  saveNotes.mutate(notes);
                }}
              >
                <Field label="Private notes" hint="Only the owner sees these.">
                  {(props) => (
                    <Textarea
                      {...props}
                      rows={4}
                      maxLength={5000}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                    />
                  )}
                </Field>
                <Button
                  type="submit"
                  size="sm"
                  className="self-end"
                  busy={saveNotes.isPending}
                  disabled={notes === savedNotes}
                >
                  Save notes
                </Button>
              </form>
            </Card>
          )}
        </div>
        <Card title="Actions">
          <div className="flex flex-col gap-2">
            <Button
              disabled={status === "Replied" || changeStatus.isPending}
              onClick={() => changeStatus.mutate("Replied")}
            >
              <CheckCheck aria-hidden className="size-4" />
              Mark as replied
            </Button>
            <Button
              disabled={status === "Archived" || changeStatus.isPending}
              onClick={() => changeStatus.mutate("Archived")}
            >
              <Archive aria-hidden className="size-4" />
              Archive
            </Button>
            {status === "Spam" ? (
              <Button disabled={changeStatus.isPending} onClick={() => changeStatus.mutate("Read")}>
                <ShieldCheck aria-hidden className="size-4" />
                Not spam
              </Button>
            ) : (
              <Button disabled={changeStatus.isPending} onClick={() => changeStatus.mutate("Spam")}>
                <ShieldAlert aria-hidden className="size-4" />
                Mark as spam
              </Button>
            )}
            {status !== "New" && (
              <Button
                variant="ghost"
                disabled={changeStatus.isPending}
                onClick={() => changeStatus.mutate("New")}
              >
                Mark as new
              </Button>
            )}
            {owner && (
              <Button busy={exportData.isPending} onClick={() => exportData.mutate()}>
                <Download aria-hidden className="size-4" />
                Export data
              </Button>
            )}
            <Button
              variant="danger"
              busy={remove.isPending}
              onClick={async () => {
                const ok = await confirm({
                  title: "Delete this message?",
                  message: `The message from ${message.name} is deleted for good. This cannot be undone.`,
                  confirmLabel: "Delete message",
                  danger: true,
                });
                if (ok) remove.mutate();
              }}
            >
              <Trash2 aria-hidden className="size-4" />
              Delete
            </Button>
          </div>
        </Card>
      </div>
    </>
  );
}
