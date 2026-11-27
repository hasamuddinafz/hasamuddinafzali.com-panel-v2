import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { Controller, useForm, useWatch, type Control, type UseFormRegister } from "react-hook-form";
import { toast } from "sonner";
import { api, unwrap } from "@/api/client";
import type { Media, Project } from "@/api/types";
import { StatusBadge } from "@/components/ui/badge";
import { Card, Notice, PageHeader } from "@/components/ui/card";
import { useConfirm } from "@/components/ui/confirm";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { ContentActions } from "@/features/editor/ContentActions";
import { EditorNotices, SaveStatus } from "@/features/editor/EditorNotices";
import { MarkdownEditor } from "@/features/editor/MarkdownEditor";
import { openPreview } from "@/features/editor/preview";
import { RevisionsDrawer } from "@/features/editor/RevisionsDrawer";
import { ScheduleDialog } from "@/features/editor/ScheduleDialog";
import { SeoPanel, type SeoValues } from "@/features/editor/SeoPanel";
import { useDocumentEditor } from "@/features/editor/useDocumentEditor";
import { ImageField } from "@/features/media/ImageField";
import { useMediaList } from "@/features/media/useMediaById";
import { formatDateTime, humanize, slugify } from "@/lib/format";
import { useShortcut } from "@/lib/hooks";
import { GalleryField } from "./GalleryField";
import {
  categories,
  emptyProject,
  projectSchema,
  toProjectInput,
  toProjectValues,
  type ProjectValues,
} from "./schema";

