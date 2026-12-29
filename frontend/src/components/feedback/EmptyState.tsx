import React from "react";
import Link from "next/link";
import { FolderOpen, IconProps } from "@phosphor-icons/react";

export interface EmptyStateActionConfig {
  label: string;
  href?: string;
  onClick?: () => void;
}

interface EmptyStateProps {
  icon?: React.ComponentType<IconProps>;
  title: string;
  description: string;
  action?: React.ReactNode | EmptyStateActionConfig;
}

export function EmptyState({
  icon: Icon = FolderOpen,
  title,
  description,
  action,
}: EmptyStateProps) {
  const renderAction = () => {
    if (!action) return null;
    if (React.isValidElement(action)) return action;
    if (typeof action === "object" && "label" in action) {
      const config = action as EmptyStateActionConfig;
      if (config.href) {
        return (
          <Link
            href={config.href}
            className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-lg bg-primary hover:bg-primary-dark text-white text-[13px] font-semibold transition-colors"
          >
            {config.label}
          </Link>
        );
      }
      return (
        <button
          type="button"
          onClick={config.onClick}
          className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-lg bg-primary hover:bg-primary-dark text-white text-[13px] font-semibold transition-colors"
        >
          {config.label}
        </button>
      );
    }
    return action as React.ReactNode;
  };

  return (
    <div className="bg-white rounded-2xl p-6 sm:p-8 text-center max-w-lg mx-auto flex flex-col items-center justify-center space-y-3.5 border border-slate-200 my-4">
      <div className="w-14 h-14 rounded-xl bg-sky-light text-primary flex items-center justify-center border border-sky-200">
        <Icon size={28} weight="duotone" />
      </div>
      <div className="space-y-1.5">
        <h3 className="type-h3 text-neutral-dark">
          {title}
        </h3>
        <p className="type-body text-neutral-slate max-w-sm">
          {description}
        </p>
      </div>
      {action && <div className="pt-1">{renderAction()}</div>}
    </div>
  );
}
