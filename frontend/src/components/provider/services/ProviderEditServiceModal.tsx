"use client";

import React from "react";
import Link from "next/link";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import {
  Check,
  CheckCircle,
  Lock,
  Images,
  UploadSimple,
  Star,
  Trash,
  X,
  ShieldCheck,
  ArrowSquareOut,
} from "@phosphor-icons/react";
import type { ExtendedProviderMasterService } from "@/app/(business)/provider/services/page";
import type { PhotoPreviewItem } from "./ProviderAddServiceModal";

export interface ExistingServiceMedia {
  id: string;
  url: string;
  is_primary?: boolean;
}

export interface ProviderEditServiceModalProps {
  editingService: ExtendedProviderMasterService | null;
  setEditingService: React.Dispatch<React.SetStateAction<ExtendedProviderMasterService | null>>;
  editName: string;
  editDesc: string;
  setEditDesc: React.Dispatch<React.SetStateAction<string>>;
  editPriceMin: number;
  setEditPriceMin: React.Dispatch<React.SetStateAction<number>>;
  editPriceMax: number;
  setEditPriceMax: React.Dispatch<React.SetStateAction<number>>;
  editSurveyFeeType: "FREE" | "PAID";
  setEditSurveyFeeType: React.Dispatch<React.SetStateAction<"FREE" | "PAID">>;
  editSurveyFee: number;
  setEditSurveyFee: React.Dispatch<React.SetStateAction<number>>;
  editDurationMin: number;
  setEditDurationMin: React.Dispatch<React.SetStateAction<number>>;
  editDurationMax: number;
  setEditDurationMax: React.Dispatch<React.SetStateAction<number>>;
  editDurationUnit: "MINUTE" | "HOUR" | "DAY";
  setEditDurationUnit: React.Dispatch<React.SetStateAction<"MINUTE" | "HOUR" | "DAY">>;
  editExistingMedia: ExistingServiceMedia[];
  editNewPhotos: File[];
  setEditNewPhotos: React.Dispatch<React.SetStateAction<File[]>>;
  editNewPhotoPreviews: PhotoPreviewItem[];
  setEditNewPhotoPreviews: React.Dispatch<React.SetStateAction<PhotoPreviewItem[]>>;
  isEditSubmitting: boolean;
  isEditDragOver: boolean;
  setIsEditDragOver: React.Dispatch<React.SetStateAction<boolean>>;
  editFileInputRef: React.RefObject<HTMLInputElement | null>;
  editSelectedServicePresetId: string;
  setEditSelectedServicePresetId: React.Dispatch<React.SetStateAction<string>>;
  editWarrantyDurationDays: number;
  setEditWarrantyDurationDays: React.Dispatch<React.SetStateAction<number>>;
  editWarrantySupported: boolean;
  setEditWarrantySupported: React.Dispatch<React.SetStateAction<boolean>>;
  activeProviderPresets: any[];
  activeDurations: any[];
  handleEditPhotoFiles: (files: FileList | File[]) => void;
  handleRemoveExistingMedia: (mediaId: string) => void;
  handleRemoveEditNewPhoto: (index: number) => void;
  handleSaveEditService: (e: React.FormEvent) => void;
}

