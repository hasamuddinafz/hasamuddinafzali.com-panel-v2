import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { Save } from "lucide-react";
import { useMemo } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { api, unwrap } from "@/api/client";
import type { Schemas } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Card, PageHeader } from "@/components/ui/card";
import { useConfirm } from "@/components/ui/confirm";
import { Field, Input, Textarea } from "@/components/ui/field";
import { EditorNotices, SaveStatus } from "@/features/editor/EditorNotices";
import { MarkdownEditor } from "@/features/editor/MarkdownEditor";
import { useDocumentEditor, type Saved } from "@/features/editor/useDocumentEditor";
import { useShortcut } from "@/lib/hooks";
import { pageSchema, prettyJson, type PageValues } from "./schema";

type PageDoc = Schemas["PageDto"] & Saved;

export const asDoc = (page: Schemas["PageDto"]): PageDoc => ({ ...page, id: page.key });

const toValues = (page: PageDoc): PageValues => ({
  title: page.title,
  description: page.description,
  bodyMdx: page.bodyMdx,
  dataJson: prettyJson(page.dataJson),
});

export function PageEditor({ page, name }: { page: Schemas["PageDto"]; name: string }) {
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const initial = useMemo(() => asDoc(page), [page]);
  const form = useForm<PageValues>({ resolver: zodResolver(pageSchema), defaultValues: toValues(initial) });

  const editor = useDocumentEditor<PageValues, PageDoc>({
    kind: "page",
    initial,
    form,
    schema: pageSchema,
    toValues,
    // A page is live as soon as it is saved, so it is never saved without being asked.
    autosave: false,
    update: async (current, values) =>
      asDoc(
        await unwrap(
          api.PUT("/api/v1/admin/pages/{key}", {
            params: { path: { key: current.key } },
            body: {
              version: current.version,
              title: values.title,
              description: values.description,
              bodyMdx: values.bodyMdx,
              dataJson: values.dataJson.trim() || null,
            },
          }),
        ),
      ),
    onSaved: (saved) => queryClient.setQueryData(["pages", saved.key], saved),
  });

  const save = async () => {
    if (await editor.save()) toast.success("The page is saved.");
  };
  useShortcut("mod+enter", () => void save());

  const reload = async () => {
    const ok = await confirm({
      title: "Reload the latest version?",
      message: "The changes in this window will be lost. Copy any text you want to keep first.",
      confirmLabel: "Reload",
      danger: true,
    });
    if (!ok) return;
    const next = await unwrap(api.GET("/api/v1/admin/pages/{key}", { params: { path: { key: page.key } } }));
    editor.reset(asDoc(next));
  };

  const { errors } = form.formState;

  return (
    <>
      <PageHeader
        title={`${name} page`}
        description={<SaveStatus state={editor.state} dirty={editor.dirty} savedAt={editor.savedAt} />}
        actions={
          <Button
            variant="primary"
            busy={editor.state === "saving"}
            onClick={() => void save()}
            title="Save (Ctrl S)"
          >
            <Save aria-hidden className="size-4" />
            Save page
          </Button>
        }
      />
      <EditorNotices
        conflict={editor.conflict}
        onReload={() => void reload()}
        backupAt={editor.backup?.at}
        onRestore={editor.restoreBackup}
        onDiscard={editor.discardBackup}
      />
      <form
        noValidate
        className="flex min-w-0 flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <Field label="Title" error={errors.title?.message}>
          {(props) => <Input {...props} {...form.register("title")} />}
        </Field>
        <Field label="Description" hint="Used by search engines." error={errors.description?.message}>
          {(props) => <Textarea {...props} {...form.register("description")} />}
        </Field>
        <Controller
          control={form.control}
          name="bodyMdx"
          render={({ field }) => <MarkdownEditor value={field.value} onChange={field.onChange} />}
        />
        {page.key === "about" && (
          <Card title="Extra data">
            <Field
              label="Timeline, values and languages (JSON)"
              hint="The website uses this to draw the About page. Leave it empty if you do not need it."
              error={errors.dataJson?.message}
            >
              {(props) => (
                <Textarea
                  {...props}
                  rows={14}
                  spellCheck={false}
                  className="font-mono text-xs"
                  {...form.register("dataJson")}
                />
              )}
            </Field>
          </Card>
        )}
      </form>
    </>
  );
}
