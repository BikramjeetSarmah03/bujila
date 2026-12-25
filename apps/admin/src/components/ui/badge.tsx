import { type VariantProps, cva } from "class-variance-authority";
import type * as React from "react";
import { cn } from "../../utils/cn";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border-2 px-3 py-0.5 text-xs font-extrabold transition-colors",
  {
    variants: {
      variant: {
        default:
          "border-[var(--bujila-track)] bg-[var(--bujila-card)] text-[var(--bujila-primary)]",
        success:
          "border-[var(--bujila-success-edge)] bg-[#DCFCE7] text-[#15803D]",
        warning:
          "border-[var(--bujila-yellow-edge)] bg-[#FEF3C7] text-[#92400E]",
        destructive:
          "border-[var(--bujila-danger)] bg-[var(--bujila-danger-bg)] text-[var(--bujila-danger)]",
        outline:
          "border-[var(--bujila-track)] text-[var(--bujila-muted)] bg-white",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
