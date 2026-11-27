import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useBlocker } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";
import { useCallback, useRef } from "react";
import { api, unwrap } from "@/api/client";
import { errorMessage } from "@/api/errors";
import { Button } from "@/components/ui/button";
import { ErrorState, PageHeader } from "@/components/ui/card";
import { useConfirm } from "@/components/ui/confirm";
import { Loading } from "@/components/ui/spinner";
import { ProfileEditor } from "@/features/cv/ProfileEditor";
import { SectionEditor } from "@/features/cv/SectionEditor";
import { sections } from "@/features/cv/sections";
import { WEBSITE_URL } from "@/lib/env";
import { useShortcut } from "@/lib/hooks";

export const Route = createFileRoute("/_app/cv")({ component: CvScreen });

function CvScreen() {
  const confirm = useConfirm();
  const dirty = useRef(new Set<string>());
  const query = useQuery({
    queryKey: ["cv"],
    queryFn: () => unwrap(api.GET("/api/v1/admin/cv")),
    refetchOnMount: "always",
  });

  const track = useCallback((name: string, isDirty: boolean) => {
    if (isDirty) dirty.current.add(name);
    else dirty.current.delete(name);
  }, []);
  const trackProfile = useCallback((isDirty: boolean) => track("profile", isDirty), [track]);

  useBlocker({
    shouldBlockFn: async () =>
      dirty.current.size > 0 &&
      !(await confirm({
        title: "Leave without saving?",
        message: "Some parts of your CV are not saved yet.",
        confirmLabel: "Leave",
        cancelLabel: "Stay",
        danger: true,
      })),
    enableBeforeUnload: () => dirty.current.size > 0,
  });

  // Saves the section that has the cursor.
  useShortcut("mod+s", () => {
    document.activeElement?.closest("form")?.requestSubmit();
  });

  const header = (
    <PageHeader
      title="CV"
      description="Open a section to change it. Save each section on its own."
      actions={
        <Button asChild>
          <a href={`${WEBSITE_URL}/cv.pdf`} target="_blank" rel="noopener noreferrer">
            <ExternalLink aria-hidden className="size-4" />
            Download PDF preview
          </a>
        </Button>
      }
    />
  );

  if (!query.isFetchedAfterMount) return <Loading label="Loading CV" />;
  if (!query.data)
    return <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />;

  return (
    <>
      {header}
      <div className="flex max-w-4xl flex-col gap-3">
        <ProfileEditor cv={query.data} onDirty={trackProfile} />
        {sections.map((spec) => (
          <SectionEditor
            key={spec.key}
            spec={spec}
            cv={query.data}
            onDirty={(value) => track(spec.key, value)}
          />
        ))}
      </div>
    </>
  );
}
