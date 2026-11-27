/**
 * The preview never runs MDX. Components such as <Todo> are shown as a short note with
 * their text, because the website draws them with its own code.
 */
export function previewMarkdown(source: string): string {
  let inCode = false;

  return source
    .split("\n")
    .map((line) => {
      if (/^\s*(```|~~~)/.test(line)) {
        inCode = !inCode;
        return line;
      }

      if (inCode) return line;

      if (/^\s*(import|export)\s.+(from\s+["']|=)/.test(line)) return "";

      return line
        .replace(/<([A-Z][\w.]*)(\s[^<>]*)?\/>/g, "`[component: $1]`")
        .replace(/<([A-Z][\w.]*)(\s[^<>]*)?>/g, "`[component: $1]` ")
        .replace(/<\/[A-Z][\w.]*>/g, " `[end]`");
    })
    .join("\n");
}
