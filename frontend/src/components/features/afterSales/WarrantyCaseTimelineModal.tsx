"use client";

import React from "react";
import {
  Truck,
  MapPin,
  Wrench,
  Bank,
  WarningCircle,
  Info,
  Check,
  X,
} from "@phosphor-icons/react";
import { AfterSalesCase, parseEvidence } from "@/types/afterSales";
import { ClaimProgressTimeline } from "./ClaimProgressTimeline";

interface WarrantyCaseTimelineModalProps {
  viewingCase: AfterSalesCase | null;
  additionalEvidenceText: string;
  setAdditionalEvidenceText: (val: string) => void;
  isSubmittingEvidence: boolean;
  onAddEvidence: (caseId: string) => void;
  onAcceptProposal: (caseId: string) => void;
  onRejectProposal: (caseId: string) => void;
  onReportIssue: (caseId: string) => void;
  onConfirmCompletion: (caseId: string) => Promise<void>;
  onClose: () => void;
}

export function WarrantyCaseTimelineModal({
  viewingCase,
  additionalEvidenceText,
  setAdditionalEvidenceText,
  isSubmittingEvidence,
  onAddEvidence,
  onAcceptProposal,
  onRejectProposal,
  onReportIssue,
  onConfirmCompletion,
  onClose,
}: WarrantyCaseTimelineModalProps) {
  if (!viewingCase) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Detail Klaim ${viewingCase.caseNumber}`}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55"
    >
      <div className="bg-white rounded-2xl max-w-2xl w-full p-5 sm:p-6 space-y-5 shadow-servio-lg border border-slate-200 max-h-[92dvh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase border bg-sky-light text-primary border-sky">
                {viewingCase.caseType === "claim_service"
                  ? "Klaim Garansi Jasa Servis"
                  : "Klaim Garansi Barang"}
              </span>
              <span className="text-xs font-mono font-bold text-neutral-slate">
                #{viewingCase.caseNumber}
              </span>
            </div>
            <h2 className="type-h3 text-neutral-dark leading-snug">
              {viewingCase.itemTitle}
            </h2>
            <p className="text-xs text-neutral-slate mt-0.5">
              Mitra Penanggung Jawab:{" "}
              <strong className="text-neutral-dark">
                {viewingCase.organizationName}
              </strong>{" "}
              / Order #{viewingCase.sourceOrderNumber}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal detail kasus garansi"
            className="min-w-[44px] min-h-[44px] rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-neutral-slate shrink-0 transition-colors"
          >
            <X size={18} weight="bold" />
          </button>
        </div>

        <div className="p-4 rounded-xl border bg-sky-light border-sky flex flex-wrap items-center justify-between gap-2 text-xs">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-primary block">
              Solusi Penanganan Disetujui:
            </span>
            <strong className="text-neutral-dark text-sm">
              {(viewingCase.approvedSolution as any) === "REPAIR" ||
              (viewingCase.approvedSolution as any) === "REWORK"
                ? "Perbaikan Ulang Jasa (Rework Rp 0)"
                : viewingCase.approvedSolution === "REPLACEMENT"
                ? "Penggantian Unit Baru Tersegel"
                : viewingCase.approvedSolution === "REFUND"
                ? "Pengembalian Dana Penuh 100% (Refund)"
                : "Dalam Peninjauan Kelayakan Mitra"}
            </strong>
            <p className="text-neutral-slate text-[11px] mt-0.5">
              Seluruh penanganan ini dijamin oleh SERVIO bebas biaya komersial tambahan.
            </p>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
            Bebas Biaya (Rp 0)
          </span>
        </div>

        <div className="space-y-2 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-neutral-dark uppercase tracking-wider flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-primary" />
              Tahapan &amp; Pelacakan Kasus (Live Timeline)
            </span>
            <span className="text-[11px] text-neutral-muted font-medium">
              {viewingCase.caseType === "claim_service"
                ? "Alur Operasional Jasa Servis"
                : "Alur Logistik & Kurir Ekspedisi"}
            </span>
          </div>

          <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
            <ClaimProgressTimeline caseData={viewingCase} />
          </div>
        </div>

        {(viewingCase.approvedSolution === "REPLACEMENT" ||
          viewingCase.replacementShipment) && (
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <Truck size={18} weight="bold" className="text-primary" />
                <strong className="text-neutral-dark">
                  Pelacakan Logistik Penggantian Unit Baru
                </strong>
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-light text-primary border border-sky">
                {viewingCase.replacementShipment?.shippingStatus ===
                  "DELIVERED" || viewingCase.mainStatus === "COMPLETED"
                  ? "Tiba di Tujuan"
                  : viewingCase.replacementShipment?.shippingStatus === "SHIPPED"
                  ? "Dalam Pengiriman"
                  : "Sedang Dikemas"}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <span className="text-neutral-muted text-[11px] block font-semibold">
                  Kurir Pengiriman:
                </span>
                <strong className="text-neutral-dark text-xs">
                  {viewingCase.replacementShipment?.shippingMethod ===
                    "KURIR_TOKO" ||
                  viewingCase.replacementShipment?.courierName === "Kurir Toko"
                    ? "Kurir Internal Toko"
                    : "GoSend Instant"}
                </strong>
              </div>

              <div>
                <span className="text-neutral-muted text-[11px] block font-semibold">
                  Nama Pengirim / Driver:
                </span>
                <strong className="text-neutral-dark text-xs">
                  {viewingCase.replacementShipment?.driverName ||
                    (viewingCase.replacementShipment?.shippingMethod ===
                    "KURIR_TOKO"
                      ? "Kurir Toko"
                      : "Pak Joko (Driver GoSend)")}
                </strong>
              </div>

              <div>
                <span className="text-neutral-muted text-[11px] block font-semibold">
                  Nomor Telepon:
                </span>
                <span className="font-mono text-neutral-dark font-bold text-xs">
                  {viewingCase.replacementShipment?.driverPhone || "0812-3456-7890"}
                </span>
              </div>

              <div>
                <span className="text-neutral-muted text-[11px] block font-semibold">
                  Biaya Ongkir:
                </span>
                <span className="text-emerald-700 font-bold text-xs">
                  Rp 0 (Garansi Toko)
                </span>
              </div>
            </div>

            {viewingCase.replacementShipment?.trackingUrl &&
              (viewingCase.replacementShipment.shippingMethod === "GOSEND" ||
                viewingCase.replacementShipment.courierName
                  ?.toLowerCase()
                  .includes("gosend")) && (
                <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-neutral-slate">
                    Pantau posisi kurir Gojek secara real-time:
                  </span>
                  <a
                    href={viewingCase.replacementShipment.trackingUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold rounded-lg text-xs transition-colors"
                  >
                    <MapPin size={14} weight="bold" />
                    <span>Buka Live Tracking Gojek</span>
                  </a>
                </div>
              )}

            {viewingCase.replacementShipment?.notes && (
              <p className="text-[11px] text-neutral-slate italic pt-1 border-t border-slate-200">
                Catatan Toko: {viewingCase.replacementShipment.notes}
              </p>
            )}
          </div>
        )}

        {(viewingCase.approvedSolution === "REPAIR" ||
          (viewingCase.approvedSolution as any) === "REWORK" ||
          viewingCase.warrantyJob) && (
          <div className="p-4 rounded-xl bg-sky-light border border-sky space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-sky">
              <div className="flex items-center gap-2">
                <Wrench size={18} weight="bold" className="text-primary" />
                <strong className="text-neutral-dark">
                  Pengerjaan Ulang Teknisi Resmi (Warranty Work Rp 0)
                </strong>
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white text-primary border border-sky">
                {viewingCase.warrantyJob?.operationalStatus === "DONE" ||
                viewingCase.mainStatus === "COMPLETED"
                  ? "Pekerjaan Selesai"
                  : viewingCase.warrantyJob?.operationalStatus === "IN_PROGRESS"
                  ? "Sedang Dikerjakan di Lokasi"
                  : viewingCase.warrantyJob?.operationalStatus === "OTW"
                  ? "Teknisi Menuju Lokasi (OTW)"
                  : viewingCase.warrantyJob?.operationalStatus === "ACCEPTED"
                  ? "Teknisi Menerima Tugas"
                  : "Teknisi Ditugaskan"}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <span className="text-neutral-muted text-[11px] block font-medium">
                  Teknisi Bertugas:
                </span>
                <strong className="text-neutral-dark text-xs">
                  {viewingCase.warrantyJob?.workerName ||
                    "Ahmad Fauzi (Teknisi Senior)"}
                </strong>
              </div>
              <div>
                <span className="text-neutral-muted text-[11px] block font-medium">
                  Jadwal Kunjungan:
                </span>
                <span className="text-neutral-dark font-medium text-xs">
                  {viewingCase.warrantyJob?.scheduledDate || "Besok, 13:00 WIB"}
                </span>
              </div>
              <div>
                <span className="text-neutral-muted text-[11px] block font-medium">
                  Biaya Jasa:
                </span>
                <strong className="text-emerald-700 text-xs font-bold">
                  Rp 0 (Garansi Resmi)
                </strong>
              </div>
            </div>
            {viewingCase.warrantyJob?.completionEvidence &&
              (() => {
                const parsed = parseEvidence(
                  viewingCase.warrantyJob.completionEvidence
                );
                return (
                  <div className="p-2.5 bg-white rounded-lg border border-sky text-xs text-neutral-dark mt-2 space-y-2">
                    <span className="font-bold block">
                      Bukti Penyelesaian Teknisi:
                    </span>
                    {parsed.photoUrl && (
                      <a
                        href={parsed.photoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block"
                      >
                        <img
                          src={parsed.photoUrl}
                          alt="Bukti Penyelesaian Teknisi"
                          className="w-24 h-24 object-cover rounded-lg border border-slate-200 hover:opacity-90 transition-opacity"
                        />
                      </a>
                    )}
                    {parsed.noteText && (
                      <p className="font-mono text-[11px] bg-slate-50 p-2 rounded-lg">
                        {parsed.noteText}
                      </p>
                    )}
                  </div>
                );
              })()}
          </div>
        )}

        {(viewingCase.approvedSolution === "REFUND" ||
          viewingCase.refundTrack) && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-emerald-200">
              <div className="flex items-center gap-2">
                <Bank size={18} weight="bold" className="text-emerald-700" />
                <strong className="text-neutral-dark">
                  Pengembalian Dana (Refund ke Saldo S-Pay)
                </strong>
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800">
                {viewingCase.mainStatus === "COMPLETED" ||
                viewingCase.refundTrack?.status === "SUCCEEDED"
                  ? "Dana Berhasil Masuk"
                  : "Diproses Finance 06"}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <span className="text-neutral-slate text-[11px] block font-medium">
                  Nominal Pengembalian:
                </span>
                <strong className="text-emerald-800 text-sm font-bold tabular-nums">
                  Rp{" "}
                  {Number(
                    viewingCase.refundTrack?.totalRefund ||
                      viewingCase.itemPrice
                  ).toLocaleString("id-ID")}
                </strong>
              </div>
              <div>
                <span className="text-neutral-slate text-[11px] block font-medium">
                  Tujuan Pengembalian:
                </span>
                <span className="text-neutral-dark font-medium text-xs">
                  Saldo S-Pay Pelanggan
                </span>
              </div>
              <div>
                <span className="text-neutral-slate text-[11px] block font-medium">
                  Verifikasi Otomatis:
                </span>
                <span className="text-neutral-slate text-[11px]">
                  Tuntas saat Finance 06 mencatat sukses
                </span>
              </div>
            </div>
          </div>
        )}

        {viewingCase.specialCondition === "WAITING_CUSTOMER_APPROVAL" && (
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 space-y-2.5 text-xs">
            <div className="flex items-start gap-2 text-amber-900">
              <WarningCircle
                size={18}
                weight="fill"
                className="text-amber-600 shrink-0 mt-0.5"
              />
              <div>
                <strong className="block font-bold">
                  Mitra Menawarkan Solusi Alternatif
                </strong>
                <p className="text-[11px] mt-0.5">
                  Mitra menawarkan penyesuaian solusi penanganan. Anda berhak menyetujui atau menolak tawaran ini.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 justify-end pt-2 border-t border-amber-200">
              <button
                type="button"
                onClick={() => onRejectProposal(viewingCase.id)}
                className="min-h-[40px] px-3.5 py-2 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-semibold rounded-lg"
              >
                Tolak Tawaran
              </button>
              <button
                type="button"
                onClick={() => onAcceptProposal(viewingCase.id)}
                className="min-h-[40px] px-4 py-2 bg-amber-700 hover:bg-amber-800 text-white font-semibold rounded-lg"
              >
                Setujui Tawaran
              </button>
            </div>
          </div>
        )}

        {viewingCase.specialCondition === "WAITING_CUSTOMER_INFO" && (
          <div className="p-4 rounded-xl bg-sky-light border border-sky space-y-3 text-xs">
            <div className="flex items-start gap-2 text-neutral-dark">
              <Info size={18} weight="fill" className="text-primary shrink-0 mt-0.5" />
              <div>
                <strong className="block font-bold">
                  Mitra Meminta Bukti Tambahan
                </strong>
                <p className="text-[11px] mt-0.5 text-neutral-slate">
                  Mitra memerlukan foto / informasi tambahan untuk meninjau klaim garansi Anda. Batas SLA 72 jam tetap berlaku pada pengajuan yang sama.
                </p>
              </div>
            </div>
            <div className="pt-2 border-t border-sky space-y-2">
              <label className="text-[11px] font-bold text-neutral-dark block">
                Tautan Foto atau Catatan Bukti Tambahan:
              </label>
              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                <input
                  type="text"
                  value={additionalEvidenceText}
                  onChange={(e) => setAdditionalEvidenceText(e.target.value)}
                  placeholder="Contoh: https://example.com/foto-bukti.jpg atau deskripsi komponen..."
                  className="flex-1 min-h-[44px] px-3.5 py-2 bg-white border border-slate-300 rounded-lg text-base sm:text-sm text-neutral-dark focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                />
                <button
                  type="button"
                  disabled={isSubmittingEvidence}
                  onClick={() => onAddEvidence(viewingCase.id)}
                  className="min-h-[44px] px-4 py-2 bg-primary hover:bg-primary-dark text-white font-semibold rounded-lg text-xs disabled:opacity-50 whitespace-nowrap"
                >
                  {isSubmittingEvidence ? "Mengirim..." : "Kirim Bukti"}
                </button>
              </div>
            </div>
          </div>
        )}

        {(viewingCase.isNoResponse ||
          viewingCase.specialCondition === "NO_RESPONSE") && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 space-y-2.5 text-xs">
            <div className="flex items-start gap-2 text-rose-900">
              <WarningCircle
                size={18}
                weight="fill"
                className="text-rose-600 shrink-0 mt-0.5"
              />
              <div>
                <strong className="block font-bold">
                  Batas Waktu Respons 72 Jam Terlewati
                </strong>
                <p className="text-[11px] mt-0.5 text-rose-800">
                  {viewingCase.reportedToSupport
                    ? `Laporan kendala telah diteruskan ke Tim Mediasi & Perlindungan Konsumen SERVIO (Ref: ${
                        viewingCase.reportDetails?.reportId ||
                        viewingCase.caseNumber
                      }).`
                    : "Mitra belum memberikan tanggapan dalam 3x24 jam kalender. Anda dapat melaporkan masalah ini langsung ke tim mediasi SERVIO."}
                </p>
              </div>
            </div>
            {!viewingCase.reportedToSupport && (
              <div className="flex items-center justify-end pt-2 border-t border-rose-200">
                <button
                  type="button"
                  onClick={() => onReportIssue(viewingCase.id)}
                  className="min-h-[40px] px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-lg text-xs"
                >
                  Laporkan Masalah ke CS SERVIO
                </button>
              </div>
            )}
          </div>
        )}

        <div className="space-y-3 pt-3 border-t border-slate-100 text-xs">
          <span className="text-[11px] font-bold text-neutral-dark uppercase tracking-wider block">
            Rincian Kendala yang Anda Laporkan:
          </span>
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2">
            <div>
              <span className="text-neutral-muted text-[11px] block">
                Keluhan / Gejala Utama:
              </span>
              <strong className="text-neutral-dark font-semibold">
                {viewingCase.issueReason}
              </strong>
            </div>
            {viewingCase.issueDescription && (
              <div>
                <span className="text-neutral-muted text-[11px] block">
                  Deskripsi Detail:
                </span>
                <p className="text-neutral-dark leading-relaxed text-xs">
                  {viewingCase.issueDescription}
                </p>
              </div>
            )}

            {viewingCase.evidenceMedia &&
              viewingCase.evidenceMedia.length > 0 && (
                <div className="pt-2 border-t border-slate-200">
                  <span className="text-neutral-muted text-[11px] block mb-1.5">
                    Foto Bukti Kerusakan:
                  </span>
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {viewingCase.evidenceMedia.map((mediaUrl, idx) => (
                      <img
                        key={idx}
                        src={mediaUrl}
                        alt={`Bukti ${idx + 1}`}
                        className="w-16 h-16 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
                      />
                    ))}
                  </div>
                </div>
              )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100 text-xs">
          <span className="text-neutral-muted text-[11px]">
            Batas respon mitra 3x24 jam kalender dilindungi garansi SERVIO.
          </span>

          <div className="flex flex-wrap items-center gap-2 self-end sm:self-auto">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-200 text-neutral-dark font-semibold hover:bg-slate-50"
            >
              Tutup
            </button>

            {viewingCase.mainStatus === "IN_RESOLUTION" && (
              <button
                type="button"
                onClick={() => onConfirmCompletion(viewingCase.id)}
                className="min-h-[40px] px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold rounded-lg inline-flex items-center gap-1.5"
              >
                <Check size={14} weight="bold" />
                <span>
                  {viewingCase.caseType === "claim_service"
                    ? "Konfirmasi Hasil Pekerjaan Tuntas"
                    : "Konfirmasi Penerimaan Unit Baru"}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
