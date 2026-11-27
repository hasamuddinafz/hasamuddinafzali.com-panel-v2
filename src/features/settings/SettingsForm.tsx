import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { Save } from "lucide-react";
import { useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { api, unwrap } from "@/api/client";
import type { Media, Schemas } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Card, Notice, PageHeader } from "@/components/ui/card";
import { useConfirm } from "@/components/ui/confirm";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/field";
import { EditorNotices, SaveStatus } from "@/features/editor/EditorNotices";
import { useDocumentEditor, type Saved } from "@/features/editor/useDocumentEditor";
import { ImageField } from "@/features/media/ImageField";
import { useMediaList } from "@/features/media/useMediaById";
import { MaintenanceCard } from "./MaintenanceCard";
import { settingsSchema, toSettingsBody, toSettingsValues, type SettingsValues } from "./schema";

type Doc = Schemas["SettingsDto"] & Saved;
const asDoc = (settings: Schemas["SettingsDto"]): Doc => ({ ...settings, id: "site" });

export function SettingsForm({ settings }: { settings: Schemas["SettingsDto"] }) {
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const [picked, setPicked] = useState<Media | null>(null);
  const initial = useMemo(() => asDoc(settings), [settings]);
  const form = useForm<SettingsValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: toSettingsValues(settings),
  });

  const editor = useDocumentEditor<SettingsValues, Doc>({
    kind: "settings",
    initial,
    form,
    schema: settingsSchema,
    toValues: toSettingsValues,
    autosave: false,
    update: async (doc, values) =>
      asDoc(await unwrap(api.PUT("/api/v1/admin/settings", { body: toSettingsBody(values, doc.version) }))),
    onSaved: (saved) => queryClient.setQueryData(["settings"], saved),
  });

  const [imageId, maintenance] = useWatch({
    control: form.control,
    name: ["defaultOgImageMediaId", "maintenanceMode"],
  });
  const image = useMediaList(imageId ? [imageId] : [], [editor.doc?.defaultOgImage, picked])[0] ?? null;

  const save = async () => {
    if (await editor.save()) toast.success("Settings saved.");
  };

  const reload = async () => {
    const ok = await confirm({
      title: "Reload the latest version?",
      message: "The changes in this window will be lost.",
      confirmLabel: "Reload",
      danger: true,
    });
    if (ok) editor.reset(asDoc(await unwrap(api.GET("/api/v1/admin/settings"))));
  };

  const { errors } = form.formState;
  const input = (name: keyof SettingsValues, label: string, hint?: string) => (
    <Field label={label} hint={hint} error={errors[name]?.message}>
      {(props) => <Input {...props} {...form.register(name)} />}
    </Field>
  );
  const area = (name: keyof SettingsValues, label: string, hint?: string) => (
    <Field label={label} hint={hint} error={errors[name]?.message}>
      {(props) => <Textarea {...props} {...form.register(name)} />}
    </Field>
  );

  return (
    <>
      <PageHeader
        title="Site settings"
        description={<SaveStatus state={editor.state} dirty={editor.dirty} savedAt={editor.savedAt} />}
        actions={
          <Button
            variant="primary"
            busy={editor.state === "saving"}
            onClick={() => void save()}
            title="Save (Ctrl S)"
          >
            <Save aria-hidden className="size-4" />
            Save settings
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
        className="grid gap-4 lg:grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <Card title="Website">
          <div className="flex flex-col gap-4">
            {input("siteName", "Site name")}
            {input("tagline", "Tagline")}
            {input("contactEmail", "Public contact email")}
            <Checkbox label="Maintenance mode" {...form.register("maintenanceMode")} />
            {maintenance && <Notice>Visitors will see a maintenance page after you save.</Notice>}
          </div>
        </Card>
        <Card title="Social links">
          <div className="flex flex-col gap-4">
            {input("linkedIn", "LinkedIn")}
            {input("gitHub", "GitHub")}
            {input("behance", "Behance")}
            {input("instagram", "Instagram")}
            {input("youTube", "YouTube")}
            {input("x", "X")}
          </div>
        </Card>
        <Card title="Search defaults">
          <div className="flex flex-col gap-4">
            {input("defaultSeoTitle", "Search title")}
            {area("defaultSeoDescription", "Search description")}
            <ImageField
              label="Sharing image"
              value={image}
              error={errors.defaultOgImageMediaId?.message}
              onChange={(media) => {
                setPicked(media);
                form.setValue("defaultOgImageMediaId", media?.id ?? null, { shouldDirty: true });
              }}
            />
            {area(
              "analyticsScript",
              "Analytics script",
              "Added to every page of the website. Only paste code you trust.",
            )}
          </div>
        </Card>
        <Card title="About you">
          <div className="grid gap-4 sm:grid-cols-2">
            {input("firstName", "First name")}
            {input("lastName", "Last name")}
            <div className="sm:col-span-2">{area("roles", "Roles", "One on each line.")}</div>
            <div className="sm:col-span-2">{area("description", "Short description")}</div>
            {input("status", "Status")}
            {input("availability", "Availability")}
            {input("locationCity", "City you live in")}
            {input("locationCountry", "Country you live in")}
            {input("originCity", "City you come from")}
            {input("originCountry", "Country you come from")}
            {input("destinationCity", "City you are moving to")}
            {input("destinationRegion", "Region you are moving to")}
            {input("destinationCountry", "Country you are moving to")}
            {input("studioName", "Studio name")}
            <div className="sm:col-span-2">{input("studioUrl", "Studio website")}</div>
            <div className="sm:col-span-2">{area("timeZones", "Time zones", "City, Zone on each line.")}</div>
            <div className="sm:col-span-2">{area("knowsAbout", "Topics you know", "One on each line.")}</div>
          </div>
        </Card>
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden>
          Save settings
        </button>
      </form>
      <div className="mt-4">
        <MaintenanceCard />
      </div>
    </>
  );
}
