import * as React from "react";
import { cn } from "@/lib/utils";

function GlassCard({ className, hover = false, variant = "dark", children, ...props }) {
  const surfaceVariant = variant === "light" ? "glass-surface--light" : "glass-surface--dark";

  return (
    <div
      className={cn(
        "glass-surface rounded-lg border",
        surfaceVariant,
        hover && "transition-[background-color,border-color,box-shadow,transform] duration-300 hover:-translate-y-0.5 hover:border-[var(--glass-border-strong)] hover:shadow-[var(--glass-shadow-lg)] hover:bg-[var(--glass-bg-hover)]",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

function GlassCardHeader({ className, ...props }) {
  return (
    <div
      className={cn("flex flex-col gap-1.5 p-6", className)}
      {...props}
    />
  );
}

function GlassCardTitle({ className, ...props }) {
  return (
    <h3
      className={cn("text-lg font-semibold leading-tight text-white", className)}
      {...props}
    />
  );
}

function GlassCardDescription({ className, ...props }) {
  return (
    <p
      className={cn("text-sm text-white/70", className)}
      {...props}
    />
  );
}

function GlassCardContent({ className, ...props }) {
  return (
    <div
      className={cn("p-6 pt-0", className)}
      {...props}
    />
  );
}

export { GlassCard, GlassCardHeader, GlassCardTitle, GlassCardDescription, GlassCardContent };
