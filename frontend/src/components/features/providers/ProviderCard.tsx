"use client";

import React from "react";
import Link from "next/link";
import { Star, ShieldCheck, MapPin, Clock } from "@phosphor-icons/react";

export interface ProviderCardData {
  id: string;
  name: string;
  businessType: "INDIVIDUAL" | "WORKSHOP";
  avatarInitials: string;
  rating: number;
  completedJobs: number;
  operationalHours: string;
  workRadiusKm: number;
  city: string;
  specialties: string[];
  isVerified: boolean;
}

export interface ProviderCardProps {
  provider: ProviderCardData;
  onBook?: (id: string) => void;
  className?: string;
}

export function ProviderCard({
  provider,
  onBook,
  className = "",
}: ProviderCardProps) {
  return (
    <div className={`w-full rounded-xl border border-slate-200 bg-white p-3 sm:p-5 hover:shadow-servio-sm hover:border-slate-300 transition-all flex flex-col justify-between space-y-2.5 sm:space-y-4 font-body text-left ${className}`}>
      {/* Header: Avatar, Name, Rating */}
      <div className="flex items-start gap-2.5 sm:gap-3">
        <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-primary text-white font-bold font-display flex items-center justify-center text-xs sm:text-sm shrink-0">
          {provider.avatarInitials}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <Link
              href={`/providers/${provider.id}`}
              className="text-xs sm:text-sm font-semibold font-display text-neutral-dark hover:text-primary transition-colors line-clamp-2"
            >
              {provider.name}
            </Link>
            {provider.isVerified && (
              <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 sm:px-2 py-0.5 rounded-full inline-flex items-center gap-1 border border-emerald-200">
                <ShieldCheck size={11} weight="fill" />
                <span className="hidden sm:inline">Terverifikasi</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 mt-0.5 text-[11px] sm:text-xs text-neutral-slate">
            <span className="flex items-center text-amber-700 font-bold gap-0.5">
              <Star size={11} weight="fill" className="text-amber-500" />
              {provider.rating.toFixed(1)}
            </span>
            <span>&middot;</span>
            <span className="truncate">{provider.completedJobs} servis</span>
          </div>
        </div>
      </div>

      {/* Meta Specs: Jam Operasional, Radius, Kota */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 sm:gap-2 text-[11px] sm:text-xs text-neutral-slate bg-sky-50/70 p-2 sm:p-3 rounded-lg border border-sky-100">
        <div className="flex items-center gap-1.5 min-w-0">
          <Clock size={13} className="text-primary shrink-0" />
          <span className="truncate">{provider.operationalHours}</span>
        </div>
        <div className="flex items-center gap-1.5 min-w-0">
          <MapPin size={13} className="text-secondary shrink-0" />
          <span className="truncate">Radius {provider.workRadiusKm} km ({provider.city})</span>
        </div>
      </div>

      {/* Specialties Tags */}
      <div className="hidden sm:flex flex-wrap gap-1.5">
        {provider.specialties.map((spec) => (
          <span
            key={spec}
            className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-sky-light text-primary border border-sky-200"
          >
            {spec}
          </span>
        ))}
      </div>

      {/* Actions */}
      <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
        <Link
          href={`/providers/${provider.id}`}
          className="text-[11px] sm:text-xs font-semibold text-neutral-slate hover:text-neutral-dark px-2 py-1.5 rounded-lg hover:bg-slate-100 transition-colors min-h-[36px] sm:min-h-[44px] inline-flex items-center"
        >
          Profil
        </Link>

        <button
          type="button"
          onClick={() => onBook?.(provider.id)}
          className="px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg bg-primary text-white text-[11px] sm:text-xs font-semibold hover:bg-primary-dark transition-colors min-h-[36px] sm:min-h-[44px]"
        >
          Booking
        </button>
      </div>
    </div>
  );
}
