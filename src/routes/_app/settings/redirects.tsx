import { zodResolver } from "@hookform/resolvers/zod";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import type { ColumnDef } from "@tanstack/react-table";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { api, unwrap } from "@/api/client";
import { ApiError, errorMessage } from "@/api/errors";
import type { Schemas } from "@/api/types";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, Notice, PageHeader } from "@/components/ui/card";
import { useConfirm } from "@/components/ui/confirm";
import { DataTable } from "@/components/ui/data-table";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/field";
import { Pagination } from "@/components/ui/pagination";
import { Loading } from "@/components/ui/spinner";
import { requireOwner } from "@/lib/guards";
import { useDebounced } from "@/lib/hooks";

type Redirect = Schemas["RedirectDto"];

const schema = z
  .object({
    fromPath: z
      .string()
      .trim()
      .regex(/^\/(?!\/)\S+$/, "The old path starts with a single slash, for example /old-page."),
    toPath: z
      .string()
      .trim()
      .regex(/^(\/(?!\/)\S*|https:\/\/\S+)$/, "Use a path such as /new-page or a full https address."),
    statusCode: z.enum(["301", "302"]),
  })
  .refine((v) => v.fromPath !== v.toPath, { path: ["toPath"], message: "The two paths must be different." });

export const Route = createFileRoute("/_app/settings/redirects")({
  beforeLoad: requireOwner,
  component: Redirects,
});

function Redirects() {
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState("fromPath");
  const [text, setText] = useState("");
  const search = useDebounced(text.trim());
  const [editing, setEditing] = useState<Redirect | "new" | null>(null);
  const query = useQuery({
    queryKey: ["redirects", page, sort, search],
    queryFn: () =>
      unwrap(
        api.GET("/api/v1/admin/redirects", {
          params: { query: { page, sort, search: search || undefined, pageSize: 50 } },
        }),
      ),
    placeholderData: keepPreviousData,
  });

  const remove = useMutation({
    mutationFn: (item: Redirect) =>
      unwrap(api.DELETE("/api/v1/admin/redirects/{id}", { params: { path: { id: item.id } } })),
    onSuccess: () => {
      toast.success("The redirect was deleted.");
      return queryClient.invalidateQueries({ queryKey: ["redirects"] });
    },
  });

  const columns: ColumnDef<Redirect, unknown>[] = [
    {
      id: "fromPath",
      header: "Old path",
      enableHiding: false,
      meta: { sortKey: "fromPath" },
      cell: ({ row }) => <code className="font-mono text-xs break-all">{row.original.fromPath}</code>,
    },
    {
      id: "toPath",
      header: "New address",
      meta: { label: "New address", sortKey: "toPath" },
      cell: ({ row }) => <code className="font-mono text-xs break-all">{row.original.toPath}</code>,
    },
    { id: "code", header: "Type", meta: { label: "Type" }, cell: ({ row }) => row.original.statusCode },
    {
      id: "hits",
      header: "Visits",
      meta: { label: "Visits", sortKey: "hitCount" },
      cell: ({ row }) => row.original.hitCount,
    },
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      enableHiding: false,
      cell: ({ row }) => (
        <div className="flex justify-end gap-1">
          <Button
            size="icon"
            variant="ghost"
            aria-label={`Edit ${row.original.fromPath}`}
            onClick={() => setEditing(row.original)}
          >
            <Pencil aria-hidden className="size-4" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            aria-label={`Delete ${row.original.fromPath}`}
            onClick={async () => {
              const ok = await confirm({
                title: "Delete this redirect?",
                message: `Visitors of ${row.original.fromPath} will no longer be sent to ${row.original.toPath}.`,
                confirmLabel: "Delete",
                danger: true,
              });
              if (ok) remove.mutate(row.original);
            }}
          >
            <Trash2 aria-hidden className="size-4" />
          </Button>
        </div>
      ),
    },
  ];

  const add = (
    <Button variant="primary" onClick={() => setEditing("new")}>
      <Plus aria-hidden className="size-4" />
      New redirect
    </Button>
  );

  return (
    <>
      <PageHeader title="Redirects" description="Send old addresses to new ones." actions={add} />
      {query.isPending ? (
        <Loading label="Loading redirects" />
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />
      ) : query.data.total === 0 && !search ? (
        <EmptyState title="No redirects" text="Add one when you change the address of a page." action={add} />
      ) : (
        <>
          <DataTable
            name="Redirects"
            data={query.data.items}
            columns={columns}
            sort={sort}
            onSort={setSort}
            toolbar={
              <Input
                type="search"
                aria-label="Search redirects"
                placeholder="Search paths"
                className="w-full sm:w-56"
                value={text}
                onChange={(event) => {
                  setText(event.target.value);
                  setPage(1);
                }}
              />
            }
          />
          <Pagination
            page={query.data.page}
            pageSize={query.data.pageSize}
            total={query.data.total}
            onPage={setPage}
          />
        </>
      )}
      <Dialog
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        title={editing === "new" ? "New redirect" : "Edit redirect"}
      >
        {editing !== null && (
          <RedirectForm redirect={editing === "new" ? null : editing} onDone={() => setEditing(null)} />
        )}
      </Dialog>
    </>
  );
}

function RedirectForm({ redirect, onDone }: { redirect: Redirect | null; onDone: () => void }) {
  const queryClient = useQueryClient();
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      fromPath: redirect?.fromPath ?? "",
      toPath: redirect?.toPath ?? "",
      statusCode: redirect?.statusCode === 302 ? "302" : "301",
    },
  });
  const save = useMutation({
    mutationFn: async (values: z.infer<typeof schema>) => {
      const input = { ...values, statusCode: Number(values.statusCode) };
      return redirect
        ? unwrap(
            api.PUT("/api/v1/admin/redirects/{id}", {
              params: { path: { id: redirect.id } },
              body: { version: redirect.version, input },
            }),
          )
        : unwrap(api.POST("/api/v1/admin/redirects", { body: input }));
    },
    meta: { quiet: true },
    onSuccess: async () => {
      toast.success("The redirect is saved.");
      onDone();
      await queryClient.invalidateQueries({ queryKey: ["redirects"] });
    },
    onError: (error) => {
      if (error instanceof ApiError) {
        for (const [field, messages] of Object.entries(error.fields)) {
          if (field === "fromPath" || field === "toPath") form.setError(field, { message: messages[0] });
        }
      }
    },
  });
  const { errors } = form.formState;

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={form.handleSubmit((values) => save.mutate(values))}
    >
      {save.error && <Notice tone="danger">{errorMessage(save.error)}</Notice>}
      <Field label="Old path" error={errors.fromPath?.message}>
        {(props) => <Input {...props} placeholder="/old-page" {...form.register("fromPath")} />}
      </Field>
      <Field label="New address" error={errors.toPath?.message}>
        {(props) => <Input {...props} placeholder="/new-page" {...form.register("toPath")} />}
      </Field>
      <Field label="Type">
        {(props) => (
          <Select {...props} {...form.register("statusCode")}>
            <option value="301">301, moved for good</option>
            <option value="302">302, moved for now</option>
          </Select>
        )}
      </Field>
      <Button type="submit" variant="primary" busy={save.isPending}>
        Save redirect
      </Button>
    </form>
  );
}
