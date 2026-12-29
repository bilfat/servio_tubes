"use client";

import React from "react";
import Link from "next/link";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { sanitizeServiceDisplayName } from "@/lib/servioApi";
import {
  Plus,
  MagnifyingGlass,
  Check,
  CheckCircle,
  Lock,
  WarningCircle,
  ArrowRight,
  Images,
  UploadSimple,
  Star,
  Trash,
  ShieldCheck,
  ArrowSquareOut,
} from "@phosphor-icons/react";

export interface MasterDefinitionOption {
  id: string;
  name: string;
  normalized_name: string;
  category_id: string;
  subcategory_id: string;
  description?: string;
  status: string;
  categoryName: string;
  subcategoryName: string;
  isOwned: boolean;
}

export interface ServiceAvailabilityState {
  status: "idle" | "checking" | "available" | "duplicate";
  normalizedName: string;
  conflict: {
    id: string;
    name: string;
    normalized_name: string;
    category_id: string;
    subcategory_id: string;
    status: string;
  } | null;
}

export interface PhotoPreviewItem {
  file: File;
  previewUrl: string;
  isPrimary: boolean;
}

export interface ProviderAddServiceModalProps {
  isAddModalOpen: boolean;
  setIsAddModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  serviceInputMode: "SELECT_MASTER" | "CREATE_MASTER";
  setServiceInputMode: React.Dispatch<React.SetStateAction<"SELECT_MASTER" | "CREATE_MASTER">>;
  selectedMasterDefId: string;
  masterSearchQuery: string;
  setMasterSearchQuery: React.Dispatch<React.SetStateAction<string>>;
  masterFilterCatId: string;
  setMasterFilterCatId: React.Dispatch<React.SetStateAction<string>>;
  selectedCatId: string;
  selectedSubId: string;
  setSelectedSubId: React.Dispatch<React.SetStateAction<string>>;
  serviceName: string;
  setServiceName: React.Dispatch<React.SetStateAction<string>>;
  serviceDesc: string;
  setServiceDesc: React.Dispatch<React.SetStateAction<string>>;
  availabilityState: ServiceAvailabilityState;
  priceMin: number;
  setPriceMin: React.Dispatch<React.SetStateAction<number>>;
  priceMax: number;
  setPriceMax: React.Dispatch<React.SetStateAction<number>>;
  surveyFeeType: "FREE" | "PAID";
  setSurveyFeeType: React.Dispatch<React.SetStateAction<"FREE" | "PAID">>;
  surveyFee: number;
  setSurveyFee: React.Dispatch<React.SetStateAction<number>>;
  durationMin: number;
  setDurationMin: React.Dispatch<React.SetStateAction<number>>;
  durationMax: number;
  setDurationMax: React.Dispatch<React.SetStateAction<number>>;
  durationUnit: "MINUTE" | "HOUR" | "DAY";
  setDurationUnit: React.Dispatch<React.SetStateAction<"MINUTE" | "HOUR" | "DAY">>;
  selectedServicePresetId: string;
  setSelectedServicePresetId: React.Dispatch<React.SetStateAction<string>>;
  warrantyDurationDays: number;
  setWarrantyDurationDays: React.Dispatch<React.SetStateAction<number>>;
  isWarrantySupported: boolean;
  setIsWarrantySupported: React.Dispatch<React.SetStateAction<boolean>>;
  selectedPhotos: File[];
  setSelectedPhotos: React.Dispatch<React.SetStateAction<File[]>>;
  photoPreviews: PhotoPreviewItem[];
  setPhotoPreviews: React.Dispatch<React.SetStateAction<PhotoPreviewItem[]>>;
  isSubmitting: boolean;
  isDragOver: boolean;
  setIsDragOver: React.Dispatch<React.SetStateAction<boolean>>;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  resolvedMasterDefinitions: MasterDefinitionOption[];
  filteredMasterDefinitions: MasterDefinitionOption[];
  selectedMasterDefinition: MasterDefinitionOption | null;
  activeCategories: { id: string; name: string; code?: string; status: string }[];
  availableSubcategories: { id: string; categoryId: string; categoryName?: string; name: string; status: string }[];
  activeProviderPresets: any[];
  handleCategoryChange: (catId: string) => void;
  handleSelectMasterDefinition: (def: {
    id: string;
    name: string;
    category_id: string;
    subcategory_id: string;
    description?: string;
  }) => void;
  handleSwitchToExistingMaster: (conflict: {
    id: string;
    name: string;
    category_id: string;
    subcategory_id: string;
    description?: string;
  }) => void;
  handlePhotoFiles: (files: FileList | File[]) => void;
  handleSetPrimaryPhoto: (idx: number) => void;
  handleRemovePhoto: (idx: number) => void;
  handleSaveNewService: (e: React.FormEvent, targetStatus: "DRAFT" | "ACTIVE") => void;
}

