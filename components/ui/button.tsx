import React from "react";
import Link from "next/link";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "danger";
  size?: "md" | "lg" | "xl";
  href?: string;
}

export const Button = React.forwardRef<any, ButtonProps>(
  ({ className, variant = "primary", size = "lg", type = "button", href, ...props }, ref) => {
    const baseClasses = twMerge(
      clsx(
        "inline-flex items-center justify-center rounded-xl font-bold transition-all focus:outline-none focus:ring-4 focus:ring-amber-500/80 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 cursor-pointer shadow-sm text-center",
        // Variants (High contrast colors)
        {
          "bg-blue-700 text-white hover:bg-blue-800 border-2 border-transparent": variant === "primary",
          "bg-zinc-200 text-zinc-950 hover:bg-zinc-300 border-2 border-zinc-400": variant === "secondary",
          "bg-white text-blue-800 hover:bg-blue-50 border-3 border-blue-800": variant === "outline",
          "bg-red-700 text-white hover:bg-red-800 border-2 border-transparent": variant === "danger",
        },
        // Sizes (Elder friendly large hit areas)
        {
          "text-lg px-6 py-3 min-h-[48px]": size === "md",
          "text-xl px-8 py-4 min-h-[56px]": size === "lg",
          "text-2xl px-10 py-5 min-h-[64px]": size === "xl",
        }
      ),
      className
    );

    if (href) {
      // If href is passed, render a Link
      const { disabled, ...linkProps } = props as any;
      return (
        <Link
          href={href}
          className={baseClasses}
          ref={ref}
          {...linkProps}
        />
      );
    }

    return (
      <button
        ref={ref}
        type={type}
        className={baseClasses}
        {...props}
      />
    );
  }
);

Button.displayName = "Button";
export default Button;
