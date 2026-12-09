import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * Colourful "pressable" buttons: solid fill + darker 3px base that
 * collapses when pressed. No glow.
 */
const baseButtonVariants = cva(
  "relative inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold transition-[transform,box-shadow,background-color,color] duration-150 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-brand text-white shadow-[0_3px_0_var(--brand-dark)] hover:-translate-y-px hover:shadow-[0_4px_0_var(--brand-dark)] active:translate-y-[3px] active:shadow-[0_0_0_var(--brand-dark)]",
        ink: "bg-foreground text-white shadow-[0_3px_0_#000] hover:-translate-y-px active:translate-y-[3px] active:shadow-none",
        sun: "bg-sun text-foreground shadow-[0_3px_0_var(--sun-dark)] hover:-translate-y-px active:translate-y-[3px] active:shadow-none",
        leaf: "bg-leaf text-white shadow-[0_3px_0_#0b7a3c] hover:-translate-y-px active:translate-y-[3px] active:shadow-none",
        sky: "bg-sky text-white shadow-[0_3px_0_#1f4fcc] hover:-translate-y-px active:translate-y-[3px] active:shadow-none",
        outline: "border border-border-strong bg-surface text-foreground hover:border-foreground hover:bg-surface",
        soft: "bg-foreground/5 text-foreground hover:bg-foreground/10",
        ghost: "text-foreground hover:bg-foreground/5",
        danger: "bg-danger text-white shadow-[0_3px_0_#b3262a] active:translate-y-[3px] active:shadow-none",
        link: "rounded-none px-0 text-foreground underline underline-offset-4 decoration-brand/40 hover:decoration-brand",
      },
      size: {
        sm: "h-9 px-4 text-sm",
        default: "h-11 px-5 text-sm",
        lg: "h-13 px-7 text-base",
        icon: "size-10",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

/** cva + tailwind-merge so caller classes (e.g. "hidden") override defaults. */
export function buttonVariants(opts?: VariantProps<typeof baseButtonVariants> & { className?: string }) {
  const { className, ...variants } = opts ?? {};
  return cn(baseButtonVariants(variants), className);
}

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof baseButtonVariants> {}

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return <button className={buttonVariants({ variant, size, className })} {...props} />;
}
