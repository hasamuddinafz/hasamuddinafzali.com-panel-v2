import { act, renderHook } from "@testing-library/react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ApiError } from "@/api/errors";
import { ConfirmProvider } from "@/components/ui/confirm";
import { AUTOSAVE_MS, useDocumentEditor, type Saved } from "./useDocumentEditor";

vi.mock("@tanstack/react-router", () => ({ useBlocker: () => undefined }));

type Values = { title: string };
type Doc = Saved & { title: string };

const schema = z.object({ title: z.string().min(1) });

function setup(options: {
  initial?: Doc;
  autosave: boolean;
  update?: (doc: Doc, v: Values) => Promise<Doc>;
}) {
  const create = vi.fn(async (v: Values): Promise<Doc> => ({ id: "new-id", version: 1, title: v.title }));
  const update = vi.fn(
    options.update ?? (async (doc: Doc, v: Values) => ({ ...doc, ...v, version: doc.version + 1 })),
  );
  const onCreated = vi.fn();
  const view = renderHook(
    () => {
      const form = useForm<Values>({ defaultValues: { title: options.initial?.title ?? "" } });
      const editor = useDocumentEditor<Values, Doc>({
        kind: "test",
        initial: options.initial,
        form,
        schema,
        toValues: (doc) => ({ title: doc.title }),
        create,
        update,
        onCreated,
        autosave: options.autosave,
      });
      return { form, editor };
    },
    { wrapper: ConfirmProvider },
  );
  const type = (title: string) => act(() => view.result.current.form.setValue("title", title));
  const wait = () => act(() => vi.advanceTimersByTimeAsync(AUTOSAVE_MS));

  return { view, create, update, onCreated, type, wait };
}

describe("useDocumentEditor", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("creates a new draft on the first autosave and then updates it", async () => {
    const t = setup({ autosave: true });

    await t.wait();
    expect(t.create).not.toHaveBeenCalled();

    t.type("First");
    await t.wait();
    expect(t.create).toHaveBeenCalledTimes(1);
    expect(t.onCreated).toHaveBeenCalled();
    expect(t.view.result.current.editor.dirty).toBe(false);

    t.type("Second");
    expect(t.view.result.current.editor.dirty).toBe(true);
    await t.wait();
    expect(t.update).toHaveBeenCalledWith(expect.objectContaining({ version: 1 }), { title: "Second" }, true);
    expect(t.view.result.current.editor.doc?.version).toBe(2);

    await t.wait();
    expect(t.update).toHaveBeenCalledTimes(1);
  });

  it("keeps only a local copy for live content", async () => {
    const t = setup({ autosave: false, initial: { id: "1", version: 3, title: "Live" } });

    t.type("Changed");
    await t.wait();

    expect(t.update).not.toHaveBeenCalled();
    expect(localStorage.getItem("admin-backup:test:1")).toContain("Changed");

    await act(() => t.view.result.current.editor.save());
    expect(localStorage.getItem("admin-backup:test:1")).toBeNull();
  });

  it("offers a local copy and restores it", () => {
    localStorage.setItem(
      "admin-backup:test:1",
      JSON.stringify({ values: { title: "Kept" }, version: 3, at: "2026-11-27T10:00:00Z" }),
    );
    const t = setup({ autosave: false, initial: { id: "1", version: 3, title: "Live" } });

    expect(t.view.result.current.editor.backup?.values.title).toBe("Kept");
    act(() => t.view.result.current.editor.restoreBackup());

    expect(t.view.result.current.form.getValues("title")).toBe("Kept");
    expect(t.view.result.current.editor.dirty).toBe(true);
  });

  it("stops saving after a conflict until it is reset", async () => {
    const t = setup({
      autosave: true,
      initial: { id: "1", version: 1, title: "A" },
      update: () => Promise.reject(new ApiError(409, { code: "stale_version" })),
    });

    t.type("B");
    await t.wait();
    expect(t.view.result.current.editor.conflict).toBe(true);
    await t.wait();
    await act(() => t.view.result.current.editor.save());
    expect(t.update).toHaveBeenCalledTimes(1);

    act(() => t.view.result.current.editor.reset({ id: "1", version: 2, title: "Server" }));
    expect(t.view.result.current.editor.conflict).toBe(false);
    expect(t.view.result.current.form.getValues("title")).toBe("Server");
  });

  it("saves with Ctrl S", async () => {
    const t = setup({ autosave: false, initial: { id: "1", version: 1, title: "A" } });
    t.type("B");

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "s", ctrlKey: true }));
      await vi.advanceTimersByTimeAsync(10);
    });

    expect(t.update).toHaveBeenCalledTimes(1);
  });
});
