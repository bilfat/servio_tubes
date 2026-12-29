"use client";

import React from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import {
  PencilSimple,
  CheckCircle,
  Images,
  Star,
  ShieldCheck,
  Copy,
  Check,
  Archive,
  WarningCircle,
  Info,
} from "@phosphor-icons/react";
import type { ExtendedProviderMasterService } from "@/app/(business)/provider/services/page";

interface InspectModalProps {
  service: ExtendedProviderMasterService | null;
  copiedField: string | null;
  isStoreActive: boolean;
  getServiceWarrantyConfig: (id: string) => any;
  getCategoryIcon: (catId: string, catName?: string) => React.ElementType;
  onCopy: (text: string, label: string) => void;
  onClose: () => void;
  onEdit: (svc: ExtendedProviderMasterService) => void;
}

export function ProviderServiceInspectModal({
  service: inspectingService,
  copiedField,
  isStoreActive,
  getServiceWarrantyConfig,
  getCategoryIcon,
  onCopy,
  onClose,
  onEdit,
}: InspectModalProps) {
  if (!inspectingService) return null;

  const allMedia =
    Array.isArray(inspectingService.media) && inspectingService.media.length > 0
      ? inspectingService.media
      : Array.isArray(inspectingService.rawOffering?.media) &&
        inspectingService.rawOffering.media.length > 0
      ? inspectingService.rawOffering.media
      : inspectingService.thumbnailUrl
      ? [{ id: "thumb", url: inspectingService.thumbnailUrl, is_primary: true }]
      : [];

  const CategoryIcon = getCategoryIcon(
    inspectingService.categoryId,
    inspectingService.categoryName
  );
  const warrantyConfig =
    (inspectingService as any).warrantyConfig ||
    (inspectingService as any).warranty_config ||
    inspectingService.rawOffering?.warranty_config ||
    getServiceWarrantyConfig(inspectingService.id);
  const hasWarranty =
    warrantyConfig?.warrantyEnabled !== undefined
      ? Boolean(warrantyConfig.warrantyEnabled)
      : Boolean(
          (warrantyConfig?.durationDays && warrantyConfig.durationDays > 0) ||
            (warrantyConfig?.duration_days && warrantyConfig.duration_days > 0) ||
            (inspectingService as any).warrantyDays > 0 ||
            isStoreActive
        );
  const warrantyDays =
    warrantyConfig?.durationDays ||
    warrantyConfig?.duration_days ||
    (inspectingService as any).warrantyDays ||
    30;
  const warrantyPresetName = warrantyConfig?.name || warrantyConfig?.presetName;

  return (
    <Modal
      isOpen={!!inspectingService}
      onClose={onClose}
      title={`Detail Penawaran Layanan: ${inspectingService.name}`}
      maxWidth="4xl"
      footer={
        <div className="w-full flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[11px] text-neutral-slate">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                inspectingService.status === "ACTIVE"
                  ? "bg-emerald-600"
                  : inspectingService.status === "ARCHIVED"
                  ? "bg-primary"
                  : inspectingService.status === "INACTIVE"
                  ? "bg-rose-500"
                  : "bg-amber-500"
              }`}
            />
            <span className="font-medium">
              Status:{" "}
              <strong className="text-neutral-dark">
                {inspectingService.status === "ACTIVE"
                  ? "Aktif (Tayang)"
                  : inspectingService.status === "ARCHIVED"
                  ? "Diarsipkan"
                  : inspectingService.status === "INACTIVE"
                  ? "Nonaktif"
                  : "Draf"}
              </strong>{" "}
              / Lock v{inspectingService.lockVersion || 1}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button variant="secondary" size="sm" type="button" onClick={onClose}>
              Tutup
            </Button>
            <Button
              variant="primary"
              size="sm"
              type="button"
              onClick={() => {
                const svc = inspectingService;
                onClose();
                onEdit(svc);
              }}
              className="flex items-center gap-1.5"
            >
              <PencilSimple size={14} weight="bold" />
              <span>Edit Layanan</span>
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4 text-xs font-body">
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between flex-wrap gap-2.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                inspectingService.status === "ACTIVE"
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : inspectingService.status === "ARCHIVED"
                  ? "bg-sky-light text-primary border-sky"
                  : inspectingService.status === "INACTIVE"
                  ? "bg-rose-50 text-rose-700 border-rose-200"
                  : "bg-amber-50 text-amber-700 border-amber-200"
              }`}
            >
              {inspectingService.status === "ACTIVE"
                ? "Aktif (Tayang)"
                : inspectingService.status === "ARCHIVED"
                ? "Diarsipkan"
                : inspectingService.status === "INACTIVE"
                ? "Nonaktif"
                : "Draf"}
            </span>
            <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-white border border-slate-200 text-neutral-slate font-bold">
              Lock Version: v{inspectingService.lockVersion || 1}
            </span>
            <span className="text-[11px] text-neutral-slate">
              ID:{" "}
              <code className="font-mono font-bold text-neutral-dark">
                {inspectingService.id}
              </code>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onCopy(inspectingService.id, "modal-id")}
              className="min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-neutral-dark font-semibold text-[11px] flex items-center gap-1 transition-colors"
            >
              {copiedField === "modal-id" ? (
                <Check size={12} className="text-emerald-700" />
              ) : (
                <Copy size={12} />
              )}
              <span>{copiedField === "modal-id" ? "Disalin!" : "Salin ID"}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-servio-sm space-y-3.5">
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-primary ring-4 ring-sky-light" />
                  <h4 className="font-bold text-neutral-dark text-xs uppercase tracking-wider">
                    Data Utama Layanan
                  </h4>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <span className="text-[11px] font-bold text-neutral-muted uppercase tracking-wider block mb-1">
                    Kategori &amp; Subkategori
                  </span>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-light text-primary font-bold text-[11px] border border-sky">
                      <CategoryIcon size={13} weight="bold" />
                      <span>{inspectingService.categoryName || "Kategori Layanan"}</span>
                    </span>
                    <span className="text-neutral-muted">&rsaquo;</span>
                    <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-100 text-neutral-dark font-bold text-[11px]">
                      {inspectingService.subcategoryName || "Subkategori"}
                    </span>
                  </div>
                </div>

                <div>
                  <span className="text-[11px] font-bold text-neutral-muted uppercase tracking-wider block mb-1">
                    Nama Layanan / Service
                  </span>
                  <p className="font-bold text-neutral-dark text-sm">
                    {inspectingService.name}
                  </p>
                </div>

                <div>
                  <span className="text-[11px] font-bold text-neutral-muted uppercase tracking-wider block mb-1">
                    Deskripsi Lengkap Layanan
                  </span>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-neutral-slate text-xs leading-relaxed whitespace-pre-wrap">
                    {inspectingService.description || "Tidak ada deskripsi layanan."}
                  </div>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-servio-sm space-y-3">
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Images size={16} weight="bold" className="text-primary" />
                  <h4 className="font-bold text-neutral-dark text-xs uppercase tracking-wider">
                    Foto Portofolio Layanan
                  </h4>
                </div>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-sky-light text-primary border border-sky">
                  {allMedia.length} Foto Tersimpan
                </span>
              </div>

              {allMedia.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {allMedia.map((m: any, idx: number) => {
                    const isPrimary = m.is_primary || idx === 0;
                    return (
                      <div
                        key={m.id || idx}
                        className="relative group rounded-xl overflow-hidden border border-slate-200 bg-slate-100 aspect-square shadow-servio-sm"
                      >
                        <img
                          src={m.url}
                          alt={`Foto layanan ${idx + 1}`}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                        {isPrimary && (
                          <div className="absolute top-1.5 left-1.5 bg-primary text-white text-[11px] font-bold px-1.5 py-0.5 rounded flex items-center gap-1">
                            <Star size={10} weight="fill" className="text-amber-300" />
                            <span>Utama</span>
                          </div>
                        )}
                        <div className="absolute bottom-1 right-1 bg-black/60 text-white text-[11px] font-mono px-1 rounded">
                          #{idx + 1}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="p-5 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200">
                  <Images size={28} className="mx-auto text-neutral-muted mb-1" />
                  <p className="text-neutral-slate font-medium text-[11px]">
                    Belum ada foto portofolio yang diunggah untuk layanan ini.
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-servio-sm space-y-3.5">
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-primary ring-4 ring-sky-light" />
                  <h4 className="font-bold text-neutral-dark text-xs uppercase tracking-wider">
                    Konfigurasi Biaya &amp; Durasi
                  </h4>
                </div>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-sky-light text-primary border border-sky">
                  Tarif Resmi
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-[11px] font-bold text-neutral-muted uppercase tracking-wider block mb-1">
                    Harga Minimum
                  </span>
                  <p className="font-bold text-neutral-dark text-sm tabular-nums">
                    Rp {Number(inspectingService.priceMin || 0).toLocaleString("id-ID")}
                  </p>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-[11px] font-bold text-neutral-muted uppercase tracking-wider block mb-1">
                    Harga Maksimum
                  </span>
                  <p className="font-bold text-neutral-dark text-sm tabular-nums">
                    Rp {Number(inspectingService.priceMax || 0).toLocaleString("id-ID")}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-[11px] font-bold text-neutral-muted uppercase tracking-wider block mb-1">
                    Biaya Survei Lokasi
                  </span>
                  {inspectingService.surveyFeeModel === "FREE" ||
                  Number(inspectingService.surveyFee || 0) === 0 ? (
                    <span className="inline-flex items-center gap-1 font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 text-xs">
                      <CheckCircle size={12} weight="fill" className="text-emerald-700" />
                      Gratis Survei (Rp 0)
                    </span>
                  ) : (
                    <p className="font-bold text-neutral-dark text-xs tabular-nums">
                      Rp {Number(inspectingService.surveyFee).toLocaleString("id-ID")}{" "}
                      <span className="text-primary text-[11px] font-bold">(Berbayar)</span>
                    </p>
                  )}
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-[11px] font-bold text-neutral-muted uppercase tracking-wider block mb-1">
                    Estimasi Durasi Kerja
                  </span>
                  <p className="font-bold text-neutral-dark text-xs">
                    {inspectingService.durationMin || 1} - {inspectingService.durationMax || 2}{" "}
                    {inspectingService.durationUnit === "HOUR"
                      ? "Jam"
                      : inspectingService.durationUnit === "DAY"
                      ? "Hari"
                      : "Menit"}
                  </p>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-white border border-emerald-200 shadow-servio-sm space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-emerald-100">
                <div className="flex items-center gap-2">
                  <ShieldCheck size={17} weight="bold" className="text-emerald-700" />
                  <h4 className="font-bold text-neutral-dark text-xs uppercase tracking-wider">
                    Pengaturan Garansi Layanan
                  </h4>
                </div>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 inline-flex items-center gap-1">
                  <CheckCircle size={12} weight="bold" className="text-emerald-700" />
                  <span>Tersambung ke Database Garansi</span>
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="p-3 bg-emerald-50/50 rounded-xl border border-emerald-200">
                  <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider block mb-1">
                    Status Garansi Servis
                  </span>
                  <p className="font-bold text-neutral-dark text-xs">
                    {hasWarranty
                      ? warrantyPresetName
                        ? `${warrantyPresetName} (Aktif)`
                        : "Garansi Aktif"
                      : "Tidak Tersedia"}
                  </p>
                </div>
                <div className="p-3 bg-emerald-50/50 rounded-xl border border-emerald-200">
                  <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider block mb-1">
                    Durasi Jaminan Garansi
                  </span>
                  <p className="font-bold text-neutral-dark text-xs">
                    {hasWarranty ? `${warrantyDays} Hari Kalender` : "-"}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}

interface ArchiveConfirmModalProps {
  service: ExtendedProviderMasterService | null;
  isArchiving: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function ProviderServiceArchiveModal({
  service: serviceToArchive,
  isArchiving,
  onClose,
  onConfirm,
}: ArchiveConfirmModalProps) {
  if (!serviceToArchive) return null;

  return (
    <Modal
      isOpen={!!serviceToArchive}
      onClose={() => {
        if (!isArchiving) onClose();
      }}
      title={
        <div className="flex items-center gap-2.5 text-left">
          <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 shrink-0">
            <Archive size={22} weight="duotone" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-neutral-dark leading-tight">
              Arsipkan Katalog Layanan
            </h3>
            <p className="text-xs text-neutral-muted font-normal mt-0.5">
              Konfirmasi pemindahan status ke tab Arsip
            </p>
          </div>
        </div>
      }
      maxWidth="md"
      footer={
        <div className="flex items-center justify-end gap-2.5 w-full">
          <button
            type="button"
            onClick={onClose}
            disabled={isArchiving}
            className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-neutral-dark font-semibold text-xs transition-colors disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isArchiving}
            className="min-h-[40px] px-5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs transition-colors flex items-center gap-2 disabled:opacity-50"
          >
            {isArchiving ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Mengarsipkan...</span>
              </>
            ) : (
              <>
                <Archive size={15} weight="bold" />
                <span>Ya, Arsipkan Layanan</span>
              </>
            )}
          </button>
        </div>
      }
    >
      <div className="p-5 sm:p-6 space-y-4 text-xs font-body text-left">
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 space-y-1.5">
          <p className="font-semibold text-neutral-dark text-xs">
            Apakah Anda yakin ingin mengarsipkan layanan:
          </p>
          <p className="font-bold text-sm text-neutral-dark bg-white px-3.5 py-2.5 rounded-lg border border-rose-200">
            {serviceToArchive.name}
          </p>
        </div>

        <div className="space-y-2 text-neutral-slate pt-1">
          <div className="flex items-start gap-2.5">
            <span className="w-1.5 h-1.5 rounded-full bg-neutral-muted mt-1.5 shrink-0" />
            <p>
              Layanan akan dipindahkan ke tab <strong>Arsip (Archive)</strong> dan disembunyikan dari katalog publik konsumen.
            </p>
          </div>
          <div className="flex items-start gap-2.5">
            <span className="w-1.5 h-1.5 rounded-full bg-neutral-muted mt-1.5 shrink-0" />
            <p>
              Riwayat pengerjaan teknisi dan data pesanan yang telah berjalan sebelumnya tetap aman dan tersimpan.
            </p>
          </div>
          <div className="flex items-start gap-2.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 mt-1.5 shrink-0" />
            <p className="text-emerald-700 font-semibold">
              Anda dapat mengaktifkan atau memulihkan kembali layanan ini sewaktu-waktu dari tab Arsip.
            </p>
          </div>
        </div>
      </div>
    </Modal>
  );
}

interface FeedbackModalProps {
  feedbackModal: {
    isOpen: boolean;
    title: string;
    message: string;
    type?: "warning" | "error" | "info" | "success";
    onConfirm?: () => void;
  } | null;
  onClose: () => void;
}

export function ProviderServiceFeedbackModal({
  feedbackModal,
  onClose,
}: FeedbackModalProps) {
  if (!feedbackModal?.isOpen) return null;

  return (
    <Modal
      isOpen={feedbackModal.isOpen}
      onClose={() => {
        feedbackModal.onConfirm?.();
        onClose();
      }}
      title={
        <div className="flex items-center gap-2.5 text-left">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              feedbackModal.type === "error"
                ? "bg-rose-50 text-rose-600 border border-rose-200"
                : feedbackModal.type === "info"
                ? "bg-sky-light text-primary border border-sky"
                : feedbackModal.type === "success"
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : "bg-amber-50 text-amber-700 border border-amber-200"
            }`}
          >
            {feedbackModal.type === "info" ? (
              <Info size={22} weight="fill" />
            ) : feedbackModal.type === "success" ? (
              <CheckCircle size={22} weight="fill" />
            ) : (
              <WarningCircle size={22} weight="fill" />
            )}
          </div>
          <div>
            <h3 className="text-sm font-bold text-neutral-dark">
              {feedbackModal.title}
            </h3>
            <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-muted">
              Pemberitahuan Sistem
            </span>
          </div>
        </div>
      }
      maxWidth="md"
      footer={
        <div className="flex justify-end w-full">
          <button
            type="button"
            onClick={() => {
              feedbackModal.onConfirm?.();
              onClose();
            }}
            className={`min-h-[40px] px-5 py-2 rounded-lg text-white font-semibold text-xs transition-colors ${
              feedbackModal.type === "error"
                ? "bg-rose-600 hover:bg-rose-700"
                : feedbackModal.type === "info"
                ? "bg-primary hover:bg-primary-dark"
                : feedbackModal.type === "success"
                ? "bg-emerald-700 hover:bg-emerald-800"
                : "bg-neutral-dark hover:bg-slate-800"
            }`}
          >
            Mengerti
          </button>
        </div>
      }
    >
      <div className="p-5 text-xs text-neutral-slate leading-relaxed font-body text-left">
        {feedbackModal.message}
      </div>
    </Modal>
  );
}
