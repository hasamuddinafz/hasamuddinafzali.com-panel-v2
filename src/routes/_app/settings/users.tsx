import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { api, unwrap } from "@/api/client";
import { ApiError, errorMessage } from "@/api/errors";
import type { User } from "@/api/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ErrorState, Notice, PageHeader } from "@/components/ui/card";
import { useConfirm } from "@/components/ui/confirm";
import { Dialog } from "@/components/ui/dialog";
import { Checkbox, Field, Input, Select } from "@/components/ui/field";
import { Loading } from "@/components/ui/spinner";
import { requireOwner } from "@/lib/guards";
import { formatDateTime } from "@/lib/format";
import { useSession } from "@/lib/hooks";

export const Route = createFileRoute("/_app/settings/users")({ beforeLoad: requireOwner, component: Users });

function Users() {
  const { user: me } = useSession();
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const [editing, setEditing] = useState<User | "new" | null>(null);
  const query = useQuery({
    queryKey: ["users"],
    queryFn: () => unwrap(api.GET("/api/v1/admin/users")),
    refetchOnMount: "always",
  });
  const remove = useMutation({
    mutationFn: (user: User) =>
      unwrap(api.DELETE("/api/v1/admin/users/{id}", { params: { path: { id: user.id } } })),
    onSuccess: (_, user) => {
      toast.success(`${user.displayName} was removed.`);
      return queryClient.invalidateQueries({ queryKey: ["users"] });
    },
  });

  return (
    <>
      <PageHeader
        title="Users"
        description="People who can sign in. An editor can change content but not settings."
        actions={
          <Button variant="primary" onClick={() => setEditing("new")}>
            <Plus aria-hidden className="size-4" />
            New user
          </Button>
        }
      />
      {query.isPending ? (
        <Loading label="Loading users" />
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />
      ) : (
        <ul className="border-line bg-raised divide-line divide-y rounded-lg border">
          {query.data.map((user) => (
            <li key={user.id} className="flex flex-wrap items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">
                  {user.displayName}
                  {user.id === me?.id && <span className="text-muted font-normal"> (you)</span>}
                </p>
                <p className="text-muted truncate text-xs">{user.email}</p>
                <p className="text-muted text-xs">Last sign in: {formatDateTime(user.lastLoginAt)}</p>
              </div>
              <Badge tone="accent">{user.role}</Badge>
              <Badge tone={user.isActive ? "success" : "danger"}>{user.isActive ? "Active" : "Off"}</Badge>
              <Badge tone={user.twoFactorEnabled ? "success" : "warning"}>
                {user.twoFactorEnabled ? "Two step on" : "Two step off"}
              </Badge>
              <Button
                size="icon"
                variant="ghost"
                aria-label={`Edit ${user.displayName}`}
                onClick={() => setEditing(user)}
              >
                <Pencil aria-hidden className="size-4" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                aria-label={`Remove ${user.displayName}`}
                disabled={user.id === me?.id}
                onClick={async () => {
                  const ok = await confirm({
                    title: "Remove this user?",
                    message: `${user.displayName} (${user.email}) can no longer sign in. This cannot be undone.`,
                    confirmLabel: "Remove user",
                    danger: true,
                  });
                  if (ok) remove.mutate(user);
                }}
              >
                <Trash2 aria-hidden className="size-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <Dialog
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        title={editing === "new" ? "New user" : "Edit user"}
      >
        {editing !== null && (
          <UserForm
            user={editing === "new" ? null : editing}
            self={editing !== "new" && editing.id === me?.id}
            onDone={() => setEditing(null)}
          />
        )}
      </Dialog>
    </>
  );
}

const schema = (isNew: boolean) =>
  z.object({
    email: z
      .string()
      .trim()
      .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Enter a valid email address."),
    displayName: z.string().trim().min(1, "Enter a name.").max(120, "Use at most 120 characters."),
    role: z.enum(["Owner", "Editor"]),
    password: z
      .string()
      .max(128)
      .refine(
        (v) => (isNew ? v.length >= 12 : v.length === 0 || v.length >= 12),
        "Use at least 12 characters.",
      ),
    isActive: z.boolean(),
    resetTwoFactor: z.boolean(),
  });

type Values = z.infer<ReturnType<typeof schema>>;

function UserForm({ user, self, onDone }: { user: User | null; self: boolean; onDone: () => void }) {
  const queryClient = useQueryClient();
  const form = useForm<Values>({
    resolver: zodResolver(schema(!user)),
    defaultValues: {
      email: user?.email ?? "",
      displayName: user?.displayName ?? "",
      role: user?.role ?? "Editor",
      password: "",
      isActive: user?.isActive ?? true,
      resetTwoFactor: false,
    },
  });
  const save = useMutation({
    mutationFn: async ({ password, ...values }: Values) =>
      user
        ? unwrap(
            api.PUT("/api/v1/admin/users/{id}", {
              params: { path: { id: user.id } },
              body: { ...values, version: user.version, newPassword: password || null },
            }),
          )
        : unwrap(
            api.POST("/api/v1/admin/users", {
              body: { email: values.email, displayName: values.displayName, role: values.role, password },
            }),
          ),
    meta: { quiet: true },
    onSuccess: async () => {
      toast.success("The user is saved.");
      onDone();
      await queryClient.invalidateQueries({ queryKey: ["users"] });
    },
    onError: (error) => {
      if (!(error instanceof ApiError)) return;
      for (const [field, messages] of Object.entries(error.fields)) {
        const name = field === "newPassword" ? "password" : field;
        if (name === "email" || name === "password" || name === "displayName") {
          form.setError(name, { message: messages[0] });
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
      <Field label="Name" error={errors.displayName?.message}>
        {(props) => <Input {...props} autoComplete="off" {...form.register("displayName")} />}
      </Field>
      <Field label="Email" error={errors.email?.message}>
        {(props) => <Input {...props} type="email" autoComplete="off" {...form.register("email")} />}
      </Field>
      <Field label="Role">
        {(props) => (
          <Select {...props} disabled={self} {...form.register("role")}>
            <option value="Editor">Editor</option>
            <option value="Owner">Owner</option>
          </Select>
        )}
      </Field>
      {!self && (
        <Field
          label={user ? "New password" : "Password"}
          hint={user ? "Leave empty to keep the current one." : "At least 12 characters."}
          error={errors.password?.message}
        >
          {(props) => (
            <Input {...props} type="password" autoComplete="new-password" {...form.register("password")} />
          )}
        </Field>
      )}
      {user && !self && (
        <>
          <Checkbox label="Can sign in" {...form.register("isActive")} />
          {user.twoFactorEnabled && (
            <Checkbox label="Turn off two step sign in" {...form.register("resetTwoFactor")} />
          )}
        </>
      )}
      <Button type="submit" variant="primary" busy={save.isPending}>
        Save user
      </Button>
    </form>
  );
}
