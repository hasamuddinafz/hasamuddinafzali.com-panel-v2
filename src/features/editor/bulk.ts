import { toast } from "sonner";
import { errorMessage } from "@/api/errors";

/** Runs one action on several items, one after another, and reports what failed. */
export async function runForEach<T>(
  items: T[],
  name: (item: T) => string,
  action: (item: T) => Promise<unknown>,
) {
  let done = 0;

  for (const item of items) {
    try {
      await action(item);
      done++;
    } catch (error) {
      toast.error(`${name(item)}: ${errorMessage(error)}`);
    }
  }

  if (done > 0) toast.success(`${done} ${done === 1 ? "item" : "items"} changed.`);
}
