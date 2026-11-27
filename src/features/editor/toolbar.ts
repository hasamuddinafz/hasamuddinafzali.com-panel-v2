export type Selection = { from: number; to: number };

export type Edit = {
  changes: { from: number; to: number; insert: string };
  selection: { anchor: number; head: number };
};

/** Puts marks around the selected text, or around a sample word. */
export function wrap(
  text: string,
  { from, to }: Selection,
  before: string,
  after: string,
  sample: string,
): Edit {
  const inner = text.slice(from, to) || sample;

  return {
    changes: { from, to, insert: before + inner + after },
    selection: { anchor: from + before.length, head: from + before.length + inner.length },
  };
}

/** Adds a mark to the start of every selected line. */
export function prefixLines(text: string, { from, to }: Selection, prefix: string): Edit {
  const start = text.lastIndexOf("\n", from - 1) + 1;
  const nextBreak = text.indexOf("\n", to);
  const end = nextBreak === -1 ? text.length : nextBreak;
  const insert = text
    .slice(from === 0 ? 0 : start, end)
    .split("\n")
    .map((line) => prefix + line)
    .join("\n");
  const begin = from === 0 ? 0 : start;

  return {
    changes: { from: begin, to: end, insert },
    selection: { anchor: begin, head: begin + insert.length },
  };
}

/** Inserts a block on its own lines. */
export function insertBlock(text: string, { from, to }: Selection, block: string): Edit {
  const before =
    from === 0 || text.slice(0, from).endsWith("\n\n")
      ? ""
      : text.slice(0, from).endsWith("\n")
        ? "\n"
        : "\n\n";
  const after = text.slice(to).startsWith("\n") ? "\n" : "\n\n";
  const insert = before + block + after;

  return {
    changes: { from, to, insert },
    selection: { anchor: from + insert.length, head: from + insert.length },
  };
}

export const imageMarkdown = (url: string, alt: string) => `![${alt.replace(/[[\]]/g, "")}](${url})`;
