"use client";

import React from "react";
import {
  X,
  Plus,
  PencilSimple,
  Power,
  Trash,
  UploadSimple,
  Package,
  Stack,
  CheckCircle,
  WarningCircle,
  Image as ImageIcon,
  ShieldCheck,
} from "@phosphor-icons/react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { getProductMediaUrl } from "@/types/domain";

export interface MerchantProductManagerModalsProps {
  [key: string]: any;
}

export function MerchantProductManagerModals(props: MerchantProductManagerModalsProps) {
  const {
    selectedProductForVariants,
    setSelectedProductForVariants,
    variantList,
    loadingVariants,
    editingVariantId,
    setEditingVariantId,
    editVarName,
    setEditVarName,
    editVarPrice,
    setEditVarPrice,
    editVarStock,
    setEditVarStock,
    updatingVariant,
    uploadingVariantId,
    handleStartEditVariant,
    handleCancelEditVariant,
    handleSaveEditVariant,
    handleToggleVariantStatus,
    handleDeleteVariant,
    handleUploadPhotosToExistingVariant,
    handleDeleteVariantPhoto,
    newVarName,
    setNewVarName,
    newVarPrice,
    setNewVarPrice,
    newVarStock,
    setNewVarStock,
    newVarPhotos,
    setNewVarPhotos,
    creatingVariantWithPhotos,
    handleAddNewVariantToProduct,
    selectedProductForMedia,
    setSelectedProductForMedia,
    mediaList,
    loadingMedia,
    mediaActiveTab,
    setMediaActiveTab,
    selectedVariantIdForMedia,
    setSelectedVariantIdForMedia,
    generalMediaFiles,
    setGeneralMediaFiles,
    variantMediaFiles,
    setVariantMediaFiles,
    uploadingMedia,
    mediaError,
    handleUploadGeneralMedia,
    handleUploadVariantMedia,
    handleDeleteMediaItem,
    productToDelete,
    setProductToDelete,
    deleteReasonOption,
    setDeleteReasonOption,
    customDeleteReason,
    setCustomDeleteReason,
    isDeleting,
    handleConfirmDelete,
  } = props;

  return (
    <>
      {/* Variant Manager Modal */}
      {selectedProductForVariants && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-2xl w-full p-6 space-y-6 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-slate-900 font-heading">
                    Kelola Varian, Harga, Stok &amp; Foto Khusus
                  </h2>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-sky-50 text-[#0F4C81] border border-sky-200">
                    {variantList.length} Varian
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5 font-medium">{selectedProductForVariants.name}</p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setSelectedProductForVariants(null);
                  setEditingVariantId(null);
                  setNewVarPhotos([]);
                }}
              >
                Tutup
              </Button>
            </div>

            {/* List Existing Variants */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5 font-heading">
                <Stack size={14} className="text-[#0F4C81]" />
                <span>Varian Terdaftar ({variantList.length})</span>
              </h3>
              {loadingVariants ? (
                <div className="p-8 text-center text-xs text-neutral-muted flex flex-col items-center justify-center">
                  <Package size={28} className="animate-pulse text-[#0F4C81] mb-2" />
                  <span>Memuat varian suku cadang...</span>
                </div>
              ) : variantList.length === 0 ? (
                <div className="p-6 text-center text-xs text-neutral-muted bg-slate-50 rounded-2xl border border-slate-200/80">
                  Belum ada varian terdaftar. Tambahkan varian pertama melalui form di bawah.
                </div>
              ) : (
                <div className="space-y-3">
                  {variantList.map((v: any) => (
                    <div
                      key={v.variantId}
                      className="p-4 rounded-2xl border border-slate-200 bg-white hover:border-slate-300 transition space-y-3 shadow-servio-sm"
                    >
                      {/* Top Variant Info & Actions */}
                      <div className="flex items-start justify-between gap-2 flex-wrap sm:flex-nowrap">
                        <div>
                          <div className="font-bold text-slate-900 text-xs sm:text-sm flex items-center gap-2">
                            <span>{v.name}</span>
                            <Badge variant={v.status === "ACTIVE" ? "success" : "neutral"} size="sm">
                              {v.status}
                            </Badge>
                          </div>
                          <div className="text-[11px] text-[#0F4C81] font-semibold mt-0.5">
                            Rp{v.price.toLocaleString("id-ID")} &bull; Stok: {v.stock} unit
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              if (editingVariantId === v.variantId) {
                                handleCancelEditVariant();
                              } else {
                                handleStartEditVariant(v);
                              }
                            }}
                            className={`p-1.5 rounded-lg border transition text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                              editingVariantId === v.variantId
                                ? "bg-sky-100 text-[#0F4C81] border-[#0F4C81]"
                                : "bg-white text-slate-600 border-slate-200 hover:text-[#0F4C81] hover:bg-slate-50"
                            }`}
                            title="Edit nama, harga & stok varian"
                          >
                            <PencilSimple size={13} weight="bold" />
                            <span className="text-[11px]">Edit</span>
                          </button>

                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => handleToggleVariantStatus(v)}
                            className="text-[11px] py-1 px-2.5"
                          >
                            {v.status === "ACTIVE" ? "Nonaktifkan" : "Aktifkan"}
                          </Button>

                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => handleDeleteVariant(v)}
                            className="text-[11px] py-1 px-2 text-rose-600"
                            title="Hapus varian"
                          >
                            <Trash size={13} />
                          </Button>
                        </div>
                      </div>

                      {/* Inline Edit Form for this variant */}
                      {editingVariantId === v.variantId && (
                        <div className="p-3 rounded-xl bg-sky-50/70 border border-sky-200/80 space-y-2.5 animate-in fade-in duration-200">
                          <div className="text-[11px] font-bold text-[#0F4C81]">Edit Data Varian:</div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 mb-0.5">Nama Varian</label>
                              <input
                                type="text"
                                value={editVarName}
                                onChange={(e) => setEditVarName(e.target.value)}
                                className="w-full text-base sm:text-sm p-2 bg-white border border-slate-200 rounded-lg"
                                placeholder="Nama Varian"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 mb-0.5">Harga (Rp)</label>
                              <input
                                type="number"
                                min={0}
                                value={editVarPrice}
                                onChange={(e) => setEditVarPrice(Number(e.target.value))}
                                className="w-full text-base sm:text-sm p-2 bg-white border border-slate-200 rounded-lg"
                                placeholder="Harga (Rp)"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 mb-0.5">Stok Tersedia (Batch FIFO)</label>
                              <div className="w-full text-xs p-2 bg-slate-100 border border-slate-200 rounded-lg font-mono font-bold text-slate-700">
                                {editVarStock} unit (kelola di Manajemen Stok)
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center justify-end gap-2 pt-1">
                            <button
                              type="button"
                              onClick={handleCancelEditVariant}
                              className="px-2.5 py-1 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                            >
                              Batal
                            </button>
                            <Button
                              variant="primary"
                              size="sm"
                              disabled={updatingVariant}
                              onClick={() => handleSaveEditVariant(v)}
                              className="text-xs bg-[#0F4C81] text-white px-3 py-1"
                            >
                              {updatingVariant ? "Menyimpan..." : "Simpan Perubahan"}
                            </Button>
                          </div>
                        </div>
                      )}

                      {/* Variant-Specific Photos Section */}
                      <div className="pt-2 border-t border-slate-100 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5">
                            <ImageIcon size={14} className="text-[#0F4C81]" />
                            <span>Foto Khusus Varian ({v.media?.length || 0})</span>
                          </span>

                          <label className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0F4C81] hover:text-[#0B3860] bg-sky-50 hover:bg-sky-100 px-2.5 py-1 rounded-lg border border-sky-200 cursor-pointer transition">
                            <Plus size={12} weight="bold" />
                            <span>+ Tambah Foto Varian</span>
                            <input
                              type="file"
                              multiple
                              accept="image/*"
                              className="hidden"
                              disabled={uploadingVariantId === v.variantId}
                              onChange={(e) => {
                                handleUploadPhotosToExistingVariant(v.variantId, e.target.files);
                                e.target.value = "";
                              }}
                            />
                          </label>
                        </div>

                        {uploadingVariantId === v.variantId && (
                          <div className="text-[11px] text-[#0F4C81] font-semibold flex items-center gap-2 p-2 bg-sky-50 rounded-xl">
                            <Package size={14} className="animate-spin" />
                            <span>Mengunggah foto khusus varian...</span>
                          </div>
                        )}

                        {v.media && v.media.length > 0 ? (
                          <div className="flex flex-wrap gap-2 pt-1">
                            {v.media.map((m: any, mIdx: number) => (
                              <div
                                key={m.id || mIdx}
                                className="relative w-16 h-16 rounded-xl border border-slate-200 overflow-hidden group shadow-servio-sm bg-slate-50 shrink-0"
                              >
                                <img
                                  src={m.url}
                                  alt={`${v.name} foto ${mIdx + 1}`}
                                  className="w-full h-full object-cover"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleDeleteVariantPhoto(m.id)}
                                  className="absolute top-1 right-1 w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition shadow-xs hover:bg-rose-700 cursor-pointer"
                                  title="Hapus foto varian"
                                >
                                  <X size={10} weight="bold" />
                                </button>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="text-[11px] text-neutral-muted italic bg-slate-50/70 p-2.5 rounded-xl border border-dashed border-slate-200">
                            Belum ada foto khusus varian ini. (Pelanggan akan melihat foto umum bila memilih varian ini)
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Form Add New Variant with Photo Picker */}
            <form onSubmit={handleAddNewVariantToProduct} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5 font-heading">
                <Plus size={14} className="text-[#0F4C81]" />
                <span>Tambah Varian Baru</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-0.5">Nama Varian</label>
                  <input
                    type="text"
                    required
                    placeholder="Nama Varian (misal: 4 kg)"
                    value={newVarName}
                    onChange={(e) => setNewVarName(e.target.value)}
                    className="w-full text-base sm:text-sm p-2 bg-white border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-0.5">Harga (Rp)</label>
                  <input
                    type="number"
                    required
                    min={0}
                    placeholder="Harga (Rp)"
                    value={newVarPrice}
                    onChange={(e) => setNewVarPrice(Number(e.target.value))}
                    className="w-full text-base sm:text-sm p-2 bg-white border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-0.5">Stok Unit</label>
                  <input
                    type="number"
                    required
                    min={0}
                    placeholder="Stok Unit"
                    value={newVarStock}
                    onChange={(e) => setNewVarStock(Number(e.target.value))}
                    className="w-full text-base sm:text-sm p-2 bg-white border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              {/* Photo uploader for new variant */}
              <div className="space-y-1.5 pt-1 border-t border-slate-200/80">
                <label className="block text-[11px] font-bold text-slate-700">
                  Foto Khusus Varian Baru (Bisa lebih dari 1 foto):
                </label>
                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-dashed border-sky-300 bg-sky-50/70 hover:bg-sky-100 text-[#0F4C81] text-xs font-semibold cursor-pointer transition">
                    <UploadSimple size={14} weight="bold" />
                    <span>+ Pilih Foto Varian ({newVarPhotos.length} dipilih)</span>
                    <input
                      type="file"
                      multiple
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        if (e.target.files) {
                          const chosen = Array.from(e.target.files);
                          setNewVarPhotos((prev: any) => [...prev, ...chosen]);
                          e.target.value = "";
                        }
                      }}
                    />
                  </label>
                </div>

                {newVarPhotos.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {newVarPhotos.map((file: any, fIdx: number) => (
                      <div
                        key={fIdx}
                        className="relative w-14 h-14 rounded-xl border border-slate-200 bg-white overflow-hidden group shadow-servio-sm"
                      >
                        <img
                          src={URL.createObjectURL(file)}
                          alt={file.name}
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => setNewVarPhotos((prev: any) => prev.filter((_: any, i: number) => i !== fIdx))}
                          className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-rose-600 text-white flex items-center justify-center hover:bg-rose-700 cursor-pointer"
                        >
                          <X size={9} weight="bold" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={creatingVariantWithPhotos}
                className="w-full bg-[#0F4C81] text-white py-2 font-bold cursor-pointer"
              >
                {creatingVariantWithPhotos ? "Menyimpan Varian & Mengunggah Foto..." : "Tambahkan Varian ke Produk Ini"}
              </Button>
            </form>
          </div>
        </div>
      )}

      {/* Media Manager Modal: Foto Umum vs Foto Khusus Varian */}
      {selectedProductForMedia && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-2xl w-full p-6 space-y-5 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-slate-900 font-heading">
                    Kelola Foto Katalog Produk
                  </h2>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-sky-50 text-[#0F4C81] border border-sky-200">
                    Sistem 2-Scope: Umum &amp; Varian
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5 font-medium">{selectedProductForMedia.name}</p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setSelectedProductForMedia(null)}
              >
                Tutup
              </Button>
            </div>

            {mediaError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                <WarningCircle size={16} />
                <span>{mediaError}</span>
              </div>
            )}

            {/* Scope Navigation Tabs */}
            <div className="flex items-center gap-2 p-1.5 bg-slate-100 rounded-2xl border border-slate-200 text-xs">
              <button
                type="button"
                onClick={() => setMediaActiveTab("GENERAL")}
                className={`flex-1 py-2 px-3 rounded-xl font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                  mediaActiveTab === "GENERAL"
                    ? "bg-white text-[#0F4C81] shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Package size={16} weight={mediaActiveTab === "GENERAL" ? "fill" : "regular"} />
                <span>Foto Umum Produk</span>
                <span className="px-1.5 py-0.2 rounded-full text-[11px] bg-sky-100 text-[#0F4C81]">
                  {mediaList.filter((m: any) => m.scope === "GENERAL" || (!m.variantId && !m.variant_id && m.scope !== "VARIANT")).length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMediaActiveTab("VARIANT");
                  if (!selectedVariantIdForMedia && selectedProductForMedia.variants && selectedProductForMedia.variants.length > 0) {
                    setSelectedVariantIdForMedia(selectedProductForMedia.variants[0].variantId);
                  }
                }}
                className={`flex-1 py-2 px-3 rounded-xl font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                  mediaActiveTab === "VARIANT"
                    ? "bg-white text-[#0F4C81] shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Stack size={16} weight={mediaActiveTab === "VARIANT" ? "fill" : "regular"} />
                <span>Foto Khusus Varian</span>
                <span className="px-1.5 py-0.2 rounded-full text-[11px] bg-sky-light text-primary">
                  {mediaList.filter((m: any) => m.scope === "VARIANT" || m.variantId || m.variant_id).length}
                </span>
              </button>
            </div>

            {/* TAB CONTENT: 1. FOTO UMUM */}
            {mediaActiveTab === "GENERAL" && (
              <div className="space-y-4 animate-in fade-in">
                <div className="p-3 bg-sky-50/70 border border-sky-100 rounded-2xl text-xs text-slate-600 flex items-start gap-2.5">
                  <Package size={18} className="text-[#0F4C81] shrink-0 mt-0.5" weight="duotone" />
                  <p className="leading-relaxed">
                    <b>Foto Umum</b> adalah foto default produk. Foto ini muncul pertama kali saat pelanggan atau pengunjung melihat katalog. Bisa diunggah lebih dari 1 foto.
                  </p>
                </div>

                {/* Upload Multi General Photos Form */}
                <form onSubmit={handleUploadGeneralMedia} className="p-4 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800">Unggah Foto Umum Baru (Bisa Lebih dari 1)</span>
                    {generalMediaFiles.length > 0 && (
                      <span className="text-[11px] font-bold text-sky-700 bg-sky-100 px-2 py-0.5 rounded-full">
                        {generalMediaFiles.length} file dipilih
                      </span>
                    )}
                  </div>

                  <input
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => setGeneralMediaFiles(Array.from(e.target.files || []))}
                    className="w-full text-xs p-2.5 bg-white border border-slate-200 rounded-xl file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-[11px] file:font-bold file:bg-[#0F4C81] file:text-white hover:file:bg-[#0B3860] cursor-pointer"
                  />

                  {generalMediaFiles.length > 0 && (
                    <div className="flex items-center gap-2 flex-wrap text-[11px] text-slate-600">
                      {generalMediaFiles.map((f: any, i: number) => (
                        <span key={i} className="px-2 py-0.5 rounded-md bg-white border border-slate-200 truncate max-w-[180px]">
                          {f.name}
                        </span>
                      ))}
                    </div>
                  )}

                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={uploadingMedia || generalMediaFiles.length === 0}
                    className="w-full bg-[#0F4C81] hover:bg-[#0B3860] text-white flex items-center justify-center gap-2 font-bold"
                  >
                    <UploadSimple size={16} weight="bold" />
                    <span>{uploadingMedia ? "Mengunggah..." : `Unggah ${generalMediaFiles.length > 0 ? generalMediaFiles.length : ""} Foto Umum`}</span>
                  </Button>
                </form>

                {/* Existing General Media List */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                      Daftar Foto Umum Terunggah
                    </h3>
                    <span className="text-xs text-neutral-muted">
                      Total: {mediaList.filter((m: any) => m.scope === "GENERAL" || (!m.variantId && !m.variant_id && m.scope !== "VARIANT")).length} Foto
                    </span>
                  </div>

                  {(() => {
                    const generalPhotos = mediaList.filter((m: any) => m.scope === "GENERAL" || (!m.variantId && !m.variant_id && m.scope !== "VARIANT"));
                    if (generalPhotos.length === 0) {
                      return (
                        <div className="p-8 text-center text-xs text-neutral-muted border border-dashed border-slate-200 rounded-2xl bg-slate-50">
                          Belum ada foto umum. Produk membutuhkan minimal 1 foto umum untuk dapat diaktifkan ke etalase publik.
                        </div>
                      );
                    }
                    return (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {generalPhotos.map((m: any, idx: number) => (
                          <div
                            key={m.id || idx}
                            className="group relative rounded-2xl border border-slate-200 overflow-hidden bg-slate-50 aspect-square flex flex-col justify-between"
                          >
                            <img src={m.url} alt="Foto Umum" className="w-full h-full object-cover" />
                            <div className="absolute top-2 left-2 flex flex-col gap-1">
                              {m.isPrimary && (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[11px] font-bold shadow-xs">
                                  UTAMA
                                </span>
                              )}
                              <span className="px-2 py-0.5 rounded-full bg-slate-900/80 text-white text-[11px] font-medium">
                                UMUM
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteMediaItem(m.id)}
                              className="absolute bottom-2 right-2 p-1.5 rounded-lg bg-rose-600 text-white shadow-xs opacity-90 hover:opacity-100 hover:scale-105 transition cursor-pointer"
                              title="Hapus foto ini"
                            >
                              <Trash size={14} weight="bold" />
                            </button>
                          </div>
                        ))}
                      </div>
                    );
                  })()}
                </div>
              </div>
            )}

            {/* TAB CONTENT: 2. FOTO KHUSUS VARIAN */}
            {mediaActiveTab === "VARIANT" && (
              <div className="space-y-4 animate-in fade-in">
                <div className="p-3 bg-sky-light border border-sky rounded-2xl text-xs text-slate-600 flex items-start gap-2.5">
                  <Stack size={18} className="text-primary shrink-0 mt-0.5" weight="duotone" />
                  <p className="leading-relaxed">
                    <b>Foto Khusus Varian</b> akan muncul saat pembeli memilih varian tersebut. Ketika pembeli menggeser slider galeri hingga foto ini, varian ini otomatis tersorot berwarna biru. Bisa lebih dari 1 foto per varian.
                  </p>
                </div>

                {/* Variant Selector */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-700">
                    Pilih Varian untuk Dikelola Fotonya:
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {selectedProductForMedia.variants?.map((v: any) => {
                      const isSelected = (selectedVariantIdForMedia || selectedProductForMedia.variants?.[0]?.variantId) === v.variantId;
                      const photoCount = mediaList.filter((m: any) => (m.variantId === v.variantId || m.variant_id === v.variantId)).length;
                      return (
                        <button
                          key={v.variantId}
                          type="button"
                          onClick={() => setSelectedVariantIdForMedia(v.variantId)}
                          className={`px-3 py-2 rounded-xl text-xs font-semibold border transition text-left cursor-pointer flex items-center gap-2 ${
                            isSelected
                              ? "bg-[#0F4C81] text-white border-[#0F4C81] shadow-xs font-bold"
                              : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                          }`}
                        >
                          <span>{v.name}</span>
                          <span
                            className={`px-1.5 py-0.2 rounded-full text-[11px] font-bold ${
                              isSelected ? "bg-white/25 text-white" : "bg-slate-200 text-slate-700"
                            }`}
                          >
                            {photoCount} Foto
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Upload Form for Selected Variant */}
                {selectedVariantIdForMedia && (
                  <form onSubmit={handleUploadVariantMedia} className="p-4 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-800">
                        Unggah Foto untuk: &quot;{selectedProductForMedia.variants?.find((v: any) => v.variantId === selectedVariantIdForMedia)?.name}&quot;
                      </span>
                      {variantMediaFiles.length > 0 && (
                        <span className="text-[11px] font-bold text-primary bg-sky-light px-2 py-0.5 rounded-full">
                          {variantMediaFiles.length} file dipilih
                        </span>
                      )}
                    </div>

                    <input
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => setVariantMediaFiles(Array.from(e.target.files || []))}
                      className="w-full text-xs p-2.5 bg-white border border-slate-200 rounded-xl file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-[11px] file:font-bold file:bg-[#0F4C81] file:text-white hover:file:bg-[#0B3860] cursor-pointer"
                    />

                    <Button
                      type="submit"
                      variant="primary"
                      size="sm"
                      disabled={uploadingMedia || variantMediaFiles.length === 0}
                      className="w-full bg-[#0F4C81] hover:bg-[#0B3860] text-white flex items-center justify-center gap-2 font-bold"
                    >
                      <UploadSimple size={16} weight="bold" />
                      <span>{uploadingMedia ? "Mengunggah..." : `Unggah Foto ke Varian Ini`}</span>
                    </Button>
                  </form>
                )}

                {/* Existing Variant Photos List */}
                <div className="space-y-2">
                  <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Foto Terunggah untuk Varian Ini
                  </h3>

                  {(() => {
                    const currentVId = selectedVariantIdForMedia || selectedProductForMedia.variants?.[0]?.variantId;
                    const variantPhotos = mediaList.filter((m: any) => (m.variantId === currentVId || m.variant_id === currentVId));
                    if (variantPhotos.length === 0) {
                      return (
                        <div className="p-8 text-center text-xs text-neutral-muted border border-dashed border-slate-200 rounded-2xl bg-slate-50">
                          Varian ini belum memiliki foto khusus. Sistem akan otomatis menampilkan foto umum produk saat varian ini dipilih.
                        </div>
                      );
                    }
                    return (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {variantPhotos.map((m: any, idx: number) => (
                          <div
                            key={m.id || idx}
                            className="group relative rounded-2xl border border-sky overflow-hidden bg-slate-50 aspect-square flex flex-col justify-between"
                          >
                            <img src={m.url} alt="Foto Varian" className="w-full h-full object-cover" />
                            <div className="absolute top-2 left-2 flex flex-col gap-1">
                              <span className="px-2 py-0.5 rounded-full bg-primary text-white text-[11px] font-bold shadow-xs">
                                VARIAN
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteMediaItem(m.id)}
                              className="absolute bottom-2 right-2 p-1.5 rounded-lg bg-rose-600 text-white shadow-xs opacity-90 hover:opacity-100 hover:scale-105 transition cursor-pointer"
                              title="Hapus foto ini"
                            >
                              <Trash size={14} weight="bold" />
                            </button>
                          </div>
                        ))}
                      </div>
                    );
                  })()}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Delete / Archive Product Confirmation Modal */}
      {productToDelete && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-5 shadow-2xl border border-slate-100">
            <div className="flex items-start gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <Trash size={24} weight="duotone" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900 font-heading">
                  Hapus Produk dari Etalase?
                </h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Produk <b className="text-slate-800">&quot;{productToDelete.name}&quot;</b> akan ditarik dan tidak akan lagi muncul di pencarian pembeli maupun etalase publik toko Anda.
                </p>
              </div>
            </div>

            {/* Info note */}
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 text-xs flex items-start gap-2.5 leading-relaxed">
              <ShieldCheck size={18} weight="duotone" className="text-emerald-600 shrink-0 mt-0.5" />
              <span>
                <b>Aman:</b> Riwayat pesanan dan kartu garansi pelanggan yang sudah pernah membeli produk ini tetap tersimpan rapi di sistem.
              </span>
            </div>

            {/* Reason selector */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700">
                Alasan Penarikan / Penghapusan *
              </label>
              <select
                value={deleteReasonOption}
                onChange={(e) => setDeleteReasonOption(e.target.value)}
                className="w-full text-base sm:text-sm p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-rose-500/20 focus:outline-none cursor-pointer"
              >
                <option value="Diskontinu / Stok Habis Permanen">Diskontinu / Stok Habis Permanen</option>
                <option value="Ganti Model / Seri Pembaruan">Ganti Model / Seri Pembaruan</option>
                <option value="Kesalahan Input / Duplikat Data">Kesalahan Input / Duplikat Data</option>
                <option value="Lainnya">Lainnya (Tulis alasan sendiri)...</option>
              </select>

              {deleteReasonOption === "Lainnya" && (
                <input
                  type="text"
                  autoFocus
                  placeholder="Ketik alasan penarikan produk..."
                  value={customDeleteReason}
                  onChange={(e) => setCustomDeleteReason(e.target.value)}
                  className="w-full text-base sm:text-sm p-2.5 bg-white border border-rose-300 rounded-xl focus:ring-2 focus:ring-rose-500/20 focus:outline-none animate-in fade-in slide-in-from-top-1"
                />
              )}
            </div>

            {/* Modal Action Buttons */}
            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setProductToDelete(null)}
                className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="inline-flex flex-row items-center justify-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white text-xs font-bold transition shadow-xs cursor-pointer disabled:opacity-50 whitespace-nowrap min-h-[36px]"
              >
                <Trash size={15} weight="bold" className="shrink-0" />
                <span className="whitespace-nowrap">{isDeleting ? "Menghapus..." : "Hapus Produk"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
