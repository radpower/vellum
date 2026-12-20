import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap tracking-tight transition-colors",
  {
    variants: {
      variant: {
        default: "border-border-subtle bg-elevated text-fg-primary",
        success:
          "border-success/25 bg-[var(--status-success-bg)] text-success",
        warning:
          "border-warning/25 bg-[var(--status-warning-bg)] text-warning",
        danger: "border-danger/25 bg-[var(--status-danger-bg)] text-danger",
        outline: "border-border-interactive bg-transparent text-fg-secondary",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.ComponentPropsWithoutRef<"span">,
    VariantProps<typeof badgeVariants> {}

export function Badge({
  className,
  variant = "default",
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      data-slot="badge"
      data-variant={variant ?? "default"}
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    >
      {children}
    </span>
  );
}

export { badgeVariants };
