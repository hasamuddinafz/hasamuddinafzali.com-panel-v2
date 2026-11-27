import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import { QueryClientProvider } from "@tanstack/react-query";
import { createRouter, RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { z } from "zod";
import { session } from "@/api/session";
import { createQueryClient } from "@/lib/query";
import { routeTree } from "./routeTree.gen";
import "./index.css";

// The content security policy forbids building code from text, which zod would otherwise try.
z.config({ jitless: true });

const queryClient = createQueryClient();

const router = createRouter({
  routeTree,
  context: { queryClient },
  defaultPreload: false,
  scrollRestoration: true,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

// When the session ends, forget all loaded data and show the sign in screen.
let wasSignedIn = false;
session.subscribe(() => {
  const signedIn = session.get().token !== null;

  if (wasSignedIn && !signedIn) {
    queryClient.clear();
    const { pathname, href } = router.state.location;
    if (!pathname.startsWith("/login")) {
      void router.navigate({ to: "/login", search: { redirect: href }, ignoreBlocker: true });
    }
  }

  wasSignedIn = signedIn;
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
