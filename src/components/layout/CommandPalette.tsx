import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Command } from "cmdk";
import { BriefcaseBusiness, FilePlus2, LogOut, Mail, NotebookPen, SunMoon } from "lucide-react";
import { Dialog } from "radix-ui";
import { useState, type ReactNode } from "react";
import { api, unwrap } from "@/api/client";
import { signOut } from "@/features/auth/api";
import { useDebounced, useSession } from "@/lib/hooks";
import { useTheme } from "@/lib/theme";
import { navigation } from "./navigation";

const itemClass =
  "data-[selected=true]:bg-surface flex cursor-pointer items-center gap-2.5 rounded-md px-3 py-2 text-sm";
const groupClass =
  "[&_[cmdk-group-heading]]:label-mono [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5";

/** Ctrl or Cmd and K: jump to any screen or item. */
export function CommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="animate-fade fixed inset-0 z-40 bg-black/50" />
        <Dialog.Content
          aria-describedby={undefined}
          className="border-line bg-raised animate-rise fixed top-[12vh] left-1/2 z-50 w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-xl border shadow-2xl"
        >
          <Dialog.Title className="sr-only">Command palette</Dialog.Title>
          <Palette close={() => onOpenChange(false)} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Palette({ close }: { close: () => void }) {
  const navigate = useNavigate();
  const { user } = useSession();
  const { toggle } = useTheme();
  const [text, setText] = useState("");
  const search = useDebounced(text.trim(), 250);

  const results = useQuery({
    queryKey: ["palette", search],
    enabled: search.length >= 2,
    queryFn: async () => {
      const query = { search, pageSize: 5 };
      const [posts, projects, messages] = await Promise.all([
        unwrap(api.GET("/api/v1/admin/posts", { params: { query } })),
        unwrap(api.GET("/api/v1/admin/projects", { params: { query } })),
        unwrap(api.GET("/api/v1/admin/messages", { params: { query } })),
      ]);
      return { posts: posts.items, projects: projects.items, messages: messages.messages.items };
    },
  });

  const run = (action: () => unknown) => {
    close();
    void action();
  };

  const item = (key: string, label: string, icon: ReactNode, action: () => unknown, keywords?: string[]) => (
    <Command.Item
      key={key}
      value={key}
      keywords={[label, ...(keywords ?? [])]}
      className={itemClass}
      onSelect={() => run(action)}
    >
      {icon}
      <span className="truncate">{label}</span>
    </Command.Item>
  );
  const icon = "size-4 shrink-0";

  return (
    // The server already filtered its results, so they are always shown.
    <Command
      label="Command palette"
      filter={(value, term, keywords) => {
        if (value.startsWith("result:")) return 1;
        return (keywords ?? []).join(" ").toLowerCase().includes(term.toLowerCase()) ? 1 : 0;
      }}
    >
      <Command.Input
        value={text}
        onValueChange={setText}
        placeholder="Type a screen, a title or a name"
        className="border-line w-full border-b bg-transparent px-4 py-3 text-sm outline-none"
      />
      <Command.List className="max-h-[50vh] overflow-y-auto p-2">
        <Command.Empty className="text-muted px-3 py-6 text-center text-sm">
          {results.isFetching ? "Searching" : "Nothing found."}
        </Command.Empty>
        {search.length >= 2 && results.data && (
          <>
            {results.data.posts.length > 0 && (
              <Command.Group heading="Posts" className={groupClass}>
                {results.data.posts.map((x) =>
                  item(`result:post:${x.id}`, x.title, <NotebookPen aria-hidden className={icon} />, () =>
                    navigate({ to: "/posts/$id", params: { id: x.id } }),
                  ),
                )}
              </Command.Group>
            )}
            {results.data.projects.length > 0 && (
              <Command.Group heading="Projects" className={groupClass}>
                {results.data.projects.map((x) =>
                  item(
                    `result:project:${x.id}`,
                    x.title,
                    <BriefcaseBusiness aria-hidden className={icon} />,
                    () => navigate({ to: "/projects/$id", params: { id: x.id } }),
                  ),
                )}
              </Command.Group>
            )}
            {results.data.messages.length > 0 && (
              <Command.Group heading="Messages" className={groupClass}>
                {results.data.messages.map((x) =>
                  item(`result:message:${x.id}`, x.name, <Mail aria-hidden className={icon} />, () =>
                    navigate({ to: "/messages/$id", params: { id: x.id } }),
                  ),
                )}
              </Command.Group>
            )}
          </>
        )}
        <Command.Group heading="Actions" className={groupClass}>
          {item("action:new-post", "New post", <FilePlus2 aria-hidden className={icon} />, () =>
            navigate({ to: "/posts/$id", params: { id: "new" } }),
          )}
          {item("action:new-project", "New project", <FilePlus2 aria-hidden className={icon} />, () =>
            navigate({ to: "/projects/$id", params: { id: "new" } }),
          )}
          {item(
            "action:theme",
            "Switch light or dark theme",
            <SunMoon aria-hidden className={icon} />,
            toggle,
          )}
          {item("action:sign-out", "Sign out", <LogOut aria-hidden className={icon} />, signOut)}
        </Command.Group>
        <Command.Group heading="Go to" className={groupClass}>
          {navigation
            .flatMap((group) => group.items)
            .filter((entry) => !entry.ownerOnly || user?.role === "Owner")
            .map((entry) =>
              item(`go:${entry.label}`, entry.label, <entry.icon aria-hidden className={icon} />, () =>
                navigate(entry.link),
              ),
            )}
        </Command.Group>
      </Command.List>
    </Command>
  );
}
