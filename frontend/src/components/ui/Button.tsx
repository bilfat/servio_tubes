"use client";

import React, { forwardRef } from "react";
import { motion, HTMLMotionProps } from "framer-motion";
import { CircleNotch } from "@phosphor-icons/react";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "gradient"
  | "outline"
  | "ghost"
  | "soft"
  | "danger";

export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps
  extends Omit<HTMLMotionProps<"button">, "children"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  children?: React.ReactNode;
}

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    "bg-primary text-white hover:bg-primary-dark active:bg-primary-dark border border-primary",
  secondary:
    "bg-secondary text-white hover:bg-secondary-dark active:bg-secondary-dark border border-secondary",
  gradient:
    "brand-gradient-hover text-white shadow-servio-sm font-semibold border border-transparent",
  outline:
    "border border-slate-300 bg-white text-neutral-dark hover:bg-slate-50 hover:border-slate-400 active:bg-slate-100",
  ghost:
    "bg-transparent text-neutral-slate hover:text-neutral-dark hover:bg-slate-100 active:bg-slate-200/70 border border-transparent",
  soft:
    "bg-sky text-primary hover:bg-sky/80 active:bg-sky-200/80 font-semibold border border-sky-200/80",
  danger:
    "bg-error text-white hover:bg-red-700 active:bg-red-800 border border-error",
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: "px-3 py-1.5 text-xs font-semibold rounded-lg gap-1.5 min-h-[38px]",
  md: "px-4 py-2.5 text-[13px] font-semibold rounded-lg gap-2 min-h-[44px]",
  lg: "px-5 py-3 text-sm font-semibold rounded-lg gap-2 min-h-[48px]",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = "primary",
      size = "md",
      isLoading = false,
      leftIcon,
      rightIcon,
      children,
      className = "",
      disabled,
      ...props
    },
    ref
  ) => {
    const isDisabled = disabled || isLoading;

    return (
      <motion.button
        ref={ref}
        whileTap={isDisabled ? undefined : { scale: 0.985 }}
        disabled={isDisabled}
        className={`inline-flex items-center justify-center font-body transition-colors select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
          variantStyles[variant]
        } ${sizeStyles[size]} ${
          isDisabled ? "opacity-60 cursor-not-allowed pointer-events-none" : "cursor-pointer"
        } ${className}`}
        {...props}
      >
        {isLoading ? (
          <>
            <CircleNotch size={18} weight="bold" className="animate-spin text-current" />
            <span>Memproses...</span>
          </>
        ) : (
          <>
            {leftIcon && <span className="shrink-0">{leftIcon}</span>}
            {children && <span>{children}</span>}
            {rightIcon && <span className="shrink-0">{rightIcon}</span>}
          </>
        )}
      </motion.button>
    );
  }
);

Button.displayName = "Button";
