import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { api, unwrap } from "@/api/client";
import type { Cv } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/field";

const schema = z.object({
  headline: z.string().max(200, "Use at most 200 characters."),
  summary: z.string().max(2000, "Use at most 2000 characters."),
  location: z.string().max(200, "Use at most 200 characters."),
  openToWork: z.boolean(),
  openToWorkText: z.string().max(200, "Use at most 200 characters."),
});

export function ProfileEditor({ cv, onDirty }: { cv: Cv; onDirty: (dirty: boolean) => void }) {
  const queryClient = useQueryClient();
  const form = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), defaultValues: cv.profile });
  const { errors, isDirty } = form.formState;

  useEffect(() => onDirty(isDirty), [isDirty, onDirty]);

  const save = useMutation({
    mutationFn: (profile: z.infer<typeof schema>) =>
      unwrap(
        api.PUT("/api/v1/admin/cv/profile", {
          body: { version: queryClient.getQueryData<Cv>(["cv"])?.version ?? cv.version, profile },
        }),
      ),
    onSuccess: (next) => {
      queryClient.setQueryData(["cv"], next);
      form.reset(next.profile);
      toast.success("Profile saved.");
    },
  });

  return (
    <Card title="Profile">
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={form.handleSubmit((values) => save.mutate(values))}
      >
        <Field label="Headline" error={errors.headline?.message}>
          {(props) => <Input {...props} {...form.register("headline")} />}
        </Field>
        <Field label="Summary" error={errors.summary?.message}>
          {(props) => <Textarea {...props} rows={5} {...form.register("summary")} />}
        </Field>
        <Field label="Location" hint="City level only." error={errors.location?.message}>
          {(props) => <Input {...props} {...form.register("location")} />}
        </Field>
        <Checkbox label="Open to work" {...form.register("openToWork")} />
        <Field label="Open to work text" error={errors.openToWorkText?.message}>
          {(props) => <Input {...props} {...form.register("openToWorkText")} />}
        </Field>
        <Button
          type="submit"
          variant="primary"
          size="sm"
          className="self-end"
          busy={save.isPending}
          disabled={!isDirty}
        >
          Save profile
        </Button>
      </form>
    </Card>
  );
}
