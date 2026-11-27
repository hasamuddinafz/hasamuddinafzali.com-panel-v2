import { previewMarkdown } from "./mdx";
import { imageMarkdown, insertBlock, prefixLines, wrap } from "./toolbar";

const apply = (text: string, edit: ReturnType<typeof wrap>) =>
  text.slice(0, edit.changes.from) + edit.changes.insert + text.slice(edit.changes.to);

describe("toolbar", () => {
  it("wraps the selection or a sample", () => {
    expect(apply("a word", wrap("a word", { from: 2, to: 6 }, "**", "**", "bold"))).toBe("a **word**");
    expect(apply("", wrap("", { from: 0, to: 0 }, "_", "_", "italic"))).toBe("_italic_");
  });

  it("prefixes every selected line", () => {
    expect(apply("one\ntwo", prefixLines("one\ntwo", { from: 0, to: 7 }, "- "))).toBe("- one\n- two");
    expect(apply("one\ntwo", prefixLines("one\ntwo", { from: 5, to: 5 }, "## "))).toBe("one\n## two");
  });

  it("puts blocks on their own lines", () => {
    expect(apply("Text", insertBlock("Text", { from: 4, to: 4 }, "![a](b)"))).toBe("Text\n\n![a](b)\n\n");
    expect(imageMarkdown("u", "a [b]")).toBe("![a b](u)");
  });
});

describe("preview", () => {
  it("shows components as notes and never runs them", () => {
    const result = previewMarkdown('import X from "y"\n<Todo>Write more</Todo>\n<Chart data={1} />');

    expect(result).not.toContain("import");
    expect(result).toContain("[component: Todo]");
    expect(result).toContain("Write more");
    expect(result).toContain("[component: Chart]");
  });

  it("leaves code blocks alone", () => {
    expect(previewMarkdown("```\n<Todo>\n```")).toBe("```\n<Todo>\n```");
  });
});
