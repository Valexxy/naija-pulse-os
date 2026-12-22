import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "bg-primary/10 text-primary border-primary/20",
        secondary: "bg-secondary/10 text-secondary-foreground border-secondary/20",
        destructive: "bg-destructive/10 text-destructive border-destructive/20",
        success: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
        warning: "bg-amber-500/20 text-amber-400 border-amber-500/30",
        info: "bg-cyan-500/20 text-cyan-400 border-cyan-500/30",
        live: "bg-rose-500/20 text-rose-400 border-rose-500/30 animate-pulse",
        coordinate: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
        hyperlocal: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
        local: "bg-cyan-500/20 text-cyan-300 border-cyan-500/30",
        state: "bg-violet-500/20 text-violet-300 border-violet-500/30",
        national: "bg-amber-500/20 text-amber-300 border-amber-500/30",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

const Badge = React.forwardRef<HTMLDivElement, BadgeProps>(({ className, variant, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(badgeVariants({ variant, className }))}
    {...props}
  />
));
Badge.displayName = "Badge";

export { Badge, badgeVariants };