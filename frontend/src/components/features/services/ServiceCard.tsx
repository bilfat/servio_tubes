"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  ArrowRight,
  Tag,
  MapPin,
  Clock,
  Storefront,
  CheckCircle,
  Star,
} from "@phosphor-icons/react";
import { formatRupiah } from "@/components/data-display/PriceBreakdown";

export type PricingModel = "FLAT" | "PER_UNIT" | "SURVEY_ESTIMATE" | "HOURLY" | "RANGE" | string;

export interface ServiceCardData {
  id: string;
  title: string;
  category: string;
  price: number;
  priceMin?: number;
  priceMax?: number;
  pricingModel: PricingModel;
  rating?: number;
  reviewCount?: number;
  warrantyDays?: number;
  warrantyName?: string;
  providerName: string;
  providerId?: string;
  providerRating?: number;
  providerReviewCount?: number;
  isVerifiedProvider?: boolean;
  thumbnailUrl?: string | null;
  warrantyEnabled?: boolean;
  description?: string;
  distance?: string;
  surveyFee?: number;
  surveyFeeModel?: string;
  durationMin?: number;
  durationMax?: number;
  durationUnit?: string;
}

export interface ServiceCardProps {
  service: ServiceCardData;
  onBook?: (id: string) => void;
  className?: string;
}

const pricingLabels: Record<string, string> = {
  FLAT: "Tarif Tetap",
  PER_UNIT: "/ Unit",
  SURVEY_ESTIMATE: "Estimasi Survei",
  HOURLY: "/ Jam",
  RANGE: "Rentang Biaya",
};

function formatDuration(min?: number, max?: number, unit?: string) {
  if (!min && !max) return null;
  const unitLabel = unit === "MINUTE" ? "Menit" : unit === "DAY" ? "Hari" : "Jam";
  if (min && max && min !== max) {
    return `${min} - ${max} ${unitLabel}`;
  }
  return `${min || max} ${unitLabel}`;
}

