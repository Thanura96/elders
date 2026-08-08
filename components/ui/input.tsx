import React from "react";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = "text", label, error, helperText, id, ...props }, ref) => {
    const inputId = id || (label ? `input-${label.toLowerCase().replace(/\s+/g, "-")}` : undefined);
    return (
      <div className="w-full flex flex-col gap-2">
        {label && (
          <label
            htmlFor={inputId}
            className="text-lg font-bold text-zinc-900 dark:text-zinc-100"
          >
            {label}
          </label>
        )}
        <input
          id={inputId}
          type={type}
          ref={ref}
          className={twMerge(
            clsx(
              "w-full rounded-xl border-3 bg-white dark:bg-zinc-900 px-4 py-3 text-lg font-semibold text-zinc-900 dark:text-zinc-50 transition-all focus:outline-none focus:ring-4 focus:ring-amber-500/80 disabled:opacity-50",
              {
                "border-zinc-400 dark:border-zinc-600 hover:border-zinc-500 focus:border-blue-700": !error,
                "border-red-600 focus:ring-red-500/80 focus:border-red-600 bg-red-50/10": error,
              }
            ),
            className
          )}
          {...props}
        />
        {error && (
          <span className="text-base font-bold text-red-700 dark:text-red-400 flex items-center gap-1.5" role="alert">
            ⚠️ {error}
          </span>
        )}
        {!error && helperText && (
          <span className="text-sm font-semibold text-zinc-500 dark:text-zinc-400">
            {helperText}
          </span>
        )}
      </div>
    );
  }
);

Input.displayName = "Input";
export default Input;
