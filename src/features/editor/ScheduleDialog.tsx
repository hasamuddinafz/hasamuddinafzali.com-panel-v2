import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";
import { toLocalInput } from "@/lib/format";

export function ScheduleDialog({
  open,
  onOpenChange,
  onSchedule,
  title,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSchedule: (publishAt: string) => void;
  title: string;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Schedule"
      description={`Choose when "${title}" goes online.`}
    >
      <ScheduleForm
        onSubmit={(value) => {
          onSchedule(value);
          onOpenChange(false);
        }}
      />
    </Dialog>
  );
}

function ScheduleForm({ onSubmit }: { onSubmit: (publishAt: string) => void }) {
  const [soon] = useState(() => new Date(Date.now() + 60_000));
  const [value, setValue] = useState(() => {
    const tomorrow = new Date(Date.now() + 86_400_000);
    tomorrow.setHours(9, 0, 0, 0);
    return toLocalInput(tomorrow);
  });

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(new Date(value).toISOString());
      }}
    >
      <Field label="Date and time" hint="In the time zone of this computer.">
        {(props) => (
          <Input
            {...props}
            type="datetime-local"
            required
            min={toLocalInput(soon)}
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
        )}
      </Field>
      <Button type="submit" variant="primary">
        Schedule
      </Button>
    </form>
  );
}