export function ProviderAddServiceModal({
  isAddModalOpen,
  setIsAddModalOpen,
  serviceInputMode,
  setServiceInputMode,
  selectedMasterDefId,
  masterSearchQuery,
  setMasterSearchQuery,
  masterFilterCatId,
  setMasterFilterCatId,
  selectedCatId,
  selectedSubId,
  setSelectedSubId,
  serviceName,
  setServiceName,
  serviceDesc,
  setServiceDesc,
  availabilityState,
  priceMin,
  setPriceMin,
  priceMax,
  setPriceMax,
  surveyFeeType,
  setSurveyFeeType,
  surveyFee,
  setSurveyFee,
  durationMin,
  setDurationMin,
  durationMax,
  setDurationMax,
  durationUnit,
  setDurationUnit,
  selectedServicePresetId,
  setSelectedServicePresetId,
  warrantyDurationDays,
  setWarrantyDurationDays,
  isWarrantySupported,
  setIsWarrantySupported,
  selectedPhotos,
  setSelectedPhotos,
  photoPreviews,
  setPhotoPreviews,
  isSubmitting,
  isDragOver,
  setIsDragOver,
  fileInputRef,
  resolvedMasterDefinitions,
  filteredMasterDefinitions,
  selectedMasterDefinition,
  activeCategories,
  availableSubcategories,
  activeProviderPresets,
  handleCategoryChange,
  handleSelectMasterDefinition,
  handleSwitchToExistingMaster,
  handlePhotoFiles,
  handleSetPrimaryPhoto,
  handleRemovePhoto,
  handleSaveNewService,
}: ProviderAddServiceModalProps) {
  if (!isAddModalOpen) return null;

  return (
    <Modal
      isOpen={isAddModalOpen}
      onClose={() => {
        if (!isSubmitting) {
          photoPreviews.forEach((p) => URL.revokeObjectURL(p.previewUrl));
          setSelectedPhotos([]);
          setPhotoPreviews([]);
          setIsAddModalOpen(false);
        }
      }}
      title="Tambah Penawaran Katalog Layanan Baru"
      description="Lengkapi klasifikasi jasa, unggah portofolio foto, atur estimasi tarif & wilayah operasional"
      maxWidth="4xl"
      footer={
        <div className="w-full flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[11px] text-neutral-slate">
            <span className="w-2 h-2 rounded-full bg-emerald-600 shrink-0" />
            <span className="font-medium">
              {selectedPhotos.length > 0
                ? `${selectedPhotos.length} foto siap disimpan ke database (service_offering_media)`
                : "Form siap disimpan ke database"}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <Button
              variant="secondary"
              size="sm"
              type="button"
              disabled={isSubmitting}
              onClick={() => {
                photoPreviews.forEach((p) => URL.revokeObjectURL(p.previewUrl));
                setSelectedPhotos([]);
                setPhotoPreviews([]);
                setIsAddModalOpen(false);
              }}
            >
              Batal
            </Button>
            <Button
              variant="secondary"
              size="sm"
              type="button"
              disabled={isSubmitting}
              onClick={(e) => handleSaveNewService(e, "DRAFT")}
            >
              {isSubmitting ? "Menyimpan..." : "Simpan Draf"}
            </Button>
            <Button
              variant="primary"
              size="sm"
              type="button"
              disabled={isSubmitting}
              onClick={(e) => handleSaveNewService(e, "ACTIVE")}
            >
              {isSubmitting ? "Menyimpan..." : "Aktifkan"}
            </Button>
          </div>
        </div>
      }
    >
      <form onSubmit={(e) => handleSaveNewService(e, "ACTIVE")} className="text-xs font-body">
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

              <div className="p-1 rounded-lg bg-slate-100 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => setServiceInputMode("SELECT_MASTER")}
                  className={`min-h-[38px] px-3 py-1.5 rounded-md text-xs font-bold transition-colors flex items-center justify-center gap-1.5 ${
                    serviceInputMode === "SELECT_MASTER"
                      ? "bg-white text-primary shadow-servio-sm border border-slate-200"
                      : "text-neutral-slate hover:text-neutral-dark"
                  }`}
                >
                  <MagnifyingGlass size={13} weight="bold" />
                  <span>Pilih Master ({resolvedMasterDefinitions.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setServiceInputMode("CREATE_MASTER");
                    if (!selectedMasterDefId) return;
                    setServiceName("");
                  }}
                  className={`min-h-[38px] px-3 py-1.5 rounded-md text-xs font-bold transition-colors flex items-center justify-center gap-1.5 ${
                    serviceInputMode === "CREATE_MASTER"
                      ? "bg-white text-primary shadow-servio-sm border border-slate-200"
                      : "text-neutral-slate hover:text-neutral-dark"
                  }`}
                >
                  <Plus size={13} weight="bold" />
                  <span>Buat Layanan Baru</span>
                </button>
              </div>

              {serviceInputMode === "SELECT_MASTER" ? (
                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1">
                      <MagnifyingGlass
                        size={14}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-muted"
                      />
                      <input
                        type="text"
                        value={masterSearchQuery}
                        onChange={(e) => setMasterSearchQuery(e.target.value)}
                        placeholder="Cari nama layanan di daftar master..."
                        className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-lg border border-slate-300 bg-white text-base sm:text-sm font-medium text-neutral-dark focus:outline-none focus:ring-2 focus:ring-primary/15 focus:border-primary"
                      />
                    </div>
                    <select
                      value={masterFilterCatId}
                      onChange={(e) => setMasterFilterCatId(e.target.value)}
                      className="sm:w-44 min-h-[44px] px-3 py-2 rounded-lg border border-slate-300 bg-white text-base sm:text-sm font-medium text-neutral-dark focus:outline-none focus:ring-2 focus:ring-primary/15 focus:border-primary"
                    >
                      <option value="ALL">Semua Kategori</option>
                      {activeCategories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="max-h-52 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100 bg-slate-50/40">
                    {filteredMasterDefinitions.length === 0 ? (
                      <div className="p-4 text-center space-y-2">
                        <p className="text-neutral-slate font-medium">
                          Nama layanan {masterSearchQuery ? `"${masterSearchQuery}"` : ""} belum ditemukan pada daftar master.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            const suggestedName = sanitizeServiceDisplayName(masterSearchQuery);
                            setServiceInputMode("CREATE_MASTER");
                            if (suggestedName) setServiceName(suggestedName);
                          }}
                          className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-white font-bold text-xs hover:bg-primary-dark transition-colors"
                        >
                          <Plus size={12} weight="bold" />
                          <span>
                            Buat {masterSearchQuery.trim() ? `"${masterSearchQuery.trim()}"` : "Layanan Baru"} ke Master
                          </span>
                        </button>
                      </div>
                    ) : (
                      filteredMasterDefinitions.map((def) => {
                        const isSelected = selectedMasterDefId === def.id;
                        return (
                          <button
                            key={def.id}
                            type="button"
                            disabled={def.isOwned}
                            onClick={() => handleSelectMasterDefinition(def)}
                            className={`w-full px-3 py-2.5 text-left flex items-center justify-between gap-2 transition-colors ${
                              def.isOwned
                                ? "bg-slate-100 text-neutral-muted cursor-not-allowed"
                                : isSelected
                                ? "bg-sky-light text-primary"
                                : "bg-white hover:bg-slate-50 text-neutral-dark"
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="font-bold text-xs truncate">{def.name}</div>
                              <div className="text-[11px] text-neutral-slate font-medium truncate">
                                {def.categoryName} / {def.subcategoryName}
                              </div>
                            </div>
                            {def.isOwned ? (
                              <span className="shrink-0 px-2 py-0.5 rounded-full bg-slate-200 text-neutral-slate text-[11px] font-bold">
                                Sudah Ditawarkan
                              </span>
                            ) : isSelected ? (
                              <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary text-white text-[11px] font-bold">
                                <Check size={11} weight="bold" />
                                Dipilih
                              </span>
                            ) : (
                              <span className="shrink-0 text-[11px] font-bold text-primary">
                                Pilih
                              </span>
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>

                  {selectedMasterDefinition && (
                    <div className="p-3 rounded-xl bg-sky-light border border-sky space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-primary">
                          Master Terpilih: {selectedMasterDefinition.name}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-neutral-slate">
                          <Lock size={11} weight="bold" />
                          Taksonomi Resmi
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                        <div className="px-2.5 py-1.5 rounded-lg bg-white border border-sky">
                          <span className="block text-[11px] font-bold text-neutral-muted uppercase">
                            Kategori
                          </span>
                          <span className="font-bold text-neutral-dark">
                            {selectedMasterDefinition.categoryName}
                          </span>
                        </div>
                        <div className="px-2.5 py-1.5 rounded-lg bg-white border border-sky">
                          <span className="block text-[11px] font-bold text-neutral-muted uppercase">
                            Subkategori
                          </span>
                          <span className="font-bold text-neutral-dark">
                            {selectedMasterDefinition.subcategoryName}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="p-2.5 rounded-xl bg-sky-light border border-sky text-[11px] text-neutral-dark font-medium leading-relaxed">
                    Nama layanan baru akan langsung aktif di Master Layanan global dan otomatis terhubung ke kategori pilihan Anda. Huruf besar/kecil dan spasi ganda dianggap sama.
                  </div>

                  <div className="space-y-1.5">
                    <label className="block font-bold text-neutral-dark">
                      Kategori Layanan <span className="text-rose-600">*</span>
                    </label>
                    <select
                      value={selectedCatId}
                      onChange={(e) => handleCategoryChange(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-300 font-medium text-base sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary/15 focus:border-primary"
                    >
                      {activeCategories.length === 0 ? (
                        <option value="" disabled>
                          Memuat kategori...
                        </option>
                      ) : (
                        activeCategories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))
                      )}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex flex-wrap justify-between items-center gap-1.5">
                      <label className="font-bold text-neutral-dark">
                        Subkategori Layanan <span className="text-rose-600">*</span>
                      </label>
                      <Link
                        href="/provider/taxonomy-request"
                        target="_blank"
                        className="text-[11px] font-bold text-primary hover:underline"
                      >
                        Ajukan Subkategori Baru
                      </Link>
                    </div>
                    <select
                      value={selectedSubId}
                      onChange={(e) => setSelectedSubId(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-300 font-medium text-base sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary/15 focus:border-primary"
                      disabled={availableSubcategories.length === 0}
                    >
                      {availableSubcategories.length === 0 ? (
                        <option value="" disabled>
                          Belum ada subkategori untuk kategori ini
                        </option>
                      ) : (
                        availableSubcategories.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))
                      )}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block font-bold text-neutral-dark">
                      Nama Layanan Baru <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Contoh: Tambal Ban Tubeless Mobil"
                      value={serviceName}
                      onChange={(e) => setServiceName(e.target.value)}
                      className={`w-full min-h-[44px] px-3.5 py-2 rounded-lg border font-medium text-base sm:text-sm bg-white focus:outline-none focus:ring-2 ${
                        availabilityState.status === "duplicate"
                          ? "border-rose-300 focus:ring-rose-500/20 focus:border-rose-500"
                          : availabilityState.status === "available"
                          ? "border-emerald-300 focus:ring-emerald-500/20 focus:border-emerald-500"
                          : "border-slate-300 focus:ring-primary/15 focus:border-primary"
                      }`}
                    />

                    {availabilityState.status === "checking" && (
                      <p className="text-[11px] font-medium text-neutral-slate">
                        Memeriksa ketersediaan nama pada Master Layanan global...
                      </p>
                    )}

                    {availabilityState.status === "available" && (
                      <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-2 text-emerald-800 text-[11px] font-semibold">
                        <CheckCircle size={15} weight="bold" className="shrink-0 text-emerald-700" />
                        <span>
                          Nama tersedia dan belum digunakan pada kategori atau subkategori mana pun.
                        </span>
                      </div>
                    )}

                    {availabilityState.status === "duplicate" && availabilityState.conflict && (
                      <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 space-y-2 text-rose-900">
                        <div className="flex items-start gap-2">
                          <WarningCircle size={16} weight="bold" className="shrink-0 text-rose-600 mt-0.5" />
                          <div className="text-[11px] leading-relaxed">
                            <span className="font-bold block">
                              Nama &quot;{availabilityState.conflict.name}&quot; sudah ada di Master Layanan
                            </span>
                            <span className="text-rose-800">
                              Sistem mencegah duplikasi nama lintas kategori maupun perbedaan huruf besar/kecil.
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleSwitchToExistingMaster(availabilityState.conflict!)}
                          className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-rose-300 text-rose-800 font-bold text-[11px] hover:bg-rose-100 transition-colors"
                        >
                          <ArrowRight size={12} weight="bold" />
                          <span>Gunakan Layanan Master &quot;{availabilityState.conflict.name}&quot;</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block font-bold text-neutral-dark">Deskripsi Layanan</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Jelaskan ruang lingkup pengerjaan, prosedur teknis, dan keunggulan servis..."
                  value={serviceDesc}
                  onChange={(e) => setServiceDesc(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 font-medium text-base sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary/15 focus:border-primary"
                />
              </div>
            </div>

            <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-servio-sm space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Images size={16} weight="bold" className="text-primary" />
                  <h4 className="font-bold text-neutral-dark text-xs uppercase tracking-wider">
                    Foto Portofolio Layanan
                  </h4>
                </div>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                  Wajib untuk Simpan &amp; Aktifkan
                </span>
              </div>

              <p className="text-[11px] text-neutral-slate leading-normal">
                Unggah foto portofolio pengerjaan layanan Anda (bisa lebih dari 1 foto). Foto pertama otomatis dijadikan foto utama penawaran. Foto akan disimpan ke tabel database{" "}
                <code className="font-mono text-[11px] bg-slate-100 px-1 py-0.5 rounded">
                  service_offering_media
                </code>
                .
              </p>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragOver(true);
                }}
                onDragLeave={() => setIsDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragOver(false);
                  if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                    handlePhotoFiles(e.dataTransfer.files);
                  }
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`p-4 rounded-xl border-2 border-dashed transition-colors cursor-pointer flex flex-col items-center justify-center text-center gap-2 ${
                  isDragOver
                    ? "border-primary bg-sky-light ring-2 ring-primary/20"
                    : "border-slate-300 bg-slate-50/70 hover:bg-slate-50 hover:border-slate-400"
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    if (e.target.files && e.target.files.length > 0) {
                      handlePhotoFiles(e.target.files);
                      e.target.value = "";
                    }
                  }}
                  className="hidden"
                />
                <div className="w-10 h-10 rounded-lg bg-white border border-slate-200 shadow-servio-sm flex items-center justify-center text-primary">
                  <UploadSimple size={20} weight="bold" />
                </div>
                <div>
                  <p className="font-bold text-neutral-dark text-xs">
                    Klik untuk memilih atau seret foto ke sini
                  </p>
                  <p className="text-[11px] text-neutral-muted mt-0.5">
                    Mendukung multiple upload / JPG, PNG, WEBP / Maks. 5 MB per foto
                  </p>
                </div>
              </div>

              {photoPreviews.length > 0 && (
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-neutral-dark">
                      {photoPreviews.length} Foto Dipilih:
                    </span>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="text-[11px] font-bold text-primary hover:underline flex items-center gap-1"
                    >
                      <Plus size={12} weight="bold" />
                      <span>Tambah Foto Lagi</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-48 overflow-y-auto p-1 bg-slate-50 rounded-xl border border-slate-200">
                    {photoPreviews.map((p, idx) => (
                      <div
                        key={idx}
                        className={`relative group rounded-lg overflow-hidden border transition-colors bg-white shadow-servio-sm ${
                          p.isPrimary
                            ? "ring-2 ring-emerald-500 border-emerald-500"
                            : "border-slate-200 hover:border-slate-300"
                        }`}
                      >
                        <img
                          src={p.previewUrl}
                          alt={`Foto ${idx + 1}`}
                          className="w-full h-20 object-cover"
                        />

                        <div className="absolute top-1 left-1 z-10">
                          {p.isPrimary ? (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-0.5">
                              <Star size={9} weight="fill" />
                              <span>Utama</span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSetPrimaryPhoto(idx);
                              }}
                              className="px-1.5 py-0.5 rounded bg-black/65 hover:bg-emerald-700 text-white text-[11px] font-bold opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                              title="Jadikan Foto Utama"
                            >
                              Set Utama
                            </button>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemovePhoto(idx);
                          }}
                          className="absolute top-1 right-1 z-10 w-6 h-6 rounded-full bg-black/65 hover:bg-rose-600 text-white flex items-center justify-center transition-colors opacity-0 group-hover:opacity-100 cursor-pointer"
                          title="Hapus foto ini"
                        >
                          <Trash size={11} weight="bold" />
                        </button>

                        <div className="p-1.5 bg-white border-t border-slate-100 text-[11px]">
                          <p className="font-semibold text-neutral-dark truncate" title={p.file.name}>
                            {p.file.name}
                          </p>
                          <p className="text-neutral-muted">
                            {(p.file.size / 1024).toFixed(0)} KB
                          </p>
                        </div>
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
                    Konfigurasi Penawaran &amp; Biaya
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
                      value={priceMin}
                      onChange={(e) => setPriceMin(Number(e.target.value))}
                      className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-lg border border-slate-300 font-semibold text-neutral-dark bg-white text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-primary/15 focus:border-primary"
                    />
                  </div>
                  <p className="text-[11px] text-neutral-muted mt-1 font-medium tabular-nums">
                    Estimasi: Rp {Number(priceMin || 0).toLocaleString("id-ID")}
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
                      min={priceMin}
                      value={priceMax}
                      onChange={(e) => setPriceMax(Number(e.target.value))}
                      className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-lg border border-slate-300 font-semibold text-neutral-dark bg-white text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-primary/15 focus:border-primary"
                    />
                  </div>
                  <p className="text-[11px] text-neutral-muted mt-1 font-medium tabular-nums">
                    Estimasi: Rp {Number(priceMax || 0).toLocaleString("id-ID")}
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
                      surveyFeeType === "FREE"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-sky-light text-primary border-sky"
                    }`}
                  >
                    {surveyFeeType === "FREE" ? "Gratis Survei" : "Berbayar"}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSurveyFeeType("FREE");
                      setSurveyFee(0);
                    }}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer flex items-start gap-2.5 ${
                      surveyFeeType === "FREE"
                        ? "border-emerald-600 bg-emerald-50/70 ring-2 ring-emerald-500/20 shadow-servio-sm"
                        : "border-slate-200 hover:border-slate-300 bg-white"
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-full border flex items-center justify-center mt-0.5 shrink-0 transition-colors ${
                        surveyFeeType === "FREE"
                          ? "border-emerald-700 bg-emerald-700 text-white"
                          : "border-slate-300 bg-white"
                      }`}
                    >
                      {surveyFeeType === "FREE" && <Check size={10} weight="bold" />}
                    </div>
                    <div>
                      <p
                        className={`font-bold text-xs ${
                          surveyFeeType === "FREE" ? "text-emerald-900" : "text-neutral-dark"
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
                      setSurveyFeeType("PAID");
                      if (surveyFee <= 0) setSurveyFee(50000);
                    }}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer flex items-start gap-2.5 ${
                      surveyFeeType === "PAID"
                        ? "border-primary bg-sky-light ring-2 ring-primary/20 shadow-servio-sm"
                        : "border-slate-200 hover:border-slate-300 bg-white"
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-full border flex items-center justify-center mt-0.5 shrink-0 transition-colors ${
                        surveyFeeType === "PAID"
                          ? "border-primary bg-primary text-white"
                          : "border-slate-300 bg-white"
                      }`}
                    >
                      {surveyFeeType === "PAID" && <Check size={10} weight="bold" />}
                    </div>
                    <div>
                      <p
                        className={`font-bold text-xs ${
                          surveyFeeType === "PAID" ? "text-primary" : "text-neutral-dark"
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

                {surveyFeeType === "PAID" ? (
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
                        required={surveyFeeType === "PAID"}
                        placeholder="Contoh: 50000"
                        value={surveyFee || ""}
                        onChange={(e) => setSurveyFee(Math.max(0, Number(e.target.value)))}
                        className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-lg border border-slate-300 font-semibold text-neutral-dark bg-white text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-primary/15 focus:border-primary"
                      />
                    </div>
                    <p className="text-[11px] text-neutral-muted font-medium tabular-nums">
                      Tarif survei ditetapkan: Rp {Number(surveyFee || 0).toLocaleString("id-ID")}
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

                <div className="pt-2 border-t border-slate-100">
                  <label className="block font-bold text-neutral-dark mb-1">
                    Estimasi Durasi Kerja / Waktu Layanan
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                      <span className="text-[11px] text-neutral-muted block mb-0.5">Min:</span>
                      <input
                        type="number"
                        min={1}
                        value={durationMin}
                        onChange={(e) => setDurationMin(Number(e.target.value))}
                        className="w-full min-h-[40px] px-2.5 py-1.5 rounded-lg border border-slate-300 font-semibold text-base sm:text-sm"
                      />
                    </div>
                    <div>
                      <span className="text-[11px] text-neutral-muted block mb-0.5">Maks:</span>
                      <input
                        type="number"
                        min={durationMin}
                        value={durationMax}
                        onChange={(e) => setDurationMax(Number(e.target.value))}
                        className="w-full min-h-[40px] px-2.5 py-1.5 rounded-lg border border-slate-300 font-semibold text-base sm:text-sm"
                      />
                    </div>
                    <div>
                      <span className="text-[11px] text-neutral-muted block mb-0.5">Satuan:</span>
                      <select
                        value={durationUnit}
                        onChange={(e) => setDurationUnit(e.target.value as any)}
                        className="w-full min-h-[40px] px-2 py-1.5 rounded-lg border border-slate-300 font-semibold text-base sm:text-sm bg-white"
                      >
                        <option value="MINUTE">Menit</option>
                        <option value="HOUR">Jam</option>
                        <option value="DAY">Hari</option>
                      </select>
                    </div>
                  </div>
                  <p className="text-[11px] text-neutral-muted font-medium mt-1">
                    Estimasi pengerjaan: {durationMin} - {durationMax}{" "}
                    {durationUnit === "MINUTE" ? "Menit" : durationUnit === "HOUR" ? "Jam" : "Hari"}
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
                  onClick={() => setIsWarrantySupported(!isWarrantySupported)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg font-bold text-xs transition-colors flex items-center gap-1.5 cursor-pointer ${
                    isWarrantySupported
                      ? "bg-emerald-700 text-white"
                      : "bg-slate-100 text-neutral-slate border border-slate-200 hover:bg-slate-200"
                  }`}
                >
                  {isWarrantySupported ? (
                    <>
                      <Check size={13} weight="bold" />
                      <span>Garansi Aktif</span>
                    </>
                  ) : (
                    <span>Tanpa Garansi</span>
                  )}
                </button>
              </div>

              {isWarrantySupported && (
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
                        value={selectedServicePresetId || activeProviderPresets[0]?.id}
                        onChange={(e) => {
                          setSelectedServicePresetId(e.target.value);
                          const cur = activeProviderPresets.find((p: any) => p.id === e.target.value);
                          if (cur) setWarrantyDurationDays(cur.durationDays);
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
                          (p: any) => p.id === (selectedServicePresetId || activeProviderPresets[0]?.id)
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
                      <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs flex flex-wrap items-center justify-between gap-2">
                        <span className="text-amber-800 font-medium">
                          Belum ada opsi garansi yang dibuat di sidebar Garansi.
                        </span>
                        <Link
                          href="/provider/warranty"
                          target="_blank"
                          className="min-h-[34px] px-3 py-1 bg-primary text-white rounded-lg font-bold text-[11px] hover:bg-primary-dark shrink-0 inline-flex items-center gap-1"
                        >
                          <span>Atur Garansi</span>
                          <ArrowSquareOut size={12} weight="bold" />
                        </Link>
                      </div>
                      <label className="block font-bold text-neutral-dark">
                        Durasi Garansi Standar
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {[7, 14, 30, 60, 90].map((days) => (
                          <button
                            key={days}
                            type="button"
                            onClick={() => setWarrantyDurationDays(days)}
                            className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                              warrantyDurationDays === days
                                ? "bg-primary text-white"
                                : "bg-slate-100 text-neutral-slate hover:bg-slate-200"
                            }`}
                          >
                            {days} Hari
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-2 pt-1">
                        <span className="text-[11px] text-neutral-slate font-medium">
                          Durasi kustom:
                        </span>
                        <input
                          type="number"
                          min={1}
                          max={365}
                          value={warrantyDurationDays}
                          onChange={(e) => setWarrantyDurationDays(Number(e.target.value))}
                          className="w-20 min-h-[38px] px-2.5 py-1 rounded-lg border border-slate-300 text-base sm:text-sm font-bold text-neutral-dark bg-white focus:outline-none focus:ring-2 focus:ring-primary/15 focus:border-primary"
                        />
                        <span className="text-xs text-neutral-slate font-bold">Hari</span>
                      </div>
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
