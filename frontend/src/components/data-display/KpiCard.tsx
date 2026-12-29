"use client";

import React from "react";
import { Info, TrendUp, TrendDown } from "@phosphor-icons/react";

export interface KpiCardProps {
  id?: string;
  label: string;
  value: React.ReactNode;
  subValue?: React.ReactNode;
  icon?: React.ReactNode;
  iconBg?: string;
  iconColor?: string;
  changePercent?: number;
  changePeriodLabel?: string;
  tooltipText?: string;
  isLoading?: boolean;
  isActive?: boolean;
  onClick?: () => void;
  className?: string;
}

export function KpiCard({
  id,
  label,
  value,
  subValue,
  icon,
  iconBg = "bg-sky-light",
  iconColor = "text-primary",
  changePercent,
  changePeriodLabel = "vs periode lalu",
  tooltipText,
  isLoading = false,
  isActive = false,
  onClick,
  className = "",
}: KpiCardProps) {
  if (isLoading) {
    return (
      <div className={`bg-white rounded-xl border border-slate-200 p-4 sm:p-5 ${className}`}>
        <div className="flex items-center justify-between mb-3">
          <div className="h-3.5 w-24 bg-slate-100 rounded" />
          <div className="w-9 h-9 rounded-lg bg-slate-100" />
        </div>
        <div className="h-7 w-32 bg-slate-100 rounded my-1.5" />
        <div className="h-3 w-20 bg-slate-100 rounded mt-2" />
      </div>
    );
  }

  const isPositive = changePercent !== undefined ? changePercent >= 0 : true;
  const Wrapper = onClick ? "button" : "div";

  return (
    <Wrapper
      id={id}
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={`w-full bg-white rounded-xl border p-4 sm:p-5 text-left transition-all flex flex-col justify-between relative ${
        onClick
          ? "cursor-pointer hover:border-slate-300 hover:shadow-servio-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          : ""
      } ${isActive ? "border-primary ring-2 ring-primary/20 bg-sky-light/30" : "border-slate-200"} ${className}`}
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-neutral-slate truncate" title={label}>
              {label}
            </span>
            {tooltipText && (
              <span className="group/tooltip relative shrink-0 inline-flex">
                <Info size={14} className="text-neutral-muted" />
                <span className="absolute left-1/2 -translate-x-1/2 top-full mt-1.5 hidden group-hover/tooltip:block w-52 p-2.5 rounded-lg bg-neutral-dark text-white text-xs font-normal leading-snug shadow-servio-md z-30 pointer-events-none">
                  {tooltipText}
                </span>
              </span>
            )}
          </div>
          <div className="type-kpi text-neutral-dark break-words">{value}</div>
        </div>

        {icon && (
          <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-lg ${iconBg} ${iconColor} flex items-center justify-center shrink-0`}>
            {icon}
          </div>
        )}
      </div>

      {(subValue || changePercent !== undefined) && (
        <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
          {changePercent !== undefined ? (
            <div className="flex items-center gap-1.5 text-xs">
              <span
                className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full font-semibold tabular-nums ${
                  isPositive
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : "bg-rose-50 text-rose-700 border border-rose-200"
                }`}
              >
                {isPositive ? <TrendUp size={12} weight="bold" /> : <TrendDown size={12} weight="bold" />}
                {isPositive ? `+${changePercent}%` : `${changePercent}%`}
              </span>
              <span className="text-neutral-muted text-xs">{changePeriodLabel}</span>
            </div>
          ) : (
            <div className="text-xs text-neutral-slate truncate">{subValue}</div>
          )}

          {changePercent !== undefined && subValue && (
            <span className="text-xs text-neutral-muted truncate">{subValue}</span>
          )}
        </div>
      )}
    </Wrapper>
  );
}
