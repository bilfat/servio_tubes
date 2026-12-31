"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Camera,
  Package,
  Truck,
  MapPin,
  SlidersHorizontal,
  ChatCircleDots,
} from "@phosphor-icons/react";
import { AfterSalesCase, AfterSalesSolutionType } from "@/types/afterSales";

export interface MerchantWarrantyFulfillmentModalsProps {
  [key: string]: any;
}

export function MerchantWarrantyFulfillmentModals(props: MerchantWarrantyFulfillmentModalsProps) {
  const {
    viewingDetailCase,
    setViewingDetailCase,
    inspectingCase,
    setInspectingCase,
    inspectPackageIntact,
    setInspectPackageIntact,
    inspectSealIntact,
    setInspectSealIntact,
    inspectSerialMatched,
    setInspectSerialMatched,
    inspectionNotes,
    setInspectionNotes,
    inspectionResultPass,
    setInspectionResultPass,
    handleInspectionSubmit,
    shippingReplacementCase,
    setShippingReplacementCase,
    shippingMethod,
    setShippingMethod,
    gojekTrackingUrl,
    setGojekTrackingUrl,
    driverName,
    setDriverName,
    driverPhone,
    setDriverPhone,
    shippingNotes,
    setShippingNotes,
    handleShipReplacementSubmit,
    setApprovingCase,
    setChosenApprovalSolution,
    setRejectingCase,
    setRejectionReason,
    setAltCase,
    setAltSolution,
    setReqEvidenceCase,
  } = props;

  return (
    <>
      {/* Modal: Detail Kasus Lengkap Merchant (M07) */}
      <AnimatePresence>
        {viewingDetailCase && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-xl max-w-2xl w-full p-6 space-y-4 shadow-2xl border border-slate-200 my-8"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-rose-600 bg-rose-50 px-2 py-0.5 rounded-md">
                    {viewingDetailCase.caseType === "claim_product" ? "Klaim Garansi Produk" : "Retur Barang Pembeli"}
                  </span>
                  <h3 className="font-bold text-base text-slate-900 mt-1">
                    Detail Kasus #{viewingDetailCase.caseNumber}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setViewingDetailCase(null)}
                  className="p-1.5 text-neutral-muted hover:text-slate-700 hover:bg-slate-100 rounded-xl transition cursor-pointer"
                >
                  <X size={18} weight="bold" />
                </button>
              </div>

              {/* Status and SLA bar */}
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <span className="text-neutral-muted text-[11px] uppercase block font-semibold">Status Saat Ini</span>
                  <span className="font-bold text-slate-800">{viewingDetailCase.mainStatus}</span>
                  {viewingDetailCase.specialCondition && (
                    <span className="ml-2 text-[11px] font-semibold text-primary bg-sky-light px-2 py-0.5 rounded-md">
                      {viewingDetailCase.specialCondition}
                    </span>
                  )}
                </div>
                <div>
                  <span className="text-neutral-muted text-[11px] uppercase block font-semibold">Tenggat SLA Respon</span>
                  <span className="font-bold text-rose-600 font-mono">
                    {new Date(viewingDetailCase.slaDeadlineAt).toLocaleString("id-ID")}
                  </span>
                </div>
                <div>
                  <span className="text-neutral-muted text-[11px] uppercase block font-semibold">Solusi Diajukan Customer</span>
                  <span className="font-bold text-blue-600">
                    {viewingDetailCase.customerRequestedSolution || "—"}
                  </span>
                </div>
              </div>

              {/* Customer and Order summary */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs bg-white p-3.5 rounded-2xl border border-slate-200">
                <div>
                  <span className="text-neutral-muted text-[11px] uppercase block font-semibold">Informasi Pesanan</span>
                  <p className="font-bold text-slate-800 mt-0.5">Order ID: {viewingDetailCase.sourceOrderNumber}</p>
                  <p className="text-slate-600">Produk: {viewingDetailCase.itemTitle}</p>
                  <p className="text-slate-600">
                    Kuantitas Klaim: <strong>{viewingDetailCase.affectedQuantity}</strong> dari {viewingDetailCase.orderedQuantity} unit
                  </p>
                </div>
                <div>
                  <span className="text-neutral-muted text-[11px] uppercase block font-semibold">Informasi Pembeli</span>
                  <p className="font-bold text-slate-800 mt-0.5">{viewingDetailCase.customerName}</p>
                  <p className="text-slate-600">Diajukan: {new Date(viewingDetailCase.submittedAt).toLocaleString("id-ID")}</p>
                  {viewingDetailCase.rejectionReason && (
                    <p className="text-rose-600 font-medium mt-1">Alasan Penolakan: {viewingDetailCase.rejectionReason}</p>
                  )}
                </div>
              </div>

              {/* Issue & Description */}
              <div className="p-3.5 bg-amber-50/50 rounded-2xl border border-amber-200/60 text-xs space-y-1">
                <span className="text-amber-800 font-bold uppercase tracking-wider text-[11px] block">Kendala / Keluhan Pembeli:</span>
                <p className="font-bold text-slate-900">{viewingDetailCase.issueReason}</p>
                <p className="text-slate-700 leading-relaxed">{viewingDetailCase.issueDescription}</p>
              </div>

              {/* Photos Gallery */}
              <div>
                <span className="text-slate-700 font-bold text-xs flex items-center gap-1.5 mb-2">
                  <Camera size={14} weight="bold" />
                  <span>Foto &amp; Bukti Fisik Kerusakan ({viewingDetailCase.evidenceMedia?.length || 0} file)</span>
                </span>
                {!viewingDetailCase.evidenceMedia || viewingDetailCase.evidenceMedia.length === 0 ? (
                  <div className="p-4 bg-slate-50 rounded-xl text-center text-xs text-neutral-muted border border-slate-200">
                    Tidak ada lampiran foto dari pembeli.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {viewingDetailCase.evidenceMedia.map((url: any, idx: number) => (
                      <a
                        key={idx}
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="group relative aspect-video bg-slate-100 rounded-xl overflow-hidden border border-slate-200 block"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={url}
                          alt={`Bukti ${idx + 1}`}
                          className="w-full h-full object-cover group-hover:scale-105 transition"
                          onError={(e) => {
                            (e.target as HTMLElement).style.display = "none";
                          }}
                        />
                        <span className="absolute bottom-1 right-1 bg-black/60 text-white text-[11px] px-1.5 py-0.5 rounded font-mono">
                          Foto {idx + 1}
                        </span>
                      </a>
                    ))}
                  </div>
                )}
              </div>

              {/* Real return instructions (if issued) */}
              {viewingDetailCase.returnShipping?.requiresPhysicalReturn &&
                viewingDetailCase.returnShipping.returnAddress && (
                  <div className="p-3 bg-sky-50/70 rounded-2xl border border-sky-200 text-xs space-y-1">
                    <span className="text-[#0F4C81] font-bold uppercase tracking-wider text-[11px] block">
                      Instruksi Pengembalian Fisik:
                    </span>
                    <p className="font-semibold text-slate-900">
                      {viewingDetailCase.returnShipping.returnAddress}
                    </p>
                    <p className="text-[11px] text-slate-600">
                      Penerima: <strong>{viewingDetailCase.returnShipping.recipientName || "-"}</strong>
                      {viewingDetailCase.returnShipping.recipientPhone
                        ? ` · ${viewingDetailCase.returnShipping.recipientPhone}`
                        : ""}
                    </p>
                    {viewingDetailCase.returnShipping.packagingInstructions && (
                      <p className="text-[11px] text-slate-600">
                        Kemasan: {viewingDetailCase.returnShipping.packagingInstructions}
                      </p>
                    )}
                    <p className="text-[11px] text-slate-600">
                      Ongkir retur ditanggung:{" "}
                      <strong>
                        {viewingDetailCase.returnShipping.shippingFeePayer === "CUSTOMER"
                          ? "Pembeli"
                          : viewingDetailCase.returnShipping.shippingFeePayer === "THIRD_PARTY"
                          ? "Platform"
                          : "Toko"}
                      </strong>
                    </p>
                  </div>
                )}

              {/* Return shipping info ONLY when customer actually submitted shipment */}
              {viewingDetailCase.returnShipping &&
                (viewingDetailCase.returnShipping.courierName ||
                  viewingDetailCase.returnShipping.trackingNumber ||
                  viewingDetailCase.returnShipping.shippedAt ||
                  viewingDetailCase.returnShipping.receivedByMerchant) && (
                <div className="p-3 bg-emerald-50/50 rounded-2xl border border-emerald-200/60 text-xs space-y-1">
                  <span className="text-emerald-800 font-bold uppercase tracking-wider text-[11px] block">Pengiriman Barang Retur Pembeli:</span>
                  <div className="flex flex-wrap items-center justify-between gap-2 mt-1">
                    <p className="font-semibold text-slate-800">
                      Kurir: {viewingDetailCase.returnShipping.courierName || "-"}
                    </p>
                    {viewingDetailCase.returnShipping.trackingNumber?.startsWith("http") ? (
                      <a
                        href={viewingDetailCase.returnShipping.trackingNumber}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-100 hover:bg-emerald-200 border border-emerald-300 px-2 py-0.5 rounded-lg"
                      >
                        <MapPin size={12} weight="bold" />
                        <span>Buka Link Pelacakan</span>
                      </a>
                    ) : (
                      <p className="font-mono font-bold text-emerald-700 bg-white px-2 py-0.5 rounded border border-emerald-200">
                        Info/Resi: {viewingDetailCase.returnShipping.trackingNumber || "-"}
                      </p>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1">
                    Status Diterima Toko:{" "}
                    <strong>
                      {viewingDetailCase.returnShipping.inspectedByMerchant
                        ? "SUDAH DITERIMA & LOLOS INSPEKSI"
                        : viewingDetailCase.returnShipping.receivedByMerchant
                        ? "SUDAH DITERIMA TOKO"
                        : "SEDANG DIKIRIM OLEH PEMBELI"}
                    </strong>
                  </p>
                </div>
              )}

              {/* Replacement shipping info if present */}
              {viewingDetailCase.replacementShipment && (
                <div className="p-3 bg-blue-50/50 rounded-2xl border border-blue-200/60 text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-blue-800 font-bold uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                      <Truck size={14} className="text-blue-600" />
                      <span>Pengiriman Unit Pengganti Baru (Rp0):</span>
                    </span>
                    <span className="font-bold text-[11px] px-2 py-0.5 rounded-full bg-blue-100 text-blue-800">
                      {viewingDetailCase.replacementShipment.shippingStatus === "DELIVERED"
                        ? "SUDAH DITERIMA"
                        : viewingDetailCase.replacementShipment.shippingStatus === "SHIPPED"
                        ? "SEDANG DIKIRIM"
                        : "MENUNGGU PENGIRIMAN"}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-neutral-muted text-[11px] block font-semibold">Metode &amp; Kurir:</span>
                      <strong className="text-slate-800">
                        {viewingDetailCase.replacementShipment.courierName ||
                          (viewingDetailCase.replacementShipment.shippingMethod === "KURIR_TOKO"
                            ? "Kurir Internal Toko"
                            : "Belum ditentukan")}
                      </strong>
                    </div>

                    <div>
                      <span className="text-neutral-muted text-[11px] block font-semibold">Nama Pengirim / Driver:</span>
                      <strong className="text-slate-800">
                        {viewingDetailCase.replacementShipment.driverName || "-"}
                      </strong>
                    </div>

                    <div>
                      <span className="text-neutral-muted text-[11px] block font-semibold">Nomor Telepon:</span>
                      <span className="font-mono text-slate-800 font-bold">
                        {viewingDetailCase.replacementShipment.driverPhone || "-"}
                      </span>
                    </div>

                    <div>
                      <span className="text-neutral-muted text-[11px] block font-semibold">Pelacakan / Status:</span>
                      {viewingDetailCase.replacementShipment.trackingUrl ? (
                        <a
                          href={viewingDetailCase.replacementShipment.trackingUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-100 hover:bg-emerald-200 border border-emerald-300 px-2 py-0.5 rounded-lg transition"
                        >
                          <MapPin size={12} weight="bold" />
                          <span>Buka Link Pelacakan</span>
                        </a>
                      ) : (
                        <span className="text-slate-600 text-[11px]">
                          {viewingDetailCase.replacementShipment.trackingNumber || "Belum ada resi"}
                        </span>
                      )}
                    </div>
                  </div>

                  {viewingDetailCase.replacementShipment.notes && (
                    <p className="text-[11px] text-slate-600 italic pt-1 border-t border-blue-200/50">
                      Catatan: {viewingDetailCase.replacementShipment.notes}
                    </p>
                  )}
                </div>
              )}

              {/* Audit trail events */}
              {viewingDetailCase.timeline && viewingDetailCase.timeline.length > 0 && (
                <div className="space-y-2">
                  <span className="text-slate-700 font-bold text-xs block">Riwayat Aktivitas &amp; Keputusan (Audit Trail)</span>
                  <div className="max-h-36 overflow-y-auto space-y-2 p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                    {viewingDetailCase.timeline.map((evt: any) => (
                      <div key={evt.id} className="flex items-start gap-2 text-[11px]">
                        <span className="w-2 h-2 rounded-full bg-blue-500 mt-1 shrink-0" />
                        <div>
                          <p className="font-semibold text-slate-800">{evt.title}</p>
                          <p className="text-slate-500">{evt.description}</p>
                          <span className="text-[11px] text-neutral-muted">{new Date(evt.timestamp).toLocaleString("id-ID")}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
                {(viewingDetailCase.mainStatus === "SUBMITTED" ||
                  viewingDetailCase.mainStatus === "UNDER_REVIEW") && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        const c = viewingDetailCase;
                        setViewingDetailCase(null);
                        setApprovingCase(c);
                        setChosenApprovalSolution(c.customerRequestedSolution || "REPLACEMENT");
                      }}
                      className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs cursor-pointer"
                    >
                      Setujui Penanganan
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const c = viewingDetailCase;
                        setViewingDetailCase(null);
                        setAltCase(c);
                        setAltSolution(
                          c.customerRequestedSolution === "REFUND" ? "REPLACEMENT" : "REFUND"
                        );
                      }}
                      className="px-3.5 py-2 bg-sky-light hover:bg-sky-light text-primary border border-sky font-bold rounded-xl text-xs cursor-pointer"
                    >
                      Tawarkan Alternatif
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const c = viewingDetailCase;
                        setViewingDetailCase(null);
                        setReqEvidenceCase(c);
                      }}
                      className="px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold rounded-xl text-xs cursor-pointer"
                    >
                      Minta Bukti
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const c = viewingDetailCase;
                        setViewingDetailCase(null);
                        setRejectingCase(c);
                      }}
                      className="px-3.5 py-2 bg-white hover:bg-rose-50 text-rose-700 border border-rose-300 font-bold rounded-xl text-xs cursor-pointer"
                    >
                      Tolak
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setViewingDetailCase(null)}
                  className="px-4 py-2 font-bold text-slate-600 hover:bg-slate-100 rounded-xl text-xs cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal: Form Inspeksi Fisik Barang Retur */}
      <AnimatePresence>
        {inspectingCase && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-xl max-w-lg w-full p-6 space-y-4 shadow-xl border border-slate-200"
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                  <Package size={18} className="text-blue-600" weight="bold" />
                  <span>Inspeksi Fisik Barang Retur: #{inspectingCase.caseNumber}</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setInspectingCase(null)}
                  className="text-neutral-muted hover:text-slate-700 cursor-pointer"
                >
                  <X size={16} weight="bold" />
                </button>
              </div>

              <p className="text-xs text-slate-600">
                Lakukan verifikasi kelengkapan kemasan, keutuhan segel, dan kecocokan nomor seri barang retur sebelum menyetujui pengembalian dana atau penggantian barang.
              </p>

              <form onSubmit={handleInspectionSubmit} className="space-y-4 text-xs">
                <div className="space-y-2 bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
                  <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-800">
                    <input
                      type="checkbox"
                      checked={inspectPackageIntact}
                      onChange={(e) => setInspectPackageIntact(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4"
                    />
                    <span>Kemasan / Box Asli Utuh &amp; Tidak Dirusak Sengaja</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-800">
                    <input
                      type="checkbox"
                      checked={inspectSealIntact}
                      onChange={(e) => setInspectSealIntact(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4"
                    />
                    <span>Segel Garansi / Stiker Segel Toko Utuh (Tidak dibongkar sendiri)</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-800">
                    <input
                      type="checkbox"
                      checked={inspectSerialMatched}
                      onChange={(e) => setInspectSerialMatched(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4"
                    />
                    <span>Nomor Seri / Serial Number Fisik Cocok dengan Catatan Penjualan</span>
                  </label>
                </div>

                <div className="space-y-1.5">
                  <span className="font-bold text-slate-700 block">Hasil Kesimpulan Inspeksi:</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setInspectionResultPass(true)}
                      className={`p-2.5 rounded-xl border text-center font-bold transition cursor-pointer ${
                        inspectionResultPass
                          ? "bg-emerald-50 border-emerald-500 text-emerald-800 ring-2 ring-emerald-400"
                          : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      ✓ Lolos Inspeksi QC
                    </button>
                    <button
                      type="button"
                      onClick={() => setInspectionResultPass(false)}
                      className={`p-2.5 rounded-xl border text-center font-bold transition cursor-pointer ${
                        !inspectionResultPass
                          ? "bg-rose-50 border-rose-500 text-rose-800 ring-2 ring-rose-400"
                          : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      ✕ Gagal / Ditolak
                    </button>
                  </div>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Catatan Hasil Pemeriksaan:</label>
                  <textarea
                    rows={3}
                    value={inspectionNotes}
                    onChange={(e) => setInspectionNotes(e.target.value)}
                    placeholder="Contoh: Unit dicek fisik sesuai laporan pembeli, motor fan macet, segel utuh..."
                    className="text-base sm:text-sm w-full p-2.5 border border-slate-200 rounded-xl"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setInspectingCase(null)}
                    className="px-4 py-2 font-bold text-slate-600 hover:bg-slate-100 rounded-xl"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className={`px-5 py-2 font-bold text-white rounded-xl shadow-sm ${
                      inspectionResultPass ? "bg-emerald-600 hover:bg-emerald-700" : "bg-rose-600 hover:bg-rose-700"
                    }`}
                  >
                    {inspectionResultPass ? "Simpan & Loloskan Barang" : "Tolak Hasil Inspeksi"}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal: Kirim Unit Pengganti Baru (Rp0 Garansi Toko) */}
      <AnimatePresence>
        {shippingReplacementCase && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-xl max-w-lg w-full p-6 space-y-4 shadow-xl border border-slate-200"
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                  <Truck size={18} className="text-blue-600" weight="bold" />
                  <span>Kirim Unit Pengganti Baru: #{shippingReplacementCase.caseNumber}</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setShippingReplacementCase(null)}
                  className="text-neutral-muted hover:text-slate-700 cursor-pointer"
                >
                  <X size={16} weight="bold" />
                </button>
              </div>

              <div className="p-3 bg-blue-50 rounded-2xl border border-blue-100 text-xs space-y-1">
                <p className="font-bold text-blue-900">Ketentuan Garansi Toko:</p>
                <p className="text-blue-800 text-[11px] leading-relaxed">
                  Pengiriman unit baru 100% <strong>Bebas Ongkir (Rp0)</strong> bagi pembeli. Anda dapat menggunakan armada instan dalam kota via GoSend (dengan link Live Tracking Gojek) atau Kurir Internal Toko.
                </p>
              </div>

              <form onSubmit={handleShipReplacementSubmit} className="space-y-4 text-xs">
                <div>
                  <label className="font-bold text-slate-700 block mb-1.5">Metode Pengiriman:</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setShippingMethod("GOSEND")}
                      className={`p-3 rounded-2xl border text-left flex flex-col gap-1 cursor-pointer transition ${
                        shippingMethod === "GOSEND"
                          ? "border-emerald-500 bg-emerald-50/50 ring-2 ring-emerald-500/20"
                          : "border-slate-200 bg-slate-50 hover:bg-slate-100"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900 text-xs">GoSend Instant</span>
                        <span className="text-[11px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded">Live Link</span>
                      </div>
                      <p className="text-[11px] text-slate-500">Live link tracking Gojek agar pembeli memantau kurir secara real-time</p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShippingMethod("KURIR_TOKO")}
                      className={`p-3 rounded-2xl border text-left flex flex-col gap-1 cursor-pointer transition ${
                        shippingMethod === "KURIR_TOKO"
                          ? "border-blue-500 bg-blue-50/50 ring-2 ring-blue-500/20"
                          : "border-slate-200 bg-slate-50 hover:bg-slate-100"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900 text-xs">Kurir Toko</span>
                        <span className="text-[11px] font-bold text-blue-700 bg-blue-100 px-1.5 py-0.5 rounded">Internal</span>
                      </div>
                      <p className="text-[11px] text-slate-500">Diantar armada / staf kurir toko dengan kontak WhatsApp</p>
                    </button>
                  </div>
                </div>

                {shippingMethod === "GOSEND" ? (
                  <div className="space-y-3">
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">
                        1. Link Live Tracking Gojek (GoSend):
                      </label>
                      <input
                        type="url"
                        required
                        value={gojekTrackingUrl}
                        onChange={(e) => setGojekTrackingUrl(e.target.value)}
                        placeholder="https://gjk.id/track/..."
                        className="w-full p-2.5 border border-slate-200 rounded-xl font-mono text-base sm:text-sm"
                      />
                      <p className="text-[11px] text-neutral-muted mt-1">
                        Pelanggan dapat langsung membuka tautan ini untuk melacak kurir Gojek secara real-time.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="font-bold text-slate-700 block mb-1">2. Nama Driver Gojek:</label>
                        <input
                          type="text"
                          required
                          value={driverName}
                          onChange={(e) => setDriverName(e.target.value)}
                          placeholder="Contoh: Pak Joko (Driver GoSend)"
                          className="w-full p-2.5 border border-slate-200 rounded-xl text-base sm:text-sm"
                        />
                      </div>
                      <div>
                        <label className="font-bold text-slate-700 block mb-1">3. Nomor Telepon Driver:</label>
                        <input
                          type="text"
                          required
                          value={driverPhone}
                          onChange={(e) => setDriverPhone(e.target.value)}
                          placeholder="0812-3456-7890"
                          className="w-full p-2.5 border border-slate-200 rounded-xl text-base sm:text-sm font-mono"
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="font-bold text-slate-700 block mb-1">1. Nama Pengirim / Kurir Toko:</label>
                        <input
                          type="text"
                          required
                          value={driverName}
                          onChange={(e) => setDriverName(e.target.value)}
                          placeholder="Contoh: Budi Santoso (Kurir Toko)"
                          className="w-full p-2.5 border border-slate-200 rounded-xl text-base sm:text-sm"
                        />
                      </div>
                      <div>
                        <label className="font-bold text-slate-700 block mb-1">2. Nomor Telepon Kurir Toko:</label>
                        <input
                          type="text"
                          required
                          value={driverPhone}
                          onChange={(e) => setDriverPhone(e.target.value)}
                          placeholder="0813-9876-5432"
                          className="w-full p-2.5 border border-slate-200 rounded-xl text-base sm:text-sm font-mono"
                        />
                      </div>
                    </div>
                    <p className="text-[11px] text-neutral-muted mt-0.5">
                      Pengiriman oleh staf/armada internal toko. Pembeli dapat langsung menghubungi kurir via telepon/WhatsApp.
                    </p>
                  </div>
                )}

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Catatan Pengiriman:</label>
                  <textarea
                    rows={2}
                    value={shippingNotes}
                    onChange={(e) => setShippingNotes(e.target.value)}
                    placeholder="Contoh: Unit baru tersegel resmi, mohon dicek bersama driver saat serah terima."
                    className="w-full p-2.5 border border-slate-200 rounded-xl text-base sm:text-sm"
                  />
                </div>

                <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between text-xs">
                  <span className="text-slate-600 font-semibold">Biaya Kirim Pembeli:</span>
                  <span className="text-emerald-700 font-extrabold text-sm">Rp0 (Garansi Toko)</span>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShippingReplacementCase(null)}
                    className="px-4 py-2 font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-sm cursor-pointer"
                  >
                    Kirim Unit Sekarang
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
