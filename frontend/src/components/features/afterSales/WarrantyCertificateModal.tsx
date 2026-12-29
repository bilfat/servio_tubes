"use client";

import React from "react";
import Link from "next/link";
import { ArrowSquareOut, X } from "@phosphor-icons/react";
import type { CustomerWarrantyEntitlement } from "@/types/afterSales";

interface WarrantyCertificateModalProps {
  warranty: CustomerWarrantyEntitlement | null;
  onClose: () => void;
  onClaimNow: (warranty: CustomerWarrantyEntitlement) => void;
}

export function WarrantyCertificateModal({
  warranty,
  onClose,
  onClaimNow,
}: WarrantyCertificateModalProps) {
  if (!warranty) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Sertifikat Garansi ${warranty.itemTitle}`}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55"
    >
      <div className="bg-white rounded-2xl max-w-xl w-full p-5 sm:p-6 space-y-4 shadow-servio-lg border border-slate-200 max-h-[90dvh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="min-w-0">
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase bg-sky-light text-primary border border-sky">
              Sertifikat Garansi Resmi SERVIO
            </span>
            <h2 className="type-h3 text-neutral-dark mt-2 leading-snug">
              {warranty.itemTitle}
            </h2>
            <p className="text-xs text-neutral-slate font-mono mt-0.5">
              No. Pesanan Asal: #{warranty.orderNumber}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal sertifikat garansi"
            className="min-w-[44px] min-h-[44px] rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-neutral-slate shrink-0 transition-colors"
          >
            <X size={18} weight="bold" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
            <span className="text-neutral-muted text-[11px] block font-medium">
              Pihak Bertanggung Jawab:
            </span>
            <strong className="text-neutral-dark text-xs block mt-0.5">
              {warranty.organizationName}
            </strong>
            <span className="text-[11px] text-neutral-slate">
              {warranty.itemType === "SERVICE" ? "Mitra Servis Resmi" : "Toko Terverifikasi"}
            </span>
          </div>
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
            <span className="text-neutral-muted text-[11px] block font-medium">
              Masa Berlaku:
            </span>
            <strong className="text-neutral-dark text-xs block mt-0.5">
              {warranty.durationDays} Hari Kalender
            </strong>
            <span className="text-[11px] text-emerald-700 font-bold">
              Sisa {warranty.remainingDays !== undefined ? warranty.remainingDays : 15} Hari
            </span>
          </div>
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
            <span className="text-neutral-muted text-[11px] block font-medium">
              Biaya Penanganan Garansi:
            </span>
            <strong className="text-emerald-700 text-xs font-bold block mt-0.5">
              Bebas Biaya (Rp 0)
            </strong>
            <span className="text-[11px] text-neutral-slate">Dijamin Platform</span>
          </div>
        </div>

        <div className="space-y-1.5 text-xs">
          <span className="font-bold text-neutral-dark text-[11px] uppercase tracking-wider block">
            Syarat &amp; Cakupan Garansi:
          </span>
          <div className="p-3.5 bg-sky-light rounded-xl border border-sky space-y-1.5 text-xs">
            <div className="text-neutral-dark">
              <strong>Cakupan Resmi:</strong>{" "}
              <span>
                {warranty.coverage ||
                  "Reparasi ulang tanpa biaya (Rp 0) jika unit mengalami kendala serupa pasca servis."}
              </span>
            </div>
            <div className="text-neutral-slate text-[11px]">
              <strong>Pengecualian:</strong>{" "}
              <span>
                {warranty.terms ||
                  "Kerusakan fisik baru akibat benturan keras, kemasukan cairan setelah perbaikan, atau kelalaian pemakaian di luar batas normal."}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100 text-xs">
          <Link
            href="/orders"
            target="_blank"
            className="min-h-[40px] text-primary hover:underline font-semibold inline-flex items-center gap-1"
          >
            <span>Buka Invoice &amp; Halaman Pesanan Asal</span>
            <ArrowSquareOut size={14} weight="bold" />
          </Link>

          <div className="flex items-center gap-2 self-end sm:self-auto">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-200 text-neutral-dark font-semibold hover:bg-slate-50"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={() => onClaimNow(warranty)}
              className="min-h-[40px] px-4 py-2 rounded-lg bg-primary hover:bg-primary-dark text-white font-semibold"
            >
              Ajukan Klaim Sekarang
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
