import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { Controller, useForm, useWatch, type Control, type UseFormRegister } from "react-hook-form";
import { toast } from "sonner";
import { api, unwrap } from "@/api/client";
import type { Post } from "@/api/types";
import { StatusBadge } from "@/components/ui/badge";
import { Card, PageHeader } from "@/components/ui/card";
import { useConfirm } from "@/components/ui/confirm";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/field";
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
import { formatDateTime, slugify } from "@/lib/format";
import { useShortcut } from "@/lib/hooks";
import { emptyPost, postSchema, toPostInput, toPostValues, type PostValues } from "./schema";
import { TagPicker } from "./TagPicker";
import type { Media } from "@/api/types";

export function PostEditor({ initial, onCreated }: { initial?: Post; onCreated: (id: string) => void }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const [scheduling, setScheduling] = useState(false);
  const [revisions, setRevisions] = useState(false);
  const [picked, setPicked] = useState<Media[]>([]);

  const form = useForm<PostValues>({
    resolver: zodResolver(postSchema),
    defaultValues: initial ? toPostValues(initial) : emptyPost,
  });

  const refreshLists = () => {
    void queryClient.invalidateQueries({ queryKey: ["posts", "list"] });
    void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    void queryClient.invalidateQueries({ queryKey: ["tags"] });
  };
  const remember = (post: Post) => {
    queryClient.setQueryData(["posts", "item", post.id], post);
    refreshLists();
  };

  const editor = useDocumentEditor<PostValues, Post>({
    kind: "post",
    initial,
    form,
    schema: postSchema,
    toValues: toPostValues,
    autosave: !initial || initial.status === "Draft",
    create: (values) => unwrap(api.POST("/api/v1/admin/posts", { body: toPostInput(values) })),
    update: (post, values, isAutosave) =>
      unwrap(
        api.PUT("/api/v1/admin/posts/{id}", {
          params: { path: { id: post.id } },
          body: {
            version: post.version,
            input: toPostInput(values),
            isAutosave: isAutosave && post.status === "Draft",
          },
        }),
      ),
    onSaved: remember,
    onCreated: (post) => onCreated(post.id),
  });
  const doc = editor.doc;
  const status = doc?.status ?? "Draft";

  const [coverId, ogId, tagIds] = useWatch({
    control: form.control,
    name: ["coverMediaId", "ogImageMediaId", "tagIds"],
  });
  const known = [doc?.cover, doc?.ogImage, ...picked];
  const cover = useMediaList(coverId ? [coverId] : [], known)[0] ?? null;
  const ogImage = useMediaList(ogId ? [ogId] : [], known)[0] ?? null;
  const pick = (field: "coverMediaId" | "ogImageMediaId") => (media: Media | null) => {
    if (media) setPicked((current) => [...current, media]);
    form.setValue(field, media?.id ?? null, { shouldDirty: true });
  };

  const action = useMutation({
    mutationFn: async (run: (post: Post) => Promise<void>) => {
      // Save the latest text before changing the status.
      const saved = await editor.save();
      if (saved) await run(saved);
    },
  });

  const change = (path: "publish" | "unpublish" | "archive", message: string) =>
    action.mutate(async (post) => {
      const next = await unwrap(
        api.POST(`/api/v1/admin/posts/{id}/${path}`, { params: { path: { id: post.id } } }),
      );
      editor.reset(next);
      remember(next);
      toast.success(message);
    });

  const publish = () => change("publish", "The post is published.");
  useShortcut("mod+enter", publish, status !== "Published" && !action.isPending);

  const unpublish = async () => {
    const ok = await confirm({
      title: status === "Scheduled" ? "Cancel the schedule?" : "Unpublish this post?",
      message: `"${doc?.title}" goes back to a draft.`,
      confirmLabel: status === "Scheduled" ? "Cancel schedule" : "Unpublish",
      danger: true,
    });
    if (ok) change("unpublish", "The post is a draft again.");
  };

  const archive = async () => {
    const ok = await confirm({
      title: "Archive this post?",
      message: `"${doc?.title}" is hidden from the website and kept here.`,
      confirmLabel: "Archive",
      danger: true,
    });
    if (ok) change("archive", "The post is archived.");
  };

  const schedule = (publishAt: string) =>
    action.mutate(async (post) => {
      const next = await unwrap(
        api.POST("/api/v1/admin/posts/{id}/schedule", {
          params: { path: { id: post.id } },
          body: { publishAt },
        }),
      );
      editor.reset(next);
      remember(next);
      toast.success(`Scheduled for ${formatDateTime(next.scheduledFor)}.`);
    });

  const duplicate = () =>
    action.mutate(async (post) => {
      const copy = await unwrap(
        api.POST("/api/v1/admin/posts/{id}/duplicate", { params: { path: { id: post.id } } }),
      );
      remember(copy);
      toast.success("A copy was made. You are editing the copy.");
      await navigate({ to: "/posts/$id", params: { id: copy.id } });
    });

  const remove = async () => {
    if (!doc) return;
    const ok = await confirm({
      title: "Move to trash?",
      message: `"${doc.title}" is removed from the website. You can restore it from the trash.`,
      confirmLabel: "Move to trash",
      danger: true,
    });
    if (!ok) return;
    action.reset();
    await unwrap(api.DELETE("/api/v1/admin/posts/{id}", { params: { path: { id: doc.id } } }))
      .then(async () => {
        editor.forget();
        queryClient.removeQueries({ queryKey: ["posts", "item", doc.id] });
        refreshLists();
        toast.success(`"${doc.title}" was moved to the trash.`);
        await navigate({ to: "/posts" });
      })
      .catch((error: Error) => toast.error(error.message));
  };

  const restore = (revisionId: string) =>
    action.mutate(async (post) => {
      const next = await unwrap(
        api.POST("/api/v1/admin/posts/{id}/revisions/{revisionId}/restore", {
          params: { path: { id: post.id, revisionId } },
        }),
      );
      editor.reset(next);
      remember(next);
      toast.success("The version was restored.");
    });

  const preview = () =>
    openPreview(() =>
      unwrap(
        api.POST("/api/v1/admin/posts/preview", {
          body: { input: toPostInput(form.getValues()), postId: doc?.id ?? null },
        }),
      ),
    );

  const reload = async () => {
    if (!doc) return;
    const ok = await confirm({
      title: "Reload the latest version?",
      message: "The changes in this window will be lost. Copy any text you want to keep first.",
      confirmLabel: "Reload",
      danger: true,
    });
    if (!ok) return;
    const next = await unwrap(api.GET("/api/v1/admin/posts/{id}", { params: { path: { id: doc.id } } }));
    editor.reset(next);
    remember(next);
  };

  const { errors } = form.formState;

  return (
    <>
      <Link to="/posts" className="text-muted hover:text-ink mb-2 inline-flex items-center gap-1 text-sm">
        <ArrowLeft aria-hidden className="size-4" />
        All posts
      </Link>
      <PageHeader
        title={doc ? "Edit post" : "New post"}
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
            onUnpublish={() => void unpublish()}
            onSchedule={() => setScheduling(true)}
            onArchive={() => void archive()}
            onDuplicate={duplicate}
            onRevisions={() => setRevisions(true)}
            onDelete={() => void remove()}
          />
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
          <Controller
            control={form.control}
            name="excerpt"
            render={({ field }) => (
              <Field label="Excerpt" count={field.value.length} max={500} error={errors.excerpt?.message}>
                {(props) => <Textarea {...props} {...field} />}
              </Field>
            )}
          />
          <Controller
            control={form.control}
            name="bodyMdx"
            render={({ field }) => <MarkdownEditor value={field.value} onChange={field.onChange} />}
          />
          {errors.bodyMdx && (
            <p role="alert" className="text-danger-text text-xs">
              {errors.bodyMdx.message}
            </p>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <Card title="Cover and options">
            <div className="flex flex-col gap-4">
              <ImageField
                label="Cover image"
                value={cover}
                onChange={pick("coverMediaId")}
                error={errors.coverMediaId?.message}
              />
              <Checkbox label="Featured post" {...form.register("isFeatured")} />
            </div>
          </Card>
          <Card title="Tags">
            <TagPicker
              value={tagIds}
              onChange={(ids) => form.setValue("tagIds", ids, { shouldDirty: true })}
              error={errors.tagIds?.message}
            />
          </Card>
          <SeoPanel
            control={form.control as unknown as Control<SeoValues>}
            register={form.register as unknown as UseFormRegister<SeoValues>}
            image={ogImage}
            onImage={pick("ogImageMediaId")}
            basePath="/blog"
            fallbackDescription={form.getValues("excerpt")}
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
        title={doc?.title ?? "this post"}
      />
      {doc && (
        <RevisionsDrawer
          open={revisions}
          onOpenChange={setRevisions}
          queryKey={["posts", "revisions", doc.id]}
          load={() =>
            unwrap(api.GET("/api/v1/admin/posts/{id}/revisions", { params: { path: { id: doc.id } } }))
          }
          loadOne={(revisionId) =>
            unwrap(
              api.GET("/api/v1/admin/posts/{id}/revisions/{revisionId}", {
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
