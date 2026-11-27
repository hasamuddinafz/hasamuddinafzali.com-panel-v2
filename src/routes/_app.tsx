import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { refreshSession, session } from "@/api/session";
import { AppShell } from "@/components/layout/AppShell";

export const Route = createFileRoute("/_app")({
  beforeLoad: async ({ location }) => {
    if (!session.get().token && !(await refreshSession())) {
      throw redirect({ to: "/login", search: { redirect: location.href } });
    }

    if (session.get().user?.mustSetUpTwoFactor) {
      throw redirect({ to: "/setup-2fa" });
    }
  },
  component: () => (
    <AppShell>
      <Outlet />
    </AppShell>
  ),
});
