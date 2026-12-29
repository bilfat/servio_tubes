"use client";

import React from "react";
import Link from "next/link";
import {
  X,
  WarningCircle,
  Plus,
  Trash,
  Stack,
  Image as ImageIcon,
  UploadSimple,
  ShieldCheck,
  CheckCircle,
  ArrowSquareOut,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/Button";

export interface MerchantProductFormModalsProps {
  [key: string]: any;
}

export function MerchantProductFormModals(props: MerchantProductFormModalsProps) {
  const {
    isAddModalOpen,
    setIsAddModalOpen,
    handleCreateProduct,
    formError,
    formCategoryId,
    handleCategoryChange,
    categories,
    formSubcategoryId,
    setFormSubcategoryId,
    availableFormSubcategories,
    formName,
    setFormName,
    isCustomBrand,
    setIsCustomBrand,
    formBrandName,
    setFormBrandName,
    brands,
    formGeneralFiles,
    setFormGeneralFiles,
    formDescription,
    setFormDescription,
    formVariants,
    setFormVariants,
    handleAddVariantRow,
    handleRemoveVariantRow,
    hasWarranty,
    setHasWarranty,
    activeMerchantPresets,
    selectedPresetId,
    setSelectedPresetId,
    isCreatingProduct,
    editingProduct,
    setEditingProduct,
    handleUpdateProduct,
    editFormError,
    editCategoryId,
    handleEditCategoryChange,
    editSubcategoryId,
    setEditSubcategoryId,
    availableEditSubcategories,
    editName,
    setEditName,
    isEditCustomBrand,
    setIsEditCustomBrand,
    editBrandName,
    setEditBrandName,
    editDescription,
    setEditDescription,
    editHasWarranty,
    setEditHasWarranty,
    editSelectedPresetId,
    setEditSelectedPresetId,
  } = props;

  return (
    <>
      {/* Add Product Modal */}
      {isAddModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-3 sm:p-4 overflow-hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsAddModalOpen(false);
          }}
        >
          <form
            onSubmit={handleCreateProduct}
            className="bg-white rounded-xl max-w-4xl w-full flex flex-col max-h-[90vh] shadow-2xl border border-slate-100 overflow-hidden font-body animate-in fade-in zoom-in-95 duration-150"
          >
            {/* 1. Header (Sticky Top) dengan Tanda X Close */}
            <div className="px-6 py-4 sm:px-8 sm:py-5 border-b border-slate-100 flex items-start justify-between gap-4 shrink-0 bg-white">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 font-display">
                  Tambah Listing Produk &amp; Varian
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Daftarkan suku cadang resmi dan tentukan harga serta stok untuk masing-masing varian
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="p-1.5 sm:p-2 rounded-xl text-neutral-muted hover:text-slate-700 hover:bg-slate-100 transition-colors shrink-0 cursor-pointer"
                title="Tutup dialog (Esc)"
                aria-label="Tutup dialog"
              >
                <X size={20} weight="bold" />
              </button>
            </div>

            {/* 2. Scrollable Body */}
            <div className="p-6 sm:p-8 space-y-6 overflow-y-auto flex-1 min-h-0 text-xs">
              {formError && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                  <WarningCircle size={16} className="shrink-0" weight="bold" />
                  <span>{formError}</span>
                </div>
              )}

              {/* SECTION 1: INFORMASI PRODUK & FOTO (2 KOLOM KESAMPING) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Kolom Kiri: Kategori, Subkategori, Nama & Merek (7 Kolom) */}
                <div className="lg:col-span-7 space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Kategori Produk *</label>
                      <select
                        value={formCategoryId}
                        onChange={(e) => handleCategoryChange(e.target.value)}
                        required
                        className="w-full text-base sm:text-sm p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-[#0F4C81]/20 focus:outline-none"
                      >
                        {categories.map((c: any) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Sub Kategori Produk *</label>
                      <select
                        value={formSubcategoryId}
                        onChange={(e) => setFormSubcategoryId(e.target.value)}
                        required
                        disabled={availableFormSubcategories.length === 0}
                        className="w-full text-base sm:text-sm p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-[#0F4C81]/20 focus:outline-none disabled:bg-slate-100 disabled:text-neutral-muted"
                      >
                        {availableFormSubcategories.length === 0 ? (
                          <option value="">Tidak ada subkategori</option>
                        ) : (
                          availableFormSubcategories.map((s: any) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))
                        )}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Nama Produk *</label>
                    <input
                      type="text"
                      required
                      placeholder="Misal: Freon R32 Refrigerant Eco-Friendly"
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      className="w-full text-base sm:text-sm p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#0F4C81]/20 focus:outline-none"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-bold text-slate-700">
                        Merek Produk <span className="text-neutral-muted font-normal">(Opsional)</span>
                      </label>
                      <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200">
                        Opsional
                      </span>
                    </div>
                    <select
                      value={isCustomBrand ? "CUSTOM" : formBrandName}
                      onChange={(e) => {
                        if (e.target.value === "CUSTOM") {
                          setIsCustomBrand(true);
                          setFormBrandName("");
                        } else {
                          setIsCustomBrand(false);
                          setFormBrandName(e.target.value);
                        }
                      }}
                      className="w-full text-base sm:text-sm p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-[#0F4C81]/20 focus:outline-none"
                    >
                      <option value="">-- Tanpa Merek / OEM / Polos --</option>
                      {brands.length > 0 && (
                        <optgroup label="Merek Resmi Terdaftar (Brand Registry)">
                          {brands.map((b: any) => (
                            <option key={b.id} value={b.name}>
                              {b.name}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      <option value="CUSTOM">+ Tulis Merek Lainnya (Ketik Manual)...</option>
                    </select>

                    {isCustomBrand && (
                      <input
                        type="text"
                        placeholder="Ketik nama merek produk..."
                        value={formBrandName}
                        onChange={(e) => setFormBrandName(e.target.value)}
                        autoFocus
                        className="w-full text-base sm:text-sm p-2.5 bg-white border border-sky-300 rounded-xl focus:ring-2 focus:ring-[#0F4C81]/20 focus:outline-none mt-2"
                      />
                    )}
                  </div>
                </div>

                {/* Kolom Kanan: Deskripsi & Foto Umum (5 Kolom) */}
                <div className="lg:col-span-5 space-y-3.5 flex flex-col justify-between">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Deskripsi Produk</label>
                    <textarea
                      rows={3}
                      placeholder="Keterangan spesifikasi teknis dan kompatibilitas unit..."
                      value={formDescription}
                      onChange={(e) => setFormDescription(e.target.value)}
                      className="w-full text-base sm:text-sm p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#0F4C81]/20 focus:outline-none resize-none"
                    ></textarea>
                  </div>

                  {/* Foto Umum Produk Card */}
                  <div className="p-3 bg-sky-50/60 border border-sky-200/80 rounded-2xl space-y-1.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <ImageIcon size={15} className="text-[#0F4C81]" weight="bold" />
                        <label className="text-xs font-bold text-slate-800">
                          Foto Umum Produk <span className="text-neutral-muted font-normal">(Bisa &gt; 1)</span>
                        </label>
                      </div>
                      {formGeneralFiles.length > 0 && (
                        <span className="text-[11px] font-bold text-[#0F4C81] bg-white px-2 py-0.5 rounded-full border border-sky-200">
                          {formGeneralFiles.length} foto
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 leading-tight">
                      Foto default produk yang muncul pertama kali di etalase katalog.
                    </p>
                    <input
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => setFormGeneralFiles(Array.from(e.target.files || []))}
                      className="w-full text-[11px] p-1.5 bg-white border border-slate-200 rounded-xl file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-[11px] file:font-bold file:bg-[#0F4C81] file:text-white hover:file:bg-[#0B3860] cursor-pointer"
                    />
                    {formGeneralFiles.length > 0 && (
                      <div className="flex items-center gap-1.5 flex-wrap pt-1 max-h-16 overflow-y-auto">
                        {formGeneralFiles.map((f: any, i: number) => (
                          <span key={i} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[11px] text-slate-700 font-medium">
                            <span className="truncate max-w-[100px]">{f.name}</span>
                            <button
                              type="button"
                              onClick={() => setFormGeneralFiles(formGeneralFiles.filter((_: any, idx: number) => idx !== i))}
                              className="text-neutral-muted hover:text-rose-600 cursor-pointer"
                            >
                              <X size={10} weight="bold" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* SECTION 2: DAFTAR VARIAN, HARGA, STOK & FOTO VARIAN (TABEL LEGA) */}
              <div className="pt-4 border-t border-slate-100 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <Stack size={16} className="text-[#0F4C81]" weight="bold" />
                      <span>Daftar Varian, Harga, Stok &amp; Foto Varian *</span>
                    </label>
                    <p className="text-[11px] text-slate-500">
                      Tentukan nama spesifik varian, harga jual resmi, stok unit, dan foto opsional.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={handleAddVariantRow}
                    className="text-xs py-1.5 px-3 flex items-center gap-1 font-bold shadow-xs cursor-pointer"
                  >
                    <Plus size={13} weight="bold" />
                    <span>Tambah Varian</span>
                  </Button>
                </div>

                {/* Container Tabel Varian */}
                <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-servio-sm">
                  <div className="overflow-x-auto max-h-60 overflow-y-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold text-[11px] uppercase tracking-wider sticky top-0 z-10">
                          <th className="py-2.5 px-3.5 min-w-[200px]">
                            Nama Varian <span className="text-rose-500">*</span>
                          </th>
                          <th className="py-2.5 px-3 w-40 min-w-[140px]">
                            Harga (Rp) <span className="text-rose-500">*</span>
                          </th>
                          <th className="py-2.5 px-3 w-28 min-w-[90px] text-center">
                            Stok <span className="text-rose-500">*</span>
                          </th>
                          <th className="py-2.5 px-3 w-48 min-w-[160px]">
                            Foto Varian
                          </th>
                          <th className="py-2.5 px-2 w-12 text-center">
                            Aksi
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {formVariants.map((v: any, idx: number) => (
                          <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                            {/* 1. Nama Varian */}
                            <td className="p-2.5 px-3.5 align-middle">
                              <input
                                type="text"
                                required
                                placeholder="misal: 1 PK / 1,2 kg / Standard"
                                value={v.name}
                                onChange={(e) => {
                                  const updated = [...formVariants];
                                  updated[idx].name = e.target.value;
                                  setFormVariants(updated);
                                }}
                                className="w-full text-base sm:text-sm px-3 py-1.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20 focus:border-[#0F4C81] transition shadow-servio-sm placeholder:text-neutral-muted"
                              />
                            </td>

                            {/* 2. Harga (Rp) */}
                            <td className="p-2.5 px-3 align-middle">
                              <div className="relative">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-neutral-muted pointer-events-none">
                                  Rp
                                </span>
                                <input
                                  type="number"
                                  required
                                  min={0}
                                  placeholder="0"
                                  value={v.price}
                                  onChange={(e) => {
                                    const updated = [...formVariants];
                                    updated[idx].price = Number(e.target.value);
                                    setFormVariants(updated);
                                  }}
                                  className="w-full text-base sm:text-sm pl-8 pr-2.5 py-1.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20 focus:border-[#0F4C81] transition shadow-servio-sm font-semibold"
                                />
                              </div>
                            </td>

                            {/* 3. Stok */}
                            <td className="p-2.5 px-3 align-middle text-center">
                              <input
                                type="number"
                                required
                                min={0}
                                placeholder="0"
                                value={v.stock}
                                onChange={(e) => {
                                  const updated = [...formVariants];
                                  updated[idx].stock = Number(e.target.value);
                                  setFormVariants(updated);
                                }}
                                className="w-full text-base sm:text-sm px-2 py-1.5 bg-white border border-slate-200 rounded-xl text-center focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20 focus:border-[#0F4C81] transition shadow-servio-sm font-semibold"
                              />
                            </td>

                            {/* 4. Foto Varian */}
                            <td className="p-2.5 px-3 align-middle">
                              <label className="inline-flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-[11px] font-medium cursor-pointer transition w-full shadow-servio-sm">
                                <span className="flex items-center gap-1.5 truncate">
                                  <ImageIcon size={14} className="text-primary shrink-0" />
                                  <span className="truncate">
                                    {v.variantFiles && v.variantFiles.length > 0
                                      ? `${v.variantFiles.length} foto`
                                      : "Pilih Foto"}
                                  </span>
                                </span>
                                <span className="text-[11px] font-bold px-1.5 py-0.5 rounded-md bg-sky-light text-primary shrink-0">
                                  {v.variantFiles && v.variantFiles.length > 0 ? "Ubah" : "Upload"}
                                </span>
                                <input
                                  type="file"
                                  multiple
                                  accept="image/jpeg,image/png,image/webp"
                                  className="hidden"
                                  onChange={(e) => {
                                    const files = Array.from(e.target.files || []);
                                    const updated = [...formVariants];
                                    updated[idx].variantFiles = files;
                                    setFormVariants(updated);
                                  }}
                                />
                              </label>
                            </td>

                            {/* 5. Aksi (Hapus) */}
                            <td className="p-2.5 px-2 align-middle text-center">
                              {formVariants.length > 1 ? (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveVariantRow(idx)}
                                  className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                                  title="Hapus baris varian ini"
                                >
                                  <Trash size={15} />
                                </button>
                              ) : (
                                <span className="text-slate-300 text-xs font-bold">-</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Footer Tabel Ringkasan & Tambah Cepat */}
                  <div className="bg-slate-50 px-3.5 py-2.5 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
                    <span className="font-medium">Total {formVariants.length} varian terdaftar</span>
                    <button
                      type="button"
                      onClick={handleAddVariantRow}
                      className="text-[#0F4C81] hover:text-[#0c3c66] hover:underline font-bold flex items-center gap-1 cursor-pointer transition text-[11px]"
                    >
                      <Plus size={13} weight="bold" />
                      <span>Tambah Baris Varian</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* SECTION 3: KETENTUAN GARANSI TOKO (INTEGRASI AFTER-SALES PHASE 07) */}
              <div className="pt-4 border-t border-slate-100 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <ShieldCheck size={16} className="text-[#0F4C81]" weight="bold" />
                      <span>Kebijakan Garansi Toko</span>
                    </label>
                    <p className="text-[11px] text-slate-500">
                      Pilih opsi garansi aktif milik toko Anda untuk produk ini
                    </p>
                  </div>
                </div>

                {/* Toggle Ada Garansi? Ya/Tidak */}
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-slate-800">Ada Garansi?</p>
                      <p className="text-[11px] text-slate-500">Tentukan apakah produk ini dilindungi garansi toko atau non-garansi</p>
                    </div>
                    <div className="inline-flex p-1 bg-slate-200/70 rounded-xl">
                      <button
                        type="button"
                        onClick={() => setHasWarranty(true)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                          hasWarranty
                            ? "bg-[#0F4C81] text-white shadow-xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        Ya
                      </button>
                      <button
                        type="button"
                        onClick={() => setHasWarranty(false)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                          !hasWarranty
                            ? "bg-slate-700 text-white shadow-xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        Tidak
                      </button>
                    </div>
                  </div>

                  {hasWarranty ? (
                    activeMerchantPresets.length > 0 ? (
                      <div className="space-y-2 pt-2 border-t border-slate-200/70">
                        <label className="block text-[11px] font-bold text-slate-700">
                          Pilih Opsi Garansi Aktif Toko:
                        </label>
                        <select
                          value={selectedPresetId || activeMerchantPresets[0]?.id}
                          onChange={(e) => setSelectedPresetId(e.target.value)}
                          className="w-full text-base sm:text-sm p-2.5 bg-white border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-[#0F4C81]/20 focus:outline-none"
                        >
                          {activeMerchantPresets.map((preset: any) => (
                            <option key={preset.id} value={preset.id}>
                              {preset.name} ({preset.durationDays} Hari)
                            </option>
                          ))}
                        </select>

                        {/* Preset preview card */}
                        {(() => {
                          const curPreset = activeMerchantPresets.find(
                            (p: any) => p.id === (selectedPresetId || activeMerchantPresets[0]?.id)
                          );
                          if (!curPreset) return null;
                          return (
                            <div className="p-3 rounded-2xl bg-white border border-slate-200/90 text-[11px] space-y-2 shadow-servio-sm">
                              <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
                                <div>
                                  <span className="font-extrabold text-[#0F4C81] text-xs block">{curPreset.name}</span>
                                  <span className="text-[11px] text-slate-500 font-medium">Durasi: {curPreset.durationDays} Hari Kalender</span>
                                </div>
                                <Link
                                  href="/merchant/warranty"
                                  target="_blank"
                                  className="text-[11px] font-bold text-[#0F4C81] hover:underline flex items-center gap-1"
                                >
                                  <span>Kelola Pilihan Garansi</span>
                                  <ArrowSquareOut size={11} weight="bold" />
                                </Link>
                              </div>
                              <div className="space-y-1">
                                <p className="text-slate-700">
                                  <span className="font-bold text-slate-800">Cakupan Garansi:</span> {curPreset.coverage}
                                </p>
                                <p className="text-slate-600">
                                  <span className="font-bold text-slate-700">Pengecualian:</span> {curPreset.exclusions || "Tidak ada pengecualian khusus."}
                                </p>
                                <p className="text-slate-500 text-[11px]">
                                  <span className="font-bold text-slate-600">Syarat &amp; Ketentuan:</span> {curPreset.terms || "Klaim dapat diajukan pelanggan melalui pusat purnajual selama masa garansi aktif dengan melampirkan bukti kendala produk."}
                                </p>
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    ) : (
                      <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs flex items-center justify-between">
                        <span className="text-amber-800 font-medium">Belum ada opsi garansi aktif untuk toko Anda.</span>
                        <Link
                          href="/merchant/warranty"
                          className="px-3 py-1 bg-[#0F4C81] text-white rounded-lg font-bold text-[11px] hover:bg-[#0B3860] shrink-0"
                        >
                          Atur Garansi
                        </Link>
                      </div>
                    )
                  ) : (
                    <div className="p-2.5 rounded-xl bg-slate-100 text-[11px] text-slate-500 font-medium">
                      Produk ini dijual tanpa perlindungan garansi toko. Pembeli tetap dilindungi kebijakan retur jika barang cacat atau bermasalah.
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* 3. Sticky Modal Footer di Bawah */}
            <div className="px-6 py-4 sm:px-8 sm:py-4 border-t border-slate-100 bg-white/95 flex items-center justify-between shrink-0">
              <span className="text-xs text-neutral-muted hidden sm:inline-block">
                Pastikan nama dan harga setiap varian sudah terisi dengan benar.
              </span>
              <div className="flex items-center gap-2.5 ml-auto">
                <Button
                  variant="secondary"
                  size="sm"
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="cursor-pointer"
                >
                  Batal
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  type="submit"
                  disabled={isCreatingProduct}
                  className="bg-[#0F4C81] text-white hover:bg-[#0c3c66] font-bold shadow-xs cursor-pointer"
                >
                  {isCreatingProduct ? "Menyimpan & Menerbitkan..." : "Simpan & Terbitkan Produk"}
                </Button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Edit Product & Warranty Modal (Step 8) */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-xl w-full p-6 space-y-6 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">Edit Produk &amp; Kebijakan Garansi</h2>
                <p className="text-xs text-slate-500 mt-0.5">Perbarui informasi katalog dan ketentuan garansi produk</p>
              </div>
              <Button variant="secondary" size="sm" onClick={() => setEditingProduct(null)}>
                Tutup
              </Button>
            </div>

            {editFormError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                <WarningCircle size={16} />
                <span>{editFormError}</span>
              </div>
            )}

            <form onSubmit={handleUpdateProduct} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Kategori Produk *</label>
                  <select
                    value={editCategoryId}
                    onChange={(e) => handleEditCategoryChange(e.target.value)}
                    required
                    className="w-full text-base sm:text-sm p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-[#0F4C81]/20 focus:outline-none"
                  >
                    {categories.map((c: any) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Sub Kategori Produk *</label>
                  <select
                    value={editSubcategoryId}
                    onChange={(e) => setEditSubcategoryId(e.target.value)}
                    required
                    disabled={availableEditSubcategories.length === 0}
                    className="w-full text-base sm:text-sm p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-[#0F4C81]/20 focus:outline-none disabled:bg-slate-100 disabled:text-neutral-muted"
                  >
                    {availableEditSubcategories.length === 0 ? (
                      <option value="">Tidak ada subkategori</option>
                    ) : (
                      availableEditSubcategories.map((s: any) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <div>
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-bold text-slate-700">
                        Merek Produk <span className="text-neutral-muted font-normal">(Opsional)</span>
                      </label>
                      <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200">
                        Opsional
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Pilih merek resmi atau kosongkan jika produk adalah barang tanpa merek / OEM umum.
                    </p>
                  </div>
                  <select
                    value={isEditCustomBrand ? "CUSTOM" : editBrandName}
                    onChange={(e) => {
                      if (e.target.value === "CUSTOM") {
                        setIsEditCustomBrand(true);
                        setEditBrandName("");
                      } else {
                        setIsEditCustomBrand(false);
                        setEditBrandName(e.target.value);
                      }
                    }}
                    className="w-full text-base sm:text-sm p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-[#0F4C81]/20 focus:outline-none"
                  >
                    <option value="">-- Tanpa Merek / OEM / Polos --</option>
                    {brands.length > 0 && (
                      <optgroup label="Merek Resmi Terdaftar (Brand Registry)">
                        {brands.map((b: any) => (
                          <option key={b.id} value={b.name}>
                            {b.name}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    <option value="CUSTOM">+ Tulis Merek Lainnya (Ketik Manual)...</option>
                  </select>

                  {isEditCustomBrand && (
                    <input
                      type="text"
                      placeholder="Ketik nama merek produk..."
                      value={editBrandName}
                      onChange={(e) => setEditBrandName(e.target.value)}
                      autoFocus
                      className="w-full text-base sm:text-sm p-2.5 bg-white border border-sky-300 rounded-xl focus:ring-2 focus:ring-[#0F4C81]/20 focus:outline-none animate-in fade-in slide-in-from-top-1"
                    />
                  )}
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Nama Produk *</label>
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full text-base sm:text-sm p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#0F4C81]/20 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Deskripsi Produk</label>
                <textarea
                  rows={2}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="w-full text-base sm:text-sm p-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                ></textarea>
              </div>

              {/* Warranty Policy Edit Section (Integrasi Presets Phase 07) */}
              <div className="pt-4 border-t border-slate-200/80 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <ShieldCheck size={16} className="text-[#0F4C81]" weight="bold" />
                      <span>Kebijakan Garansi Toko</span>
                    </label>
                    <p className="text-[11px] text-slate-500">
                      Pilih opsi garansi aktif milik toko Anda
                    </p>
                  </div>
                </div>

                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-slate-800">Ada Garansi?</p>
                      <p className="text-[11px] text-slate-500">Tentukan apakah produk ini memiliki garansi toko</p>
                    </div>
                    <div className="inline-flex p-1 bg-slate-200/70 rounded-xl">
                      <button
                        type="button"
                        onClick={() => setEditHasWarranty(true)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                          editHasWarranty
                            ? "bg-[#0F4C81] text-white shadow-xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        Ya
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditHasWarranty(false)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                          !editHasWarranty
                            ? "bg-slate-700 text-white shadow-xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        Tidak
                      </button>
                    </div>
                  </div>

                  {editHasWarranty ? (
                    activeMerchantPresets.length > 0 ? (
                      <div className="space-y-2 pt-2 border-t border-slate-200/70">
                        <label className="block text-[11px] font-bold text-slate-700">
                          Pilih Opsi Garansi Aktif Toko:
                        </label>
                        <select
                          value={editSelectedPresetId || activeMerchantPresets[0]?.id}
                          onChange={(e) => setEditSelectedPresetId(e.target.value)}
                          className="w-full text-base sm:text-sm p-2.5 bg-white border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-[#0F4C81]/20 focus:outline-none"
                        >
                          {activeMerchantPresets.map((preset: any) => (
                            <option key={preset.id} value={preset.id}>
                              {preset.name} ({preset.durationDays} Hari)
                            </option>
                          ))}
                        </select>

                        {(() => {
                          const curPreset = activeMerchantPresets.find(
                            (p: any) => p.id === (editSelectedPresetId || activeMerchantPresets[0]?.id)
                          );
                          if (!curPreset) return null;
                          return (
                            <div className="p-3 rounded-2xl bg-white border border-slate-200/90 text-[11px] space-y-2 shadow-servio-sm">
                              <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
                                <div>
                                  <span className="font-extrabold text-[#0F4C81] text-xs block">{curPreset.name}</span>
                                  <span className="text-[11px] text-slate-500 font-medium">Durasi: {curPreset.durationDays} Hari Kalender</span>
                                </div>
                                <Link
                                  href="/merchant/warranty"
                                  target="_blank"
                                  className="text-[11px] font-bold text-[#0F4C81] hover:underline flex items-center gap-1"
                                >
                                  <span>Kelola Pilihan Garansi</span>
                                  <ArrowSquareOut size={11} weight="bold" />
                                </Link>
                              </div>
                              <div className="space-y-1">
                                <p className="text-slate-700">
                                  <span className="font-bold text-slate-800">Cakupan Garansi:</span> {curPreset.coverage}
                                </p>
                                <p className="text-slate-600">
                                  <span className="font-bold text-slate-700">Pengecualian:</span> {curPreset.exclusions || "Tidak ada pengecualian khusus."}
                                </p>
                                <p className="text-slate-500 text-[11px]">
                                  <span className="font-bold text-slate-600">Syarat &amp; Ketentuan:</span> {curPreset.terms || "Klaim dapat diajukan pelanggan melalui pusat purnajual selama masa garansi aktif dengan melampirkan bukti kendala produk."}
                                </p>
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    ) : (
                      <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs flex items-center justify-between">
                        <span className="text-amber-800 font-medium">Belum ada opsi garansi aktif untuk toko Anda.</span>
                        <Link
                          href="/merchant/warranty"
                          className="px-3 py-1 bg-[#0F4C81] text-white rounded-lg font-bold text-[11px] hover:bg-[#0B3860] shrink-0"
                        >
                          Atur Garansi
                        </Link>
                      </div>
                    )
                  ) : (
                    <div className="p-2.5 rounded-xl bg-slate-100 text-[11px] text-slate-500 font-medium">
                      Produk ini dijual tanpa perlindungan garansi toko.
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
                <Button variant="secondary" size="sm" type="button" onClick={() => setEditingProduct(null)}>
                  Batal
                </Button>
                <Button variant="primary" size="sm" type="submit" id="save-edit-product-btn" className="bg-[#0F4C81] text-white">
                  Simpan Perubahan
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

    </>
  );
}
