"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, MagnifyingGlass, X } from "@phosphor-icons/react";
import { SemanticTone } from "./BusinessDomainLabels";

// ---------------------------------------------------------------------------
// MetricTile (Compact flat KPI following DESIGN.md)
// ---------------------------------------------------------------------------

export interface MetricTileProps {
  label: string;
  value: string | number | null | undefined;
  helper?: string;
  href?: string;
  isLoading?: boolean;
  isError?: boolean;
  tone?: "default" | "warning" | "error" | "success" | "primary";
  icon?: React.ReactNode;
  iconTone?: "sky" | "emerald" | "amber" | "rose" | "violet" | "slate" | "ivory";
}

const VALUE_TONE_CLASS: Record<NonNullable<MetricTileProps["tone"]>, string> = {
  default: "text-neutral-dark",
  primary: "text-primary",
  success: "text-emerald-700",
  warning: "text-amber-700",
  error: "text-rose-700",
};

const ICON_CONTAINER_CLASS: Record<NonNullable<MetricTileProps["iconTone"]>, string> = {
  sky: "bg-sky text-primary",
  emerald: "bg-[#D1FAE5] text-[#047857]",
  amber: "bg-[#FEF3C7] text-[#92400E]",
  rose: "bg-[#FEE2E2] text-[#B91C1C]",
  violet: "bg-[#EDE9FE] text-[#6D28D9]",
  ivory: "bg-ivory text-[#92400E]",
  slate: "bg-slate-100 text-neutral-muted-strong",
};

