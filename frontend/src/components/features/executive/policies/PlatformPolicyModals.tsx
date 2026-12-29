"use client";

import React from "react";
import { ArrowsClockwise, Receipt, Check, Storefront, Wrench } from "@phosphor-icons/react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

export interface PlatformPolicyModalsProps {
  [key: string]: any;
}

export function PlatformPolicyModals(props: PlatformPolicyModalsProps) {
  const {
    generateSlugFromName,
    regenerateSlugRandomNumber,
    toggleTarget,
    toggleRevTarget,
    handleCreatePolicy,
    handlePublishSubmit,
    handleCreateRevisionSubmit,
    handleRenameSubmit,
    showCreateModal,
    setShowCreateModal,
    showPublishModal,
    setShowPublishModal,
    showRevisionModal,
    setShowRevisionModal,
    inspectingItem,
    setInspectingItem,
    selectedForPublish,
    selectedForRevision,
    showRenameModal,
    setShowRenameModal,
    renameInput,
    setRenameInput,
    renameDescriptionInput,
    setRenameDescriptionInput,
    newPolicyName,
    setNewPolicyName,
    slugRandomNumber,
    newPolicySlug,
    setNewPolicySlug,
    newChangeReason,
    setNewChangeReason,
    selectedTargets,
    customerFeeType,
    setCustomerFeeType,
    customerFeeAmount,
    setCustomerFeeAmount,
    customerFeePercent,
    setCustomerFeePercent,
    merchantFeeType,
    setMerchantFeeType,
    merchantFeePercent,
    setMerchantFeePercent,
    merchantFeeAmount,
    setMerchantFeeAmount,
    providerFeeType,
    setProviderFeeType,
    providerFeePercent,
    setProviderFeePercent,
    providerFeeAmount,
    setProviderFeeAmount,
    publishMode,
    setPublishMode,
    publishEffectiveDate,
    setPublishEffectiveDate,
    revisionReason,
    setRevisionReason,
    revPolicyName,
    setRevPolicyName,
    revSelectedTargets,
    revCustomerFeeType,
    setRevCustomerFeeType,
    revCustomerAmount,
    setRevCustomerAmount,
    revCustomerPercent,
    setRevCustomerPercent,
    revMerchantFeeType,
    setRevMerchantFeeType,
    revMerchantPercent,
    setRevMerchantPercent,
    revMerchantAmount,
    setRevMerchantAmount,
    revProviderFeeType,
    setRevProviderFeeType,
    revProviderFeePercent,
    setRevProviderFeePercent,
    revProviderFeeAmount,
    setRevProviderFeeAmount,
    isSubmitting,
  } = props;

  return (
    <>
      {/* =========================================================================
          MODAL: + Tambah Aturan Biaya (Planning Compliant Form)
         ========================================================================= */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => !isSubmitting && setShowCreateModal(false)}
        title="+ Tambah Aturan Biaya Platform"
        size="lg"
      >
        <div className="space-y-6 text-left font-body">
          <p className="text-xs text-slate-500 leading-relaxed">
            Form ini menetapkan aturan kebijakan komisi dan biaya aplikasi multi-target untuk transaksi <strong>Produk Barang (05A)</strong> maupun <strong>Layanan Jasa (05B)</strong>. Anda dapat memilih satu atau beberapa target penerapan biaya sekaligus (Pelanggan, Merchant Toko, dan Mitra Jasa).
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                Nama Aturan Biaya <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={newPolicyName}
                onChange={(e) => {
                  const val = e.target.value;
                  setNewPolicyName(val);
                  setNewPolicySlug(generateSlugFromName(val, slugRandomNumber));
                }}
                placeholder="Contoh: Kebijakan Biaya Barang 2026"
                className="w-full px-3 py-2 text-base sm:text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20 focus:border-[#0F4C81]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-slate-800">
                  Slug Unik <span className="text-neutral-muted font-normal">(Otomatis Sistem)</span>
                </label>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-neutral-muted font-mono">
                    (srv-[nama]-[nomor])
                  </span>
                  <button
                    type="button"
                    onClick={regenerateSlugRandomNumber}
                    title="Acak ulang nomor identifikasi unik"
                    className="p-1 rounded-md text-neutral-muted hover:text-[#0F4C81] hover:bg-slate-100 transition-colors"
                  >
                    <ArrowsClockwise className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <input
                type="text"
                value={newPolicySlug}
                readOnly
                disabled
                tabIndex={-1}
                placeholder="srv-nama-aturan-1234"
                className="w-full px-3 py-2 text-base sm:text-sm rounded-xl border border-slate-200 font-mono bg-slate-100/90 text-slate-600 cursor-not-allowed select-none focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1">
              Alasan Pembuatan / Catatan Versi <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={newChangeReason}
              onChange={(e) => setNewChangeReason(e.target.value)}
              placeholder="Contoh: Penyesuaian tarif awal operasional semester 1"
              className="w-full px-3 py-2 text-base sm:text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20 focus:border-[#0F4C81]"
            />
          </div>

          {/* Target Penerapan Biaya (Multi-Select: Pelanggan, Merchant, Mitra Jasa) */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-bold text-slate-800">
                Target Penerapan Biaya (Bisa Pilih Lebih dari 1) <span className="text-rose-500">*</span>
              </label>
              <span className="text-[11px] font-semibold text-slate-500">
                {selectedTargets.length} target dipilih
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {/* Target 1: Pelanggan */}
              <button
                type="button"
                onClick={() => toggleTarget("CUSTOMER")}
                className={`p-3.5 rounded-2xl border text-left transition-all flex flex-col gap-2 ${
                  selectedTargets.includes("CUSTOMER")
                    ? "border-[#0F4C81] bg-sky-50/70 ring-2 ring-[#0F4C81]/20 shadow-xs"
                    : "border-slate-200 hover:border-slate-300 bg-white"
                }`}
              >
                <div className="flex items-center justify-between">
                  <Receipt
                    className={`w-5 h-5 ${selectedTargets.includes("CUSTOMER") ? "text-[#0F4C81]" : "text-slate-500"}`}
                    weight="duotone"
                  />
                  <span
                    className={`w-4 h-4 rounded-md border flex items-center justify-center transition-all ${
                      selectedTargets.includes("CUSTOMER") ? "border-[#0F4C81] bg-[#0F4C81] text-white" : "border-slate-300 bg-white"
                    }`}
                  >
                    {selectedTargets.includes("CUSTOMER") && <Check className="w-3 h-3 text-white" weight="bold" />}
                  </span>
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900">Pelanggan</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">Biaya aplikasi per transaksi checkout</p>
                </div>
              </button>

              {/* Target 2: Merchant Toko */}
              <button
                type="button"
                onClick={() => toggleTarget("MERCHANT")}
                className={`p-3.5 rounded-2xl border text-left transition-all flex flex-col gap-2 ${
                  selectedTargets.includes("MERCHANT")
                    ? "border-[#0F4C81] bg-sky-50/70 ring-2 ring-[#0F4C81]/20 shadow-xs"
                    : "border-slate-200 hover:border-slate-300 bg-white"
                }`}
              >
                <div className="flex items-center justify-between">
                  <Storefront
                    className={`w-5 h-5 ${selectedTargets.includes("MERCHANT") ? "text-[#0F4C81]" : "text-slate-500"}`}
                    weight="duotone"
                  />
                  <span
                    className={`w-4 h-4 rounded-md border flex items-center justify-center transition-all ${
                      selectedTargets.includes("MERCHANT") ? "border-[#0F4C81] bg-[#0F4C81] text-white" : "border-slate-300 bg-white"
                    }`}
                  >
                    {selectedTargets.includes("MERCHANT") && <Check className="w-3 h-3 text-white" weight="bold" />}
                  </span>
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900">Merchant Toko</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">Komisi toko pesanan barang (05A)</p>
                </div>
              </button>

              {/* Target 3: Mitra Jasa */}
              <button
                type="button"
                onClick={() => toggleTarget("PROVIDER")}
                className={`p-3.5 rounded-2xl border text-left transition-all flex flex-col gap-2 ${
                  selectedTargets.includes("PROVIDER")
                    ? "border-[#0F4C81] bg-sky-50/70 ring-2 ring-[#0F4C81]/20 shadow-xs"
                    : "border-slate-200 hover:border-slate-300 bg-white"
                }`}
              >
                <div className="flex items-center justify-between">
                  <Wrench
                    className={`w-5 h-5 ${selectedTargets.includes("PROVIDER") ? "text-[#0F4C81]" : "text-slate-500"}`}
                    weight="duotone"
                  />
                  <span
                    className={`w-4 h-4 rounded-md border flex items-center justify-center transition-all ${
                      selectedTargets.includes("PROVIDER") ? "border-[#0F4C81] bg-[#0F4C81] text-white" : "border-slate-300 bg-white"
                    }`}
                  >
                    {selectedTargets.includes("PROVIDER") && <Check className="w-3 h-3 text-white" weight="bold" />}
                  </span>
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <p className="text-xs font-bold text-slate-900">Mitra Jasa</p>
                    <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded-full">
                      Fase 05B
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">Komisi mitra pesanan jasa (05B)</p>
                </div>
              </button>
            </div>
          </div>

          {/* Section Target 1: Customer Product App Fee */}
          {selectedTargets.includes("CUSTOMER") && (
            <div className="p-4 rounded-2xl border border-sky-100 bg-sky-50/40 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Receipt className="w-5 h-5 text-[#0F4C81]" weight="duotone" />
                  <h4 className="text-xs font-black text-slate-900">
                    Target 1: Biaya Aplikasi Customer (Barang & Jasa)
                  </h4>
                </div>
                <span className="text-[11px] font-bold text-sky-800 bg-sky-100 px-2 py-0.5 rounded-full">
                  Sekali per Checkout
                </span>
              </div>
              <p className="text-[11px] text-slate-500 leading-normal">
                Dikenakan kepada Customer satu kali per CheckoutGroup, walaupun keranjang belanja memuat multi-merchant / multi-item.
              </p>

              <div className="space-y-3 pt-1">
                {/* Format Switch: Rp vs % */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                    Format Penerapan Tarif
                  </label>
                  <div className="inline-flex p-1 bg-slate-200/70 rounded-xl gap-1">
                    <button
                      type="button"
                      onClick={() => setCustomerFeeType("FIXED")}
                      className={`px-3 py-1 text-xs font-bold rounded-lg transition-all ${
                        customerFeeType === "FIXED"
                          ? "bg-white text-slate-900 shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      Nominal Tetap (Rp)
                    </button>
                    <button
                      type="button"
                      onClick={() => setCustomerFeeType("PERCENTAGE")}
                      className={`px-3 py-1 text-xs font-bold rounded-lg transition-all ${
                        customerFeeType === "PERCENTAGE"
                          ? "bg-white text-slate-900 shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      Persentase (%)
                    </button>
                  </div>
                </div>

                {/* Input Fields */}
                {customerFeeType === "FIXED" ? (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Nominal Rupiah (Rp)
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-neutral-muted">
                        Rp
                      </span>
                      <input
                        type="number"
                        step={500}
                        value={customerFeeAmount}
                        onChange={(e) => setCustomerFeeAmount(Number(e.target.value))}
                        placeholder="Contoh: 3000"
                        className="w-full pl-9 pr-3 py-1.5 text-base sm:text-sm rounded-xl border border-slate-200 font-mono bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                      />
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Persentase dari Subtotal (%)
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        step={0.1}
                        value={customerFeePercent}
                        onChange={(e) => setCustomerFeePercent(Number(e.target.value))}
                        placeholder="Contoh: 1.5"
                        className="w-full pl-3 pr-8 py-1.5 text-base sm:text-sm rounded-xl border border-slate-200 font-mono bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-neutral-muted">
                        %
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Section Target 2: Merchant Product Commission */}
          {selectedTargets.includes("MERCHANT") && (
            <div className="p-4 rounded-2xl border border-emerald-100 bg-emerald-50/40 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Storefront className="w-5 h-5 text-emerald-700" weight="duotone" />
                  <h4 className="text-xs font-black text-slate-900">
                    Target 2: Komisi Penjualan Merchant (Barang 05A)
                  </h4>
                </div>
                <span className="text-[11px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full">
                  Per Merchant Order
                </span>
              </div>
              <p className="text-[11px] text-slate-500 leading-normal">
                Dipotong langsung dari hak dana penjualan merchant saat order diselesaikan (COMPLETED) dan melewati masa tahan 5 hari (120 jam).
              </p>

              <div className="space-y-3 pt-1">
                {/* Format Switch: % vs Rp */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                    Format Penerapan Komisi
                  </label>
                  <div className="inline-flex p-1 bg-slate-200/70 rounded-xl gap-1">
                    <button
                      type="button"
                      onClick={() => setMerchantFeeType("PERCENTAGE")}
                      className={`px-3 py-1 text-xs font-bold rounded-lg transition-all ${
                        merchantFeeType === "PERCENTAGE"
                          ? "bg-white text-slate-900 shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      Persentase (%)
                    </button>
                    <button
                      type="button"
                      onClick={() => setMerchantFeeType("FIXED")}
                      className={`px-3 py-1 text-xs font-bold rounded-lg transition-all ${
                        merchantFeeType === "FIXED"
                          ? "bg-white text-slate-900 shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      Nominal Tetap (Rp)
                    </button>
                  </div>
                </div>

                {/* Input Fields */}
                {merchantFeeType === "PERCENTAGE" ? (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Persentase Komisi (%)
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        step={0.5}
                        value={merchantFeePercent}
                        onChange={(e) => setMerchantFeePercent(Number(e.target.value))}
                        placeholder="Contoh: 5.0"
                        className="w-full pl-3 pr-8 py-1.5 text-base sm:text-sm rounded-xl border border-slate-200 font-mono bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-neutral-muted">
                        %
                      </span>
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Nominal Tetap (Rp)
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-neutral-muted">
                        Rp
                      </span>
                      <input
                        type="number"
                        step={1000}
                        value={merchantFeeAmount}
                        onChange={(e) => setMerchantFeeAmount(Number(e.target.value))}
                        placeholder="Contoh: 5000"
                        className="w-full pl-9 pr-3 py-1.5 text-base sm:text-sm rounded-xl border border-slate-200 font-mono bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Section Target 3: Mitra Jasa Commission */}
          {selectedTargets.includes("PROVIDER") && (
            <div className="p-4 rounded-2xl border border-sky bg-sky-light space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Wrench className="w-5 h-5 text-primary" weight="duotone" />
                  <h4 className="text-xs font-black text-slate-900">
                    Target 3: Komisi Penjualan Mitra Jasa (Layanan Jasa 05B)
                  </h4>
                </div>
                <span className="text-[11px] font-bold text-primary bg-sky-light px-2 py-0.5 rounded-full">
                  Per Order Jasa
                </span>
              </div>
              <p className="text-[11px] text-slate-500 leading-normal">
                Dipotong langsung dari hak pencairan dana pengerjaan teknisi/mitra jasa saat order jasa diselesaikan (COMPLETED).
              </p>

              <div className="space-y-3 pt-1">
                {/* Format Switch: % vs Rp */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                    Format Penerapan Komisi
                  </label>
                  <div className="inline-flex p-1 bg-slate-200/70 rounded-xl gap-1">
                    <button
                      type="button"
                      onClick={() => setProviderFeeType("PERCENTAGE")}
                      className={`px-3 py-1 text-xs font-bold rounded-lg transition-all ${
                        providerFeeType === "PERCENTAGE"
                          ? "bg-white text-slate-900 shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      Persentase (%)
                    </button>
                    <button
                      type="button"
                      onClick={() => setProviderFeeType("FIXED")}
                      className={`px-3 py-1 text-xs font-bold rounded-lg transition-all ${
                        providerFeeType === "FIXED"
                          ? "bg-white text-slate-900 shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      Nominal Tetap (Rp)
                    </button>
                  </div>
                </div>

                {/* Input Fields */}
                {providerFeeType === "PERCENTAGE" ? (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Persentase Komisi Jasa (%)
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        step={0.5}
                        value={providerFeePercent}
                        onChange={(e) => setProviderFeePercent(Number(e.target.value))}
                        placeholder="Contoh: 10.0"
                        className="w-full pl-3 pr-8 py-1.5 text-base sm:text-sm rounded-xl border border-slate-200 font-mono bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-neutral-muted">
                        %
                      </span>
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Nominal Tetap (Rp)
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-neutral-muted">
                        Rp
                      </span>
                      <input
                        type="number"
                        step={1000}
                        value={providerFeeAmount}
                        onChange={(e) => setProviderFeeAmount(Number(e.target.value))}
                        placeholder="Contoh: 10000"
                        className="w-full pl-9 pr-3 py-1.5 text-base sm:text-sm rounded-xl border border-slate-200 font-mono bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-100">
            <Button
              variant="outline"
              size="sm"
              disabled={isSubmitting}
              onClick={() => setShowCreateModal(false)}
              className="rounded-xl text-xs"
            >
              Batal
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={isSubmitting}
              onClick={() => handleCreatePolicy(false)}
              className="rounded-xl text-xs border-slate-300 font-bold"
            >
              {isSubmitting ? "Menyimpan..." : "Simpan sebagai Draft"}
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={isSubmitting}
              onClick={() => handleCreatePolicy(true)}
              className="rounded-xl text-xs bg-[#0F4C81] hover:bg-[#0d3f6b] text-white font-bold"
            >
              {isSubmitting ? "Memproses..." : "Simpan & Terbitkan Sekarang"}
            </Button>
          </div>
        </div>
      </Modal>

      {/* =========================================================================
          MODAL: Publikasikan Draft Kebijakan
         ========================================================================= */}
      <Modal
        isOpen={showPublishModal}
        onClose={() => !isSubmitting && setShowPublishModal(false)}
        title="Publikasikan Versi Kebijakan"
        size="md"
      >
        <div className="space-y-4 text-left font-body">
          <p className="text-xs text-slate-600">
            Anda akan mempublikasikan draft <strong>v{selectedForPublish?.version.version_no}</strong> dari aturan <strong>{selectedForPublish?.group.display_name}</strong>. Versi aktif yang lama akan otomatis diarsipkan (SUPERSEDED/HISTORICAL).
          </p>

          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
            <label className="block text-xs font-bold text-slate-800">
              Waktu Mulai Berlaku
            </label>
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="radio"
                  name="publishMode"
                  checked={publishMode === "IMMEDIATE"}
                  onChange={() => setPublishMode("IMMEDIATE")}
                  className="text-[#0F4C81]"
                />
                Langsung Aktif Sekarang
              </label>

              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="radio"
                  name="publishMode"
                  checked={publishMode === "SCHEDULED"}
                  onChange={() => setPublishMode("SCHEDULED")}
                  className="text-[#0F4C81]"
                />
                Jadwalkan pada Tanggal
              </label>
            </div>

            {publishMode === "SCHEDULED" && (
              <div className="pt-2">
                <input
                  type="datetime-local"
                  value={publishEffectiveDate}
                  onChange={(e) => setPublishEffectiveDate(e.target.value)}
                  className="w-full px-3 py-2 text-base sm:text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20 font-mono"
                />
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3">
            <Button
              variant="outline"
              size="sm"
              disabled={isSubmitting}
              onClick={() => setShowPublishModal(false)}
              className="rounded-xl text-xs"
            >
              Batal
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={isSubmitting}
              onClick={handlePublishSubmit}
              className="rounded-xl text-xs bg-[#0F4C81] hover:bg-[#0d3f6b] text-white font-bold"
            >
              {isSubmitting ? "Menerbitkan..." : "Konfirmasi Terbitkan"}
            </Button>
          </div>
        </div>
      </Modal>

      {/* =========================================================================
          MODAL: Buat Revisi Kebijakan Aktif (Dinamis Target & Format)
         ========================================================================= */}
      <Modal
        isOpen={showRevisionModal}
        onClose={() => !isSubmitting && setShowRevisionModal(false)}
        title="Buat Revisi Aturan Kebijakan"
        size="lg"
      >
        <div className="space-y-5 text-left font-body">
          <p className="text-xs text-slate-600">
            Revisi ini akan membuat versi <strong>DRAFT</strong> baru dari grup <strong>{selectedForRevision?.group.display_name}</strong>. Anda dapat mengubah nama aturan biaya, sasaran target multi-peran (Pelanggan, Merchant, Mitra Jasa), serta mengganti besaran format perhitungan (Rupiah atau Persentase).
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                Nama Aturan Biaya <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={revPolicyName}
                onChange={(e) => setRevPolicyName(e.target.value)}
                placeholder="Contoh: Biaya Layanan & Penanganan 2026"
                className="w-full px-3 py-2 text-base sm:text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20 font-semibold text-slate-800"
              />
              <p className="text-[11px] text-neutral-muted mt-1">
                Dapat diubah bebas (misal: Biaya Layanan, Biaya Aplikasi, Biaya Tax, dll).
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                Alasan Perubahan Revisi <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={revisionReason}
                onChange={(e) => setRevisionReason(e.target.value)}
                placeholder="Contoh: Evaluasi margin komisi merchant semester baru"
                className="w-full px-3 py-2 text-base sm:text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
              />
              <p className="text-[11px] text-neutral-muted mt-1">
                Wajib diisi sebagai catatan audit perbaikan/versi baru.
              </p>
            </div>
          </div>

          {/* Target Scope Selector di Revisi (Multi-Select: Pelanggan, Merchant, Mitra Jasa) */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-bold text-slate-800">
                Target Penerapan Revisi (Bisa Pilih Lebih dari 1) <span className="text-rose-500">*</span>
              </label>
              <span className="text-[11px] font-semibold text-slate-500">
                {revSelectedTargets.length} target dipilih
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {/* Target 1: Pelanggan */}
              <button
                type="button"
                onClick={() => toggleRevTarget("CUSTOMER")}
                className={`p-3.5 rounded-2xl border text-left transition-all flex flex-col gap-2 ${
                  revSelectedTargets.includes("CUSTOMER")
                    ? "border-[#0F4C81] bg-sky-50/70 ring-2 ring-[#0F4C81]/20 shadow-xs"
                    : "border-slate-200 hover:border-slate-300 bg-white"
                }`}
              >
                <div className="flex items-center justify-between">
                  <Receipt
                    className={`w-5 h-5 ${revSelectedTargets.includes("CUSTOMER") ? "text-[#0F4C81]" : "text-slate-500"}`}
                    weight="duotone"
                  />
                  <span
                    className={`w-4 h-4 rounded-md border flex items-center justify-center transition-all ${
                      revSelectedTargets.includes("CUSTOMER") ? "border-[#0F4C81] bg-[#0F4C81] text-white" : "border-slate-300 bg-white"
                    }`}
                  >
                    {revSelectedTargets.includes("CUSTOMER") && <Check className="w-3 h-3 text-white" weight="bold" />}
                  </span>
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900">Pelanggan</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">Biaya aplikasi per transaksi checkout</p>
                </div>
              </button>

              {/* Target 2: Merchant Toko */}
              <button
                type="button"
                onClick={() => toggleRevTarget("MERCHANT")}
                className={`p-3.5 rounded-2xl border text-left transition-all flex flex-col gap-2 ${
                  revSelectedTargets.includes("MERCHANT")
                    ? "border-[#0F4C81] bg-sky-50/70 ring-2 ring-[#0F4C81]/20 shadow-xs"
                    : "border-slate-200 hover:border-slate-300 bg-white"
                }`}
              >
                <div className="flex items-center justify-between">
                  <Storefront
                    className={`w-5 h-5 ${revSelectedTargets.includes("MERCHANT") ? "text-[#0F4C81]" : "text-slate-500"}`}
                    weight="duotone"
                  />
                  <span
                    className={`w-4 h-4 rounded-md border flex items-center justify-center transition-all ${
                      revSelectedTargets.includes("MERCHANT") ? "border-[#0F4C81] bg-[#0F4C81] text-white" : "border-slate-300 bg-white"
                    }`}
                  >
                    {revSelectedTargets.includes("MERCHANT") && <Check className="w-3 h-3 text-white" weight="bold" />}
                  </span>
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900">Merchant Toko</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">Komisi toko pesanan barang (05A)</p>
                </div>
              </button>

              {/* Target 3: Mitra Jasa */}
              <button
                type="button"
                onClick={() => toggleRevTarget("PROVIDER")}
                className={`p-3.5 rounded-2xl border text-left transition-all flex flex-col gap-2 ${
                  revSelectedTargets.includes("PROVIDER")
                    ? "border-[#0F4C81] bg-sky-50/70 ring-2 ring-[#0F4C81]/20 shadow-xs"
                    : "border-slate-200 hover:border-slate-300 bg-white"
                }`}
              >
                <div className="flex items-center justify-between">
                  <Wrench
                    className={`w-5 h-5 ${revSelectedTargets.includes("PROVIDER") ? "text-[#0F4C81]" : "text-slate-500"}`}
                    weight="duotone"
                  />
                  <span
                    className={`w-4 h-4 rounded-md border flex items-center justify-center transition-all ${
                      revSelectedTargets.includes("PROVIDER") ? "border-[#0F4C81] bg-[#0F4C81] text-white" : "border-slate-300 bg-white"
                    }`}
                  >
                    {revSelectedTargets.includes("PROVIDER") && <Check className="w-3 h-3 text-white" weight="bold" />}
                  </span>
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <p className="text-xs font-bold text-slate-900">Mitra Jasa</p>
                    <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded-full">
                      Fase 05B
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">Komisi mitra pesanan jasa (05B)</p>
                </div>
              </button>
            </div>
          </div>

          {/* Revisi Target 1: Customer Fee */}
          {revSelectedTargets.includes("CUSTOMER") && (
            <div className="p-4 rounded-2xl border border-sky-100 bg-sky-50/40 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Receipt className="w-5 h-5 text-[#0F4C81]" weight="duotone" />
                  <h4 className="text-xs font-black text-slate-900">
                    Revisi Biaya Aplikasi Customer
                  </h4>
                </div>
                <div className="inline-flex p-0.5 bg-slate-200/70 rounded-lg gap-1">
                  <button
                    type="button"
                    onClick={() => setRevCustomerFeeType("FIXED")}
                    className={`px-2.5 py-0.5 text-[11px] font-bold rounded transition-all ${
                      revCustomerFeeType === "FIXED"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Nominal Tetap (Rp)
                  </button>
                  <button
                    type="button"
                    onClick={() => setRevCustomerFeeType("PERCENTAGE")}
                    className={`px-2.5 py-0.5 text-[11px] font-bold rounded transition-all ${
                      revCustomerFeeType === "PERCENTAGE"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Persentase (%)
                  </button>
                </div>
              </div>

              {revCustomerFeeType === "FIXED" ? (
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Nominal Rupiah (Rp)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-neutral-muted">
                      Rp
                    </span>
                    <input
                      type="number"
                      step={500}
                      value={revCustomerAmount}
                      onChange={(e) => setRevCustomerAmount(Number(e.target.value))}
                      className="w-full pl-9 pr-3 py-1.5 text-base sm:text-sm rounded-xl border border-slate-200 font-mono bg-white"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Persentase (%)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      step={0.1}
                      value={revCustomerPercent}
                      onChange={(e) => setRevCustomerPercent(Number(e.target.value))}
                      className="w-full pl-3 pr-8 py-1.5 text-base sm:text-sm rounded-xl border border-slate-200 font-mono bg-white"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-neutral-muted">
                      %
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Revisi Target 2: Merchant Commission */}
          {revSelectedTargets.includes("MERCHANT") && (
            <div className="p-4 rounded-2xl border border-emerald-100 bg-emerald-50/40 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Storefront className="w-5 h-5 text-emerald-700" weight="duotone" />
                  <h4 className="text-xs font-black text-slate-900">
                    Revisi Komisi Toko Merchant (Barang 05A)
                  </h4>
                </div>
                <div className="inline-flex p-0.5 bg-slate-200/70 rounded-lg gap-1">
                  <button
                    type="button"
                    onClick={() => setRevMerchantFeeType("PERCENTAGE")}
                    className={`px-2.5 py-0.5 text-[11px] font-bold rounded transition-all ${
                      revMerchantFeeType === "PERCENTAGE"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Persentase (%)
                  </button>
                  <button
                    type="button"
                    onClick={() => setRevMerchantFeeType("FIXED")}
                    className={`px-2.5 py-0.5 text-[11px] font-bold rounded transition-all ${
                      revMerchantFeeType === "FIXED"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Nominal Tetap (Rp)
                  </button>
                </div>
              </div>

              {revMerchantFeeType === "PERCENTAGE" ? (
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Persentase Komisi (%)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      step={0.5}
                      value={revMerchantPercent}
                      onChange={(e) => setRevMerchantPercent(Number(e.target.value))}
                      className="w-full pl-3 pr-8 py-1.5 text-base sm:text-sm rounded-xl border border-slate-200 font-mono bg-white"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-neutral-muted">
                      %
                    </span>
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Nominal Rupiah (Rp)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-neutral-muted">
                      Rp
                    </span>
                    <input
                      type="number"
                      step={1000}
                      value={revMerchantAmount}
                      onChange={(e) => setRevMerchantAmount(Number(e.target.value))}
                      className="w-full pl-9 pr-3 py-1.5 text-base sm:text-sm rounded-xl border border-slate-200 font-mono bg-white"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Revisi Target 3: Mitra Jasa Commission */}
          {revSelectedTargets.includes("PROVIDER") && (
            <div className="p-4 rounded-2xl border border-sky bg-sky-light space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Wrench className="w-5 h-5 text-primary" weight="duotone" />
                  <h4 className="text-xs font-black text-slate-900">
                    Revisi Komisi Mitra Jasa (Layanan Jasa 05B)
                  </h4>
                </div>
                <div className="inline-flex p-0.5 bg-slate-200/70 rounded-lg gap-1">
                  <button
                    type="button"
                    onClick={() => setRevProviderFeeType("PERCENTAGE")}
                    className={`px-2.5 py-0.5 text-[11px] font-bold rounded transition-all ${
                      revProviderFeeType === "PERCENTAGE"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Persentase (%)
                  </button>
                  <button
                    type="button"
                    onClick={() => setRevProviderFeeType("FIXED")}
                    className={`px-2.5 py-0.5 text-[11px] font-bold rounded transition-all ${
                      revProviderFeeType === "FIXED"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Nominal Tetap (Rp)
                  </button>
                </div>
              </div>

              {revProviderFeeType === "PERCENTAGE" ? (
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Persentase Komisi Jasa (%)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      step={0.5}
                      value={revProviderFeePercent}
                      onChange={(e) => setRevProviderFeePercent(Number(e.target.value))}
                      className="w-full pl-3 pr-8 py-1.5 text-base sm:text-sm rounded-xl border border-slate-200 font-mono bg-white"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-neutral-muted">
                      %
                    </span>
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Nominal Rupiah (Rp)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-neutral-muted">
                      Rp
                    </span>
                    <input
                      type="number"
                      step={1000}
                      value={revProviderFeeAmount}
                      onChange={(e) => setRevProviderFeeAmount(Number(e.target.value))}
                      className="w-full pl-9 pr-3 py-1.5 text-base sm:text-sm rounded-xl border border-slate-200 font-mono bg-white"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            <Button
              variant="outline"
              size="sm"
              disabled={isSubmitting}
              onClick={() => setShowRevisionModal(false)}
              className="rounded-xl text-xs"
            >
              Batal
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={isSubmitting}
              onClick={handleCreateRevisionSubmit}
              className="rounded-xl text-xs bg-[#0F4C81] hover:bg-[#0d3f6b] text-white font-bold"
            >
              {isSubmitting ? "Menyimpan..." : "Simpan Revisi Draft"}
            </Button>
          </div>
        </div>
      </Modal>

      {/* =========================================================================
          MODAL: Ganti Nama Aturan Biaya
         ========================================================================= */}
      <Modal
        isOpen={showRenameModal}
        onClose={() => !isSubmitting && setShowRenameModal(false)}
        title="Ganti Nama Aturan Biaya"
        size="md"
      >
        <div className="space-y-4 text-left font-body">
          <p className="text-xs text-slate-500 leading-relaxed">
            Ubah nama tampilan aturan kebijakan biaya ini agar jelas dan tidak menimbulkan salah paham (misal: <em>Biaya Layanan Aplikasi</em>, <em>Biaya Penanganan Platform</em>, <em>Biaya Tax</em>, dll).
          </p>

          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1">
              Nama Aturan Biaya <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={renameInput}
              onChange={(e) => setRenameInput(e.target.value)}
              placeholder="Contoh: Biaya Layanan Aplikasi Platform"
              className="w-full px-3 py-2 text-base sm:text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20 focus:border-[#0F4C81] font-semibold text-slate-800"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1">
              Deskripsi Kebijakan <span className="text-neutral-muted font-normal">(Opsional)</span>
            </label>
            <textarea
              rows={2}
              value={renameDescriptionInput}
              onChange={(e) => setRenameDescriptionInput(e.target.value)}
              placeholder="Keterangan tambahan tujuan atau peruntukan aturan biaya..."
              className="w-full px-3 py-2 text-base sm:text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20 focus:border-[#0F4C81]"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowRenameModal(false)}
              disabled={isSubmitting}
              className="text-xs rounded-xl"
            >
              Batal
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleRenameSubmit}
              disabled={isSubmitting || !renameInput.trim()}
              className="text-xs bg-[#0F4C81] hover:bg-[#0d3f6b] text-white rounded-xl"
            >
              {isSubmitting ? "Menyimpan..." : "Simpan Perubahan Nama"}
            </Button>
          </div>
        </div>
      </Modal>

      {/* =========================================================================
          MODAL: Detail Rincian Versi Kebijakan
         ========================================================================= */}
      <Modal
        isOpen={!!inspectingItem}
        onClose={() => setInspectingItem(null)}
        title="Rincian Spesifikasi Versi Kebijakan"
        size="lg"
      >
        {inspectingItem && (
          <div className="space-y-5 text-left font-body text-xs">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-slate-500 text-[11px]">
                  ID Versi: {inspectingItem.version.id} • Grup ID: {inspectingItem.group.id}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                    inspectingItem.version.status === "ACTIVE"
                      ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                      : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {inspectingItem.version.status}
                </span>
              </div>
              <h3 className="text-sm font-extrabold text-slate-900">
                {inspectingItem.group.display_name} (Versi v{inspectingItem.version.version_no})
              </h3>
              <p className="text-slate-600 text-xs">
                {inspectingItem.group.description || "Tidak ada deskripsi grup."}
              </p>
            </div>

            <div>
              <h4 className="font-bold text-slate-900 mb-2">Target Tarif Terkonfigurasi</h4>
              <div className="space-y-2.5">
                {(inspectingItem.version.targets || []).map((t: any, idx: number) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-xl border border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-bold text-slate-900 flex items-center gap-2">
                        <span>{t.policy_code}</span>
                        <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-800 text-[11px] font-bold">
                          {t.payer_type}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Charge Scope: {t.charge_scope} • Basis: {t.calculation_base}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-black text-slate-900">
                        {t.fee_type === "FIXED"
                          ? `Rp ${(t.fixed_amount_idr || 0).toLocaleString("id-ID")}`
                          : `${t.percentage_rate}%`}
                      </div>
                      <span className="text-[11px] text-neutral-muted uppercase font-mono">
                        {t.fee_type}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-[11px] text-slate-500 space-y-1">
              <div>
                <strong>Catatan Perubahan:</strong> {inspectingItem.version.change_reason || "-"}
              </div>
              <div>
                <strong>Waktu Dibuat:</strong>{" "}
                {inspectingItem.version.created_at
                  ? new Date(inspectingItem.version.created_at).toLocaleString("id-ID")
                  : "-"}
              </div>
              <div>
                <strong>Mulai Efektif:</strong>{" "}
                {inspectingItem.version.effective_from
                  ? new Date(inspectingItem.version.effective_from).toLocaleString("id-ID")
                  : "Langsung saat terbit"}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
