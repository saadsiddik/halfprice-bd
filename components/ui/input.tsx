import * as React from "react";
import { cn } from "@/lib/utils";

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "flex h-12 w-full rounded-2xl border border-border bg-surface px-4 text-base text-foreground placeholder:text-muted outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/30 aria-invalid:border-danger disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}
