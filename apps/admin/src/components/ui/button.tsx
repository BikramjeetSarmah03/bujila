import { type VariantProps, cva } from "class-variance-authority";
import * as React from "react";
import { cn } from "../../utils/cn";

const buttonVariants = cva(
  "chunky-btn inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[18px] text-sm font-extrabold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--bujila-primary)] disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
  {
    variants: {
      variant: {
        default:
          "bg-[var(--bujila-primary)] text-white border-b-[var(--bujila-primary-edge)] hover:brightness-105",
        destructive:
          "bg-[var(--bujila-danger)] text-white border-b-[#9F1239] hover:brightness-105",
        success:
          "bg-[var(--bujila-success)] text-white border-b-[var(--bujila-success-edge)] hover:brightness-105",
        warning:
          "bg-[var(--bujila-yellow)] text-[var(--bujila-text)] border-b-[var(--bujila-yellow-edge)] hover:brightness-105",
        outline:
          "border-2 border-[var(--bujila-track)] border-b-4 bg-white hover:bg-[var(--bujila-card)] text-[var(--bujila-text)]",
        secondary:
          "bg-[var(--bujila-card)] text-[var(--bujila-text)] border-b-[var(--bujila-track)] hover:brightness-95",
        ghost:
          "border-b-0 hover:bg-[var(--bujila-card)] text-[var(--bujila-muted)] active:translate-y-0",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 rounded-[14px] px-3 text-xs",
        lg: "h-11 rounded-[22px] px-6 text-base",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  ),
);
Button.displayName = "Button";