export function ProjectEditor({
  initial,
  onCreated,
}: {
  initial?: Project;
  onCreated: (id: string) => void;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const [scheduling, setScheduling] = useState(false);
  const [revisions, setRevisions] = useState(false);
  const [picked, setPicked] = useState<Media[]>([]);

  const form = useForm<ProjectValues>({
    resolver: zodResolver(projectSchema),
    defaultValues: initial ? toProjectValues(initial) : emptyProject,
  });

  const refreshLists = () => {
    void queryClient.invalidateQueries({ queryKey: ["projects", "list"] });
    void queryClient.invalidateQueries({ queryKey: ["projects", "order"] });
    void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };
  const remember = (project: Project) => {
    queryClient.setQueryData(["projects", "item", project.id], project);
    refreshLists();
  };

  const editor = useDocumentEditor<ProjectValues, Project>({
    kind: "project",
    initial,
    form,
    schema: projectSchema,
    toValues: toProjectValues,
    autosave: !initial || initial.status === "Draft",
    create: (values) => unwrap(api.POST("/api/v1/admin/projects", { body: toProjectInput(values) })),
    update: (project, values, isAutosave) =>
      unwrap(
        api.PUT("/api/v1/admin/projects/{id}", {
          params: { path: { id: project.id } },
          body: {
            version: project.version,
            input: toProjectInput(values),
            isAutosave: isAutosave && project.status === "Draft",
          },
        }),
      ),
    onSaved: remember,
    onCreated: (project) => onCreated(project.id),
  });
  const doc = editor.doc;
  const status = doc?.status ?? "Draft";

  const [coverId, ogId, galleryIds, beforeId, afterId, compare, needsApproval] = useWatch({
    control: form.control,
    name: [
      "coverMediaId",
      "ogImageMediaId",
      "galleryIds",
      "beforeMediaId",
      "afterMediaId",
      "compare",
      "needsClientApproval",
    ],
  });
  const known = [
    doc?.cover,
    doc?.ogImage,
    ...(doc?.gallery ?? []),
    ...(doc?.comparisonMedia ?? []),
    ...picked,
  ];
  const one = (id: string | null) => (id ? [id] : []);
  const cover = useMediaList(one(coverId), known)[0] ?? null;
  const ogImage = useMediaList(one(ogId), known)[0] ?? null;
  const before = useMediaList(one(beforeId), known)[0] ?? null;
  const after = useMediaList(one(afterId), known)[0] ?? null;
  const gallery = useMediaList(galleryIds, known);
  const keep = (media: Media[]) => setPicked((current) => [...current, ...media]);
  const pick =
    (field: "coverMediaId" | "ogImageMediaId" | "beforeMediaId" | "afterMediaId") =>
    (media: Media | null) => {
      if (media) keep([media]);
      const empty = field === "beforeMediaId" || field === "afterMediaId" ? "" : null;
      form.setValue(field, (media?.id ?? empty) as string, { shouldDirty: true });
    };

  const action = useMutation({
    mutationFn: async (run: (project: Project) => Promise<void>) => {
      const saved = await editor.save();
      if (saved) await run(saved);
    },
  });

  const change = (path: "publish" | "unpublish" | "archive", message: string) =>
    action.mutate(async (project) => {
      const next = await unwrap(
        api.POST(`/api/v1/admin/projects/{id}/${path}`, { params: { path: { id: project.id } } }),
      );
      editor.reset(next);
      remember(next);
      toast.success(message);
    });

  const publish = () => change("publish", "The project is published.");
  useShortcut("mod+enter", publish, status !== "Published" && !action.isPending);

  const ask = async (title: string, message: string, label: string, run: () => void) => {
    if (await confirm({ title, message, confirmLabel: label, danger: true })) run();
  };

  const unpublish = () =>
    void ask(
      status === "Scheduled" ? "Cancel the schedule?" : "Unpublish this project?",
      `"${doc?.title}" goes back to a draft.`,
      status === "Scheduled" ? "Cancel schedule" : "Unpublish",
      () => change("unpublish", "The project is a draft again."),
    );

  const archive = () =>
    void ask(
      "Archive this project?",
      `"${doc?.title}" is hidden from the website and kept here.`,
      "Archive",
      () => change("archive", "The project is archived."),
    );

  const schedule = (publishAt: string) =>
    action.mutate(async (project) => {
      const next = await unwrap(
        api.POST("/api/v1/admin/projects/{id}/schedule", {
          params: { path: { id: project.id } },
          body: { publishAt },
        }),
      );
      editor.reset(next);
      remember(next);
      toast.success(`Scheduled for ${formatDateTime(next.scheduledFor)}.`);
    });

  const duplicate = () =>
    action.mutate(async (project) => {
      const copy = await unwrap(
        api.POST("/api/v1/admin/projects/{id}/duplicate", { params: { path: { id: project.id } } }),
      );
      remember(copy);
      toast.success("A copy was made. You are editing the copy.");
      await navigate({ to: "/projects/$id", params: { id: copy.id } });
    });

  const remove = async () => {
    if (!doc) return;
    await ask(
      "Move to trash?",
      `"${doc.title}" is removed from the website. You can restore it from the trash.`,
      "Move to trash",
      () => {
        unwrap(api.DELETE("/api/v1/admin/projects/{id}", { params: { path: { id: doc.id } } }))
          .then(async () => {
            editor.forget();
            queryClient.removeQueries({ queryKey: ["projects", "item", doc.id] });
            refreshLists();
            toast.success(`"${doc.title}" was moved to the trash.`);
            await navigate({ to: "/projects" });
          })
          .catch((error: Error) => toast.error(error.message));
      },
    );
  };

  const restore = (revisionId: string) =>
    action.mutate(async (project) => {
      const next = await unwrap(
        api.POST("/api/v1/admin/projects/{id}/revisions/{revisionId}/restore", {
          params: { path: { id: project.id, revisionId } },
        }),
      );
      editor.reset(next);
      remember(next);
      toast.success("The version was restored.");
    });

  const preview = () =>
    openPreview(() =>
      unwrap(
        api.POST("/api/v1/admin/projects/preview", {
          body: { input: toProjectInput(form.getValues()), projectId: doc?.id ?? null },
        }),
      ),
    );

  const reload = () => {
    if (!doc) return;
    void ask(
      "Reload the latest version?",
      "The changes in this window will be lost. Copy any text you want to keep first.",
      "Reload",
      () => {
        unwrap(api.GET("/api/v1/admin/projects/{id}", { params: { path: { id: doc.id } } }))
          .then((next) => {
            editor.reset(next);
            remember(next);
          })
          .catch((error: Error) => toast.error(error.message));
      },
    );
  };

  const { errors } = form.formState;
  const text = (name: keyof ProjectValues, label: string, hint?: string) => (
    <Field label={label} hint={hint} error={errors[name]?.message}>
      {(props) => <Input {...props} {...form.register(name)} />}
    </Field>
  );
  const long = (
    name: "summary" | "problem" | "approach" | "outcome" | "stack",
    label: string,
    hint?: string,
  ) => (
    <Field label={label} hint={hint} error={errors[name]?.message}>
      {(props) => <Textarea {...props} {...form.register(name)} />}
    </Field>
  );

  return (
    <>
      <Link to="/projects" className="text-muted hover:text-ink mb-2 inline-flex items-center gap-1 text-sm">
        <ArrowLeft aria-hidden className="size-4" />
        All projects
      </Link>
      <PageHeader
        title={doc ? "Edit project" : "New project"}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <StatusBadge status={status} />
            {status === "Scheduled" && <span>Goes online {formatDateTime(doc?.scheduledFor)}</span>}
            <SaveStatus state={editor.state} dirty={editor.dirty} savedAt={editor.savedAt} />
          </span>
        }
        actions={
          <ContentActions
            status={status}
            exists={!!doc}
            busy={action.isPending}
            saving={editor.state === "saving"}
            onSave={() => void editor.save()}
            onPreview={() => void preview()}
            onPublish={publish}
            onUnpublish={unpublish}
            onSchedule={() => setScheduling(true)}
            onArchive={archive}
            onDuplicate={duplicate}
            onRevisions={() => setRevisions(true)}
            onDelete={() => void remove()}
          />
        }
      />

      <EditorNotices
        conflict={editor.conflict}
        onReload={reload}
        backupAt={editor.backup?.at}
        onRestore={editor.restoreBackup}
        onDiscard={editor.discardBackup}
      />
      {needsApproval && (
        <div className="mb-4">
          <Notice>
            This project waits for client approval. It cannot be published until you clear that box.
          </Notice>
        </div>
      )}

      <form
        noValidate
        className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]"
        onSubmit={(event) => {
          event.preventDefault();
          void editor.save();
        }}
      >
        <div className="flex min-w-0 flex-col gap-4">
          <Field label="Title" error={errors.title?.message}>
            {(props) => <Input {...props} className="h-11 text-base" {...form.register("title")} />}
          </Field>
          <Field
            label="Slug"
            hint="The end of the web address. Leave it empty to make it from the title."
            error={errors.slug?.message}
          >
            {(props) => (
              <div className="flex gap-2">
                <Input {...props} className="font-mono" {...form.register("slug")} />
                <button
                  type="button"
                  className="text-accent shrink-0 text-sm underline"
                  onClick={() =>
                    form.setValue("slug", slugify(form.getValues("title")), { shouldDirty: true })
                  }
                >
                  From title
                </button>
              </div>
            )}
          </Field>
          {long("summary", "Summary")}
          <Controller
            control={form.control}
            name="bodyMdx"
            render={({ field }) => <MarkdownEditor value={field.value} onChange={field.onChange} />}
          />

          <Card title="Case study">
            <div className="flex flex-col gap-4">
              {long("problem", "Problem")}
              {long("approach", "Approach", "One step on each line.")}
              {long("outcome", "Result")}
            </div>
          </Card>

          <Card title="Gallery">
            <GalleryField
              images={gallery}
              error={errors.galleryIds?.message}
              onChange={(images) => {
                keep(images);
                form.setValue(
                  "galleryIds",
                  images.map((x) => x.id),
                  { shouldDirty: true },
                );
              }}
            />
          </Card>

          <Card title="Before and after">
            <div className="flex flex-col gap-4">
              <Checkbox label="Show a before and after comparison" {...form.register("compare")} />
              {compare && (
                <>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <ImageField
                      label="Before image"
                      value={before}
                      onChange={pick("beforeMediaId")}
                      error={errors.beforeMediaId?.message}
                    />
                    <ImageField
                      label="After image"
                      value={after}
                      onChange={pick("afterMediaId")}
                      error={errors.afterMediaId?.message}
                    />
                    {text("beforeLabel", "Before label")}
                    {text("afterLabel", "After label")}
                  </div>
                  {text("compareAlt", "Alt text for both images")}
                  {text("compareCaption", "Caption")}
                </>
              )}
            </div>
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <Card title="Details">
            <div className="flex flex-col gap-4">
              <Field label="Category" error={errors.category?.message}>
                {(props) => (
                  <Select {...props} {...form.register("category")}>
                    {categories.map((x) => (
                      <option key={x} value={x}>
                        {humanize(x)}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <fieldset className="flex flex-wrap gap-x-4 gap-y-1">
                <legend className="mb-1.5 text-sm font-medium">Also show under</legend>
                {categories.map((x) => (
                  <Checkbox key={x} label={humanize(x)} value={x} {...form.register("otherCategories")} />
                ))}
              </fieldset>
              {text("role", "Your role")}
              {text("year", "Year")}
              {text("statusLabel", "Status label", "For example Live or Accepted.")}
              {long("stack", "Tools and technology", "One on each line.")}
              {text("liveUrl", "Live website")}
              {text("liveUrlLabel", "Link text")}
              {text("repoUrl", "Code repository")}
            </div>
          </Card>
          <Card title="Cover and options">
            <div className="flex flex-col gap-4">
              <ImageField
                label="Cover image"
                value={cover}
                onChange={pick("coverMediaId")}
                error={errors.coverMediaId?.message}
              />
              <Checkbox label="Featured project" {...form.register("isFeatured")} />
              <Checkbox label="Needs client approval" {...form.register("needsClientApproval")} />
            </div>
          </Card>
          <SeoPanel
            control={form.control as unknown as Control<SeoValues>}
            register={form.register as unknown as UseFormRegister<SeoValues>}
            image={ogImage}
            onImage={pick("ogImageMediaId")}
            basePath="/work"
            fallbackDescription={form.getValues("summary")}
            errors={{
              seoTitle: errors.seoTitle?.message,
              seoDescription: errors.seoDescription?.message,
              ogImageMediaId: errors.ogImageMediaId?.message,
            }}
          />
        </div>
      </form>

      <ScheduleDialog
        open={scheduling}
        onOpenChange={setScheduling}
        onSchedule={schedule}
        title={doc?.title ?? "this project"}
      />
      {doc && (
        <RevisionsDrawer
          open={revisions}
          onOpenChange={setRevisions}
          queryKey={["projects", "revisions", doc.id]}
          load={() =>
            unwrap(api.GET("/api/v1/admin/projects/{id}/revisions", { params: { path: { id: doc.id } } }))
          }
          loadOne={(revisionId) =>
            unwrap(
              api.GET("/api/v1/admin/projects/{id}/revisions/{revisionId}", {
                params: { path: { id: doc.id, revisionId } },
              }),
            )
          }
          onRestore={restore}
        />
      )}
    </>
  );
}
