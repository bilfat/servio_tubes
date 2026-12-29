"use client";

import React from "react";
import { X } from "@phosphor-icons/react";

export interface ChipProps {
  label: string;
  count?: number | string;
  isSelected?: boolean;
  onToggle?: () => void;
  onRemove?: () => void;
  icon?: React.ReactNode;
  disabled?: boolean;
  className?: string;
}

export function Chip({
  label,
  count,
  isSelected = false,
  onToggle,
  onRemove,
  icon,
  disabled = false,
  className = "",
}: ChipProps) {
  return (
    <div
      className={`inline-flex items-center rounded-full border transition-colors select-none min-h-[38px] ${
        isSelected
          ? "bg-primary text-white border-primary"
          : "bg-white text-neutral-slate border-slate-300 hover:border-slate-400 hover:text-neutral-dark hover:bg-slate-50"
      } ${disabled ? "opacity-50 pointer-events-none" : ""} ${className}`}
    >
      <button
        type="button"
        disabled={disabled}
        onClick={onToggle}
        aria-pressed={isSelected}
        className={`inline-flex items-center gap-1.5 py-1.5 text-xs font-semibold font-body min-h-[36px] ${
          onRemove ? "pl-3 pr-1.5" : "px-3.5"
        } ${disabled ? "cursor-not-allowed" : "cursor-pointer"} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded-full`}
      >
        {icon && <span className="shrink-0">{icon}</span>}
        <span>{label}</span>

        {count !== undefined && (
          <span
            className={`text-[11px] px-1.5 py-0.5 rounded-full font-bold tabular-nums leading-none ${
              isSelected
                ? "bg-white/20 text-white"
                : "bg-slate-100 text-neutral-slate"
            }`}
          >
            {count}
          </span>
        )}
      </button>

      {onRemove && (
        <button
          type="button"
          disabled={disabled}
          onClick={onRemove}
          aria-label={`Hapus ${label}`}
          className="mr-1.5 p-1.5 rounded-full hover:bg-black/10 transition-colors flex items-center justify-center cursor-pointer"
        >
          <X size={12} weight="bold" />
        </button>
      )}
    </div>
  );
}

export interface TagSelectorProps {
  tags: { id: string; label: string; count?: number }[];
  selectedIds: string[];
  onChange: (selectedIds: string[]) => void;
  multiple?: boolean;
  className?: string;
}

export function TagSelector({
  tags,
  selectedIds,
  onChange,
  multiple = true,
  className = "",
}: TagSelectorProps) {
  const handleToggle = (id: string) => {
    if (multiple) {
      if (selectedIds.includes(id)) {
        onChange(selectedIds.filter((item) => item !== id));
      } else {
        onChange([...selectedIds, id]);
      }
    } else {
      onChange(selectedIds.includes(id) ? [] : [id]);
    }
  };

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      {tags.map((tag) => (
        <Chip
          key={tag.id}
          label={tag.label}
          count={tag.count}
          isSelected={selectedIds.includes(tag.id)}
          onToggle={() => handleToggle(tag.id)}
        />
      ))}
    </div>
  );
}
