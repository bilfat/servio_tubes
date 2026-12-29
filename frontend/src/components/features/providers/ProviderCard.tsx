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
    <div className={`w-full rounded-xl border border-slate-200 bg-white p-4 sm:p-5 hover:shadow-servio-sm hover:border-slate-300 transition-all flex flex-col justify-between space-y-4 font-body text-left ${className}`}>
      {/* Header: Avatar, Name, Rating */}
      <div className="flex items-start gap-3">
        <div className="w-11 h-11 rounded-xl bg-primary text-white font-bold font-display flex items-center justify-center text-sm shrink-0">
          {provider.avatarInitials}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <Link
              href={`/providers/${provider.id}`}
              className="type-h3 font-display text-neutral-dark hover:text-primary transition-colors break-words"
            >
              {provider.name}
            </Link>
            {provider.isVerified && (
              <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full inline-flex items-center gap-1 border border-emerald-200">
                <ShieldCheck size={12} weight="fill" /> Terverifikasi
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 mt-1 text-xs text-neutral-slate">
            <span className="flex items-center text-amber-700 font-bold gap-0.5">
              <Star size={12} weight="fill" className="text-amber-500" />
              {provider.rating.toFixed(1)}
            </span>
            <span>&middot;</span>
            <span>{provider.completedJobs} servis selesai</span>
          </div>
        </div>
      </div>

      {/* Meta Specs: Jam Operasional, Radius, Kota */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-neutral-slate bg-slate-50 p-3 rounded-lg border border-slate-200/80">
        <div className="flex items-center gap-1.5 min-w-0">
          <Clock size={14} className="text-primary shrink-0" />
          <span className="truncate">{provider.operationalHours}</span>
        </div>
        <div className="flex items-center gap-1.5 min-w-0">
          <MapPin size={14} className="text-secondary shrink-0" />
          <span className="truncate">Radius {provider.workRadiusKm} km ({provider.city})</span>
        </div>
      </div>

      {/* Specialties Tags */}
      <div className="flex flex-wrap gap-1.5">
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
      <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
        <Link
          href={`/providers/${provider.id}`}
          className="text-xs font-semibold text-neutral-slate hover:text-neutral-dark px-2.5 py-2 rounded-lg hover:bg-slate-100 transition-colors min-h-[44px] inline-flex items-center"
        >
          Lihat Profil
        </Link>

        <button
          type="button"
          onClick={() => onBook?.(provider.id)}
          className="px-4 py-2 rounded-lg bg-primary text-white text-xs font-semibold hover:bg-primary-dark transition-colors min-h-[44px]"
        >
          Booking Teknisi
        </button>
      </div>
    </div>
  );
}
