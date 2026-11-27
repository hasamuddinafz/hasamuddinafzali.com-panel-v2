import { useQuery } from "@tanstack/react-query";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  LogOut,
  Menu as MenuIcon,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Sun,
  UserRound,
  X,
} from "lucide-react";
import { Dialog } from "radix-ui";
import { useState, type ReactNode } from "react";
import { api, unwrap } from "@/api/client";
import { Button } from "@/components/ui/button";
import { Menu, MenuItem } from "@/components/ui/menu";
import { signOut } from "@/features/auth/api";
import { cx } from "@/lib/format";
import { useSession, useShortcut } from "@/lib/hooks";
import { useTheme } from "@/lib/theme";
import { CommandPalette } from "./CommandPalette";
import { navigation } from "./navigation";

const COLLAPSE_KEY = "admin-sidebar-collapsed";

function readCollapsed() {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === "true";
  } catch {
    return false;
  }
}

export function AppShell({ children }: { children: ReactNode }) {
  const { user } = useSession();
  const { theme, toggle } = useTheme();
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [drawer, setDrawer] = useState(false);
  const [palette, setPalette] = useState(false);
  const path = useRouterState({ select: (state) => state.location.pathname });
  useShortcut("mod+k", () => setPalette((open) => !open));

  const newMessages = useQuery({
    queryKey: ["messages", "count"],
    queryFn: async () =>
      (await unwrap(api.GET("/api/v1/admin/messages", { params: { query: { pageSize: 1 } } }))).counts.new,
    refetchInterval: 60_000,
  });

  const flip = () => {
    setCollapsed(!collapsed);
    try {
      localStorage.setItem(COLLAPSE_KEY, String(!collapsed));
    } catch {
      // The choice is only a convenience.
    }
  };

  const links = (small: boolean, label: string) => (
    <nav aria-label={label} className="flex flex-col gap-4">
      {navigation.map((group) => {
        const items = group.items.filter((item) => !item.ownerOnly || user?.role === "Owner");

        return (
          <div key={group.title}>
            <p className={cx("label-mono mb-1 px-2.5", small && "sr-only")}>{group.title}</p>
            <ul className="flex flex-col gap-0.5">
              {items.map((item) => (
                <li key={item.label}>
                  <Link
                    {...item.link}
                    title={small ? item.label : undefined}
                    activeOptions={{ exact: item.link.to === "/" || item.link.to === "/settings" }}
                    onClick={() => setDrawer(false)}
                    className={cx(
                      "hover:bg-surface flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors duration-150",
                      "aria-[current=page]:bg-surface aria-[current=page]:text-accent aria-[current=page]:font-semibold",
                      small && "justify-center",
                    )}
                  >
                    <item.icon aria-hidden className="size-4 shrink-0" />
                    <span className={cx(small && "sr-only")}>{item.label}</span>
                    {item.label === "Messages" && !!newMessages.data && (
                      <span
                        className={cx(
                          "bg-accent text-on-accent ml-auto rounded-full px-1.5 font-mono text-[0.65rem]",
                          small && "sr-only",
                        )}
                      >
                        {newMessages.data}
                        <span className="sr-only"> new</span>
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-dvh">
      <a
        href="#main"
        className="bg-accent text-on-accent sr-only z-50 rounded-md px-3 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>

      <aside
        className={cx(
          "border-line bg-raised sticky top-0 hidden h-dvh shrink-0 flex-col border-r lg:flex",
          collapsed ? "w-16" : "w-60",
        )}
      >
        <div
          className={cx(
            "flex items-center gap-2 px-3 py-3",
            collapsed ? "justify-center" : "justify-between",
          )}
        >
          {!collapsed && <span className="truncate px-1 text-sm font-semibold">Hasamuddin Admin</span>}
          <Button
            variant="ghost"
            size="icon"
            onClick={flip}
            aria-label={collapsed ? "Open the sidebar" : "Close the sidebar"}
          >
            {collapsed ? (
              <PanelLeftOpen aria-hidden className="size-4" />
            ) : (
              <PanelLeftClose aria-hidden className="size-4" />
            )}
          </Button>
        </div>
        <div className="flex-1 overflow-y-auto px-2 pb-4">{links(collapsed, "Main")}</div>
      </aside>

      <Dialog.Root open={drawer} onOpenChange={setDrawer}>
        <Dialog.Portal>
          <Dialog.Overlay className="animate-fade fixed inset-0 z-40 bg-black/50 lg:hidden" />
          <Dialog.Content
            aria-describedby={undefined}
            className="bg-raised border-line animate-slide fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] overflow-y-auto border-r p-3 lg:hidden"
          >
            <div className="mb-3 flex items-center justify-between">
              <Dialog.Title className="px-2 text-sm font-semibold">Menu</Dialog.Title>
              <Dialog.Close asChild>
                <Button variant="ghost" size="icon" aria-label="Close the menu">
                  <X aria-hidden className="size-4" />
                </Button>
              </Dialog.Close>
            </div>
            {links(false, "Mobile")}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="border-line bg-bg/95 sticky top-0 z-30 flex items-center gap-2 border-b px-3 py-2 backdrop-blur sm:px-5">
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            aria-label="Open the menu"
            onClick={() => setDrawer(true)}
          >
            <MenuIcon aria-hidden className="size-5" />
          </Button>
          <Button
            size="sm"
            className="text-muted min-w-0 justify-start sm:w-64"
            onClick={() => setPalette(true)}
          >
            <Search aria-hidden className="size-4" />
            <span className="truncate">Search or jump to</span>
            <kbd className="border-line ml-auto hidden rounded border px-1 font-mono text-[0.65rem] sm:block">
              Ctrl K
            </kbd>
          </Button>
          <div className="ml-auto flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={toggle}
              aria-label={theme === "dark" ? "Use light theme" : "Use dark theme"}
            >
              {theme === "dark" ? (
                <Sun aria-hidden className="size-4" />
              ) : (
                <Moon aria-hidden className="size-4" />
              )}
            </Button>
            <Menu
              label="Account"
              trigger={
                <Button variant="ghost" size="icon" aria-label={`Account: ${user?.displayName ?? ""}`}>
                  <UserRound aria-hidden className="size-4" />
                </Button>
              }
            >
              <p className="text-muted max-w-60 truncate px-2.5 py-1.5 text-xs">{user?.email}</p>
              <MenuItem onSelect={() => void signOut()}>
                <LogOut aria-hidden className="size-4" />
                Sign out
              </MenuItem>
            </Menu>
          </div>
        </header>
        {/* The key starts the entry animation again on each screen. */}
        <main id="main" tabIndex={-1} className="w-full max-w-7xl flex-1 px-3 py-5 outline-none sm:px-5">
          <div key={path.split("/")[1]} className="animate-fade">
            {children}
          </div>
        </main>
      </div>

      <CommandPalette open={palette} onOpenChange={setPalette} />
    </div>
  );
}
