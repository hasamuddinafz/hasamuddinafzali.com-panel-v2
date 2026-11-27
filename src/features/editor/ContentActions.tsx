import {
  Archive,
  CalendarClock,
  Copy,
  Eye,
  History,
  MoreHorizontal,
  Save,
  Send,
  Trash2,
  Undo2,
} from "lucide-react";
import type { ContentStatus } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Menu, MenuItem } from "@/components/ui/menu";

export type ContentActionHandlers = {
  onSave: () => void;
  onPreview: () => void;
  onPublish: () => void;
  onUnpublish: () => void;
  onSchedule: () => void;
  onArchive: () => void;
  onDuplicate: () => void;
  onRevisions: () => void;
  onDelete: () => void;
};

/** The buttons of a post or project, which depend on its status. */
export function ContentActions({
  status,
  exists,
  busy,
  saving,
  ...on
}: ContentActionHandlers & { status: ContentStatus; exists: boolean; busy: boolean; saving: boolean }) {
  return (
    <>
      <Button onClick={on.onPreview} disabled={busy}>
        <Eye aria-hidden className="size-4" />
        Preview
      </Button>
      <Button onClick={on.onSave} busy={saving} disabled={busy} title="Save (Ctrl S)">
        {!saving && <Save aria-hidden className="size-4" />}
        Save
      </Button>
      {status === "Published" ? (
        <Button onClick={on.onUnpublish} disabled={busy}>
          <Undo2 aria-hidden className="size-4" />
          Unpublish
        </Button>
      ) : (
        <Button variant="primary" onClick={on.onPublish} disabled={busy} title="Publish (Ctrl Enter)">
          <Send aria-hidden className="size-4" />
          {status === "Scheduled" ? "Publish now" : "Publish"}
        </Button>
      )}
      <Menu
        label="More actions"
        trigger={
          <Button size="icon" aria-label="More actions" disabled={busy}>
            <MoreHorizontal aria-hidden className="size-4" />
          </Button>
        }
      >
        {status !== "Published" && (
          <MenuItem onSelect={on.onSchedule}>
            <CalendarClock aria-hidden className="size-4" />
            {status === "Scheduled" ? "Change the schedule" : "Schedule"}
          </MenuItem>
        )}
        {status === "Scheduled" && (
          <MenuItem onSelect={on.onUnpublish}>
            <Undo2 aria-hidden className="size-4" />
            Cancel the schedule
          </MenuItem>
        )}
        <MenuItem onSelect={on.onRevisions} disabled={!exists}>
          <History aria-hidden className="size-4" />
          Revisions
        </MenuItem>
        <MenuItem onSelect={on.onDuplicate} disabled={!exists}>
          <Copy aria-hidden className="size-4" />
          Duplicate
        </MenuItem>
        <MenuItem onSelect={on.onArchive} disabled={!exists || status === "Archived"}>
          <Archive aria-hidden className="size-4" />
          Archive
        </MenuItem>
        <MenuItem onSelect={on.onDelete} disabled={!exists} danger>
          <Trash2 aria-hidden className="size-4" />
          Move to trash
        </MenuItem>
      </Menu>
    </>
  );
}
