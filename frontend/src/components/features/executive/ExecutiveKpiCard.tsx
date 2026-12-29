"use client";

import React from "react";
import { type Icon } from "@phosphor-icons/react";
import { KpiCard } from "@/components/data-display/KpiCard";

interface ExecutiveKpiCardProps {
  id: string;
  title: string;
  value: string | number;
  subValue?: string;
  changePercent?: number;
  changePeriodLabel?: string;
  definition?: string;
  icon?: Icon | React.ComponentType<{ size?: number; className?: string; weight?: string }>;
  iconColor?: string;
  bgColor?: string;
  onClick?: () => void;
  isActive?: boolean;
}

export function ExecutiveKpiCard({
  id,
  title,
  value,
  subValue,
  changePercent,
  changePeriodLabel = "vs periode lalu",
  definition,
  icon: Icon,
  iconColor = "text-primary",
  bgColor = "bg-sky-light",
  onClick,
  isActive = false,
}: ExecutiveKpiCardProps) {
  return (
    <KpiCard
      id={`kpi-${id}`}
      label={title}
      value={typeof value === "number" ? value.toLocaleString("id-ID") : value}
      subValue={subValue}
      changePercent={changePercent}
      changePeriodLabel={changePeriodLabel}
      tooltipText={definition}
      icon={Icon ? <Icon size={18} className={iconColor} weight="duotone" /> : undefined}
      iconBg={bgColor}
      iconColor={iconColor}
      onClick={onClick}
      isActive={isActive}
    />
  );
}
