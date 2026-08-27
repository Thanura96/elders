import React from "react";
import Link from "next/link";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "danger";
  size?: "md" | "lg" | "xl";
  href?: string;
}

type ButtonRef = HTMLButtonElement | HTMLAnchorElement;

export const Button = React.forwardRef<ButtonRef, ButtonProps>(
  ({ className, variant = "primary", size = "lg", type = "button", href, disabled, ...props }, ref) => {
    const baseClasses = twMerge(
      clsx(
        "inline-flex items-center justify-center rounded-xl font-bold transition-colors focus:outline-none focus:ring-4 focus:ring-[#c66d3d]/45 disabled:pointer-events-none disabled:opacity-50 cursor-pointer shadow-sm text-center",
        {
          "bg-[#1d5c63] text-white hover:bg-[#174b51] border border-transparent": variant === "primary",
          "bg-stone-200 text-zinc-900 hover:bg-stone-300 border border-stone-300": variant === "secondary",
          "bg-white text-[#174b51] hover:bg-[#e5f1ef] border border-[#1d5c63]": variant === "outline",
          "bg-rose-700 text-white hover:bg-rose-800 border border-transparent": variant === "danger",
        },
        {
          "text-lg px-6 py-3 min-h-[48px]": size === "md",
          "text-xl px-8 py-4 min-h-[56px]": size === "lg",
          "text-2xl px-10 py-5 min-h-[64px]": size === "xl",
        },
        disabled && href ? "pointer-events-none opacity-50" : null
      ),
      className
    );

    if (href) {
      return (
        <Link
          href={href}
          className={baseClasses}
          ref={ref as React.Ref<HTMLAnchorElement>}
          aria-disabled={disabled || undefined}
          tabIndex={disabled ? -1 : undefined}
          {...(props as React.AnchorHTMLAttributes<HTMLAnchorElement>)}
        />
      );
    }

    return (
      <button
        ref={ref as React.Ref<HTMLButtonElement>}
        type={type}
        className={baseClasses}
        disabled={disabled}
        {...props}
      />
    );
  }
);

Button.displayName = "Button";
export default Button;
