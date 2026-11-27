import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { api, unwrap } from "@/api/client";
import type { Tag } from "@/api/types";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { Checkbox, Input } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { tagsOptions } from "./queries";

/** Chooses tags for a post, and creates or removes tags. */
export function TagPicker({
  value,
  onChange,
  error,
}: {
  value: string[];
  onChange: (ids: string[]) => void;
  error?: string;
}) {
  const [name, setName] = useState("");
  const [managing, setManaging] = useState(false);
  const tags = useQuery(tagsOptions);
  const queryClient = useQueryClient();
  const confirm = useConfirm();

  const create = useMutation({
    mutationFn: () => unwrap(api.POST("/api/v1/admin/tags", { body: { name: name.trim() } })),
    onSuccess: async (tag) => {
      setName("");
      await queryClient.invalidateQueries({ queryKey: ["tags"] });
      onChange([...value, tag.id]);
    },
  });
  const remove = useMutation({
    mutationFn: (tag: Tag) =>
      unwrap(api.DELETE("/api/v1/admin/tags/{id}", { params: { path: { id: tag.id } } })),
    onSuccess: (_, tag) => {
      onChange(value.filter((id) => id !== tag.id));
      return queryClient.invalidateQueries({ queryKey: ["tags"] });
    },
  });

  const add = () => {
    if (!name.trim()) return;
    const existing = tags.data?.find((x) => x.name.toLowerCase() === name.trim().toLowerCase());

    if (existing) {
      if (!value.includes(existing.id)) onChange([...value, existing.id]);
      setName("");
    } else {
      create.mutate();
    }
  };

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="sr-only">Tags</legend>
      {tags.isPending ? (
        <Spinner label="Loading tags" />
      ) : tags.data?.length ? (
        <ul className="flex max-h-48 flex-col gap-1.5 overflow-y-auto p-0.5">
          {tags.data.map((tag) => (
            <li key={tag.id} className="flex items-center justify-between gap-2">
              <Checkbox
                label={tag.name}
                checked={value.includes(tag.id)}
                onChange={(event) =>
                  onChange(event.target.checked ? [...value, tag.id] : value.filter((id) => id !== tag.id))
                }
              />
              {managing && (
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Delete the tag ${tag.name}`}
                  onClick={async () => {
                    const ok = await confirm({
                      title: `Delete the tag "${tag.name}"?`,
                      message: `It is used on ${tag.postCount} ${tag.postCount === 1 ? "post" : "posts"} and will be removed from them.`,
                      confirmLabel: "Delete tag",
                      danger: true,
                    });
                    if (ok) remove.mutate(tag);
                  }}
                >
                  <Trash2 aria-hidden className="size-4" />
                </Button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted text-sm">No tags yet. Add the first one below.</p>
      )}
      <div className="flex gap-2">
        <Input
          aria-label="New tag name"
          placeholder="New tag"
          maxLength={60}
          value={name}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              add();
            }
          }}
        />
        <Button onClick={add} busy={create.isPending} aria-label="Add tag">
          <Plus aria-hidden className="size-4" />
          Add
        </Button>
      </div>
      {!!tags.data?.length && (
        <button
          type="button"
          className="text-accent self-start text-xs underline"
          onClick={() => setManaging(!managing)}
        >
          {managing ? "Done managing tags" : "Manage tags"}
        </button>
      )}
      {error && (
        <p role="alert" className="text-danger-text text-xs">
          {error}
        </p>
      )}
    </fieldset>
  );
}
