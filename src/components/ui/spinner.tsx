import { LoaderCircle } from "lucide-react";
import { cx } from "@/lib/format";

export function Spinner({ className, label }: { className?: string; label?: string }) {
  return (
    <span role={label ? "status" : undefined} className="inline-flex items-center gap-2">
      <LoaderCircle aria-hidden className={cx("size-5 animate-spin", className)} />
      {label && <span className="sr-only">{label}</span>}
    </span>
  );
}

export function Loading({ label = "Loading" }: { label?: string }) {
  return (
    <div className="text-muted flex min-h-40 items-center justify-center">
      <Spinner label={label} />
    </div>
  );
}
