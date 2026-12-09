import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const baseButtonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold transition-[transform,background-color,box-shadow,opacity] duration-200 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:shadow-[0_8px_30px_-6px_var(--primary)] hover:-translate-y-0.5",
        glass: "glass text-foreground hover:bg-surface-strong",
        outline: "border border-border bg-transparent hover:bg-surface",
        ghost: "hover:bg-surface",
        danger: "bg-danger text-white hover:opacity-90",
        link: "rounded-none px-0 text-foreground underline-offset-4 hover:underline",
      },
      size: {
        sm: "h-9 px-4",
        default: "h-11 px-5",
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
  return <button className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