export function MetricTile({
  label,
  value,
  helper,
  href,
  isLoading = false,
  isError = false,
  tone = "default",
  icon,
  iconTone = "sky",
}: MetricTileProps) {
  const inner = isLoading ? (
    <div className="space-y-2" aria-busy="true">
      <div className="h-3.5 w-24 rounded bg-slate-100 animate-pulse" />
      <div className="h-7 w-20 rounded bg-slate-100 animate-pulse" />
      <div className="h-3 w-28 rounded bg-slate-100 animate-pulse" />
    </div>
  ) : (
    <div className="flex items-start gap-3 min-w-0">
      {icon && (
        <div
          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${ICON_CONTAINER_CLASS[iconTone]}`}
          aria-hidden="true"
        >
          {icon}
        </div>
      )}
      <div className="space-y-1 min-w-0 flex-1">
        <p className="text-xs font-semibold text-neutral-slate leading-snug truncate" title={label}>
          {label}
        </p>
        <p
          className={`type-kpi tabular-nums leading-tight break-words ${
            isError || value === null || value === undefined
              ? "text-base sm:text-lg font-semibold text-neutral-muted"
              : VALUE_TONE_CLASS[tone]
          }`}
        >
          {isError ? "Gagal memuat" : value === null || value === undefined ? "Belum tersedia" : value}
        </p>
        {helper && <p className="text-xs text-neutral-muted leading-snug truncate">{helper}</p>}
      </div>
    </div>
  );

  const baseClass =
    "block w-full bg-white rounded-xl border border-slate-200 p-4 sm:p-5 text-left transition-colors shadow-servio-xs";

  if (href && !isLoading) {
    return (
      <Link
        href={href}
        prefetch={false}
        className={`${baseClass} hover:border-primary/50 hover:bg-sky-light/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">{inner}</div>
          <ArrowRight size={15} weight="bold" className="text-neutral-muted shrink-0 mt-1" aria-hidden="true" />
        </div>
      </Link>
    );
  }

  return <div className={baseClass}>{inner}</div>;
}

// ---------------------------------------------------------------------------
// WorkspaceTabLinks (Underline tab bar for multi-route modules)
// ---------------------------------------------------------------------------

export interface WorkspaceTabLinkItem {
  label: string;
  href: string;
  active: boolean;
}

export function WorkspaceTabLinks({
  tabs,
  ariaLabel = "Navigasi bagian halaman",
}: {
  tabs: WorkspaceTabLinkItem[];
  ariaLabel?: string;
}) {
  return (
    <nav
      aria-label={ariaLabel}
      className="flex items-center gap-1 border-b border-slate-200 overflow-x-auto custom-scrollbar -mx-1 px-1"
    >
      {tabs.map((tab) => (
        <Link
          key={tab.href + tab.label}
          href={tab.href}
          prefetch={false}
          aria-current={tab.active ? "page" : undefined}
          className={`shrink-0 inline-flex items-center px-3 py-2.5 min-h-[44px] text-[13px] whitespace-nowrap transition-colors border-b-2 ${
            tab.active
              ? "border-primary text-primary font-semibold"
              : "border-transparent text-neutral-slate hover:text-neutral-dark font-medium"
          }`}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}

// ---------------------------------------------------------------------------
// SectionCard (Flat bordered container, never nested)
// ---------------------------------------------------------------------------

export function SectionCard({
  title,
  description,
  actions,
  children,
  className = "",
  noPadding = false,
}: {
  title?: string;
  description?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  noPadding?: boolean;
}) {
  return (
    <section className={`bg-white rounded-xl border border-slate-200 overflow-hidden ${className}`}>
      {(title || actions) && (
        <div className="px-4 py-3.5 sm:px-5 sm:py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="min-w-0">
            {title && <h2 className="type-h3 text-neutral-dark">{title}</h2>}
            {description && <p className="text-xs text-neutral-slate mt-0.5">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
        </div>
      )}
      <div className={noPadding ? "" : "p-4 sm:p-5"}>{children}</div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// ActionQueueList ("Perlu Ditangani" queue rows)
// ---------------------------------------------------------------------------

export interface ActionQueueItem {
  id: string;
  title: string;
  description: string;
  count?: number;
  statusLabel: string;
  tone: SemanticTone;
  href: string;
  ctaLabel: string;
}

const QUEUE_BADGE_CLASS: Record<SemanticTone, string> = {
  warning: "bg-amber-50 text-amber-700 border-amber-200",
  error: "bg-rose-50 text-rose-700 border-rose-200",
  info: "bg-sky-light text-primary border-sky-200",
  success: "bg-emerald-50 text-emerald-700 border-emerald-200",
  neutral: "bg-slate-100 text-neutral-slate border-slate-200",
};

export function ActionQueueList({
  items,
  isLoading = false,
  emptyTitle = "Tidak ada pekerjaan mendesak saat ini",
  emptyDescription = "Semua pesanan dan tindak lanjut yang menjadi tanggung jawab Anda sudah ditangani.",
}: {
  items: ActionQueueItem[];
  isLoading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  if (isLoading) {
    return (
      <div className="divide-y divide-slate-100" aria-busy="true">
        {[0, 1, 2].map((i) => (
          <div key={i} className="px-4 py-3.5 sm:px-5 flex items-center justify-between gap-4">
            <div className="space-y-2 flex-1">
              <div className="h-4 w-48 rounded bg-slate-100 animate-pulse" />
              <div className="h-3.5 w-72 max-w-full rounded bg-slate-100 animate-pulse" />
            </div>
            <div className="h-9 w-24 rounded-lg bg-slate-100 animate-pulse shrink-0" />
          </div>
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="px-4 py-8 sm:px-5 text-center space-y-1">
        <p className="text-sm font-semibold text-neutral-dark">{emptyTitle}</p>
        <p className="text-xs text-neutral-slate max-w-md mx-auto">{emptyDescription}</p>
      </div>
    );
  }

  return (
    <ul className="divide-y divide-slate-100">
      {items.map((item) => (
        <li key={item.id}>
          <Link
            href={item.href}
            prefetch={false}
            className="px-4 py-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50 transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
          >
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-neutral-dark">{item.title}</span>
                {typeof item.count === "number" && (
                  <span className="text-xs font-semibold tabular-nums text-neutral-dark bg-slate-100 px-2 py-0.5 rounded-full">
                    {item.count}
                  </span>
                )}
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-semibold ${
                    QUEUE_BADGE_CLASS[item.tone]
                  }`}
                >
                  {item.statusLabel}
                </span>
              </div>
              <p className="text-xs text-neutral-slate leading-relaxed">{item.description}</p>
            </div>

            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary shrink-0 min-h-[36px] sm:min-h-0">
              <span>{item.ctaLabel}</span>
              <ArrowRight size={14} weight="bold" aria-hidden="true" />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

// ---------------------------------------------------------------------------
// OperationalTabs (Consistent local underline tab bar)
// ---------------------------------------------------------------------------

export interface OperationalTabItem<T extends string> {
  id: T;
  label: string;
  count?: number;
  alert?: boolean;
}

export function OperationalTabs<T extends string>({
  tabs,
  activeTab,
  onChange,
  ariaLabel = "Filter status",
}: {
  tabs: OperationalTabItem<T>[];
  activeTab: T;
  onChange: (id: T) => void;
  ariaLabel?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="flex items-center gap-1 border-b border-slate-200 overflow-x-auto custom-scrollbar -mx-1 px-1"
    >
      {tabs.map((tab) => {
        const isActive = tab.id === activeTab;
        return (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={`relative shrink-0 inline-flex items-center gap-1.5 px-3 py-2.5 min-h-[44px] text-[13px] whitespace-nowrap transition-colors border-b-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary ${
              isActive
                ? "border-primary text-primary font-semibold"
                : "border-transparent text-neutral-slate hover:text-neutral-dark font-medium"
            }`}
          >
            <span>{tab.label}</span>
            {typeof tab.count === "number" && (
              <span
                className={`text-[11px] font-semibold tabular-nums px-1.5 py-0.5 rounded-full ${
                  isActive
                    ? "bg-sky text-primary"
                    : tab.alert && tab.count > 0
                    ? "bg-amber-50 text-amber-700 border border-amber-200"
                    : "bg-slate-100 text-neutral-slate"
                }`}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// SearchField (Standardized search input >=16px mobile, 44px tap target)
// ---------------------------------------------------------------------------

export function SearchField({
  value,
  onChange,
  placeholder,
  ariaLabel,
  className = "",
}: {
  value: string;
  onChange: (val: string) => void;
  placeholder: string;
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <div className={`relative flex-1 min-w-[200px] ${className}`}>
      <MagnifyingGlass
        size={16}
        className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-muted pointer-events-none"
        aria-hidden="true"
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel || placeholder}
        className="w-full min-h-[44px] pl-9 pr-9 py-2 rounded-lg border border-slate-300 bg-white text-base sm:text-sm text-neutral-dark placeholder:text-neutral-muted focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Hapus pencarian"
          className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[32px] min-h-[32px] rounded-md text-neutral-muted hover:text-neutral-dark hover:bg-slate-100 flex items-center justify-center cursor-pointer"
        >
          <X size={14} weight="bold" />
        </button>
      )}
    </div>
  );
}
