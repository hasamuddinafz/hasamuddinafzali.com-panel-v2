import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useBlocker } from "@tanstack/react-router";
import { Plus, Save, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { api, unwrap } from "@/api/client";
import { errorMessage } from "@/api/errors";
import type { Schemas } from "@/api/types";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, PageHeader } from "@/components/ui/card";
import { useConfirm } from "@/components/ui/confirm";
import { Checkbox, Input, Select } from "@/components/ui/field";
import { SortableList } from "@/components/ui/sortable";
import { Loading } from "@/components/ui/spinner";
import { requireOwner } from "@/lib/guards";
import { useShortcut } from "@/lib/hooks";

export const Route = createFileRoute("/_app/settings/navigation")({
  beforeLoad: requireOwner,
  component: Screen,
});

type Link = Schemas["NavItemDto"] & { key: string };

const withKeys = (items: Schemas["NavItemDto"][]): Link[] =>
  items.map((item) => ({ ...item, key: item.id ?? crypto.randomUUID() }));

function Screen() {
  const query = useQuery({
    queryKey: ["navigation"],
    queryFn: () => unwrap(api.GET("/api/v1/admin/navigation")),
    refetchOnMount: "always",
  });

  if (!query.isFetchedAfterMount) return <Loading label="Loading navigation" />;
  if (!query.data)
    return <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />;

  return <Editor initial={query.data} />;
}

function Editor({ initial }: { initial: Schemas["NavItemDto"][] }) {
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const [links, setLinks] = useState(() => withKeys(initial));
  const [dirty, setDirty] = useState(false);

  const change = (next: Link[]) => {
    setLinks(next);
    setDirty(true);
  };
  const set = (key: string, patch: Partial<Link>) =>
    change(links.map((x) => (x.key === key ? { ...x, ...patch } : x)));

  const save = useMutation({
    mutationFn: () =>
      unwrap(
        api.PUT("/api/v1/admin/navigation", {
          body: { items: links.map(({ key: _key, ...item }) => item) },
        }),
      ),
    onSuccess: (saved) => {
      queryClient.setQueryData(["navigation"], saved);
      setLinks(withKeys(saved));
      setDirty(false);
      toast.success("Navigation saved.");
    },
  });

  const submit = () => {
    if (links.some((x) => !x.label.trim() || !/^(\/(?!\/)\S*|https:\/\/\S+)$/.test(x.href.trim()))) {
      toast.error("Every link needs a label and a path such as /work.");
      return;
    }
    save.mutate();
  };
  useShortcut("mod+s", submit);

  useBlocker({
    shouldBlockFn: async () =>
      dirty &&
      !(await confirm({
        title: "Leave without saving?",
        message: "Your changes to the navigation are not saved yet.",
        confirmLabel: "Leave",
        cancelLabel: "Stay",
        danger: true,
      })),
    enableBeforeUnload: () => dirty,
  });

  const add = (
    <Button
      onClick={() =>
        change([
          ...links,
          { key: crypto.randomUUID(), id: null, label: "", href: "/", isVisible: true, group: "Main" },
        ])
      }
    >
      <Plus aria-hidden className="size-4" />
      Add link
    </Button>
  );

  return (
    <>
      <PageHeader
        title="Navigation"
        description="The menu of your website. Drag to change the order."
        actions={
          <>
            {add}
            <Button variant="primary" busy={save.isPending} disabled={!dirty} onClick={submit}>
              <Save aria-hidden className="size-4" />
              Save navigation
            </Button>
          </>
        }
      />
      {links.length === 0 ? (
        <EmptyState title="No links" text="Add the first link of your menu." action={add} />
      ) : (
        <SortableList
          items={links}
          getId={(x) => x.key}
          getName={(x) => x.label || "new link"}
          onReorder={change}
        >
          {(link, index, handle) => (
            <div className="border-line bg-raised flex flex-wrap items-center gap-2 rounded-md border p-2">
              {handle}
              <Input
                aria-label={`Label of link ${index + 1}`}
                placeholder="Label"
                maxLength={60}
                className="w-full sm:w-44"
                value={link.label}
                onChange={(event) => set(link.key, { label: event.target.value })}
              />
              <Input
                aria-label={`Path of link ${index + 1}`}
                placeholder="/path"
                maxLength={500}
                className="min-w-0 flex-1 font-mono"
                value={link.href}
                onChange={(event) => set(link.key, { href: event.target.value })}
              />
              <Select
                aria-label={`Menu of link ${index + 1}`}
                className="w-auto"
                value={link.group}
                onChange={(event) => set(link.key, { group: event.target.value as Schemas["NavGroup"] })}
              >
                <option value="Main">Main menu</option>
                <option value="More">More menu</option>
              </Select>
              <Checkbox
                label="Visible"
                checked={link.isVisible}
                onChange={(event) => set(link.key, { isVisible: event.target.checked })}
              />
              <Button
                size="icon"
                variant="ghost"
                aria-label={`Remove link ${link.label || index + 1}`}
                onClick={async () => {
                  const ok = await confirm({
                    title: "Remove this link?",
                    message: `"${link.label || link.href}" is removed when you save.`,
                    confirmLabel: "Remove",
                    danger: true,
                  });
                  if (ok) change(links.filter((x) => x.key !== link.key));
                }}
              >
                <Trash2 aria-hidden className="size-4" />
              </Button>
            </div>
          )}
        </SortableList>
      )}
    </>
  );
}
