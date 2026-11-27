import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { errorMessage } from "@/api/errors";
import { refreshSession, session } from "@/api/session";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Notice } from "@/components/ui/card";
import { safeRedirect, signIn } from "@/features/auth/api";
import { AuthLayout } from "@/features/auth/AuthLayout";

const schema = z.object({
  email: z.string().trim().min(1, "Enter your email."),
  password: z.string().min(1, "Enter your password."),
});

export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>): { redirect?: string } =>
    typeof search.redirect === "string" ? { redirect: search.redirect } : {},
  beforeLoad: async ({ search }) => {
    // Somebody who is still signed in goes straight to the panel.
    if (session.get().token || (await refreshSession().catch(() => false))) {
      throw redirect({ href: safeRedirect(search.redirect) });
    }
  },
  component: Login,
});

function Login() {
  const navigate = useNavigate();
  const search = Route.useSearch();
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "" },
  });

  const login = useMutation({
    mutationFn: (values: z.infer<typeof schema>) => signIn(values.email, values.password),
    meta: { quiet: true },
    onSuccess: (result) =>
      result === "needs-code"
        ? navigate({ to: "/login/2fa", search })
        : navigate({ href: safeRedirect(search.redirect) }),
  });
  const { errors } = form.formState;

  return (
    <AuthLayout title="Sign in" intro="Manage the content of your website.">
      <form
        className="flex flex-col gap-4"
        noValidate
        onSubmit={form.handleSubmit((values) => login.mutate(values))}
      >
        {login.error && <Notice tone="danger">{errorMessage(login.error)}</Notice>}
        <Field label="Email" error={errors.email?.message}>
          {(props) => <Input {...props} type="email" autoComplete="username" {...form.register("email")} />}
        </Field>
        <Field label="Password" error={errors.password?.message}>
          {(props) => (
            <Input
              {...props}
              type="password"
              autoComplete="current-password"
              {...form.register("password")}
            />
          )}
        </Field>
        <Button type="submit" variant="primary" busy={login.isPending}>
          Sign in
        </Button>
      </form>
    </AuthLayout>
  );
}
