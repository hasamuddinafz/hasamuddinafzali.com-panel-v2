import {
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type Ref,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { cx } from "@/lib/format";

export type FieldControlProps = {
  id: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
};

/** A label, a control, and the hint or error that belongs to it. */
export function Field({
  label,
  hint,
  error,
  count,
  max,
  className,
  children,
}: {
  label: string;
  hint?: ReactNode;
  error?: string;
  count?: number;
  max?: number;
  className?: string;
  children: (props: FieldControlProps) => ReactNode;
}) {
  const id = useId();
  const help = error || hint ? `${id}-help` : undefined;

  return (
    <div className={cx("flex min-w-0 flex-col gap-1.5", className)}>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        {max !== undefined && (
          <span className={cx("font-mono text-xs", (count ?? 0) > max ? "text-danger-text" : "text-muted")}>
            {count ?? 0} / {max}
          </span>
        )}
      </div>
      {children({ id, "aria-invalid": error ? true : undefined, "aria-describedby": help })}
      {error ? (
        <p id={help} role="alert" className="text-danger-text text-xs">
          {error}
        </p>
      ) : (
        hint && (
          <p id={help} className="text-muted text-xs">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

export function Input({
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { ref?: Ref<HTMLInputElement> }) {
  return <input className={cx("field-input h-9.5", className)} {...props} />;
}

export function Textarea({
  className,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { ref?: Ref<HTMLTextAreaElement> }) {
  return <textarea className={cx("field-input min-h-20", className)} {...props} />;
}

export function Select({
  className,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { ref?: Ref<HTMLSelectElement> }) {
  return <select className={cx("field-input h-9.5 pr-8", className)} {...props} />;
}

export function Checkbox({
  label,
  className,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & { label: ReactNode; ref?: Ref<HTMLInputElement> }) {
  return (
    <label className={cx("flex items-center gap-2 text-sm", className)}>
      <input type="checkbox" className="accent-accent size-4 shrink-0" {...props} />
      <span>{label}</span>
    </label>
  );
}
