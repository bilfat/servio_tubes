"use client";

import React from "react";
import type { DocumentRequirement } from "@/lib/servioApi";
import type { AddressData } from "@/components/identity/AddressCascadingForm";
import {
  ArrowRight,
  CheckCircle,
  SpinnerGap,
  Clock,
  Paperclip,
} from "@phosphor-icons/react";
import {
  BusinessType,
  INPUT_FIELD_CLASS,
  PRIMARY_BUTTON_CLASS,
  SECONDARY_BUTTON_CLASS,
} from "./RegisterTypes";

interface Step4Props {
  businessType: BusinessType;
  brandName: string;
  bizSpecialized: Record<string, string>;
  setBizSpecialized: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  loading: boolean;
  onBack: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function BusinessStep4Specialized({
  businessType,
  brandName,
  bizSpecialized,
  setBizSpecialized,
  loading,
  onBack,
  onSubmit,
}: Step4Props) {
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="text-xs font-semibold text-neutral-slate">
        Data Operasional Khusus (
        {businessType === "SERVICE_PROVIDER"
          ? "Layanan Jasa"
          : businessType === "MERCHANT"
          ? "Data Toko & Stok"
          : "Pasokan & Pergudangan"}
        )
      </div>

      {businessType === "SERVICE_PROVIDER" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-neutral-dark">Kategori Jasa Utama</label>
              <select
                value={bizSpecialized.serviceCategory || "HVAC_REFRIGERATION"}
                onChange={(e) => setBizSpecialized({ ...bizSpecialized, serviceCategory: e.target.value })}
                className={INPUT_FIELD_CLASS}
              >
                <option value="HVAC_REFRIGERATION">Pendingin & Tata Udara (AC / Chiller / Cold Storage)</option>
                <option value="ELECTRICAL">Kelistrikan & Pompa Industri</option>
                <option value="PLUMBING">Sistem Perpipaan & Sanitasi</option>
                <option value="APPLIANCE">Elektronik & Alat Berat Ringan</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-neutral-dark">Metode Servis</label>
              <select
                value={bizSpecialized.serviceMethod || "BOTH"}
                onChange={(e) => setBizSpecialized({ ...bizSpecialized, serviceMethod: e.target.value })}
                className={INPUT_FIELD_CLASS}
              >
                <option value="ON_SITE">Kunjungan Lokasi (On-Site Servis)</option>
                <option value="WORKSHOP">Servis di Workshop Bengkel</option>
                <option value="BOTH">Kombinasi (On-Site & Workshop)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-neutral-dark">Cakupan Wilayah / Area Layanan</label>
              <input
                type="text"
                value={bizSpecialized.serviceArea || "Jabodetabek"}
                onChange={(e) => setBizSpecialized({ ...bizSpecialized, serviceArea: e.target.value })}
                placeholder="Contoh: Jakarta Barat, Tangerang Kota"
                className={INPUT_FIELD_CLASS}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-neutral-dark">Estimasi Jumlah Teknisi</label>
              <input
                type="number"
                min={1}
                value={bizSpecialized.technicianCount || "5"}
                onChange={(e) => setBizSpecialized({ ...bizSpecialized, technicianCount: e.target.value })}
                placeholder="Jumlah teknisi aktif"
                className={INPUT_FIELD_CLASS}
              />
            </div>
          </div>
        </div>
      )}

