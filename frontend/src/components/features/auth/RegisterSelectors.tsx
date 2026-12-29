"use client";

import React from "react";
import Link from "next/link";
import {
  UserCircle,
  Briefcase,
  Storefront,
  Truck,
  ArrowRight,
  ArrowLeft,
  Buildings,
  FileText,
} from "@phosphor-icons/react";
import type { BusinessType } from "./RegisterTypes";

interface FamilySelectorProps {
  onSelectCustomer: () => void;
  onSelectBusiness: () => void;
}

export function RegisterFamilySelector({
  onSelectCustomer,
  onSelectBusiness,
}: FamilySelectorProps) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-8 shadow-servio-md space-y-6 text-center">
      <div className="space-y-1.5">
        <h1 className="type-h1 text-neutral-dark">Pilih Jenis Pendaftaran</h1>
        <p className="type-body text-neutral-slate max-w-md mx-auto">
          Tentukan apakah Anda mendaftar sebagai pelanggan perorangan atau pemilik bisnis mitra.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-left pt-1">
        <button
          type="button"
          onClick={onSelectCustomer}
          className="p-5 rounded-xl border border-slate-200 hover:border-primary hover:bg-sky-light/50 transition-colors group flex flex-col justify-between text-left"
        >
          <div className="space-y-3">
            <div className="w-11 h-11 rounded-lg bg-sky-light text-primary flex items-center justify-center">
              <UserCircle size={26} weight="duotone" />
            </div>
            <div>
              <h2 className="type-h3 text-neutral-dark group-hover:text-primary transition-colors">
                Pelanggan
              </h2>
              <p className="text-xs text-neutral-muted mt-1 leading-relaxed">
                Pesan ratusan layanan jasa servis AC, pendingin, mekanikal, serta pembelian sparepart original.
              </p>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-primary">
            <span>Daftar Sebagai Pelanggan</span>
            <ArrowRight size={16} className="group-hover:translate-x-0.5 transition-transform" />
          </div>
        </button>

        <button
          type="button"
          onClick={onSelectBusiness}
          className="p-5 rounded-xl border border-slate-200 hover:border-primary hover:bg-sky-light/50 transition-colors group flex flex-col justify-between text-left"
        >
          <div className="space-y-3">
            <div className="w-11 h-11 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center">
              <Buildings size={26} weight="duotone" />
            </div>
            <div>
              <h2 className="type-h3 text-neutral-dark group-hover:text-primary transition-colors">
                Bisnis & Mitra
              </h2>
              <p className="text-xs text-neutral-muted mt-1 leading-relaxed">
                Daftar sebagai penyedia jasa perbaikan, toko sparepart (merchant), atau supplier B2B manufaktur.
              </p>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-primary">
            <span>Pilih Jenis Bisnis</span>
            <ArrowRight size={16} className="group-hover:translate-x-0.5 transition-transform" />
          </div>
        </button>
      </div>

      <div className="pt-4 border-t border-slate-100 text-xs text-neutral-slate flex flex-col sm:flex-row items-center justify-between gap-2.5">
        <div>
          <span>Sudah memiliki akun? </span>
          <Link href="/auth/login" className="font-semibold text-primary hover:underline">
            Masuk ke Akun
          </Link>
        </div>
        <Link
          href="/registration/status"
          className="min-h-[40px] font-semibold text-neutral-slate hover:text-primary transition-colors inline-flex items-center gap-1.5 py-1.5 px-2.5 rounded-lg hover:bg-slate-50"
        >
          <FileText size={15} weight="bold" />
          <span>Cek Status Pendaftaran Bisnis</span>
        </Link>
      </div>
    </div>
  );
}

interface BusinessSelectorProps {
  onBack: () => void;
  onSelectType: (type: BusinessType) => void;
}

export function BusinessTypeSelector({
  onBack,
  onSelectType,
}: BusinessSelectorProps) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-8 shadow-servio-md space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="min-h-[40px] inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-slate hover:text-neutral-dark"
      >
        <ArrowLeft size={14} />
        <span>Kembali ke Pilihan Awal</span>
      </button>

      <div className="space-y-1.5 text-center">
        <h1 className="type-h1 text-neutral-dark">Daftar Sebagai Mitra Bisnis</h1>
        <p className="type-body text-neutral-slate max-w-md mx-auto">
          Tentukan kategori entitas usaha Anda di SERVIO untuk menyesuaikan formulir dan persyaratan legal.
        </p>
      </div>

      <div className="space-y-3 text-left">
        <button
          type="button"
          onClick={() => onSelectType("SERVICE_PROVIDER")}
          className="w-full p-4 sm:p-5 rounded-xl border border-slate-200 hover:border-primary hover:bg-sky-light/40 transition-colors flex items-center justify-between gap-3 group text-left"
        >
          <div className="flex items-center gap-3.5 sm:gap-4">
            <div className="p-3 rounded-lg bg-sky-light text-primary shrink-0">
              <Briefcase size={24} weight="duotone" />
            </div>
            <div>
              <p className="text-sm font-bold text-neutral-dark">Provider Jasa</p>
              <p className="text-xs text-neutral-muted mt-0.5">
                Bengkel, perusahaan teknik & mitra teknisi perbaikan HVAC/mesin
              </p>
            </div>
          </div>
          <ArrowRight size={18} className="text-neutral-muted group-hover:text-primary shrink-0 transition-colors" />
        </button>

        <button
          type="button"
          onClick={() => onSelectType("MERCHANT")}
          className="w-full p-4 sm:p-5 rounded-xl border border-slate-200 hover:border-amber-600 hover:bg-amber-50/40 transition-colors flex items-center justify-between gap-3 group text-left"
        >
          <div className="flex items-center gap-3.5 sm:gap-4">
            <div className="p-3 rounded-lg bg-amber-50 text-amber-700 shrink-0">
              <Storefront size={24} weight="duotone" />
            </div>
            <div>
              <p className="text-sm font-bold text-neutral-dark">Merchant (Toko Sparepart)</p>
              <p className="text-xs text-neutral-muted mt-0.5">
                Toko retail & distributor lokal suku cadang dengan sistem stok real-time
              </p>
            </div>
          </div>
          <ArrowRight size={18} className="text-neutral-muted group-hover:text-amber-700 shrink-0 transition-colors" />
        </button>

        <button
          type="button"
          onClick={() => onSelectType("SUPPLIER")}
          className="w-full p-4 sm:p-5 rounded-xl border border-slate-200 hover:border-emerald-700 hover:bg-emerald-50/40 transition-colors flex items-center justify-between gap-3 group text-left"
        >
          <div className="flex items-center gap-3.5 sm:gap-4">
            <div className="p-3 rounded-lg bg-emerald-50 text-emerald-700 shrink-0">
              <Truck size={24} weight="duotone" />
            </div>
            <div>
              <p className="text-sm font-bold text-neutral-dark">Supplier / B2B</p>
              <p className="text-xs text-neutral-muted mt-0.5">
                Pabrikan & importir suku cadang volume besar yang memasok Merchant
              </p>
            </div>
          </div>
          <ArrowRight size={18} className="text-neutral-muted group-hover:text-emerald-700 shrink-0 transition-colors" />
        </button>
      </div>
    </div>
  );
}