export function ProviderEditServiceModal({
  editingService,
  setEditingService,
  editName,
  editDesc,
  setEditDesc,
  editPriceMin,
  setEditPriceMin,
  editPriceMax,
  setEditPriceMax,
  editSurveyFeeType,
  setEditSurveyFeeType,
  editSurveyFee,
  setEditSurveyFee,
  editDurationMin,
  setEditDurationMin,
  editDurationMax,
  setEditDurationMax,
  editDurationUnit,
  setEditDurationUnit,
  editExistingMedia,
  editNewPhotos,
  setEditNewPhotos,
  editNewPhotoPreviews,
  setEditNewPhotoPreviews,
  isEditSubmitting,
  isEditDragOver,
  setIsEditDragOver,
  editFileInputRef,
  editSelectedServicePresetId,
  setEditSelectedServicePresetId,
  editWarrantyDurationDays,
  setEditWarrantyDurationDays,
  editWarrantySupported,
  setEditWarrantySupported,
  activeProviderPresets,
  activeDurations,
  handleEditPhotoFiles,
  handleRemoveExistingMedia,
  handleRemoveEditNewPhoto,
  handleSaveEditService,
}: ProviderEditServiceModalProps) {
  if (!editingService) return null;

  return (
    <Modal
      isOpen={!!editingService}
      onClose={() => {
        if (!isEditSubmitting) {
          editNewPhotoPreviews.forEach((p) => URL.revokeObjectURL(p.previewUrl));
          setEditNewPhotos([]);
          setEditNewPhotoPreviews([]);
          setEditingService(null);
        }
      }}
      title={`Edit Katalog Layanan: ${editingService.name}`}
      maxWidth="4xl"
      footer={
        <div className="w-full flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[11px] text-neutral-slate">
            <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
            <span className="font-medium">
              {editNewPhotos.length > 0
                ? `Perubahan & ${editNewPhotos.length} foto baru siap disimpan ke database`
                : "Perubahan siap disimpan langsung ke database"}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <Button
              variant="secondary"
              size="sm"
              type="button"
              disabled={isEditSubmitting}
              onClick={() => {
                editNewPhotoPreviews.forEach((p) => URL.revokeObjectURL(p.previewUrl));
                setEditNewPhotos([]);
                setEditNewPhotoPreviews([]);
                setEditingService(null);
              }}
            >
              Batal
            </Button>
            <Button
              variant="primary"
              size="sm"
              type="submit"
              form="edit-service-catalog-form"
              disabled={isEditSubmitting}
              className="flex items-center gap-1.5"
            >
              <Check size={14} weight="bold" />
              <span>
                {isEditSubmitting ? "Menyimpan ke Database..." : "Simpan Perubahan (Database)"}
              </span>
            </Button>
          </div>
        </div>
      }
    >
      <form id="edit-service-catalog-form" onSubmit={handleSaveEditService} className="text-xs font-body">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-servio-sm space-y-3.5">
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-primary ring-4 ring-sky-light" />
                  <h4 className="font-bold text-neutral-dark text-xs uppercase tracking-wider">
                    Data Utama Katalog Jasa
                  </h4>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-neutral-dark">Identitas Master Layanan</span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-200 text-neutral-dark text-[11px] font-bold">
                    <Lock size={11} weight="bold" />
                    Terkunci Global
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                  <div className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200">
                    <span className="block text-[11px] font-bold text-neutral-muted uppercase">
                      Kategori
                    </span>
                    <span className="font-bold text-neutral-dark">
                      {editingService.categoryName || "-"}
                    </span>
                  </div>
                  <div className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200">
                    <span className="block text-[11px] font-bold text-neutral-muted uppercase">
                      Subkategori
                    </span>
                    <span className="font-bold text-neutral-dark">
                      {editingService.subcategoryName || "-"}
                    </span>
                  </div>
                </div>
                <div>
                  <span className="block text-[11px] font-bold text-neutral-slate mb-1">
                    Nama Layanan Master
                  </span>
                  <div className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-white font-bold text-neutral-dark">
                    {editingService.canonicalName || editName}
                  </div>
                </div>
                <p className="text-[11px] text-neutral-slate leading-relaxed">
                  Nama layanan mengikuti Master Layanan bersama agar penawaran penyedia jasa lain tidak ikut berubah.
                </p>
              </div>

              <div>
                <label className="block font-bold text-neutral-dark mb-1">
                  Deskripsi Lengkap Layanan <span className="text-rose-600">*</span>
                </label>
                <textarea
                  rows={4}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  placeholder="Jelaskan detail pengerjaan, cakupan servis, dan alat yang digunakan..."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 font-medium text-base sm:text-sm text-neutral-dark leading-relaxed focus:outline-none focus:ring-2 focus:ring-primary/15 focus:border-primary"
                />
              </div>
            </div>

            <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-servio-sm space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Images size={16} weight="bold" className="text-primary" />
                  <h4 className="font-bold text-neutral-dark text-xs uppercase tracking-wider">
                    Foto Portofolio Layanan
                  </h4>
                </div>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  service_offering_media
                </span>
              </div>

              {editExistingMedia.length > 0 && (
                <div className="space-y-2">
                  <span className="text-[11px] font-bold text-neutral-slate uppercase tracking-wider block">
                    Foto Tersimpan di Database ({editExistingMedia.length})
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {editExistingMedia.map((m) => (
                      <div
                        key={m.id}
                        className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100 aspect-square group shadow-servio-sm"
                      >
                        <img src={m.url} alt="Foto tersimpan" className="w-full h-full object-cover" />
                        {m.is_primary && (
                          <div className="absolute top-1 left-1 bg-primary text-white text-[11px] font-bold px-1.5 py-0.5 rounded flex items-center gap-0.5">
                            <Star size={9} weight="fill" className="text-amber-300" />
                            <span>Utama</span>
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemoveExistingMedia(m.id)}
                          className="absolute top-1 right-1 p-1.5 rounded-md bg-rose-600 text-white opacity-90 hover:opacity-100 transition-opacity"
                          title="Hapus foto dari database"
                        >
                          <Trash size={12} weight="bold" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <input
                  ref={editFileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files) handleEditPhotoFiles(e.target.files);
                  }}
                />

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsEditDragOver(true);
                  }}
                  onDragLeave={() => setIsEditDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsEditDragOver(false);
                    if (e.dataTransfer.files) handleEditPhotoFiles(e.dataTransfer.files);
                  }}
                  onClick={() => editFileInputRef.current?.click()}
                  className={`p-4 rounded-xl border-2 border-dashed text-center cursor-pointer transition-colors flex flex-col items-center justify-center gap-1.5 ${
                    isEditDragOver
                      ? "border-primary bg-sky-light"
                      : "border-slate-300 hover:border-primary hover:bg-slate-50"
                  }`}
                >
                  <div className="w-9 h-9 rounded-lg bg-sky-light text-primary flex items-center justify-center">
                    <UploadSimple size={20} weight="bold" />
                  </div>
                  <div>
                    <p className="font-bold text-neutral-dark text-xs">
                      Klik atau seret foto baru ke sini
                    </p>
                    <p className="text-[11px] text-neutral-muted">
                      Format JPG, PNG, WEBP (Maks. 5MB)
                    </p>
                  </div>
                </div>
              </div>

              {editNewPhotoPreviews.length > 0 && (
                <div className="space-y-2">
                  <span className="text-[11px] font-bold text-primary uppercase tracking-wider block">
                    Foto Baru yang Akan Diunggah ({editNewPhotoPreviews.length})
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {editNewPhotoPreviews.map((p, idx) => (
                      <div
                        key={idx}
                        className="relative rounded-xl overflow-hidden border border-sky bg-slate-100 aspect-square group shadow-servio-sm"
                      >
                        <img src={p.previewUrl} alt="Foto baru" className="w-full h-full object-cover" />
                        <div className="absolute top-1 left-1 bg-primary text-white text-[11px] font-bold px-1.5 py-0.5 rounded">
                          Baru
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveEditNewPhoto(idx)}
                          className="absolute top-1 right-1 p-1.5 rounded-md bg-rose-600 text-white opacity-90 hover:opacity-100 transition-opacity"
                        >
                          <X size={12} weight="bold" />
                        </button>
                      </div>
                    ))}
                  </div>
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
                <div>
                  <label className="block font-bold text-neutral-dark mb-1">Harga Minimum</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-slate font-bold text-xs select-none">
                      Rp
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={editPriceMin}
                      onChange={(e) => setEditPriceMin(Number(e.target.value))}
                      className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-lg border border-slate-300 font-semibold text-neutral-dark bg-white text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-primary/15 focus:border-primary"
                    />
                  </div>
                  <p className="text-[11px] text-neutral-muted mt-1 font-medium tabular-nums">
                    Estimasi: Rp {Number(editPriceMin || 0).toLocaleString("id-ID")}
                  </p>
                </div>

                <div>
                  <label className="block font-bold text-neutral-dark mb-1">Harga Maksimum</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-slate font-bold text-xs select-none">
                      Rp
                    </span>
                    <input
                      type="number"
                      min={editPriceMin}
                      value={editPriceMax}
                      onChange={(e) => setEditPriceMax(Number(e.target.value))}
                      className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-lg border border-slate-300 font-semibold text-neutral-dark bg-white text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-primary/15 focus:border-primary"
                    />
                  </div>
                  <p className="text-[11px] text-neutral-muted mt-1 font-medium tabular-nums">
                    Estimasi: Rp {Number(editPriceMax || 0).toLocaleString("id-ID")}
                  </p>
                </div>
              </div>

              <div className="space-y-2.5 pt-1 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <label className="block font-bold text-neutral-dark">
                    Status Biaya Survei / Kunjungan
                  </label>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                      editSurveyFeeType === "FREE"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-sky-light text-primary border-sky"
                    }`}
                  >
                    {editSurveyFeeType === "FREE" ? "Gratis Survei" : "Berbayar"}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditSurveyFeeType("FREE");
                      setEditSurveyFee(0);
                    }}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer flex items-start gap-2.5 ${
                      editSurveyFeeType === "FREE"
                        ? "border-emerald-600 bg-emerald-50/70 ring-2 ring-emerald-500/20 shadow-servio-sm"
                        : "border-slate-200 hover:border-slate-300 bg-white"
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-full border flex items-center justify-center mt-0.5 shrink-0 transition-colors ${
                        editSurveyFeeType === "FREE"
                          ? "border-emerald-700 bg-emerald-700 text-white"
                          : "border-slate-300 bg-white"
                      }`}
                    >
                      {editSurveyFeeType === "FREE" && <Check size={10} weight="bold" />}
                    </div>
                    <div>
                      <p
                        className={`font-bold text-xs ${
                          editSurveyFeeType === "FREE" ? "text-emerald-900" : "text-neutral-dark"
                        }`}
                      >
                        Survei Gratis
                      </p>
                      <p className="text-[11px] text-neutral-slate leading-tight mt-0.5">
                        Rp 0 / Bebas biaya kunjungan awal
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setEditSurveyFeeType("PAID");
                      if (editSurveyFee <= 0) setEditSurveyFee(50000);
                    }}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer flex items-start gap-2.5 ${
                      editSurveyFeeType === "PAID"
                        ? "border-primary bg-sky-light ring-2 ring-primary/20 shadow-servio-sm"
                        : "border-slate-200 hover:border-slate-300 bg-white"
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-full border flex items-center justify-center mt-0.5 shrink-0 transition-colors ${
                        editSurveyFeeType === "PAID"
                          ? "border-primary bg-primary text-white"
                          : "border-slate-300 bg-white"
                      }`}
                    >
                      {editSurveyFeeType === "PAID" && <Check size={10} weight="bold" />}
                    </div>
                    <div>
                      <p
                        className={`font-bold text-xs ${
                          editSurveyFeeType === "PAID" ? "text-primary" : "text-neutral-dark"
                        }`}
                      >
                        Survei Berbayar
                      </p>
                      <p className="text-[11px] text-neutral-slate leading-tight mt-0.5">
                        Input nominal tarif survei teknisi
                      </p>
                    </div>
                  </button>
                </div>

                {editSurveyFeeType === "PAID" ? (
                  <div className="pt-1 space-y-1">
                    <label className="block text-[11px] font-bold text-neutral-dark">
                      Nominal Biaya Survei (Rp)
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-slate font-bold text-xs select-none">
                        Rp
                      </span>
                      <input
                        type="number"
                        min={1000}
                        step={5000}
                        required={editSurveyFeeType === "PAID"}
                        placeholder="Contoh: 50000"
                        value={editSurveyFee || ""}
                        onChange={(e) => setEditSurveyFee(Math.max(0, Number(e.target.value)))}
                        className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-lg border border-slate-300 font-semibold text-neutral-dark bg-white text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-primary/15 focus:border-primary"
                      />
                    </div>
                    <p className="text-[11px] text-neutral-muted font-medium tabular-nums">
                      Tarif survei ditetapkan: Rp {Number(editSurveyFee || 0).toLocaleString("id-ID")}
                    </p>
                  </div>
                ) : (
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-2 text-emerald-800 text-[11px]">
                    <CheckCircle size={15} weight="fill" className="text-emerald-700 shrink-0" />
                    <span>
                      Layanan ini berstatus <strong>Gratis Survei</strong>. Label resmi &quot;Gratis Survei&quot; akan tayang pada katalog.
                    </span>
                  </div>
                )}
              </div>

              <div>
                <label className="block font-bold text-neutral-dark mb-1">
                  Estimasi Durasi Kerja
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <span className="text-[11px] text-neutral-muted block mb-0.5">Min:</span>
                    <input
                      type="number"
                      min={1}
                      value={editDurationMin}
                      onChange={(e) => setEditDurationMin(Number(e.target.value))}
                      className="w-full min-h-[40px] px-2.5 py-1.5 rounded-lg border border-slate-300 font-semibold text-base sm:text-sm"
                    />
                  </div>
                  <div>
                    <span className="text-[11px] text-neutral-muted block mb-0.5">Maks:</span>
                    <input
                      type="number"
                      min={editDurationMin}
                      value={editDurationMax}
                      onChange={(e) => setEditDurationMax(Number(e.target.value))}
                      className="w-full min-h-[40px] px-2.5 py-1.5 rounded-lg border border-slate-300 font-semibold text-base sm:text-sm"
                    />
                  </div>
                  <div>
                    <span className="text-[11px] text-neutral-muted block mb-0.5">Satuan:</span>
                    <select
                      value={editDurationUnit}
                      onChange={(e) => setEditDurationUnit(e.target.value as any)}
                      className="w-full min-h-[40px] px-2 py-1.5 rounded-lg border border-slate-300 font-semibold text-base sm:text-sm bg-white"
                    >
                      <option value="MINUTE">Menit</option>
                      <option value="HOUR">Jam</option>
                      <option value="DAY">Hari</option>
                    </select>
                  </div>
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
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center gap-1">
                  <ShieldCheck size={12} weight="fill" className="text-emerald-700" />
                  <span>Tersambung ke Database Garansi</span>
                </span>
              </div>

              <div className="flex items-center justify-between pt-1">
                <div>
                  <label className="font-bold text-neutral-dark block">Sediakan Garansi Servis</label>
                  <p className="text-[11px] text-neutral-muted">
                    Jaminan perbaikan ulang purna jual untuk konsumen
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditWarrantySupported(!editWarrantySupported)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg font-bold text-xs transition-colors flex items-center gap-1.5 cursor-pointer ${
                    editWarrantySupported
                      ? "bg-emerald-700 text-white"
                      : "bg-slate-100 text-neutral-slate border border-slate-200 hover:bg-slate-200"
                  }`}
                >
                  <span>{editWarrantySupported ? "Aktif" : "Nonaktif"}</span>
                </button>
              </div>

              {editWarrantySupported && (
                <div className="space-y-3 pt-2 border-t border-slate-100">
                  {activeProviderPresets.length > 0 ? (
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="block font-bold text-neutral-dark text-xs">
                          Pilih Opsi Garansi Aktif (dari Sidebar Garansi):
                        </label>
                        <Link
                          href="/provider/warranty"
                          target="_blank"
                          className="text-[11px] font-bold text-primary hover:underline flex items-center gap-1"
                        >
                          <span>Atur di Sidebar</span>
                          <ArrowSquareOut size={11} weight="bold" />
                        </Link>
                      </div>
                      <select
                        value={editSelectedServicePresetId || activeProviderPresets[0]?.id}
                        onChange={(e) => {
                          setEditSelectedServicePresetId(e.target.value);
                          const cur = activeProviderPresets.find((p: any) => p.id === e.target.value);
                          if (cur) setEditWarrantyDurationDays(cur.durationDays);
                        }}
                        className="w-full min-h-[44px] text-base sm:text-sm p-2.5 bg-white border border-slate-300 rounded-lg font-medium focus:ring-2 focus:ring-primary/15 focus:outline-none"
                      >
                        {activeProviderPresets.map((preset: any) => (
                          <option key={preset.id} value={preset.id}>
                            {preset.name} ({preset.durationDays} Hari Kalender)
                          </option>
                        ))}
                      </select>

                      {(() => {
                        const curPreset = activeProviderPresets.find(
                          (p: any) => p.id === (editSelectedServicePresetId || activeProviderPresets[0]?.id)
                        );
                        if (!curPreset) return null;
                        return (
                          <div className="p-3 rounded-xl bg-white border border-slate-200 text-[11px] space-y-2 shadow-servio-sm">
                            <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
                              <div>
                                <span className="font-bold text-primary text-xs block">
                                  {curPreset.name}
                                </span>
                                <span className="text-[11px] text-neutral-slate font-medium">
                                  Durasi: {curPreset.durationDays} Hari Kalender
                                </span>
                              </div>
                              <Link
                                href="/provider/warranty"
                                target="_blank"
                                className="text-[11px] font-bold text-primary hover:underline flex items-center gap-1"
                              >
                                <span>Kelola Pilihan Garansi</span>
                                <ArrowSquareOut size={11} weight="bold" />
                              </Link>
                            </div>
                            <div className="space-y-1">
                              <p className="text-neutral-dark">
                                <span className="font-bold">Cakupan Garansi:</span>{" "}
                                {curPreset.coverage ||
                                  "Jaminan perbaikan ulang purna jual untuk pengerjaan teknisi."}
                              </p>
                              <p className="text-neutral-slate">
                                <span className="font-bold text-neutral-dark">Pengecualian:</span>{" "}
                                {curPreset.exclusions || "Tidak ada pengecualian khusus."}
                              </p>
                              <p className="text-neutral-slate text-[11px]">
                                <span className="font-bold text-neutral-dark">
                                  Syarat &amp; Ketentuan:
                                </span>{" "}
                                Klaim dapat diajukan konsumen di pusat purnajual selama masa garansi aktif dengan mengunggah foto/video kendala pengerjaan teknisi.
                              </p>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <label className="block font-bold text-neutral-dark mb-1">
                        Pilih Durasi Jaminan Garansi
                      </label>
                      <select
                        value={editWarrantyDurationDays}
                        onChange={(e) => setEditWarrantyDurationDays(Number(e.target.value))}
                        className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-slate-300 bg-white font-semibold text-neutral-dark text-base sm:text-sm"
                      >
                        {activeDurations.map((d) => (
                          <option key={d.id} value={d.durationDays}>
                            Garansi {d.durationDays} Hari Kalender
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </form>
    </Modal>
  );
}