      {businessType === "MERCHANT" && (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-neutral-dark">Nama Toko Sparepart</label>
            <input
              type="text"
              value={bizSpecialized.storeName || brandName}
              onChange={(e) => setBizSpecialized({ ...bizSpecialized, storeName: e.target.value })}
              placeholder="Nama gerai / toko suku cadang"
              className={INPUT_FIELD_CLASS}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-neutral-dark">Kategori Produk yang Dijual</label>
              <input
                type="text"
                value={bizSpecialized.productCategory || "Kompresor, Pipa Tembaga, Freon"}
                onChange={(e) => setBizSpecialized({ ...bizSpecialized, productCategory: e.target.value })}
                placeholder="Suku cadang pendingin, PCB, freon, dll"
                className={INPUT_FIELD_CLASS}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-neutral-dark">Metode Pemenuhan (Fulfillment)</label>
              <select
                value={bizSpecialized.fulfillmentMethod || "DELIVERY_AND_PICKUP"}
                onChange={(e) => setBizSpecialized({ ...bizSpecialized, fulfillmentMethod: e.target.value })}
                className={INPUT_FIELD_CLASS}
              >
                <option value="DELIVERY_AND_PICKUP">Pengiriman Kurir & Ambil di Toko</option>
                <option value="DELIVERY_ONLY">Hanya Pengiriman Kurir</option>
                <option value="PICKUP_ONLY">Hanya Ambil di Toko</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {businessType === "SUPPLIER" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-neutral-dark">Jenis Pasokan / Supply</label>
              <select
                value={bizSpecialized.supplyType || "MANUFACTURER"}
                onChange={(e) => setBizSpecialized({ ...bizSpecialized, supplyType: e.target.value })}
                className={INPUT_FIELD_CLASS}
              >
                <option value="MANUFACTURER">Pabrikan / Manufaktur Langsung</option>
                <option value="AUTHORIZED_DISTRIBUTOR">Distributor Tunggal / Resmi</option>
                <option value="IMPORTER">Importir & Wholesaler</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-neutral-dark">Wilayah Pasokan Utama</label>
              <input
                type="text"
                value={bizSpecialized.supplyRegion || "Nasional (Seluruh Indonesia)"}
                onChange={(e) => setBizSpecialized({ ...bizSpecialized, supplyRegion: e.target.value })}
                className={INPUT_FIELD_CLASS}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-neutral-dark">Lead Time Pengiriman Rata-rata</label>
              <input
                type="text"
                value={bizSpecialized.leadTime || "1-3 Hari Kerja"}
                onChange={(e) => setBizSpecialized({ ...bizSpecialized, leadTime: e.target.value })}
                className={INPUT_FIELD_CLASS}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-neutral-dark">Ketentuan Minimum Order (MOQ)</label>
              <input
                type="text"
                value={bizSpecialized.minOrder || "1 Dus / 10 Unit"}
                onChange={(e) => setBizSpecialized({ ...bizSpecialized, minOrder: e.target.value })}
                className={INPUT_FIELD_CLASS}
              />
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-3 pt-2">
        <button type="button" onClick={onBack} className={SECONDARY_BUTTON_CLASS}>
          Kembali
        </button>
        <button type="submit" disabled={loading} className={`flex-1 ${PRIMARY_BUTTON_CLASS}`}>
          {loading ? (
            <>
              <SpinnerGap size={18} className="animate-spin" />
              <span>Menyimpan Draf...</span>
            </>
          ) : (
            <>
              <span>Lanjut ke Upload Dokumen</span>
              <ArrowRight size={16} />
            </>
          )}
        </button>
      </div>
    </form>
  );
}

interface Step5Props {
  bizRegNumber: string | null;
  loadingDocs: boolean;
  docReqs: DocumentRequirement[];
  uploadedFiles: Record<string, { file: File; uploaded: boolean; error?: string }>;
  onFileSelect: (docType: string, file: File, maxMb?: number) => void;
  onUploadSingleDoc: (docType: string) => void;
  loading: boolean;
  onBack: () => void;
  onNext: () => void;
}

export function BusinessStep5Documents({
  bizRegNumber,
  loadingDocs,
  docReqs,
  uploadedFiles,
  onFileSelect,
  onUploadSingleDoc,
  loading,
  onBack,
  onNext,
}: Step5Props) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-semibold text-neutral-slate">
            Dokumen Legalitas & Verifikasi
          </div>
          <p className="text-[11px] text-neutral-muted mt-0.5">
            Daftar dokumen dimuat secara dinamis dari database sesuai konfigurasi mitra.
          </p>
        </div>
        {bizRegNumber && (
          <span className="text-xs font-mono font-bold px-2.5 py-1 bg-slate-100 rounded-lg text-primary">
            {bizRegNumber}
          </span>
        )}
      </div>

      {loadingDocs ? (
        <div className="py-8 text-center text-xs text-neutral-slate flex items-center justify-center gap-2">
          <SpinnerGap size={20} className="animate-spin text-primary" />
          <span>Memuat persyaratan dokumen...</span>
        </div>
      ) : (
        <div className="space-y-3">
          {docReqs.map((req) => {
            const item = uploadedFiles[req.documentType];
            return (
              <div
                key={req.id}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-white transition-colors space-y-2.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-neutral-dark">{req.label}</span>
                      {req.required ? (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                          Wajib
                        </span>
                      ) : (
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-neutral-slate">
                          Kondisional / Opsional
                        </span>
                      )}
                      {req.maxFileSizeMB && (
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-sky-light text-primary border border-sky">
                          Maks {req.maxFileSizeMB} MB
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-neutral-muted mt-0.5">{req.description}</p>
                  </div>

                  {item?.uploaded && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200">
                      <CheckCircle size={14} weight="fill" /> Terunggah
                    </span>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-1">
                  <label className="flex-1 min-h-[44px] flex items-center justify-between px-3 py-2 rounded-lg border border-slate-200 bg-white hover:border-primary cursor-pointer text-xs text-neutral-dark">
                    <span className="truncate flex items-center gap-1.5">
                      <Paperclip size={14} className="text-neutral-slate shrink-0" />
                      <span className="truncate">{item?.file ? item.file.name : "Pilih berkas..."}</span>
                    </span>
                    <span className="text-[11px] font-semibold text-primary ml-2 shrink-0">Browse</span>
                    <input
                      type="file"
                      accept={(req.allowedExtensions || ["jpg", "jpeg", "png", "pdf"])
                        .map((ext) => `.${ext}`)
                        .join(",")}
                      onChange={(e) => {
                        if (e.target.files?.[0]) {
                          onFileSelect(req.documentType, e.target.files[0], req.maxFileSizeMB || 5);
                        }
                      }}
                      className="hidden"
                    />
                  </label>

                  {item?.file && !item.uploaded && (
                    <button
                      type="button"
                      onClick={() => onUploadSingleDoc(req.documentType)}
                      className="min-h-[44px] py-2 px-4 rounded-lg bg-primary text-white text-xs font-semibold hover:bg-primary-dark shrink-0"
                    >
                      Upload
                    </button>
                  )}
                </div>

                {item?.error && (
                  <p className="text-[11px] text-rose-700 font-medium pl-1">{item.error}</p>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-3 pt-2">
        <button type="button" onClick={onBack} className={SECONDARY_BUTTON_CLASS}>
          Kembali
        </button>
        <button
          type="button"
          onClick={onNext}
          disabled={loading}
          className={`flex-1 ${PRIMARY_BUTTON_CLASS}`}
        >
          {loading ? (
            <>
              <SpinnerGap size={18} className="animate-spin" />
              <span>Mengunggah Dokumen...</span>
            </>
          ) : (
            <>
              <span>Lanjut ke Review Data</span>
              <ArrowRight size={16} />
            </>
          )}
        </button>
      </div>
    </div>
  );
}

interface Step6Props {
  bizAccount: { fullName: string; email: string; phone: string };
  bizPic: { fullName: string; nik: string; position: string; phone: string };
  bizLegal: {
    legalName: string;
    brandName: string;
    businessType: string;
    nib: string;
    npwp: string;
    address: string;
  };
  bizAddress: AddressData;
  uploadedFiles: Record<string, { file: File; uploaded: boolean; error?: string }>;
  loading: boolean;
  onBack: () => void;
  onSubmit: () => void;
}

export function BusinessStep6Review({
  bizAccount,
  bizPic,
  bizLegal,
  bizAddress,
  uploadedFiles,
  loading,
  onBack,
  onSubmit,
}: Step6Props) {
  return (
    <div className="space-y-5">
      <div className="text-xs font-semibold text-neutral-slate">
        Tinjau Kembali Seluruh Data Sebelum Dikirim
      </div>

      <div className="space-y-3 text-xs">
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
          <span className="font-bold text-neutral-dark block">Akun Pemohon</span>
          <p className="text-neutral-slate">Nama: {bizAccount.fullName}</p>
          <p className="text-neutral-slate">
            Email: {bizAccount.email} | Telepon: {bizAccount.phone}
          </p>
        </div>

        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
          <span className="font-bold text-neutral-dark block">Penanggung Jawab (PIC)</span>
          <p className="text-neutral-slate">
            Nama: {bizPic.fullName} ({bizPic.position})
          </p>
          <p className="text-neutral-slate">
            NIK: {bizPic.nik} | HP: {bizPic.phone}
          </p>
        </div>

        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
          <span className="font-bold text-neutral-dark block">Informasi Usaha</span>
          <p className="text-neutral-slate">
            Legal: {bizLegal.legalName} ({bizLegal.businessType})
          </p>
          <p className="text-neutral-slate">
            Brand: {bizLegal.brandName} | NIB: {bizLegal.nib}
          </p>
          {bizLegal.npwp && <p className="text-neutral-slate">NPWP: {bizLegal.npwp}</p>}
          <div className="pt-2 border-t border-slate-200 mt-2 space-y-1">
            <span className="font-semibold text-neutral-dark block text-[11px]">
              Alamat Lengkap Usaha:
            </span>
            <p className="text-neutral-dark font-medium leading-relaxed">
              {bizAddress.street_address || bizLegal.address || "-"}
            </p>
            <p className="text-neutral-slate text-[11px] leading-relaxed">
              {[
                bizAddress.rt_rw ? `RT/RW ${bizAddress.rt_rw}` : null,
                bizAddress.village_name ? `Kel. ${bizAddress.village_name}` : null,
                bizAddress.district_name ? `Kec. ${bizAddress.district_name}` : null,
                bizAddress.city_name,
                bizAddress.province_name,
                bizAddress.postal_code ? `Kode Pos ${bizAddress.postal_code}` : null,
              ]
                .filter(Boolean)
                .join(", ")}
            </p>
            {bizAddress.landmark && (
              <p className="text-neutral-muted text-[11px] italic">
                Patokan: {bizAddress.landmark}
              </p>
            )}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
          <span className="font-bold text-neutral-dark block">Dokumen Dilampirkan</span>
          <div className="flex flex-wrap gap-2">
            {Object.keys(uploadedFiles).map((docType) => (
              <span
                key={docType}
                className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800"
              >
                <CheckCircle size={12} weight="fill" className="text-emerald-700" />
                {docType}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="p-3.5 rounded-xl bg-sky-light border border-sky text-neutral-dark text-xs flex items-start gap-2.5">
        <Clock size={20} className="text-primary shrink-0 mt-0.5" weight="duotone" />
        <p className="leading-relaxed">
          Setelah Anda menekan <strong>Kirim Pendaftaran</strong>, aplikasi bisnis Anda akan berstatus{" "}
          <strong>UNDER_REVIEW</strong> dan ditinjau oleh Tim Operasional Admin SERVIO.
        </p>
      </div>

      <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-3 pt-2">
        <button type="button" onClick={onBack} className={SECONDARY_BUTTON_CLASS}>
          Ubah Data / Dokumen
        </button>
        <button
          type="button"
          onClick={onSubmit}
          disabled={loading}
          className={`flex-1 ${PRIMARY_BUTTON_CLASS}`}
        >
          {loading ? (
            <>
              <SpinnerGap size={18} className="animate-spin" />
              <span>Mengirimkan Pendaftaran...</span>
            </>
          ) : (
            <>
              <span>Kirim Pendaftaran (Submit)</span>
              <ArrowRight size={16} />
            </>
          )}
        </button>
      </div>
    </div>
  );
}
