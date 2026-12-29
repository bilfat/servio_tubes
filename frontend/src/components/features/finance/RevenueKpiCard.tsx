"use client";

import React from "react";
import { KpiCard } from "@/components/data-display/KpiCard";

export interface RevenueKpiCardProps {
  label: string;
  amount: number;
  icon: React.ReactNode;
  iconBg?: string;
  iconColor?: string;
  periodLabel?: string;
  growthPercentage?: number;
  subtitle?: string;
  tooltipText?: string;
  isLoading?: boolean;
  isNegativeAdjustment?: boolean;
  className?: string;
}

export function RevenueKpiCard({
  label,
  amount,
  icon,
  iconBg = "bg-sky-light",
  iconColor = "text-primary",
  periodLabel,
  growthPercentage,
  subtitle,
  tooltipText,
  isLoading = false,
  isNegativeAdjustment = false,
  className = "",
}: RevenueKpiCardProps) {
  return (
    <KpiCard
      label={label}
      value={
        <span className={isNegativeAdjustment ? "text-warning" : "text-neutral-dark"}>
          {isNegativeAdjustment ? "- " : ""}
          Rp {amount.toLocaleString("id-ID")}
        </span>
      }
      subValue={subtitle || periodLabel || "Model C Recognized"}
      icon={icon}
      iconBg={iconBg}
      iconColor={iconColor}
      changePercent={growthPercentage !== undefined ? Number(growthPercentage.toFixed(1)) : undefined}
      tooltipText={tooltipText}
      isLoading={isLoading}
      className={className}
    />
  );
}
