import type { ReactNode } from "react";
import { cx, humanize } from "@/lib/format";

export type Tone = "neutral" | "success" | "warning" | "accent" | "danger";

const tones: Record<Tone, string> = {
  neutral: "border-line text-muted",
  success: "border-success text-success-text",
  warning: "border-warning text-warning-text",
  accent: "border-accent text-accent",
  danger: "border-danger text-danger-text",
};

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={cx(
        "inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[0.7rem] whitespace-nowrap",
        tones[tone],
      )}
    >
      {children}
    </span>
  );
}

const statusTones: Record<string, Tone> = {
  Published: "success",
  Scheduled: "warning",
  Draft: "neutral",
  Archived: "neutral",
  New: "accent",
  Read: "neutral",
  Replied: "success",
  Spam: "danger",
};

export function StatusBadge({ status }: { status: string }) {
  return <Badge tone={statusTones[status] ?? "neutral"}>{humanize(status)}</Badge>;
}
