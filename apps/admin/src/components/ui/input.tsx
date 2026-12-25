import * as React from "react";
import { cn } from "../../utils/cn";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      "flex h-10 w-full rounded-[16px] border-2 border-[var(--bujila-track)] bg-white px-3.5 py-1.5 text-sm font-semibold text-[var(--bujila-text)] transition-colors placeholder:text-[var(--bujila-muted)] focus-visible:outline-none focus-visible:border-[var(--bujila-primary)] disabled:cursor-not-allowed disabled:opacity-50",
      className,
    )}
    {...props}
  />
));
Input.displayName = "Input";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "flex min-h-[80px] w-full rounded-[16px] border-2 border-[var(--bujila-track)] bg-white px-3.5 py-2.5 text-sm font-semibold text-[var(--bujila-text)] placeholder:text-[var(--bujila-muted)] focus-visible:outline-none focus-visible:border-[var(--bujila-primary)] disabled:cursor-not-allowed disabled:opacity-50",
      className,
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";
