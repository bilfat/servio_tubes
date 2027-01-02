"use client";

import React from "react";
import Link from "next/link";
import {
  ShieldCheck,
  Package,
  Wrench,
  Clock,
  WarningCircle,
  XCircle,
  ArrowRight,
  FileText,
  Truck,
  MapPin,
  Bank,
  Check,
  X,
  ChatCircleDots,
  LockKey,
  CreditCard,
} from "@phosphor-icons/react";
import type {
  CustomerWarrantyEntitlement,
  AfterSalesCase,
} from "@/types/afterSales";
import { formatDisplayDate } from "./WarrantyHelpers";

interface WarrantyActiveCardProps {
  warranty: CustomerWarrantyEntitlement;
  onViewCertificate: (w: CustomerWarrantyEntitlement) => void;
  onClaim: (w: CustomerWarrantyEntitlement) => void;
}

export function WarrantyActiveCard({
  warranty: w,
  onViewCertificate,
  onClaim,
}: WarrantyActiveCardProps) {
  const isService = w.itemType === "SERVICE";
  const remainingDays = w.remainingDays !== undefined ? w.remainingDays : 15;
  const totalDays = w.durationDays || 30;
  const percentRemaining = Math.max(
    0,
    Math.min(100, Math.round((remainingDays / totalDays) * 100))
  );
  const unitPrice = Number(
    (w as any).catalogSnapshot?.price ||
      (w as any).catalogSnapshot?.unit_price ||
      (w as any).itemPrice ||
      0
  );
  const rejectedCase = (w.cases || []).find(
    (c: any) => (c.main_status || c.mainStatus) === "REJECTED"
  );
  const hasPreviousRejected =
    Boolean((w as any).has_rejected_claim || (w as any).hasRejectedClaim || rejectedCase);
  const previousRejectionReason =
    (w as any).last_rejected_reason ||
    (w as any).lastRejectedReason ||
    (rejectedCase as any)?.rejection_reason ||
    (rejectedCase as any)?.reject_reason ||
    null;

  return (
    <div className={`bg-white p-3.5 sm:p-5 rounded-xl border shadow-servio-sm transition-colors space-y-3 ${isService ? "border-sky-200/80 hover:border-primary/40" : "border-rose-200/75 hover:border-secondary/40"}`}>
      {/* Row 1: Domain Tag + Store + Active Pill (single clean line) */}
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`px-2 py-0.5 rounded-md text-[11px] font-bold border inline-flex items-center gap-1 shrink-0 ${
              isService
                ? "bg-sky-light text-primary border-sky"
                : "bg-rose-50 text-secondary border-rose-200"
            }`}
          >
            {isService ? (
              <Wrench size={11} weight="bold" />
            ) : (
              <Package size={11} weight="bold" />
            )}
            <span>{isService ? "Jasa" : "Barang"}</span>
          </span>
          <span className="text-xs font-semibold text-neutral-dark truncate">
            {w.organizationName}
          </span>
        </div>

        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 inline-flex items-center gap-1 shrink-0 whitespace-nowrap">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
          <span>Aktif</span>
        </span>
      </div>

      {/* Row 2: Item Photo + Title + Key Meta (clear & scannable) */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <div
            className={`w-12 h-12 sm:w-14 sm:h-14 rounded-xl flex items-center justify-center shrink-0 border overflow-hidden ${
              isService
                ? "bg-sky-light text-primary border-sky"
                : "bg-rose-50 text-secondary border-rose-200"
            }`}
          >
            {w.itemImageUrl ? (
              <img
                src={w.itemImageUrl}
                alt={w.itemTitle}
                className="w-full h-full object-cover"
              />
            ) : isService ? (
              <Wrench size={22} weight="bold" />
            ) : (
              <Package size={22} weight="bold" />
            )}
          </div>

          <div className="space-y-1 min-w-0 flex-1">
            <h3 className="text-xs sm:text-sm font-bold text-neutral-dark leading-snug line-clamp-2">
              {w.itemTitle}
            </h3>
            <p className="text-[11px] text-neutral-slate truncate">
              {w.presetName.toLowerCase().includes(`${w.durationDays} hari`)
                ? w.presetName
                : `${w.presetName} (${w.durationDays} Hari)`}
            </p>
            {unitPrice > 0 && (
              <p className="text-xs font-bold text-neutral-dark tabular-nums">
                Rp {(unitPrice * (w.quantity || 1)).toLocaleString("id-ID")}
                {(w.quantity || 1) > 1 && (
                  <span className="text-[11px] font-normal text-neutral-slate ml-1">
                    ({w.quantity} unit)
                  </span>
                )}
              </p>
            )}

            {w.quantity &&
              w.remainingQuantity !== undefined &&
              w.remainingQuantity < w.quantity && (
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                    <LockKey size={11} weight="bold" />
                    {w.quantity - w.remainingQuantity} sedang diklaim
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <Check size={11} weight="bold" />
                    {w.remainingQuantity} aktif
                  </span>
                </div>
              )}
          </div>
        </div>

        {/* Remaining Days Meter */}
        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/80 md:min-w-[220px] space-y-1.5">
          <div className="flex justify-between items-center text-xs gap-2">
            <span className="text-neutral-slate font-medium">Sisa Garansi</span>
            <span className="font-bold text-emerald-700 tabular-nums">
              {remainingDays} hari lagi
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
            <div
              className="h-full bg-emerald-600 rounded-full transition-all duration-500"
              style={{ width: `${percentRemaining}%` }}
            />
          </div>
          <div className="flex justify-between items-center text-[11px] text-neutral-muted gap-2">
            <span>{formatDisplayDate(w.startDate)}</span>
            <span>s.d. {formatDisplayDate(w.endDate)}</span>
          </div>
        </div>
      </div>

      {hasPreviousRejected && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-0.5">
          <p className="font-bold flex items-center gap-1.5">
            <WarningCircle size={15} weight="fill" className="text-amber-600 shrink-0" />
            <span>
              Pengajuan sebelumnya ditolak — Anda dapat mengajukan klaim ulang selama masa garansi masih berlaku.
            </span>
          </p>
          {previousRejectionReason && (
            <p className="text-[11px] text-amber-800 pl-5">
              Alasan penolakan: {previousRejectionReason}
            </p>
          )}
        </div>
      )}

      <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <span className="text-xs text-neutral-slate">
          Jaminan Layanan:{" "}
          <strong className="text-emerald-700 font-bold">
            Biaya Perbaikan Rp 0 / Tukar Unit Resmi
          </strong>
        </span>
        <div className="flex items-center gap-2 flex-wrap">
          <Link
            href={`/chat?partner_id=${encodeURIComponent(
              w.organizationId ||
                (isService
                  ? "0740d857-b665-4191-aaf5-d7dd3611dc1d"
                  : "0c1467e7-af68-4b26-ae84-daa41d51aed0")
            )}&partner_type=${
              isService ? "provider" : "merchant"
            }&partner_name=${encodeURIComponent(
              w.organizationName || (isService ? "sukses gembira" : "BUDIAJASA")
            )}&ctx_type=${
              isService ? "warranty_jasa" : "warranty_barang"
            }&ctx_id=${encodeURIComponent(w.id)}&ctx_title=${encodeURIComponent(
              w.itemTitle
            )}&ctx_thumb=${encodeURIComponent(
              w.itemImageUrl || ""
            )}&ctx_summary=${encodeURIComponent(
              `Garansi: ${w.warrantyNumber} - Berlaku s.d. ${formatDisplayDate(
                w.endDate
              )}`
            )}&ctx_url=${encodeURIComponent("/warranties")}`}
            className="min-h-[40px] px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-neutral-dark hover:bg-slate-50 transition-colors inline-flex items-center gap-1.5"
            title="Tanyakan Garansi Ini"
          >
            <ChatCircleDots size={15} weight="bold" className="text-primary" />
            <span>{isService ? "Chat Provider" : "Chat Toko"}</span>
          </Link>
          <button
            type="button"
            onClick={() => onViewCertificate(w)}
            className="min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-neutral-dark hover:bg-slate-50 transition-colors inline-flex items-center gap-1.5"
          >
            <FileText size={15} weight="bold" />
            <span>Lihat Detail Pesanan & Ketentuan</span>
          </button>
          <button
            type="button"
            onClick={() => onClaim(w)}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-primary hover:bg-primary-dark text-white text-xs font-semibold transition-colors inline-flex items-center gap-1.5"
          >
            <ShieldCheck size={15} weight="bold" />
            <span>
              {hasPreviousRejected
                ? "Ajukan Klaim Ulang"
                : isService
                ? "Ajukan Klaim Garansi Jasa"
                : "Ajukan Klaim Barang"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface WarrantyCaseCardProps {
  caseItem: AfterSalesCase;
  onAcceptProposal: (caseId: string) => void;
  onRejectProposal: (caseId: string) => void;
  onReportIssue: (caseId: string) => void;
  onConfirmCompletion: (caseId: string) => Promise<void>;
  onViewDetail: (c: AfterSalesCase) => void;
}

export function WarrantyCaseCard({
  caseItem: c,
  onAcceptProposal,
  onRejectProposal,
  onReportIssue,
  onConfirmCompletion,
  onViewDetail,
}: WarrantyCaseCardProps) {
  const isService =
    c.caseType === "claim_service" || c.organizationType === "PROVIDER";
  const isCompleted = c.mainStatus === "COMPLETED";
  const isRejected = c.mainStatus === "REJECTED";
  const isNoResponse = c.isNoResponse;
  const isAlternative = c.specialCondition === "WAITING_CUSTOMER_APPROVAL";

  const itemPrice = c.itemPrice || 0;
  const qty = c.affectedQuantity || c.orderedQuantity || 1;
  const totalPrice = itemPrice * qty;

  const isRefund =
    c.customerRequestedSolution === "REFUND" ||
    c.approvedSolution === "REFUND" ||
    (c as any).agreedSolution === "REFUND";
  const isRework = isService && !isRefund;

  return (
    <div
      className={`p-4 sm:p-5 rounded-xl bg-white border shadow-servio-sm transition-colors space-y-4 ${
        isAlternative
          ? "border-amber-300 ring-2 ring-amber-100"
          : isNoResponse
          ? "border-rose-300"
          : "border-slate-200 hover:border-primary/40"
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2 flex-wrap">
          <span
            className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold uppercase border inline-flex items-center gap-1 ${
              isService
                ? "bg-sky-light text-primary border-sky"
                : "bg-amber-50 text-amber-800 border-amber-200"
            }`}
          >
            {isService ? (
              <Wrench size={12} weight="bold" />
            ) : (
              <Package size={12} weight="bold" />
            )}
            {isService ? "Garansi Jasa Servis" : "Garansi Toko Barang"}
          </span>
          <span className="text-xs font-bold text-neutral-dark">
            {c.organizationName}
          </span>
          <span className="text-slate-300">/</span>
          <span className="text-xs font-mono font-semibold text-neutral-slate">
            Order #{c.sourceOrderNumber || c.sourceOrderId}
          </span>
          <span className="text-slate-300">/</span>
          <span className="text-xs font-mono font-semibold text-neutral-muted">
            Tiket #{c.caseNumber}
          </span>
        </div>

        <div>
          {isNoResponse ? (
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200 inline-flex items-center gap-1.5">
              <Clock size={14} weight="bold" />
              Tidak Ditanggapi (72 Jam Lewat)
            </span>
          ) : isAlternative ? (
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-600 text-white inline-flex items-center gap-1.5">
              <WarningCircle size={14} weight="fill" />
              Tawaran Alternatif Mitra
            </span>
          ) : isCompleted ? (
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 inline-flex items-center gap-1">
              <Check size={13} weight="bold" /> Selesai (COMPLETED)
            </span>
          ) : isRejected ? (
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200 inline-flex items-center gap-1">
              <X size={13} weight="bold" /> Ditolak (REJECTED)
            </span>
          ) : c.approvedSolution === "REFUND" ? (
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-sky-light text-primary border border-sky inline-flex items-center gap-1.5">
              <CreditCard size={14} weight="bold" />
              Proses Refund S-Pay
            </span>
          ) : c.approvedSolution === "REPLACEMENT" ? (
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-sky-light text-primary border border-sky inline-flex items-center gap-1.5">
              <Package size={14} weight="bold" />
              Pengiriman Unit Pengganti
            </span>
          ) : (c.approvedSolution as any) === "REPAIR" ||
            (c.approvedSolution as any) === "REWORK" ? (
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-sky-light text-primary border border-sky inline-flex items-center gap-1.5">
              <Wrench size={14} weight="bold" />
              Perbaikan Teknisi (Rp 0)
            </span>
          ) : (
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-sky-light text-primary border border-sky inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-primary" />
              Sedang Ditinjau Mitra
            </span>
          )}
        </div>
      </div>

      <div className="space-y-3.5">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="flex items-start gap-3.5 sm:gap-4">
            <div
              className={`w-16 h-16 rounded-xl flex items-center justify-center shrink-0 border overflow-hidden mt-0.5 ${
                isService
                  ? "bg-sky-light text-primary border-sky"
                  : "bg-amber-50 text-amber-700 border-amber-200"
              }`}
            >
              {c.itemImageUrl ? (
                <img
                  src={c.itemImageUrl}
                  alt={c.itemTitle}
                  className="w-full h-full object-cover"
                />
              ) : isService ? (
                <Wrench size={28} weight="bold" />
              ) : (
                <Package size={28} weight="bold" />
              )}
            </div>
            <div className="space-y-1 min-w-0">
              <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-muted block">
                Rincian Pesanan Asal:
              </span>
              <h3 className="text-sm font-bold text-neutral-dark leading-snug">
                {c.itemTitle}
              </h3>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-neutral-slate">
                <span>
                  Harga Satuan:{" "}
                  <strong className="tabular-nums text-neutral-dark">
                    Rp {itemPrice.toLocaleString("id-ID")}
                  </strong>
                </span>
                <span className="text-slate-300">/</span>
                <span>
                  Jumlah: <strong>{qty} Unit</strong>
                </span>
                {totalPrice > 0 && (
                  <>
                    <span className="text-slate-300">/</span>
                    <span className="text-emerald-700 font-bold tabular-nums">
                      Total Pesanan: Rp {totalPrice.toLocaleString("id-ID")}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="md:text-right text-xs text-neutral-slate shrink-0">
            <span className="block text-[11px] uppercase text-neutral-muted font-semibold">
              Tenggat Respon Toko (SLA 72h):
            </span>
            <span className="font-mono font-bold text-neutral-dark">
              {c.slaDeadlineAt
                ? new Date(c.slaDeadlineAt).toLocaleString("id-ID", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })
                : "3x24 Jam Kalender"}
            </span>
          </div>
        </div>

        <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-slate-200">
            <span className="font-bold text-neutral-dark text-[11px] flex items-center gap-1.5">
              <FileText size={14} weight="bold" className="text-primary" />
              Rincian Formulir Pengajuan Garansi
            </span>
            <span className="text-[11px] text-neutral-slate">
              Unit yang Diklaim:{" "}
              <strong className="text-neutral-dark">
                {c.affectedQuantity || 1} Unit
              </strong>{" "}
              (dari {c.orderedQuantity || qty} Unit)
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-neutral-muted text-[11px] block font-semibold uppercase">
                Solusi yang Diharapkan:
              </span>
              <strong
                className={
                  c.customerRequestedSolution === "REFUND" ||
                  c.approvedSolution === "REFUND"
                    ? "text-rose-700"
                    : "text-primary"
                }
              >
                {c.approvedSolution
                  ? (c.approvedSolution as any) === "REPAIR" ||
                    (c.approvedSolution as any) === "REWORK"
                    ? "Perbaikan Ulang Teknisi (Rework Rp 0)"
                    : c.approvedSolution === "REPLACEMENT"
                    ? "Penggantian Unit Baru (Replacement)"
                    : "Pengembalian Dana (Refund ke S-Pay)"
                  : c.customerRequestedSolution === "REFUND"
                  ? "Pengembalian Dana Penuh (Refund ke S-Pay)"
                  : isService
                  ? "Perbaikan Ulang Teknisi (Rework Rp 0)"
                  : "Penggantian Unit Baru (Replacement)"}
              </strong>
            </div>

            <div>
              <span className="text-neutral-muted text-[11px] block font-semibold uppercase">
                Alasan Masalah yang Dialami:
              </span>
              <span className="font-bold text-neutral-dark">
                {c.issueReason || "Kendala fungsional barang/layanan"}
              </span>
            </div>
          </div>

          {c.issueDescription && (
            <div className="pt-1">
              <span className="text-neutral-muted text-[11px] block font-semibold uppercase">
                Kronologi &amp; Penjelasan Keluhan:
              </span>
              <p className="text-neutral-dark italic bg-white p-2.5 rounded-lg border border-slate-200 text-xs mt-1 leading-relaxed">
                &ldquo;{c.issueDescription}&rdquo;
              </p>
            </div>
          )}

          {c.evidenceMedia && c.evidenceMedia.length > 0 && (
            <div className="pt-1">
              <span className="text-neutral-muted text-[11px] block font-semibold uppercase mb-1">
                Bukti Foto / Dokumen Kerusakan:
              </span>
              <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                {c.evidenceMedia.map((url, idx) => (
                  <a
                    key={idx}
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="block shrink-0"
                  >
                    <img
                      src={url}
                      alt={`Bukti ${idx + 1}`}
                      className="w-12 h-12 rounded-lg object-cover border border-slate-200"
                    />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>

        {isRefund ? (
          <div className="p-3 bg-rose-50/60 rounded-xl border border-rose-200 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-rose-900">
              <span className="flex items-center gap-1.5">
                <Bank size={14} weight="bold" className="text-rose-700" />
                Timeline Proses Refund Pengembalian Dana:
              </span>
              <span className="text-rose-700 font-mono">
                {isCompleted
                  ? "Dana Berhasil Dikembalikan"
                  : isRejected
                  ? "Ditolak"
                  : "Dalam Proses"}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-[11px] font-semibold">
              <div className="space-y-1">
                <div className="h-1.5 rounded-full bg-emerald-600" />
                <span className="text-emerald-800">1. Diajukan</span>
              </div>
              <div className="space-y-1">
                <div
                  className={`h-1.5 rounded-full ${
                    c.mainStatus !== "SUBMITTED" ? "bg-emerald-600" : "bg-slate-200"
                  }`}
                />
                <span
                  className={
                    c.mainStatus !== "SUBMITTED"
                      ? "text-emerald-800"
                      : "text-neutral-muted"
                  }
                >
                  2. Review Mitra
                </span>
              </div>
              <div className="space-y-1">
                <div
                  className={`h-1.5 rounded-full ${
                    c.mainStatus === "IN_RESOLUTION"
                      ? "bg-rose-600"
                      : isCompleted
                      ? "bg-emerald-600"
                      : "bg-slate-200"
                  }`}
                />
                <span
                  className={
                    c.mainStatus === "IN_RESOLUTION"
                      ? "text-rose-700"
                      : isCompleted
                      ? "text-emerald-800"
                      : "text-neutral-muted"
                  }
                >
                  3. Pencairan S-Pay
                </span>
              </div>
              <div className="space-y-1">
                <div
                  className={`h-1.5 rounded-full ${
                    isCompleted
                      ? "bg-emerald-600"
                      : isRejected
                      ? "bg-rose-600"
                      : "bg-slate-200"
                  }`}
                />
                <span
                  className={
                    isCompleted
                      ? "text-emerald-800"
                      : isRejected
                      ? "text-rose-700"
                      : "text-neutral-muted"
                  }
                >
                  {isRejected ? "Ditolak" : "4. Selesai"}
                </span>
              </div>
            </div>
          </div>
        ) : isRework ? (
          (() => {
            const opStatus: string =
              c.warrantyJob?.operationalStatus ||
              (isCompleted ? "DONE" : "ASSIGNED");
            const isAssigned = c.mainStatus !== "SUBMITTED";
            const isAccepted =
              isCompleted ||
              opStatus === "ACCEPTED" ||
              opStatus === "OTW" ||
              opStatus === "IN_PROGRESS" ||
              opStatus === "DONE";
            const isOtw =
              isCompleted ||
              opStatus === "OTW" ||
              opStatus === "IN_PROGRESS" ||
              opStatus === "DONE";
            const isWorking =
              isCompleted || opStatus === "IN_PROGRESS" || opStatus === "DONE";

            return (
              <div className="p-3 bg-sky-light/70 rounded-xl border border-sky space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-primary">
                  <span className="flex items-center gap-1.5">
                    <Wrench size={14} weight="bold" />
                    Timeline Perbaikan Jasa (Rework Rp 0):
                  </span>
                  <span className="font-mono">
                    {isCompleted
                      ? "Perbaikan Selesai"
                      : isRejected
                      ? "Ditolak"
                      : opStatus === "IN_PROGRESS"
                      ? "Sedang Dikerjakan"
                      : opStatus === "OTW"
                      ? "Teknisi OTW"
                      : "Berjalan"}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 text-center text-[11px] font-semibold">
                  <div className="space-y-1">
                    <div className="h-1.5 rounded-full bg-emerald-600" />
                    <span className="text-emerald-800">1. Diajukan</span>
                  </div>
                  <div className="space-y-1">
                    <div
                      className={`h-1.5 rounded-full ${
                        isAssigned ? "bg-emerald-600" : "bg-slate-200"
                      }`}
                    />
                    <span
                      className={
                        isAssigned ? "text-emerald-800" : "text-neutral-muted"
                      }
                    >
                      2. Ditugaskan
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div
                      className={`h-1.5 rounded-full ${
                        isAccepted
                          ? "bg-emerald-600"
                          : opStatus === "ASSIGNED"
                          ? "bg-primary"
                          : "bg-slate-200"
                      }`}
                    />
                    <span
                      className={
                        isAccepted
                          ? "text-emerald-800"
                          : opStatus === "ASSIGNED"
                          ? "text-primary"
                          : "text-neutral-muted"
                      }
                    >
                      3. Terima
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div
                      className={`h-1.5 rounded-full ${
                        isOtw
                          ? "bg-emerald-600"
                          : opStatus === "ACCEPTED"
                          ? "bg-primary"
                          : "bg-slate-200"
                      }`}
                    />
                    <span
                      className={
                        isOtw
                          ? "text-emerald-800"
                          : opStatus === "ACCEPTED"
                          ? "text-primary"
                          : "text-neutral-muted"
                      }
                    >
                      4. OTW
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div
                      className={`h-1.5 rounded-full ${
                        isWorking
                          ? "bg-emerald-600"
                          : opStatus === "IN_PROGRESS"
                          ? "bg-primary"
                          : "bg-slate-200"
                      }`}
                    />
                    <span
                      className={
                        isWorking
                          ? "text-emerald-800"
                          : opStatus === "IN_PROGRESS"
                          ? "text-primary"
                          : "text-neutral-muted"
                      }
                    >
                      5. Pengerjaan
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div
                      className={`h-1.5 rounded-full ${
                        isCompleted
                          ? "bg-emerald-600"
                          : isRejected
                          ? "bg-rose-600"
                          : "bg-slate-200"
                      }`}
                    />
                    <span
                      className={
                        isCompleted
                          ? "text-emerald-800"
                          : isRejected
                          ? "text-rose-700"
                          : "text-neutral-muted"
                      }
                    >
                      {isRejected ? "Ditolak" : "6. Selesai"}
                    </span>
                  </div>
                </div>
                {c.warrantyJob && (
                  <div className="p-2.5 bg-white rounded-lg border border-sky text-xs text-neutral-dark flex flex-wrap items-center justify-between gap-2 mt-1">
                    <span>
                      Teknisi Bertugas:{" "}
                      <strong>
                        {c.warrantyJob.workerName || "Ahmad Fauzi (Teknisi Senior)"}
                      </strong>
                    </span>
                    <span>
                      Jadwal:{" "}
                      <strong>
                        {c.warrantyJob.scheduledDate || "Besok, 13:00 WIB"}
                      </strong>
                    </span>
                    <span className="font-bold text-emerald-700">
                      Biaya: Rp 0 (Garansi Resmi)
                    </span>
                  </div>
                )}
              </div>
            );
          })()
        ) : (
          <div className="p-3 bg-sky-light/70 rounded-xl border border-sky space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-primary">
              <span className="flex items-center gap-1.5">
                <Package size={14} weight="bold" />
                Timeline Retur &amp; Penggantian Unit:
              </span>
              <span className="font-mono">
                {isCompleted
                  ? "Unit Pengganti Selesai"
                  : isRejected
                  ? "Ditolak"
                  : c.replacementShipment?.shippingStatus === "SHIPPED"
                  ? "Unit Sedang Dikirim"
                  : "Berjalan"}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 text-center text-[11px] font-semibold">
              <div className="space-y-1">
                <div className="h-1.5 rounded-full bg-emerald-600" />
                <span className="text-emerald-800">1. Diajukan</span>
              </div>
              <div className="space-y-1">
                <div
                  className={`h-1.5 rounded-full ${
                    c.mainStatus !== "SUBMITTED" ? "bg-emerald-600" : "bg-slate-200"
                  }`}
                />
                <span
                  className={
                    c.mainStatus !== "SUBMITTED"
                      ? "text-emerald-800"
                      : "text-neutral-muted"
                  }
                >
                  2. Alamat Terbit
                </span>
              </div>
              <div className="space-y-1">
                <div
                  className={`h-1.5 rounded-full ${
                    c.returnShipping?.trackingNumber
                      ? "bg-emerald-600"
                      : "bg-slate-200"
                  }`}
                />
                <span
                  className={
                    c.returnShipping?.trackingNumber
                      ? "text-emerald-800"
                      : "text-neutral-muted"
                  }
                >
                  3. Kirim Retur
                </span>
              </div>
              <div className="space-y-1">
                <div
                  className={`h-1.5 rounded-full ${
                    c.returnShipping?.inspectedByMerchant
                      ? "bg-emerald-600"
                      : c.mainStatus === "AWAITING_RETURN"
                      ? "bg-primary"
                      : "bg-slate-200"
                  }`}
                />
                <span
                  className={
                    c.returnShipping?.inspectedByMerchant
                      ? "text-emerald-800"
                      : "text-neutral-muted"
                  }
                >
                  4. Toko QC
                </span>
              </div>
              <div className="space-y-1">
                <div
                  className={`h-1.5 rounded-full ${
                    isCompleted
                      ? "bg-emerald-600"
                      : c.replacementShipment?.shippingStatus === "SHIPPED"
                      ? "bg-primary"
                      : c.mainStatus === "IN_RESOLUTION"
                      ? "bg-amber-600"
                      : "bg-slate-200"
                  }`}
                />
                <span
                  className={
                    isCompleted ||
                    c.replacementShipment?.shippingStatus === "SHIPPED"
                      ? "text-emerald-800"
                      : c.mainStatus === "IN_RESOLUTION"
                      ? "text-amber-800"
                      : "text-neutral-muted"
                  }
                >
                  5. Kirim Unit Baru
                </span>
              </div>
              <div className="space-y-1">
                <div
                  className={`h-1.5 rounded-full ${
                    isCompleted
                      ? "bg-emerald-600"
                      : isRejected
                      ? "bg-rose-600"
                      : "bg-slate-200"
                  }`}
                />
                <span
                  className={
                    isCompleted
                      ? "text-emerald-800"
                      : isRejected
                      ? "text-rose-700"
                      : "text-neutral-muted"
                  }
                >
                  {isRejected ? "Ditolak" : "6. Selesai"}
                </span>
              </div>
            </div>

            {c.returnShipping?.trackingNumber && (
              <div className="p-2.5 bg-white rounded-lg border border-sky text-xs text-neutral-dark flex flex-wrap items-center justify-between gap-2 mt-1">
                <span>
                  Resi Retur Pembeli:{" "}
                  <strong className="font-mono">
                    {c.returnShipping.trackingNumber}
                  </strong>
                </span>
                <span>
                  Status Retur:{" "}
                  <strong>
                    {c.returnShipping.receivedByMerchant
                      ? "Diterima Toko & Lolos QC"
                      : "Sedang Dikirim via Kurir"}
                  </strong>
                </span>
              </div>
            )}

            {c.replacementShipment && (
              <div className="p-3 bg-white rounded-lg border border-sky text-xs space-y-2 mt-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Truck size={15} className="text-primary" weight="bold" />
                    <span className="font-bold text-neutral-dark">
                      {c.replacementShipment.shippingStatus === "SHIPPED"
                        ? `Unit Baru Dikirim (${
                            c.replacementShipment.shippingMethod === "KURIR_TOKO"
                              ? "Kurir Toko"
                              : "GoSend Instant"
                          })`
                        : isCompleted ||
                          c.replacementShipment.shippingStatus === "DELIVERED"
                        ? "Unit Baru Telah Diterima"
                        : "Menyiapkan Unit Baru"}
                    </span>
                    <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                      Ongkir Rp 0
                    </span>
                  </div>

                  {c.replacementShipment.trackingUrl &&
                    (c.replacementShipment.shippingMethod === "GOSEND" ||
                      c.replacementShipment.courierName
                        ?.toLowerCase()
                        .includes("gosend")) && (
                      <a
                        href={c.replacementShipment.trackingUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2.5 py-1 rounded-lg transition-colors"
                      >
                        <MapPin size={12} weight="bold" />
                        <span>Buka Live Tracking Gojek</span>
                      </a>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-3 text-neutral-slate text-[11px]">
                  <span>
                    <strong>Pengirim:</strong>{" "}
                    {c.replacementShipment.driverName ||
                      (c.replacementShipment.shippingMethod === "KURIR_TOKO"
                        ? "Kurir Toko"
                        : "Driver GoSend")}
                  </span>
                  {c.replacementShipment.driverPhone && (
                    <span>
                      <strong>Telp:</strong>{" "}
                      <span className="font-mono">
                        {c.replacementShipment.driverPhone}
                      </span>
                    </span>
                  )}
                </div>

                {c.replacementShipment.notes && (
                  <p className="text-[11px] text-neutral-slate italic">
                    Catatan Toko: {c.replacementShipment.notes}
                  </p>
                )}

                {c.mainStatus === "IN_RESOLUTION" &&
                  c.replacementShipment.shippingStatus === "SHIPPED" && (
                    <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-neutral-slate font-medium">
                        Sudah terima paket unit pengganti?
                      </span>
                      <button
                        type="button"
                        onClick={() => onConfirmCompletion(c.id)}
                        className="min-h-[36px] px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold rounded-lg text-xs transition-colors inline-flex items-center gap-1"
                      >
                        <Check size={13} weight="bold" />
                        <span>Konfirmasi Unit Diterima</span>
                      </button>
                    </div>
                  )}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <span className="text-neutral-slate text-[11px]">
          Diajukan pada:{" "}
          <strong className="text-neutral-dark">
            {formatDisplayDate(c.submittedAt)}
          </strong>
        </span>

        <div className="flex items-center gap-2 flex-wrap">
          {isAlternative && (
            <>
              <button
                type="button"
                onClick={() => onAcceptProposal(c.id)}
                className="min-h-[40px] px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold rounded-lg text-xs transition-colors"
              >
                Setujui Tawaran
              </button>
              <button
                type="button"
                onClick={() => onRejectProposal(c.id)}
                className="min-h-[40px] px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-neutral-dark font-semibold rounded-lg text-xs transition-colors"
              >
                Tolak Tawaran
              </button>
            </>
          )}
          {isNoResponse && (
            <button
              type="button"
              onClick={() => onReportIssue(c.id)}
              className="min-h-[40px] px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-lg text-xs transition-colors"
            >
              Laporkan ke Dukungan
            </button>
          )}
          <Link
            href={`/chat?partner_id=${encodeURIComponent(
              c.organizationId
            )}&partner_type=${
              isService ? "provider" : "merchant"
            }&partner_name=${encodeURIComponent(
              c.organizationName
            )}&ctx_type=${
              isService ? "warranty_jasa" : "warranty_barang"
            }&ctx_id=${encodeURIComponent(c.id)}&ctx_title=${encodeURIComponent(
              c.itemTitle
            )}&ctx_summary=${encodeURIComponent(
              `Klaim #${c.caseNumber} - Status: ${c.mainStatus}`
            )}`}
            className="min-h-[40px] px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-neutral-dark hover:bg-slate-50 transition-colors inline-flex items-center gap-1.5"
          >
            <ChatCircleDots size={15} weight="bold" className="text-primary" />
            <span>{isService ? "Chat Provider" : "Chat Toko"}</span>
          </Link>
          <button
            type="button"
            onClick={() => onViewDetail(c)}
            className="min-h-[40px] px-4 py-2 bg-primary hover:bg-primary-dark text-white font-semibold rounded-lg text-xs transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <span>Lihat Detail &amp; Timeline Alur</span>
            <ArrowRight size={14} weight="bold" />
          </button>
        </div>
      </div>
    </div>
  );
}

interface WarrantyExpiredCardProps {
  warranty: CustomerWarrantyEntitlement;
  onViewCertificate: (w: CustomerWarrantyEntitlement) => void;
}

export function WarrantyExpiredCard({
  warranty: w,
  onViewCertificate,
}: WarrantyExpiredCardProps) {
  return (
    <div className="p-4 sm:p-5 rounded-xl bg-white border border-slate-200 shadow-servio-sm space-y-3.5 hover:border-slate-300 transition-colors">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-slate-100 text-xs">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold uppercase bg-slate-100 text-neutral-slate border border-slate-200 inline-flex items-center gap-1">
            {w.itemType === "PRODUCT" ? (
              <Package size={12} weight="bold" />
            ) : (
              <Wrench size={12} weight="bold" />
            )}
            {w.itemType === "PRODUCT"
              ? "Garansi Toko Barang"
              : "Garansi Jasa Servis"}
          </span>
          <span className="font-bold text-neutral-dark">{w.organizationName}</span>
          <span className="text-slate-300">/</span>
          <span className="font-mono text-neutral-slate">Order #{w.orderNumber}</span>
        </div>
        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-neutral-slate border border-slate-200 inline-flex items-center gap-1 w-fit">
          <Clock size={12} weight="bold" />
          Masa Garansi Berakhir (Tanpa Klaim)
        </span>
      </div>

      <div className="flex items-start gap-3.5 sm:gap-4">
        <div className="w-14 h-14 rounded-xl flex items-center justify-center shrink-0 border border-slate-200 bg-slate-50 text-neutral-muted overflow-hidden">
          {w.itemImageUrl ? (
            <img
              src={w.itemImageUrl}
              alt={w.itemTitle}
              className="w-full h-full object-cover"
            />
          ) : w.itemType === "PRODUCT" ? (
            <Package size={24} weight="bold" />
          ) : (
            <Wrench size={24} weight="bold" />
          )}
        </div>
        <div className="space-y-1 min-w-0">
          <h4 className="text-sm font-bold text-neutral-dark leading-snug">
            {w.itemTitle}
          </h4>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-neutral-slate">
            <span>
              Paket:{" "}
              <strong>
                {w.presetName.toLowerCase().includes(`${w.durationDays} hari`)
                  ? w.presetName
                  : `${w.presetName} (${w.durationDays} Hari)`}
              </strong>
            </span>
            <span className="text-slate-300">/</span>
            <span>
              Cakupan:{" "}
              <strong>{w.coverage || "Kerusakan fungsional normal"}</strong>
            </span>
          </div>
        </div>
      </div>

      <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs text-neutral-slate space-y-1">
        <p className="font-medium text-neutral-dark">
          Masa perlindungan resmi selama {w.durationDays} hari kalender telah berakhir pada{" "}
          <strong>{formatDisplayDate(w.endDate)}</strong> tanpa ada kendala yang dilaporkan.
        </p>
        <p className="text-[11px] text-neutral-muted">
          Hak klaim gratis telah kedaluwarsa secara alami. Jika membutuhkan perawatan baru, Anda dapat melakukan pemesanan ulang.
        </p>
      </div>

      <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <span className="text-[11px] text-neutral-muted">
          Masa Aktif: {formatDisplayDate(w.startDate)} s.d. {formatDisplayDate(w.endDate)}
        </span>
        <button
          type="button"
          onClick={() => onViewCertificate(w)}
          className="min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-neutral-dark hover:bg-slate-50 transition-colors self-end sm:self-auto inline-flex items-center gap-1.5"
        >
          <FileText size={14} weight="bold" className="text-primary" />
          <span>Lihat Sertifikat Garansi</span>
        </button>
      </div>
    </div>
  );
}
