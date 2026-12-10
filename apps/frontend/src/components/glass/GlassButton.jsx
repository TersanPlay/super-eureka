import * as React from "react";
import { cn } from "@/lib/utils";

const GlassButton = React.forwardRef(
  ({ className, variant = "primary", size = "default", children, ...props }, ref) => {
    const variants = {
      primary:
        "bg-white/14 hover:bg-white/22 text-white border-white/25 shadow-[var(--glass-shadow-sm)]",
      outline:
        "bg-transparent hover:bg-white/10 text-white border-white/20 hover:border-white/35",
      ghost:
        "bg-transparent hover:bg-white/10 text-white border-transparent",
      accent:
        "bg-[#04B07E]/85 hover:bg-[#04B07E] text-white border-white/15 shadow-[var(--glass-shadow-sm)]",
      institutional:
        "bg-[#0f766e] hover:bg-[#115e59] text-white border-[#0f766e] shadow-[0_8px_20px_rgba(15,118,110,0.18)]",
    };

    const sizes = {
      default: "h-10 px-5 py-2 text-sm",
      sm: "h-8 px-3 py-1.5 text-xs",
      lg: "h-12 px-6 py-3 text-base",
      icon: "h-10 w-10 p-2",
    };
    const focusStyles = variant === "institutional"
      ? "focus-visible:ring-[#0f766e] focus-visible:ring-offset-white"
      : "focus-visible:ring-[#7db3ff] focus-visible:ring-offset-transparent";

    return (
      <button
        ref={ref}
        className={cn(
          "inline-flex items-center justify-center gap-2 rounded-xl border backdrop-blur-[var(--blur-sm)] font-medium whitespace-nowrap transition-[color,background-color,border-color,box-shadow,transform] duration-200",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2",
          focusStyles,
          "disabled:pointer-events-none disabled:opacity-50",
          "active:scale-[0.98]",
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      >
        {children}
      </button>
    );
  }
);

GlassButton.displayName = "GlassButton";

export { GlassButton };
