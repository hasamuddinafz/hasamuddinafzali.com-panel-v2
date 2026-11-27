import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { api, unwrap } from "@/api/client";
import { ApiError, errorMessage } from "@/api/errors";
import { refreshSession } from "@/api/session";
import type { Schemas } from "@/api/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, ErrorState, Notice, PageHeader } from "@/components/ui/card";
import { useConfirm } from "@/components/ui/confirm";
import { Field, Input } from "@/components/ui/field";
import { Loading } from "@/components/ui/spinner";
import { TwoFactorSetup } from "@/features/auth/TwoFactorSetup";
import { formatDateTime } from "@/lib/format";
import { useSession } from "@/lib/hooks";

export const Route = createFileRoute("/_app/settings/security")({ component: Security });

function Security() {
  return (
    <>
      <PageHeader title="Security" description="Your password, two step sign in and open sessions." />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <PasswordCard />
        <TwoFactorCard />
        <div className="lg:col-span-2">
          <SessionsCard />
        </div>
      </div>
    </>
  );
}

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password."),
    newPassword: z.string().min(12, "Use at least 12 characters.").max(128, "Use at most 128 characters."),
    repeat: z.string(),
  })
  .refine((v) => v.newPassword === v.repeat, {
    path: ["repeat"],
    message: "The two passwords are not the same.",
  });

function PasswordCard() {
  const queryClient = useQueryClient();
  const form = useForm<z.infer<typeof passwordSchema>>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: "", newPassword: "", repeat: "" },
  });
  const change = useMutation({
    mutationFn: ({ currentPassword, newPassword }: z.infer<typeof passwordSchema>) =>
      unwrap(api.POST("/api/v1/auth/change-password", { body: { currentPassword, newPassword } })),
    meta: { quiet: true },
    onSuccess: () => {
      form.reset();
      toast.success("Your password is changed. Other sessions were signed out.");
      return queryClient.invalidateQueries({ queryKey: ["sessions"] });
    },
    onError: (error) => {
      if (!(error instanceof ApiError)) return;
      for (const field of ["currentPassword", "newPassword"] as const) {
        const message = error.fields[field]?.[0];
        if (message) form.setError(field, { message });
      }
    },
  });
  const { errors } = form.formState;
  const input = (name: "currentPassword" | "newPassword" | "repeat", label: string, complete: string) => (
    <Field label={label} error={errors[name]?.message}>
      {(props) => <Input {...props} type="password" autoComplete={complete} {...form.register(name)} />}
    </Field>
  );

  return (
    <Card title="Password">
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={form.handleSubmit((values) => change.mutate(values))}
      >
        {change.error && <Notice tone="danger">{errorMessage(change.error)}</Notice>}
        {input("currentPassword", "Current password", "current-password")}
        {input("newPassword", "New password", "new-password")}
        {input("repeat", "New password again", "new-password")}
        <Button type="submit" variant="primary" busy={change.isPending}>
          Change password
        </Button>
      </form>
    </Card>
  );
}

function TwoFactorCard() {
  const { user } = useSession();
  const navigate = Route.useNavigate();
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [setting, setSetting] = useState(!user?.twoFactorEnabled);

  const disable = useMutation({
    mutationFn: () => unwrap(api.POST("/api/v1/auth/2fa/disable", { body: { password, code } })),
    meta: { quiet: true },
    onSuccess: async () => {
      toast.success("Two step sign in is off.");
      await refreshSession();
      if (user?.role === "Owner") await navigate({ to: "/setup-2fa" });
      else setSetting(true);
    },
  });

  return (
    <Card
      title="Two step sign in"
      actions={
        <Badge tone={user?.twoFactorEnabled ? "success" : "warning"}>
          {user?.twoFactorEnabled ? "On" : "Off"}
        </Badge>
      }
    >
      {setting ? (
        <TwoFactorSetup onDone={() => setSetting(false)} />
      ) : (
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            disable.mutate();
          }}
        >
          <p className="text-sm">
            You have {user?.recoveryCodesLeft ?? 0} recovery codes left. To set up a new phone or get new
            codes, turn this off and set it up again.
            {user?.role === "Owner" && " As the owner you must set it up again right away."}
          </p>
          {disable.error && <Notice tone="danger">{errorMessage(disable.error)}</Notice>}
          <Field label="Your password">
            {(props) => (
              <Input
                {...props}
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            )}
          </Field>
          <Field label="App code or recovery code">
            {(props) => (
              <Input
                {...props}
                required
                autoComplete="one-time-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            )}
          </Field>
          <Button type="submit" variant="danger" busy={disable.isPending}>
            Turn off two step sign in
          </Button>
        </form>
      )}
    </Card>
  );
}

/** A short name for a browser, from the text it sends. */
function device(userAgent: string): string {
  const browser = /Edg\//.test(userAgent)
    ? "Edge"
    : /Firefox\//.test(userAgent)
      ? "Firefox"
      : /Chrome\//.test(userAgent)
        ? "Chrome"
        : /Safari\//.test(userAgent)
          ? "Safari"
          : "Unknown browser";
  const system = /iPhone|iPad/.test(userAgent)
    ? "iOS"
    : /Android/.test(userAgent)
      ? "Android"
      : /Mac OS X/.test(userAgent)
        ? "macOS"
        : /Windows/.test(userAgent)
          ? "Windows"
          : /Linux/.test(userAgent)
            ? "Linux"
            : "unknown system";
  return `${browser} on ${system}`;
}

function SessionsCard() {
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const query = useQuery({
    queryKey: ["sessions"],
    queryFn: () => unwrap(api.GET("/api/v1/auth/sessions")),
    refetchOnMount: "always",
  });
  const revoke = useMutation({
    mutationFn: (session: Schemas["SessionDto"]) =>
      unwrap(api.DELETE("/api/v1/auth/sessions/{id}", { params: { path: { id: session.id } } })),
    onSuccess: () => {
      toast.success("The session was ended.");
      return queryClient.invalidateQueries({ queryKey: ["sessions"] });
    },
  });

  return (
    <Card title="Open sessions">
      {query.isPending ? (
        <Loading label="Loading sessions" />
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />
      ) : (
        <ul className="divide-line divide-y">
          {query.data.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center gap-3 py-2.5 first:pt-0 last:pb-0">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{device(item.userAgent)}</p>
                <p className="text-muted text-xs break-words">
                  {item.ipAddress || "Unknown address"}. Signed in {formatDateTime(item.signedInAt)}, last
                  used {formatDateTime(item.lastUsedAt)}
                </p>
              </div>
              {item.isCurrent ? (
                <Badge tone="success">This session</Badge>
              ) : (
                <Button
                  size="sm"
                  onClick={async () => {
                    const ok = await confirm({
                      title: "End this session?",
                      message: `${device(item.userAgent)} (${item.ipAddress}) is signed out.`,
                      confirmLabel: "End session",
                      danger: true,
                    });
                    if (ok) revoke.mutate(item);
                  }}
                >
                  End session
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
