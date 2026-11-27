import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { refreshSession, session } from "@/api/session";
import { signOut } from "@/features/auth/api";
import { AuthLayout } from "@/features/auth/AuthLayout";
import { TwoFactorSetup } from "@/features/auth/TwoFactorSetup";

export const Route = createFileRoute("/setup-2fa")({
  beforeLoad: async () => {
    if (!session.get().token && !(await refreshSession())) {
      throw redirect({ to: "/login" });
    }
  },
  component: Setup,
});

function Setup() {
  const navigate = useNavigate();

  return (
    <AuthLayout
      title="Protect your account"
      intro="Two step sign in is required for the owner. It takes about a minute."
    >
      <TwoFactorSetup onDone={() => navigate({ to: "/" })} />
      <button type="button" className="text-accent mt-4 text-sm underline" onClick={() => void signOut()}>
        Sign out
      </button>
    </AuthLayout>
  );
}
