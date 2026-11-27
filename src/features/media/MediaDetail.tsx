import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Copy, ExternalLink, Trash2 } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { api, unwrap } from "@/api/client";
import { ApiError, errorMessage } from "@/api/errors";
import type { Schemas } from "@/api/types";
import { Button } from "@/components/ui/button";
import { ErrorState, Notice } from "@/components/ui/card";
import { useConfirm } from "@/components/ui/confirm";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Loading } from "@/components/ui/spinner";
import { formatBytes, formatDateTime, humanize } from "@/lib/format";
import { useShortcut } from "@/lib/hooks";
import { Thumbnail } from "./Thumbnail";

const schema = z.object({
  altText: z.string().max(300, "Use at most 300 characters."),
  caption: z.string().max(500, "Use at most 500 characters."),
  folder: z.string().max(80, "Use at most 80 characters."),
});

export function MediaDetailDialog({ id, onClose }: { id: string | null; onClose: () => void }) {
  const query = useQuery({
    queryKey: ["media", "item", id],
    queryFn: () => unwrap(api.GET("/api/v1/admin/media/{id}", { params: { path: { id: id! } } })),
    enabled: id !== null,
    refetchOnMount: "always",
  });

  return (
    <Dialog
      open={id !== null}
      onOpenChange={(open) => !open && onClose()}
      size="lg"
      title={query.data?.asset.fileName ?? "File"}
    >
      {query.isError ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />
      ) : query.data ? (
        <Detail key={query.data.asset.id} detail={query.data} onDeleted={onClose} />
      ) : (
        <Loading label="Loading file" />
      )}
    </Dialog>
  );
}

function UsedIn({ usage }: { usage: Schemas["MediaUsageDto"] }) {
  const label = `${humanize(usage.entityType)}: ${usage.title}`;
  const className = "text-accent underline";

  switch (usage.entityType) {
    case "Post":
      return (
        <Link to="/posts/$id" params={{ id: usage.entityId }} className={className}>
          {label}
        </Link>
      );
    case "Project":
      return (
        <Link to="/projects/$id" params={{ id: usage.entityId }} className={className}>
          {label}
        </Link>
      );
    case "SiteSettings":
      return (
        <Link to="/settings" className={className}>
          {usage.title}
        </Link>
      );
    default:
      return <span>{label}</span>;
  }
}

function Detail({ detail, onDeleted }: { detail: Schemas["MediaDetailDto"]; onDeleted: () => void }) {
  const { asset, usedIn } = detail;
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { altText: asset.altText, caption: asset.caption ?? "", folder: asset.folder },
  });
  const alt = useWatch({ control: form.control, name: "altText" });
  const { errors, isDirty } = form.formState;

  const save = useMutation({
    mutationFn: (values: z.infer<typeof schema>) =>
      unwrap(
        api.PUT("/api/v1/admin/media/{id}", {
          params: { path: { id: asset.id } },
          body: { version: asset.version, ...values },
        }),
      ),
    onSuccess: async (next) => {
      queryClient.setQueryData(["media", "item", asset.id], next);
      form.reset({
        altText: next.asset.altText,
        caption: next.asset.caption ?? "",
        folder: next.asset.folder,
      });
      toast.success("Details saved.");
      await queryClient.invalidateQueries({ queryKey: ["media"] });
    },
  });
  const remove = useMutation({
    mutationFn: () => unwrap(api.DELETE("/api/v1/admin/media/{id}", { params: { path: { id: asset.id } } })),
    meta: { quiet: true },
    onSuccess: async () => {
      toast.success(`"${asset.fileName}" was deleted.`);
      onDeleted();
      queryClient.removeQueries({ queryKey: ["media", "item", asset.id] });
      await queryClient.invalidateQueries({ queryKey: ["media"] });
    },
  });

  const submit = form.handleSubmit((values) => save.mutate(values));
  useShortcut("mod+s", () => void submit());
  const isImage = asset.mimeType.startsWith("image/");

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Thumbnail
          media={asset}
          className="border-line max-h-72 w-full rounded-md border object-contain sm:h-full"
        />
        <form noValidate className="flex flex-col gap-3" onSubmit={submit}>
          <Field
            label="Alt text"
            hint={isImage ? "Describe the picture for people who cannot see it." : "A short description."}
            error={errors.altText?.message}
            count={alt?.length}
            max={300}
          >
            {(props) => <Textarea {...props} {...form.register("altText")} />}
          </Field>
          <Field label="Caption" error={errors.caption?.message}>
            {(props) => <Input {...props} {...form.register("caption")} />}
          </Field>
          <Field label="Folder" error={errors.folder?.message}>
            {(props) => <Input {...props} {...form.register("folder")} />}
          </Field>
          <Button type="submit" variant="primary" busy={save.isPending} disabled={!isDirty}>
            Save details
          </Button>
        </form>
      </div>

      <dl className="text-muted grid grid-cols-2 gap-2 font-mono text-xs sm:grid-cols-4">
        <div>
          <dt className="label-mono">Type</dt>
          <dd>{asset.mimeType}</dd>
        </div>
        <div>
          <dt className="label-mono">Size</dt>
          <dd>{formatBytes(asset.sizeBytes)}</dd>
        </div>
        <div>
          <dt className="label-mono">Dimensions</dt>
          <dd>{asset.width ? `${asset.width} x ${asset.height}` : "None"}</dd>
        </div>
        <div>
          <dt className="label-mono">Added</dt>
          <dd>{formatDateTime(asset.createdAt)}</dd>
        </div>
      </dl>

      <section>
        <h3 className="mb-1 text-sm font-semibold">Used in</h3>
        {usedIn.length === 0 ? (
          <p className="text-muted text-sm">This file is not used anywhere.</p>
        ) : (
          <ul className="flex flex-col gap-1 text-sm">
            {usedIn.map((usage) => (
              <li key={`${usage.entityType}-${usage.entityId}`}>
                <UsedIn usage={usage} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {remove.error && (
        <Notice tone="danger">
          {remove.error instanceof ApiError ? remove.error.message : errorMessage(remove.error)}
        </Notice>
      )}

      <div className="border-line flex flex-wrap gap-2 border-t pt-3">
        <Button
          size="sm"
          onClick={() =>
            navigator.clipboard.writeText(asset.url).then(
              () => toast.success("Address copied."),
              () => toast.error("Copying is not allowed here."),
            )
          }
        >
          <Copy aria-hidden className="size-4" />
          Copy address
        </Button>
        <Button size="sm" asChild>
          <a href={asset.url} target="_blank" rel="noopener noreferrer">
            <ExternalLink aria-hidden className="size-4" />
            Open file
          </a>
        </Button>
        <Button
          size="sm"
          variant="danger"
          className="ml-auto"
          busy={remove.isPending}
          onClick={async () => {
            const ok = await confirm({
              title: "Delete this file?",
              message: `"${asset.fileName}" is deleted for good. This cannot be undone.`,
              confirmLabel: "Delete file",
              danger: true,
            });
            if (ok) remove.mutate();
          }}
        >
          <Trash2 aria-hidden className="size-4" />
          Delete
        </Button>
      </div>
    </div>
  );
}
