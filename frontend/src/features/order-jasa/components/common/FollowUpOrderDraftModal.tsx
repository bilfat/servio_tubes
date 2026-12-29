"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Modal } from "@/components/ui/Modal";
import {
  CheckCircle,
  MapPin,
  ShieldCheck,
  ChatCircleDots,
} from "@phosphor-icons/react";
import { FollowUpOrderDraft } from "../../types";

interface FollowUpOrderDraftModalProps {
  isOpen: boolean;
  onClose: () => void;
  originOrderId?: string;
  workerId?: string;
  workerName?: string;
  draft: FollowUpOrderDraft;
  onConfirmFollowUp: (
    scheduledDate: string,
    scheduledTimeSlot: string,
    notes?: string
  ) => Promise<void> | void;
}

const DEFAULT_SLOTS = [
  "09:00 - 11:00 WIB",
  "11:00 - 13:00 WIB",
  "14:00 - 16:00 WIB",
  "16:00 - 18:00 WIB",
];

function getDefaultTomorrowDate(): string {
  return new Date(Date.now() + 86400000).toISOString().split("T")[0];
}

export function FollowUpOrderDraftModal({
  isOpen,
  onClose,
  originOrderId,
  workerId,
  workerName,
  draft,
  onConfirmFollowUp,
}: FollowUpOrderDraftModalProps) {
  const [selectedDate, setSelectedDate] = useState(
    draft?.recommendedDate && /^\d{4}-\d{2}-\d{2}$/.test(draft.recommendedDate)
      ? draft.recommendedDate
      : getDefaultTomorrowDate()
  );
  const [selectedSlot, setSelectedSlot] = useState(
    draft?.recommendedSlot || "09:00 - 11:00 WIB"
  );
  const [customerNotes, setCustomerNotes] = useState("");
  const [isConditionConfirmed, setIsConditionConfirmed] = useState(false);
  const [isSparepartReadyConfirmed, setIsSparepartReadyConfirmed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && draft) {
      setSelectedDate(
        draft.recommendedDate && /^\d{4}-\d{2}-\d{2}$/.test(draft.recommendedDate)
          ? draft.recommendedDate
          : getDefaultTomorrowDate()
      );
      setSelectedSlot(draft.recommendedSlot || "09:00 - 11:00 WIB");
      setSubmitError(null);
    }
  }, [isOpen, draft]);

  if (!draft) return null;

  const effectiveOriginOrderId = originOrderId || draft.originalOrderId;
  const chatHref = (() => {
    const ctxUrl = `/orders/${effectiveOriginOrderId}`;
    if (workerId) {
      return `/chat?partner_id=${encodeURIComponent(workerId)}&partner_type=worker&partner_name=${encodeURIComponent(workerName || "Teknisi")}&provider_name=${encodeURIComponent(draft.providerName || "Mitra SERVIO")}&ctx_type=order_jasa&ctx_id=${encodeURIComponent(effectiveOriginOrderId)}&ctx_title=${encodeURIComponent(draft.serviceTitle || "Pesanan Jasa")}&ctx_url=${encodeURIComponent(ctxUrl)}`;
    }
    if (draft.providerId) {
      return `/chat?partner_id=${encodeURIComponent(draft.providerId)}&partner_type=provider&partner_name=${encodeURIComponent(draft.providerName || "Mitra SERVIO")}&ctx_type=order_jasa&ctx_id=${encodeURIComponent(effectiveOriginOrderId)}&ctx_title=${encodeURIComponent(draft.serviceTitle || "Pesanan Jasa")}&ctx_url=${encodeURIComponent(ctxUrl)}`;
    }
    return `/chat?ctx_type=order_jasa&ctx_id=${encodeURIComponent(effectiveOriginOrderId)}&ctx_title=${encodeURIComponent(draft.serviceTitle || "Pesanan Jasa")}&ctx_url=${encodeURIComponent(ctxUrl)}`;
  })();
  const slotOptions = DEFAULT_SLOTS.includes(selectedSlot)
    ? DEFAULT_SLOTS
    : [selectedSlot, ...DEFAULT_SLOTS];

  const handleConfirm = async () => {
    if (isSubmitting) return;
    setSubmitError(null);
    setIsSubmitting(true);
    try {
      await onConfirmFollowUp(selectedDate, selectedSlot, customerNotes.trim() || undefined);
      onClose();
    } catch (err: any) {
      setSubmitError(err?.message || "Gagal mengonfirmasi order lanjutan.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Lanjutkan Perbaikan — Draft Order Lanjutan"
      size="lg"
    >
      <div className="space-y-5 text-xs text-slate-700">
        {/* Banner Pembebasan Biaya Diagnosis */}
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-start gap-2.5">
          <ShieldCheck size={18} weight="fill" className="text-emerald-600 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <span className="font-bold text-emerald-900 block text-xs">
              Bebas Biaya Diagnosis Ulang (Rp 0)
            </span>
            <p className="text-[11px] text-emerald-800 leading-snug">
              Karena pemeriksaan sebelumnya telah valid pada ref #{effectiveOriginOrderId}, Anda tidak dikenakan biaya diagnosis kedua. Booking akan langsung dijadwalkan untuk penanganan teknisi.
            </p>
          </div>
        </div>

        {/* Info Layanan & Rekam Diagnosis Sebelumnya */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-slate-900 text-xs">{draft.serviceTitle}</span>
            <span className="text-[11px] font-bold text-slate-500 font-mono shrink-0">
              Ref: #{effectiveOriginOrderId}
            </span>
          </div>

          <div className="text-[11px] text-slate-600">
            <strong className="text-slate-800">Ringkasan Diagnosa Lalu:</strong> {draft.diagnosisSummary}
          </div>

          {draft.notes && (
            <div className="text-[11px] text-slate-700 bg-white p-2.5 rounded-xl border border-slate-200/80">
              <strong className="text-slate-800 block mb-0.5">Catatan Teknisi:</strong>
              <span>{draft.notes}</span>
            </div>
          )}

          {draft.requiredSpareparts && draft.requiredSpareparts.length > 0 && (
            <div className="space-y-1 pt-1.5 border-t border-slate-200/60">
              <span className="text-[11px] font-bold text-slate-500 uppercase block">
                Suku Cadang yang Diperlukan:
              </span>
              {draft.requiredSpareparts.map((sp, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between text-xs bg-white p-2 rounded-lg border border-slate-200/80"
                >
                  <span className="font-semibold text-slate-800">{sp.name}</span>
                  <span className="text-slate-500">
                    {sp.qty} Unit ({sp.source === "PROVIDER" ? "Disediakan Bengkel" : "Milik Customer"})
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 min-w-0">
              <MapPin size={13} className="text-primary shrink-0" />
              <span className="truncate">
                {draft.savedAddress.fullAddress}, {draft.savedAddress.city}
              </span>
            </div>
            <Link
              href={chatHref}
              className="text-[11px] font-bold text-[#0F4C81] hover:underline inline-flex items-center gap-1 shrink-0"
            >
              <ChatCircleDots size={14} weight="bold" />
              <span>Chat Teknisi</span>
            </Link>
          </div>
        </div>

        {/* Pilihan Jadwal Kunjungan Baru */}
        <div className="space-y-3">
          <span className="font-bold text-slate-900 text-xs block">Pilih Jadwal Kunjungan Baru</span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Tanggal Kunjungan</label>
              <input
                type="date"
                min={new Date().toISOString().split("T")[0]}
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full text-base sm:text-sm p-2.5 rounded-xl border border-slate-200 bg-white font-medium"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Slot Waktu</label>
              <select
                value={selectedSlot}
                onChange={(e) => setSelectedSlot(e.target.value)}
                className="w-full text-base sm:text-sm p-2.5 rounded-xl border border-slate-200 bg-white font-medium"
              >
                {slotOptions.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-[11px] font-semibold text-slate-600 block mb-1">
              Catatan Tambahan untuk Kunjungan Lanjutan (Opsional)
            </label>
            <textarea
              rows={2}
              value={customerNotes}
              onChange={(e) => setCustomerNotes(e.target.value)}
              placeholder="Contoh: Pastikan bawa suku cadang yang disepakati, akses gerbang dibuka."
              className="w-full text-base sm:text-sm p-2.5 rounded-xl border border-slate-200 bg-white"
            />
          </div>
        </div>

        {/* Checklist Konfirmasi Pelanggan */}
        <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={isConditionConfirmed}
              onChange={(e) => setIsConditionConfirmed(e.target.checked)}
              className="mt-0.5 accent-primary cursor-pointer"
            />
            <span className="text-[11px] text-slate-700 leading-tight">
              Saya mengonfirmasi bahwa kondisi unit fisik saat ini belum berubah sejak pemeriksaan terakhir.
            </span>
          </label>

          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={isSparepartReadyConfirmed}
              onChange={(e) => setIsSparepartReadyConfirmed(e.target.checked)}
              className="mt-0.5 accent-primary cursor-pointer"
            />
            <span className="text-[11px] text-slate-700 leading-tight">
              Suku cadang yang diperlukan telah dipastikan siap untuk dipasang oleh teknisi pada jadwal kunjungan baru.
            </span>
          </label>
        </div>

        {submitError && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-semibold">
            {submitError}
          </div>
        )}

        {/* Buttons */}
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={!isConditionConfirmed || !isSparepartReadyConfirmed || isSubmitting}
            onClick={handleConfirm}
            className="px-5 py-2 rounded-xl bg-primary hover:bg-primary-dark text-white text-xs font-bold transition shadow-xs disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
          >
            <CheckCircle size={15} weight="bold" />
            <span>{isSubmitting ? "Memproses..." : "Konfirmasi Lanjutkan Perbaikan (Rp 0)"}</span>
          </button>
        </div>
      </div>
    </Modal>
  );
}
