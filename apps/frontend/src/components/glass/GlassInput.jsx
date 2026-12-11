'use client';

import * as React from "react";
import { cn } from "@/lib/utils";
import { EmailValidationMessage } from "@/lib/emailValidation";

const GlassInput = React.forwardRef(({ className, type, variant = "dark", value, onChange, onBlur, emailCheckDuplicate, emailExcludeUserId, emailExcludeTeacherId, ...props }, ref) => {
  const emailField = type === "email";
  function applyEmailValue(nextValue) {
    onChange?.({ target: { name: props.name, value: nextValue } });
  }
  function handleBlur(event) {
    if (emailField && typeof value === "string" && value !== value.trim()) applyEmailValue(value.trim());
    onBlur?.(event);
  }
  const variants = {
    dark: "bg-white/12 text-white border-white/20 placeholder:text-white/55 backdrop-blur-[var(--blur-sm)] focus-visible:border-white/45 focus-visible:ring-[#7db3ff]/45",
    light: "bg-white/80 text-[#18201f] border-[#dbe5e1] placeholder:text-[#87918e] shadow-[inset_0_1px_0_rgba(255,255,255,.7)] focus-visible:border-[#0f766e] focus-visible:ring-[#0f766e]/10",
  };

  return (
    <div className="w-full">
      <input
        type={type}
        value={value}
        onChange={onChange}
        onBlur={handleBlur}
        ref={ref}
        className={cn(
          "flex h-11 w-full rounded-md border px-3 py-2 text-sm",
          variants[variant] || variants.dark,
          "transition-colors duration-200",
          "focus-visible:ring-2 focus-visible:outline-none",
          "disabled:cursor-not-allowed disabled:opacity-50",
          "aria-invalid:border-red-400/50 aria-invalid:ring-2 aria-invalid:ring-red-400/20",
          className
        )}
        {...props}
      />
      {emailField && !props.readOnly && (
        <EmailValidationMessage
          value={value}
          checkDuplicate={emailCheckDuplicate}
          excludeUserId={emailExcludeUserId}
          excludeTeacherId={emailExcludeTeacherId}
          onApplySuggestion={applyEmailValue}
        />
      )}
    </div>
  );
});

GlassInput.displayName = "GlassInput";

export { GlassInput };
