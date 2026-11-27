import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, Plus, Trash2 } from "lucide-react";
import { Collapsible } from "radix-ui";
import { useState } from "react";
import { toast } from "sonner";
import { api, unwrap } from "@/api/client";
import { ApiError, errorMessage } from "@/api/errors";
import type { Cv } from "@/api/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { Field, Input, Textarea } from "@/components/ui/field";
import { SortableList } from "@/components/ui/sortable";
import { cx } from "@/lib/format";
import { newDraft, toDrafts, toItems, validate, type Draft, type SectionSpec } from "./sections";

const paths = {
  experience: "/api/v1/admin/cv/experience",
  education: "/api/v1/admin/cv/education",
  skills: "/api/v1/admin/cv/skills",
  languages: "/api/v1/admin/cv/languages",
  publications: "/api/v1/admin/cv/publications",
  certificates: "/api/v1/admin/cv/certificates",
  projects: "/api/v1/admin/cv/projects",
} as const;

/** One part of the CV with entries that can be added, changed, removed and reordered. */
export function SectionEditor({
  spec,
  cv,
  onDirty,
}: {
  spec: SectionSpec;
  cv: Cv;
  onDirty: (dirty: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const [open, setOpen] = useState(false);
  const [drafts, setDrafts] = useState(() => toDrafts(spec, cv[spec.key] as never));
  const [dirty, setDirtyState] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const setDirty = (value: boolean) => {
    setDirtyState(value);
    onDirty(value);
  };
  const change = (next: Draft[]) => {
    setDrafts(next);
    setErrors({});
    setDirty(true);
  };

  const save = useMutation({
    mutationFn: () =>
      unwrap(
        // Each section has its own body type, which the field list above follows.
        api.PUT(paths[spec.key], {
          body: {
            version: queryClient.getQueryData<Cv>(["cv"])?.version ?? cv.version,
            items: toItems(spec, drafts),
          } as never,
        }),
      ) as Promise<Cv>,
    meta: { quiet: true },
    onSuccess: (next) => {
      queryClient.setQueryData(["cv"], next);
      setDrafts(toDrafts(spec, next[spec.key] as never));
      setDirty(false);
      toast.success(`${spec.title} saved.`);
    },
    onError: (error) => {
      if (error instanceof ApiError && !error.isStale) {
        setErrors(
          Object.fromEntries(
            Object.entries(error.fields).map(([key, messages]) => [
              key.replace(/^items\[(\d+)\]\./, "$1."),
              messages[0]!,
            ]),
          ),
        );
      }
      toast.error(errorMessage(error));
    },
  });

  const submit = () => {
    const found = validate(spec, drafts);
    setErrors(found);

    if (Object.keys(found).length > 0) {
      toast.error("Please check the fields and try again.");
      return;
    }

    save.mutate();
  };

  const nameOf = (draft: Draft) => draft.values[spec.titleField] || `New ${spec.one}`;

  return (
    <Collapsible.Root open={open} onOpenChange={setOpen} className="border-line bg-raised rounded-lg border">
      <h2>
        <Collapsible.Trigger className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm font-semibold">
          <ChevronDown
            aria-hidden
            className={cx("size-4 transition-transform duration-150", open && "rotate-180")}
          />
          {spec.title}
          <span className="text-muted font-mono text-xs font-normal">{drafts.length}</span>
          {dirty && (
            <span className="ml-auto">
              <Badge tone="warning">Not saved</Badge>
            </span>
          )}
        </Collapsible.Trigger>
      </h2>
      <Collapsible.Content className="border-line animate-fade border-t p-4">
        <form
          noValidate
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          {drafts.length === 0 && (
            <p className="text-muted text-sm">Nothing here yet. Add the first entry.</p>
          )}
          <SortableList items={drafts} getId={(x) => x.key} getName={nameOf} onReorder={change}>
            {(draft, index, handle) => (
              <fieldset className="border-line bg-bg rounded-md border p-3">
                <legend className="sr-only">{nameOf(draft)}</legend>
                <div className="mb-2 flex items-center gap-2">
                  {handle}
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{nameOf(draft)}</span>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`Remove ${nameOf(draft)}`}
                    onClick={async () => {
                      const ok = await confirm({
                        title: "Remove this entry?",
                        message: `"${nameOf(draft)}" is removed when you save ${spec.title}.`,
                        confirmLabel: "Remove",
                        danger: true,
                      });
                      if (ok) change(drafts.filter((x) => x.key !== draft.key));
                    }}
                  >
                    <Trash2 aria-hidden className="size-4" />
                  </Button>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {spec.fields.map((field) => {
                    const long = field.kind === "area" || field.kind === "lines";
                    const value = draft.values[field.name] ?? "";
                    const set = (next: string) =>
                      change(
                        drafts.map((x) =>
                          x.key === draft.key ? { ...x, values: { ...x.values, [field.name]: next } } : x,
                        ),
                      );

                    return (
                      <Field
                        key={field.name}
                        label={field.label}
                        error={errors[`${index}.${field.name}`]}
                        className={long ? "sm:col-span-2" : undefined}
                      >
                        {(props) =>
                          long ? (
                            <Textarea
                              {...props}
                              value={value}
                              onChange={(event) => set(event.target.value)}
                            />
                          ) : (
                            <Input
                              {...props}
                              required={field.required}
                              inputMode={field.kind === "number" ? "numeric" : undefined}
                              value={value}
                              onChange={(event) => set(event.target.value)}
                            />
                          )
                        }
                      </Field>
                    );
                  })}
                </div>
              </fieldset>
            )}
          </SortableList>
          <div className="flex flex-wrap justify-between gap-2">
            <Button size="sm" onClick={() => change([...drafts, newDraft(spec)])}>
              <Plus aria-hidden className="size-4" />
              Add {spec.one}
            </Button>
            <Button type="submit" variant="primary" size="sm" busy={save.isPending} disabled={!dirty}>
              Save {spec.title.toLowerCase()}
            </Button>
          </div>
        </form>
      </Collapsible.Content>
    </Collapsible.Root>
  );
}
