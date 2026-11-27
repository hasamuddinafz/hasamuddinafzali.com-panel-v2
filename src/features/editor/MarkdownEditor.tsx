import type { EditorView } from "@codemirror/view";
import { Bold, Code, Heading2, ImagePlus, Italic, Link2, List, Quote, type LucideIcon } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { MediaPicker } from "@/features/media/MediaPicker";
import { cx, textStats } from "@/lib/format";
import { useMediaQuery } from "@/lib/hooks";
import { CodeEditor } from "./CodeEditor";
import { MarkdownPreview } from "./MarkdownPreview";
import { imageMarkdown, insertBlock, prefixLines, wrap, type Edit, type Selection } from "./toolbar";

type Mode = "write" | "split" | "preview";

const tools: { label: string; icon: LucideIcon; run: (text: string, selection: Selection) => Edit }[] = [
  { label: "Bold", icon: Bold, run: (t, s) => wrap(t, s, "**", "**", "bold text") },
  { label: "Italic", icon: Italic, run: (t, s) => wrap(t, s, "_", "_", "italic text") },
  { label: "Heading", icon: Heading2, run: (t, s) => prefixLines(t, s, "## ") },
  { label: "Link", icon: Link2, run: (t, s) => wrap(t, s, "[", "](https://)", "link text") },
  { label: "List", icon: List, run: (t, s) => prefixLines(t, s, "- ") },
  { label: "Quote", icon: Quote, run: (t, s) => prefixLines(t, s, "> ") },
  { label: "Code block", icon: Code, run: (t, s) => wrap(t, s, "```\n", "\n```", "code") },
];

/** Markdown with a toolbar and a live preview next to it. */
export function MarkdownEditor({
  value,
  onChange,
  label = "Body",
}: {
  value: string;
  onChange: (value: string) => void;
  label?: string;
}) {
  const wide = useMediaQuery("(min-width: 1024px)");
  const [chosen, setChosen] = useState<Mode | null>(null);
  const [picker, setPicker] = useState(false);
  const view = useRef<EditorView | null>(null);
  const mode: Mode = chosen === "split" && !wide ? "write" : (chosen ?? (wide ? "split" : "write"));
  const stats = textStats(value);

  const apply = (make: (text: string, selection: Selection) => Edit) => {
    const editor = view.current;
    if (!editor) return;
    const { from, to } = editor.state.selection.main;
    editor.dispatch({ ...make(editor.state.doc.toString(), { from, to }), scrollIntoView: true });
    editor.focus();
  };

  return (
    <section aria-label={label} className="border-line bg-raised overflow-hidden rounded-lg border">
      <div className="border-line flex flex-wrap items-center gap-1 border-b p-1.5">
        <div role="toolbar" aria-label="Formatting" className="flex flex-wrap gap-0.5">
          {tools.map((tool) => (
            <Button
              key={tool.label}
              variant="ghost"
              size="icon"
              aria-label={tool.label}
              title={tool.label}
              disabled={mode === "preview"}
              onClick={() => apply(tool.run)}
            >
              <tool.icon aria-hidden className="size-4" />
            </Button>
          ))}
          <Button
            variant="ghost"
            size="icon"
            aria-label="Insert image"
            title="Insert image"
            disabled={mode === "preview"}
            onClick={() => setPicker(true)}
          >
            <ImagePlus aria-hidden className="size-4" />
          </Button>
        </div>
        <div role="group" aria-label="View" className="border-line ml-auto flex rounded-md border p-0.5">
          {(wide ? (["write", "split", "preview"] as const) : (["write", "preview"] as const)).map(
            (option) => (
              <button
                key={option}
                type="button"
                aria-pressed={mode === option}
                onClick={() => setChosen(option)}
                className={cx(
                  "rounded px-2.5 py-1 text-xs capitalize",
                  mode === option && "bg-surface font-semibold",
                )}
              >
                {option}
              </button>
            ),
          )}
        </div>
      </div>

      <div
        className={cx(
          "grid h-[32rem] max-h-[70dvh] min-h-72",
          mode === "split" ? "grid-cols-2" : "grid-cols-1",
        )}
      >
        <div className={cx("min-h-0 min-w-0", mode === "preview" && "hidden")}>
          <CodeEditor value={value} onChange={onChange} label={`${label} text`} viewRef={view} />
        </div>
        {mode !== "write" && (
          // Focusable, so the keyboard can scroll a long preview.
          <div
            role="region"
            aria-label="Preview"
            tabIndex={0}
            className={cx(
              "min-h-0 min-w-0 overflow-auto px-4 py-2",
              mode === "split" && "border-line border-l",
            )}
          >
            <MarkdownPreview source={value} />
          </div>
        )}
      </div>

      <p className="border-line text-muted border-t px-3 py-1.5 font-mono text-xs">
        {stats.words} {stats.words === 1 ? "word" : "words"}, {stats.minutes} min read
      </p>

      <MediaPicker
        open={picker}
        onOpenChange={setPicker}
        multiple
        onPick={(media) =>
          apply((text, selection) =>
            insertBlock(text, selection, media.map((x) => imageMarkdown(x.url, x.altText)).join("\n\n")),
          )
        }
      />
    </section>
  );
}
