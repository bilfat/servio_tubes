"use client";

import React, { useId } from "react";
import { motion } from "framer-motion";

export interface ToggleSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: React.ReactNode;
  description?: string;
  disabled?: boolean;
  size?: "sm" | "md";
}

export function ToggleSwitch({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  size = "md",
}: ToggleSwitchProps) {
  const generatedId = useId();

  const handleToggle = () => {
    if (!disabled) {
      onChange(!checked);
    }
  };

  const isSmall = size === "sm";

  return (
    <div className="flex items-center justify-between gap-4 font-body min-h-[40px]">
      {(label || description) && (
        <div className="text-left flex-1 min-w-0">
          {label && (
            <label
              htmlFor={generatedId}
              className={`text-[13px] font-semibold text-neutral-dark font-body block select-none ${
                disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"
              }`}
            >
              {label}
            </label>
          )}
          {description && (
            <p className="text-xs text-neutral-slate mt-0.5">{description}</p>
          )}
        </div>
      )}

      <button
        type="button"
        id={generatedId}
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={handleToggle}
        className={`relative inline-flex items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary shrink-0 ${
          isSmall ? "w-10 h-6" : "w-12 h-7"
        } ${checked ? "bg-primary" : "bg-slate-300"} ${
          disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"
        }`}
      >
        <motion.span
          layout
          transition={{ type: "spring", stiffness: 500, damping: 30 }}
          className={`inline-block rounded-full bg-white shadow-servio-sm ${
            isSmall ? "w-4 h-4" : "w-5 h-5"
          } ${
            checked
              ? isSmall
                ? "translate-x-5"
                : "translate-x-6"
              : "translate-x-1"
          }`}
        />
      </button>
    </div>
  );
}
