import type { ReactNode } from "react";
import { cx } from "@/lib/format";

export function Card({
  title,
  actions,
  className,
  children,
}: {
  title?: ReactNode;
  actions?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cx("border-line bg-raised min-w-0 rounded-lg border", className)}>
      {(title || actions) && (
        <header className="border-line flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
          {title && <h2 className="text-sm font-semibold">{title}</h2>}
          {actions}
        </header>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold break-words sm:text-2xl">{title}</h1>
        {description && <p className="text-muted mt-1 text-sm">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function EmptyState({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="border-line animate-fade flex flex-col items-center gap-3 rounded-lg border border-dashed px-6 py-12 text-center">
      <h2 className="font-semibold">{title}</h2>
      <p className="text-muted max-w-md text-sm">{text}</p>
      {action}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div
      role="alert"
      className="border-danger bg-raised flex flex-col items-start gap-3 rounded-lg border p-4"
    >
      <p className="text-sm">{message}</p>
      {onRetry && (
        <button type="button" className="text-accent text-sm font-medium underline" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function Notice({
  tone = "warning",
  children,
}: {
  tone?: "warning" | "danger" | "info";
  children: ReactNode;
}) {
  const tones = {
    warning: "border-warning",
    danger: "border-danger",
    info: "border-accent",
  };

  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cx(
        "bg-raised flex flex-wrap items-center gap-3 rounded-md border border-l-4 px-4 py-3 text-sm",
        tones[tone],
      )}
    >
      {children}
    </div>
  );
}
