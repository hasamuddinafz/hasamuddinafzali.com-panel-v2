import { useBlocker } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { useWatch, type FieldValues, type Path, type PathValue, type UseFormReturn } from "react-hook-form";
import { toast } from "sonner";
import type { ZodType } from "zod";
import { ApiError, errorMessage } from "@/api/errors";
import { useConfirm } from "@/components/ui/confirm";
import { useInterval, useLatest, useShortcut } from "@/lib/hooks";

export const AUTOSAVE_MS = 10_000;

export type Saved = { id: string; version: number; status?: string; slug?: string };

export type SaveState = "idle" | "saving" | "saved" | "error";

type Backup<T> = { values: T; version: number; at: string };

function readBackup<T>(key: string): Backup<T> | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as Backup<T>) : null;
  } catch {
    return null;
  }
}

function writeBackup(key: string, backup: unknown) {
  try {
    if (backup === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(backup));
  } catch {
    // Without storage there is no local copy. The leave warning still protects the text.
  }
}

export type DocumentEditorOptions<TValues extends FieldValues, TDoc extends Saved> = {
  /** Names the local copy, for example "post". */
  kind: string;
  initial: TDoc | undefined;
  form: UseFormReturn<TValues>;
  schema: ZodType<unknown>;
  toValues: (doc: TDoc) => TValues;
  create?: (values: TValues) => Promise<TDoc>;
  update: (doc: TDoc, values: TValues, autosave: boolean) => Promise<TDoc>;
  onCreated?: (doc: TDoc) => void;
  onSaved?: (doc: TDoc) => void;
  /** Drafts are saved to the server on their own. Other content only keeps a local copy. */
  autosave: boolean;
};

/**
 * Saving for an editor: one save at a time, autosave every 10 seconds, a warning before
 * leaving with unsaved changes, and a clear message when somebody else changed the item.
 */
