import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { WEBSITE_URL } from "@/lib/env";
import { previewMarkdown } from "./mdx";

/** Raw HTML in the text is ignored, and unsafe link addresses are removed by the library. */
export function MarkdownPreview({ source }: { source: string }) {
  return (
    <div className="markdown">
      {source.trim() ? (
        <Markdown
          remarkPlugins={[remarkGfm]}
          components={{
            a: ({ children, href }) => (
              <a
                href={href?.startsWith("/") ? WEBSITE_URL + href : href}
                target="_blank"
                rel="noopener noreferrer"
              >
                {children}
              </a>
            ),
            // Paths such as /images/photo.jpg live on the website.
            img: ({ src, alt }) => (
              <img
                src={typeof src === "string" && src.startsWith("/") ? WEBSITE_URL + src : src}
                alt={alt ?? ""}
                loading="lazy"
              />
            ),
            // The page already has one main heading.
            h1: ({ children }) => <h2>{children}</h2>,
          }}
        >
          {previewMarkdown(source)}
        </Markdown>
      ) : (
        <p className="text-muted">Nothing to preview yet.</p>
      )}
    </div>
  );
}