export function ServiceCard({
  service,
  onBook,
  className = "",
}: ServiceCardProps) {
  const [imageError, setImageError] = useState(false);

  const minPrice = service.priceMin !== undefined ? service.priceMin : service.price;
  const maxPrice = service.priceMax !== undefined ? service.priceMax : service.price;
  const isRange = maxPrice > minPrice;

  // Determine survey status
  const isFreeSurvey = service.surveyFeeModel === "FREE" || service.surveyFee === 0;
  const hasPaidSurvey = service.surveyFee !== undefined && service.surveyFee > 0;

  const durationStr = formatDuration(service.durationMin, service.durationMax, service.durationUnit);

  // Rating Gabungan Katalog Jasa & Provider (Rata-rata akurat per katalog, tidak dipisah)
  const hasServiceRating = Boolean((service.reviewCount ?? 0) > 0 && (service.rating ?? 0) > 0);
  const hasProviderRating = Boolean((service.providerReviewCount ?? 0) > 0 && (service.providerRating ?? 0) > 0);

  let combinedRating: number | null = null;
  if (hasServiceRating && hasProviderRating) {
    combinedRating = ((service.rating ?? 0) + (service.providerRating ?? 0)) / 2;
  } else if (hasServiceRating) {
    combinedRating = service.rating ?? null;
  } else if (hasProviderRating) {
    combinedRating = service.providerRating ?? null;
  }

  const reviewCountDisplay =
    (service.reviewCount ?? 0) > 0
      ? service.reviewCount
      : (service.providerReviewCount ?? 0);

  return (
    <div
      className={`w-full rounded-xl border border-sky-200/80 sm:border-slate-200 bg-white overflow-hidden hover:shadow-servio-sm hover:border-primary/40 transition-all duration-200 flex flex-col font-body text-left group ${className}`}
    >
      {/* Thumbnail Header (Technical Service Tint) */}
      <Link
        href={`/services/${service.id}`}
        prefetch={false}
        className="block relative h-32 sm:h-44 bg-sky-light p-2 sm:p-3.5 flex flex-col justify-between overflow-hidden cursor-pointer shrink-0 border-b border-sky-100"
      >
        {/* Real Thumbnail Image */}
        {service.thumbnailUrl && !imageError ? (
          <img
            src={service.thumbnailUrl}
            alt={service.title}
            onError={() => setImageError(true)}
            className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center opacity-40 group-hover:scale-105 transition-transform duration-300">
            <Tag size={52} weight="duotone" className="text-primary/30" />
          </div>
        )}

        {/* Gradient shadow overlay for readable badges */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/25 pointer-events-none" />

        {/* Top Row: Domain + Warranty pill */}
        <div className="flex items-center justify-between z-10 gap-1">
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-primary text-white">
            Jasa
          </span>
          {Boolean(service.warrantyEnabled || (service.warrantyDays || 0) > 0) && (
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1 shrink-0">
              <ShieldCheck size={11} weight="fill" className="text-emerald-700" />
              <span className="hidden sm:inline">Tersedia Garansi</span>
              <span className="sm:hidden">Garansi</span>
            </span>
          )}
        </div>

        {/* Bottom Badges in Image (Survey Fee & GPS Distance) */}
        <div className="z-10 flex items-center justify-between gap-1 flex-wrap">
          {isFreeSurvey ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
              <CheckCircle size={11} weight="fill" className="text-emerald-700 shrink-0" />
              <span>Gratis Survei</span>
            </span>
          ) : hasPaidSurvey ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary bg-sky-light px-2 py-0.5 rounded-md border border-sky-200 truncate max-w-[115px] sm:max-w-none">
              <span>Survei {formatRupiah(service.surveyFee!)}</span>
            </span>
          ) : (
            <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-dark bg-white px-2 py-0.5 rounded-md border border-slate-200">
              <span>Survei Opsional</span>
            </span>
          )}

          {service.distance && (
            <span
              className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-white px-2 py-0.5 rounded-md border border-emerald-200 shrink-0 whitespace-nowrap"
              title={`Jarak mitra dari lokasi GPS Anda: ${service.distance}`}
            >
              <MapPin size={11} weight="fill" className="text-emerald-700 shrink-0" />
              <span>{service.distance.startsWith("±") || service.distance.startsWith(">") ? service.distance : `±${service.distance}`}</span>
            </span>
          )}
        </div>
      </Link>

      {/* Body Content */}
      <div className="p-2.5 sm:p-4 flex-1 flex flex-col justify-between gap-2 sm:gap-3">
        <div className="space-y-1.5 sm:space-y-2 min-w-0">
          <div className="flex items-center justify-between gap-1 flex-wrap">
            <span className="text-[11px] sm:text-xs font-semibold px-2 py-0.5 rounded-full bg-sky-light text-primary border border-sky-200 leading-snug truncate max-w-full">
              {service.category}
            </span>
          </div>

          <Link
            href={`/services/${service.id}`}
            prefetch={false}
            className="text-xs sm:text-sm font-semibold font-display text-neutral-dark group-hover:text-primary transition-colors line-clamp-2 leading-snug block"
          >
            {service.title}
          </Link>

          <div className="flex items-center justify-between gap-1 bg-sky-50/70 border border-sky-100 rounded-md px-2 py-1 text-[11px] sm:text-xs min-w-0">
            <Link
              href={service.providerId ? `/providers/${service.providerId}` : "#"}
              prefetch={false}
              className="flex items-center gap-1 min-w-0 flex-1 hover:text-primary transition-colors"
              title={`Penyedia Jasa: ${service.providerName}`}
            >
              <Storefront size={12} weight="duotone" className="text-primary shrink-0" />
              <span className="font-semibold text-neutral-dark truncate">
                {service.providerName && service.providerName !== "Penyedia Jasa"
                  ? service.providerName
                  : "Mitra SERVIO"}
              </span>
            </Link>

            {service.isVerifiedProvider ? (
              <span
                title="Mitra Resmi Terverifikasi SERVIO"
                className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 shrink-0 whitespace-nowrap"
              >
                <ShieldCheck size={11} weight="fill" className="text-emerald-700 shrink-0" />
                <span className="hidden sm:inline">Resmi</span>
              </span>
            ) : null}
          </div>

          <div className="flex items-center justify-between gap-1 flex-wrap pt-0.5">
            {durationStr ? (
              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-slate bg-slate-100 px-2 py-0.5 rounded-md whitespace-nowrap">
                <Clock size={12} weight="bold" className="text-neutral-slate shrink-0" />
                <span>Pengerjaan: {durationStr}</span>
              </span>
            ) : (
              <span className="hidden sm:inline" />
            )}
            {combinedRating !== null ? (
              <span
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 bg-amber-50 px-1.5 sm:px-2 py-0.5 rounded-md border border-amber-200 whitespace-nowrap"
                title={
                  hasServiceRating && hasProviderRating
                    ? `Rating rata-rata: ${combinedRating.toFixed(1)} (Layanan: ${(service.rating ?? 0).toFixed(1)} & Penyedia: ${(service.providerRating ?? 0).toFixed(1)})`
                    : hasServiceRating
                    ? `Rating layanan: ${(service.rating ?? 0).toFixed(1)} (${service.reviewCount} penilaian)`
                    : `Rating penyedia: ${(service.providerRating ?? 0).toFixed(1)} (${service.providerReviewCount} ulasan)`
                }
              >
                <Star size={11} weight="fill" className="text-amber-500 shrink-0" />
                <span>{combinedRating.toFixed(1)}</span>
                <span className="text-neutral-slate font-normal hidden sm:inline">
                  ({reviewCountDisplay} penilaian)
                </span>
                <span className="text-neutral-slate font-normal sm:hidden">
                  ({reviewCountDisplay})
                </span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] text-neutral-muted whitespace-nowrap">
                <Star size={11} className="text-neutral-disabled shrink-0" />
                <span>Baru</span>
              </span>
            )}
          </div>
        </div>

        {/* Pricing & CTA */}
        <div className="pt-2 sm:pt-3 border-t border-slate-100 flex items-center sm:items-end justify-between gap-1.5 sm:gap-2.5">
          <div className="min-w-0 flex-1">
            <p className="hidden sm:block text-[11px] text-neutral-muted font-semibold uppercase tracking-wider">
              {isRange ? "Rentang Biaya" : "Mulai Dari"}
            </p>
            <p className="text-xs sm:text-sm font-bold font-display text-primary tabular-nums leading-snug">
              <span className="sm:hidden">{formatRupiah(minPrice)}</span>
              <span className="hidden sm:inline">
                {isRange
                  ? `${formatRupiah(minPrice)} - ${formatRupiah(maxPrice)}`
                  : formatRupiah(minPrice)}
              </span>
            </p>
          </div>

          <Link
            href={`/services/${service.id}`}
            prefetch={false}
            onClick={(e) => {
              if (onBook) {
                e.preventDefault();
                onBook(service.id);
              }
            }}
            className="min-h-[32px] sm:min-h-[40px] px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg bg-primary hover:bg-primary-dark text-white text-[11px] sm:text-xs font-semibold transition-colors inline-flex items-center gap-1 shrink-0 whitespace-nowrap cursor-pointer"
          >
            <span>Pesan</span>
            <ArrowRight size={12} weight="bold" className="hidden sm:inline" />
          </Link>
        </div>
      </div>
    </div>
  );
}
