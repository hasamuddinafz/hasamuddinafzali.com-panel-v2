import { toast } from "sonner";
import { errorMessage } from "@/api/errors";

/**
 * Opens the website preview in a new tab. The tab opens at once, because browsers block
 * tabs that open after waiting for the server.
 */
export async function openPreview(create: () => Promise<{ url: string }>) {
  const tab = window.open("about:blank", "_blank");

  try {
    const { url } = await create();

    if (tab) {
      tab.opener = null;
      tab.location.replace(url);
    } else {
      toast.info("Your browser blocked the new tab.", {
        action: { label: "Open preview", onClick: () => window.open(url, "_blank", "noopener,noreferrer") },
      });
    }
  } catch (error) {
    tab?.close();
    toast.error(errorMessage(error));
  }
}