export function useDocumentEditor<TValues extends FieldValues, TDoc extends Saved>(
  options: DocumentEditorOptions<TValues, TDoc>,
) {
  const { kind, initial, form, autosave } = options;
  const latest = useLatest(options);
  const confirm = useConfirm();

  const [doc, setDocState] = useState(initial);
  const docRef = useRef(initial);
  const setDoc = useCallback((next: TDoc) => {
    docRef.current = next;
    setDocState(next);
  }, []);

  const [baseline, setBaselineState] = useState(() => JSON.stringify(form.getValues()));
  const baselineRef = useRef(baseline);
  const setBaseline = useCallback((values: TValues) => {
    baselineRef.current = JSON.stringify(values);
    setBaselineState(baselineRef.current);
  }, []);

  const [state, setState] = useState<SaveState>("idle");
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [conflict, setConflict] = useState(false);
  const conflictRef = useRef(false);
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  // Watching the form renders again after each change.
  useWatch({ control: form.control });
  const dirty = JSON.stringify(form.getValues()) !== baseline;
  const isDirty = useCallback(() => JSON.stringify(form.getValues()) !== baselineRef.current, [form]);

  const backupKey = `admin-backup:${kind}:${doc?.id ?? "new"}`;
  const backupKeyRef = useLatest(backupKey);
  const [backup, setBackup] = useState(() => {
    const found = readBackup<TValues>(`admin-backup:${kind}:${initial?.id ?? "new"}`);
    return found && JSON.stringify(found.values) !== JSON.stringify(form.getValues()) ? found : null;
  });

  const performSave = useCallback(
    async (isAutosave: boolean): Promise<TDoc | null> => {
      const current = latest.current;

      if (conflictRef.current) {
        if (!isAutosave) toast.error("Reload to see the latest version before you save.");
        return null;
      }

      const existing = docRef.current;

      if (isAutosave) {
        // Incomplete input is not worth an error while the person is still typing.
        if (!isDirty() || !current.schema.safeParse(form.getValues()).success) return null;
      } else {
        if (!(await form.trigger(undefined, { shouldFocus: true }))) {
          toast.error("Please check the fields and try again.");
          return null;
        }
        if (existing && !isDirty()) return existing;
      }

      const sent = structuredClone(form.getValues()) as TValues;
      setState("saving");

      try {
        let saved: TDoc;

        if (existing) {
          saved = await current.update(existing, sent, isAutosave);
        } else if (current.create) {
          saved = await current.create(sent);
        } else {
          return null;
        }

        // A slug made by the server appears in the form, unless it was changed meanwhile.
        const serverSlug = saved.slug;
        const sentSlug = (sent as { slug?: string }).slug;

        if (serverSlug && sentSlug !== undefined && sentSlug !== serverSlug) {
          const field = "slug" as Path<TValues>;
          if (form.getValues(field) === sentSlug) {
            form.setValue(field, serverSlug as PathValue<TValues, Path<TValues>>);
          }
          (sent as { slug?: string }).slug = serverSlug;
        }

        setDoc(saved);
        setBaseline(sent);
        setState("saved");
        setSavedAt(new Date());
        writeBackup(backupKeyRef.current, null);
        setBackup(null);
        current.onSaved?.(saved);
        if (!existing) current.onCreated?.(saved);

        return saved;
      } catch (error) {
        setState("error");

        if (error instanceof ApiError && error.isStale) {
          conflictRef.current = true;
          setConflict(true);
        } else if (error instanceof ApiError && Object.keys(error.fields).length > 0) {
          for (const [field, messages] of Object.entries(error.fields)) {
            form.setError(field as Path<TValues>, { message: messages[0] });
          }
          toast.error(errorMessage(error));
        } else {
          toast.error(isAutosave ? `Autosave failed. ${errorMessage(error)}` : errorMessage(error));
        }

        return null;
      }
    },
    [form, isDirty, latest, setBaseline, setDoc, backupKeyRef],
  );

  /** Saves run one after another, so they never overtake each other. */
  const save = useCallback(
    (isAutosave = false): Promise<TDoc | null> => {
      const next = queue.current.then(() => performSave(isAutosave));
      queue.current = next.catch(() => null);
      return next;
    },
    [performSave],
  );

  useInterval(() => {
    if (!isDirty() || conflictRef.current) return;

    if (autosave) {
      void save(true);
    } else {
      writeBackup(backupKeyRef.current, {
        values: form.getValues(),
        version: docRef.current?.version ?? 0,
        at: new Date().toISOString(),
      });
    }
  }, AUTOSAVE_MS);

  useShortcut("mod+s", () => void save());

  /** Replaces the editor with a version from the server, for example after publishing. */
  const reset = useCallback(
    (next: TDoc) => {
      const nextValues = latest.current.toValues(next);
      form.reset(nextValues);
      setDoc(next);
      setBaseline(nextValues);
      conflictRef.current = false;
      setConflict(false);
      writeBackup(backupKeyRef.current, null);
      setBackup(null);
    },
    [form, latest, setBaseline, setDoc, backupKeyRef],
  );

  const blocker = useRef(false);
  useBlocker({
    shouldBlockFn: async () => {
      if (!isDirty() || blocker.current) return false;
      blocker.current = true;
      const leave = await confirm({
        title: "Leave without saving?",
        message: "Your latest changes are not saved yet.",
        confirmLabel: "Leave",
        cancelLabel: "Stay",
        danger: true,
      });
      blocker.current = false;
      return !leave;
    },
    enableBeforeUnload: isDirty,
  });

  // The browser keeps a copy when the tab closes in a hurry.
  useEffect(() => {
    const keep = () => {
      if (isDirty()) {
        writeBackup(backupKeyRef.current, {
          values: form.getValues(),
          version: docRef.current?.version ?? 0,
          at: new Date().toISOString(),
        });
      }
    };
    window.addEventListener("pagehide", keep);
    return () => window.removeEventListener("pagehide", keep);
  }, [form, isDirty, backupKeyRef]);

  return {
    doc,
    dirty,
    isDirty,
    state,
    savedAt,
    conflict,
    save,
    reset,
    backup,
    restoreBackup: () => {
      if (!backup) return;
      form.reset(backup.values, { keepDefaultValues: true });
      setBackup(null);
    },
    discardBackup: () => {
      writeBackup(backupKeyRef.current, null);
      setBackup(null);
    },
    /** Drops unsaved changes, for example before deleting the item. */
    forget: () => {
      setBaseline(form.getValues());
      writeBackup(backupKeyRef.current, null);
    },
  };
}
