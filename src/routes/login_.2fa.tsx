import { useMutation } from "@tanstack/react-query";
import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { errorMessage } from "@/api/errors";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/field";
import { pendingTwoFactor, safeRedirect, signInWithCode } from "@/features/auth/api";
import { AuthLayout } from "@/features/auth/AuthLayout";

export const Route = createFileRoute("/login_/2fa")({
  validateSearch: (search: Record<string, unknown>): { redirect?: string } =>
    typeof search.redirect === "string" ? { redirect: search.redirect } : {},
  beforeLoad: () => {
    if (!pendingTwoFactor()) throw redirect({ to: "/login" });
  },
  component: TwoFactor,
});

function TwoFactor() {
  const navigate = useNavigate();
  const search = Route.useSearch();
  const [code, setCode] = useState("");
  const [recovery, setRecovery] = useState(false);

  const verify = useMutation({
    mutationFn: () => signInWithCode(code.trim()),
    meta: { quiet: true },
    onSuccess: () => navigate({ href: safeRedirect(search.redirect) }),
  });

  return (
    <AuthLayout
      title="Enter your code"
      intro={
        recovery
          ? "Enter one of your recovery codes."
          : "Open your authenticator app and enter the six digit code."
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          verify.mutate();
        }}
      >
        {verify.error && <Notice tone="danger">{errorMessage(verify.error)}</Notice>}
        <Field label={recovery ? "Recovery code" : "Six digit code"}>
          {(props) => (
            <Input
              {...props}
              // The person has just asked for this field, so it takes the cursor.
              // eslint-disable-next-line jsx-a11y/no-autofocus
              autoFocus
              required
              className="font-mono tracking-widest"
              inputMode={recovery ? "text" : "numeric"}
              autoComplete="one-time-code"
              value={code}
              onChange={(event) => setCode(event.target.value)}
            />
          )}
        </Field>
        <Button type="submit" variant="primary" busy={verify.isPending}>
          Verify
        </Button>
        <div className="flex flex-wrap justify-between gap-2 text-sm">
          <button
            type="button"
            className="text-accent underline"
            onClick={() => {
              setRecovery(!recovery);
              setCode("");
              verify.reset();
            }}
          >
            {recovery ? "Use the app code" : "Use a recovery code"}
          </button>
          <Link to="/login" className="text-accent underline">
            Back to sign in
          </Link>
        </div>
      </form>
    </AuthLayout>
  );
}
