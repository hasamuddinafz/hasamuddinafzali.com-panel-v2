import { Slot } from "radix-ui";
import type { ButtonHTMLAttributes, Ref } from "react";
import { cx } from "@/lib/format";
import { Spinner } from "./spinner";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-accent text-on-accent border-transparent hover:bg-accent-strong",
  secondary: "bg-raised text-ink border-line hover:bg-surface",
  ghost: "text-ink border-transparent hover:bg-surface",
  danger: "bg-danger-strong text-white border-transparent hover:bg-danger-strong/90",
};

const sizes = {
  sm: "h-8 gap-1.5 px-2.5 text-xs",
  md: "h-9.5 gap-2 px-3.5 text-sm",
  icon: "size-9 justify-center",
};

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: keyof typeof sizes;
  busy?: boolean;
  asChild?: boolean;
  ref?: Ref<HTMLButtonElement>;
};

export function Button({
  variant = "secondary",
  size = "md",
  busy = false,
  asChild = false,
  className,
  type = "button",
  disabled,
  children,
  ...props
}: ButtonProps) {
  const classes = cx(
    "inline-flex shrink-0 items-center justify-center rounded-md border font-medium whitespace-nowrap transition-colors duration-150",
    "disabled:pointer-events-none disabled:opacity-55",
    variants[variant],
    sizes[size],
    className,
  );

  if (asChild) {
    return (
      <Slot.Root className={classes} {...props}>
        {children}
      </Slot.Root>
    );
  }

  return (
    <button
      className={classes}
      type={type}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      {...props}
    >
      {busy && <Spinner className="size-4" />}
      {children}
    </button>
  );
}
