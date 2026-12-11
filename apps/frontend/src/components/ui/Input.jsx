'use client'

import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"

import { cn } from "@/lib/utils"
import { EmailValidationMessage } from "@/lib/emailValidation"

function Input({
  label,
  required,
  error,
  icon: Icon,
  className,
  id,
  type,
  ...props
}) {
  const { value, onChange, onBlur, emailCheckDuplicate, emailExcludeUserId, emailExcludeTeacherId, emailAllowProfessorLink, ...inputProps } = props
  const emailField = type === "email"

  function applyEmailValue(nextValue) {
    onChange?.({ target: { name: inputProps.name, value: nextValue } })
  }

  function handleBlur(event) {
    if (emailField && typeof value === "string" && value !== value.trim()) applyEmailValue(value.trim())
    onBlur?.(event)
  }

  return (
    <div className="w-full">
      {label && (
        <label htmlFor={id} className="block text-sm font-medium text-gray-700 mb-1.5">
          {label}
          {required && <span className="text-red-500 ml-1">*</span>}
        </label>
      )}
      <div className="relative">
        {Icon && (
          <Icon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
        )}
        <InputPrimitive
          id={id}
          type={type}
          required={required}
          value={value}
          onChange={onChange}
          onBlur={handleBlur}
          data-slot="input"
          className={cn(
            "h-10 w-full min-w-0 rounded-lg border border-input bg-transparent px-3 py-2 text-base transition-colors outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30 dark:disabled:bg-input/80 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",
            Icon && "pl-9",
            (error || emailField) && "aria-invalid:border-amber-500 aria-invalid:ring-amber-500/20",
            error && "border-red-500 focus:ring-red-500",
            className
          )}
          aria-invalid={Boolean(error) || undefined}
          {...inputProps} />
      </div>
      {error && <p className="mt-1.5 text-sm text-red-600">{error}</p>}
      {emailField && !error && !inputProps.readOnly && (
        <EmailValidationMessage
          value={value}
          checkDuplicate={emailCheckDuplicate}
          excludeUserId={emailExcludeUserId}
          excludeTeacherId={emailExcludeTeacherId}
          allowProfessorLink={emailAllowProfessorLink}
          onApplySuggestion={applyEmailValue}
        />
      )}
    </div>
  );
}

export { Input }
