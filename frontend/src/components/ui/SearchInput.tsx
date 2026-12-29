"use client";

import React, { forwardRef } from "react";
import { MagnifyingGlass, X } from "@phosphor-icons/react";

export interface SearchInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "size"> {
  onClear?: () => void;
  sizeVariant?: "default" | "large";
}

export const SearchInput = forwardRef<HTMLInputElement, SearchInputProps>(
  (
    {
      value,
      onChange,
      onClear,
      placeholder = "Cari jasa, provider, atau suku cadang...",
      sizeVariant = "default",
      className = "",
      ...props
    },
    ref
  ) => {
    const hasValue = Boolean(value && String(value).length > 0);

    return (
      <div className="relative w-full group">
        <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-neutral-muted group-focus-within:text-primary transition-colors">
          <MagnifyingGlass
            size={sizeVariant === "large" ? 20 : 18}
            weight="bold"
          />
        </div>

        <input
          ref={ref}
          type="text"
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          className={`w-full rounded-full bg-white border border-slate-300 text-neutral-dark placeholder:text-neutral-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors ${
            sizeVariant === "large"
              ? "pl-12 pr-12 py-3 text-base sm:text-sm min-h-[48px]"
              : "pl-11 pr-11 py-2.5 text-base sm:text-sm min-h-[44px]"
          } ${className}`}
          {...props}
        />

        {hasValue && onClear && (
          <button
            type="button"
            onClick={onClear}
            className="absolute inset-y-0 right-1 flex items-center justify-center min-w-[40px] text-neutral-muted hover:text-neutral-dark transition-colors"
            title="Bersihkan pencarian"
            aria-label="Bersihkan pencarian"
          >
            <div className="p-1.5 rounded-full bg-slate-100 hover:bg-slate-200">
              <X size={14} weight="bold" />
            </div>
          </button>
        )}
      </div>
    );
  }
);

SearchInput.displayName = "SearchInput";
