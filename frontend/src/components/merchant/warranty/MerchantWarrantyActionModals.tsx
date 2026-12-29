"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Star, Package, FilePlus } from "@phosphor-icons/react";

import type { AfterSalesSolutionType } from "@/types/afterSales";

export interface MerchantWarrantyActionModalsProps {
  [key: string]: any;
}

export function MerchantWarrantyActionModals(props: MerchantWarrantyActionModalsProps) {
  const {
    viewingReview,
    setViewingReview,
    replyingReview,
    setReplyingReview,
    replyText,
    setReplyText,
    isSubmittingReply,
    handleReplySubmit,
    approvingCase,
    setApprovingCase,
    chosenApprovalSolution,
    setChosenApprovalSolution,
    approvalNote,
    setApprovalNote,
    requiresPhysicalReturn,
    setRequiresPhysicalReturn,
    noReturnReason,
    setNoReturnReason,
    returnAddress,
    setReturnAddress,
    recipientName,
    setRecipientName,
    recipientPhone,
    setRecipientPhone,
    packagingInstructions,
    setPackagingInstructions,
    returnShippingFeePayer,
    setReturnShippingFeePayer,
    handleApproveSubmit,
    receivingCase,
    setReceivingCase,
    receiptStaffName,
    setReceiptStaffName,
    receiptQuantity,
    setReceiptQuantity,
    receiptPackageCondition,
    setReceiptPackageCondition,
    receiptNotes,
    setReceiptNotes,
    handleReceiptSubmit,
    reqEvidenceCase,
    setReqEvidenceCase,
    reqEvidenceReason,
    setReqEvidenceReason,
    handleRequestEvidenceSubmit,
    completingCase,
    setCompletingCase,
    completionEvidenceRef,
    setCompletionEvidenceRef,
    handleCompleteCaseSubmit,
    rejectingCase,
    setRejectingCase,
    rejectionReason,
    setRejectionReason,
    handleRejectSubmit,
    altCase,
    setAltCase,
    altSolution,
    setAltSolution,
    altNote,
    setAltNote,
    handleAltSubmit,
  } = props;

  return (
    <>
      {/* Modal: Detail Ulasan (M08 Detail Card) */}
      <AnimatePresence>
        {viewingReview && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-xl max-w-lg w-full p-6 space-y-4 shadow-xl border border-slate-200"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md">
                    {viewingReview.target_type === "PRODUCT" ? "Detail Ulasan Produk" : "Detail Ulasan Toko"}
                  </span>
                  <h3 className="font-bold text-sm text-slate-900 mt-1">
                    Ulasan dari {viewingReview.customer_display_name || "Pelanggan Servio"}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setViewingReview(null)}
                  className="p-1.5 text-neutral-muted hover:text-slate-700 rounded-xl cursor-pointer"
                >
                  <X size={18} weight="bold" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
                <div>
                  <span className="text-[11px] text-neutral-muted uppercase font-semibold block">Target Penilaian</span>
                  <p className="font-bold text-slate-800">{viewingReview.target_type} • {viewingReview.target_id}</p>
                </div>
                <div>
                  <span className="text-[11px] text-neutral-muted uppercase font-semibold block">Nomor Pesanan</span>
                  <p className="font-mono font-bold text-slate-800">
                    {viewingReview.source_order_id || "—"}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-neutral-muted uppercase font-semibold block">Tanggal Order</span>
                  <p className="font-semibold text-slate-700">
                    {viewingReview.ordered_at
                      ? new Date(viewingReview.ordered_at).toLocaleDateString("id-ID", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })
                      : "—"}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-neutral-muted uppercase font-semibold block">Tanggal Ulasan</span>
                  <p className="font-semibold text-slate-700">
                    {new Date(viewingReview.submitted_at || viewingReview.created_at || "").toLocaleDateString(
                      "id-ID",
                      { day: "2-digit", month: "short", year: "numeric" }
                    )}
                  </p>
                </div>
              </div>

              <div className="p-3.5 bg-amber-50/50 rounded-2xl border border-amber-200/70 space-y-2 text-xs">
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      size={16}
                      weight={s <= viewingReview.rating ? "fill" : "regular"}
                      className={s <= viewingReview.rating ? "text-amber-400" : "text-slate-300"}
                    />
                  ))}
                  <span className="font-bold text-slate-900 ml-1">{viewingReview.rating}.0 / 5.0</span>
                </div>
                <p className="text-slate-700 leading-relaxed">
                  {viewingReview.review_text || "Tidak ada komentar tertulis."}
                </p>
              </div>

              {viewingReview.reply && (
                <div className="p-3.5 bg-blue-50 rounded-2xl border border-blue-200 text-xs space-y-1">
                  <span className="font-bold text-blue-900 block">Balasan Resmi Toko:</span>
                  <p className="text-slate-700">
                    {viewingReview.reply.reply_text || viewingReview.reply.text}
                  </p>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    const target = viewingReview;
                    setViewingReview(null);
                    setReplyingReview(target);
                    setReplyText(target.reply?.reply_text || target.reply?.text || "");
                  }}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs cursor-pointer"
                >
                  {viewingReview.reply ? "Edit Balasan" : "Balas Ulasan"}
                </button>
                <button
                  type="button"
                  onClick={() => setViewingReview(null)}
                  className="px-4 py-2 font-bold text-slate-600 hover:bg-slate-100 rounded-xl text-xs cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal: Balas / Edit Balasan Ulasan (M08) */}
      <AnimatePresence>
        {replyingReview && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl border border-slate-200"
            >
              <h3 className="font-bold text-sm text-slate-900">
                {replyingReview.reply ? "Edit Balasan Resmi Toko" : "Balas Ulasan Pelanggan"}
              </h3>
              <p className="text-xs text-slate-600">
                Balasan Anda akan tampil secara publik di bawah ulasan pelanggan pada halaman produk / profil toko.
              </p>
              <form onSubmit={handleReplySubmit} className="space-y-4 text-xs">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Isi Balasan Resmi (Wajib):</label>
                  <textarea
                    rows={4}
                    required
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Terima kasih atas kepercayaan Anda berbelanja di toko kami..."
                    className="text-base sm:text-sm w-full p-2.5 border border-slate-200 rounded-xl"
                  />
                </div>
                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setReplyingReview(null)}
                    className="px-4 py-2 font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingReply}
                    className="px-5 py-2 font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-sm cursor-pointer disabled:opacity-50"
                  >
                    {isSubmittingReply ? "Menyimpan..." : "Simpan Balasan"}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal: Setujui Kasus & Instruksi Retur Fisik */}
      <AnimatePresence>
        {approvingCase && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-xl max-w-lg w-full p-6 space-y-4 shadow-xl border border-slate-200 my-8"
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="font-bold text-sm text-slate-900">
                  Persetujuan Penanganan: #{approvingCase.caseNumber}
                </h3>
                <button
                  type="button"
                  onClick={() => setApprovingCase(null)}
                  className="text-neutral-muted hover:text-slate-700 cursor-pointer"
                >
                  <X size={16} weight="bold" />
                </button>
              </div>

              <form onSubmit={handleApproveSubmit} className="space-y-4 text-xs">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Pilih Solusi Penanganan Disetujui:</label>
                  <select
                    value={chosenApprovalSolution}
                    onChange={(e) => setChosenApprovalSolution(e.target.value as AfterSalesSolutionType)}
                    className="text-base sm:text-sm w-full p-2.5 border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="REPLACEMENT">Penggantian Barang Baru (Replacement)</option>
                    <option value="REFUND">Pengembalian Dana (Refund)</option>
                    <option value="REPAIR">Perbaikan (Repair)</option>
                  </select>
                </div>

                {/* Bagian B: Apakah Barang Perlu Dikembalikan Secara Fisik? */}
                <div className="p-3.5 bg-blue-50/60 rounded-2xl border border-blue-200/80 space-y-3">
                  <span className="font-bold text-blue-950 block text-xs">
                    Apakah Barang Perlu Dikembalikan Secara Fisik?
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <label
                      className={`p-2.5 rounded-xl border text-center font-bold cursor-pointer transition ${
                        requiresPhysicalReturn
                          ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                          : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      <input
                        type="radio"
                        name="requiresPhysicalReturn"
                        checked={requiresPhysicalReturn}
                        onChange={() => setRequiresPhysicalReturn(true)}
                        className="sr-only"
                      />
                      Ya, Wajib Dikirim Balik
                    </label>
                    <label
                      className={`p-2.5 rounded-xl border text-center font-bold cursor-pointer transition ${
                        !requiresPhysicalReturn
                          ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                          : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      <input
                        type="radio"
                        name="requiresPhysicalReturn"
                        checked={!requiresPhysicalReturn}
                        onChange={() => setRequiresPhysicalReturn(false)}
                        className="sr-only"
                      />
                      Tidak Perlu Dikirim Balik
                    </label>
                  </div>

                  {requiresPhysicalReturn ? (
                    <div className="space-y-2.5 pt-2 border-t border-blue-200/60">
                      <div>
                        <label className="font-bold text-slate-700 block mb-1">Alamat Resmi Pengembalian Toko:</label>
                        <textarea
                          rows={2}
                          required
                          value={returnAddress}
                          onChange={(e) => setReturnAddress(e.target.value)}
                          className="text-base sm:text-sm w-full p-2 border border-slate-200 rounded-xl bg-white"
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <label className="font-bold text-slate-700 block mb-1">Nama Penerima Toko:</label>
                          <input
                            type="text"
                            required
                            value={recipientName}
                            onChange={(e) => setRecipientName(e.target.value)}
                            className="text-base sm:text-sm w-full p-2 border border-slate-200 rounded-xl bg-white"
                          />
                        </div>
                        <div>
                          <label className="font-bold text-slate-700 block mb-1">No. Telp Penerima:</label>
                          <input
                            type="text"
                            required
                            value={recipientPhone}
                            onChange={(e) => setRecipientPhone(e.target.value)}
                            className="text-base sm:text-sm w-full p-2 border border-slate-200 rounded-xl bg-white"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="font-bold text-slate-700 block mb-1">Instruksi Pengemasan untuk Pembeli:</label>
                        <input
                          type="text"
                          value={packagingInstructions}
                          onChange={(e) => setPackagingInstructions(e.target.value)}
                          className="text-base sm:text-sm w-full p-2 border border-slate-200 rounded-xl bg-white"
                        />
                      </div>
                      <div>
                        <label className="font-bold text-slate-700 block mb-1">Penanggung Ongkos Kirim Pengembalian:</label>
                        <select
                          value={returnShippingFeePayer}
                          onChange={(e) => setReturnShippingFeePayer(e.target.value as "MERCHANT" | "CUSTOMER")}
                          className="text-base sm:text-sm w-full p-2 border border-slate-200 rounded-xl bg-white font-semibold"
                        >
                          <option value="MERCHANT">Ditanggung Penjual (Merchant Reimburse / Free)</option>
                          <option value="CUSTOMER">Ditanggung Pembeli (Customer)</option>
                        </select>
                      </div>
                    </div>
                  ) : (
                    <div className="pt-2 border-t border-blue-200/60">
                      <label className="font-bold text-slate-700 block mb-1">Alasan Barang Tidak Perlu Dikirim Balik:</label>
                      <input
                        type="text"
                        required
                        value={noReturnReason}
                        onChange={(e) => setNoReturnReason(e.target.value)}
                        placeholder="Contoh: Komponen cacat telah diverifikasi via foto tanpa perlu pengiriman fisik."
                        className="text-base sm:text-sm w-full p-2 border border-slate-200 rounded-xl bg-white"
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Catatan Persetujuan untuk Pembeli:</label>
                  <textarea
                    rows={2}
                    value={approvalNote}
                    onChange={(e) => setApprovalNote(e.target.value)}
                    placeholder="Contoh: Pengajuan Anda telah disetujui..."
                    className="text-base sm:text-sm w-full p-2.5 border border-slate-200 rounded-xl"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setApprovingCase(null)}
                    className="px-4 py-2 font-bold text-slate-600 hover:bg-slate-100 rounded-xl"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 font-bold bg-emerald-600 text-white rounded-xl shadow-sm cursor-pointer"
                  >
                    Konfirmasi Persetujuan
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal: Konfirmasi Paket Retur Diterima (confirmReturnReceipt) */}
      <AnimatePresence>
        {receivingCase && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl border border-slate-200"
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                  <Package size={18} className="text-blue-600" weight="bold" />
                  <span>Konfirmasi Paket Retur Diterima: #{receivingCase.caseNumber}</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setReceivingCase(null)}
                  className="text-neutral-muted hover:text-slate-700 cursor-pointer"
                >
                  <X size={16} weight="bold" />
                </button>
              </div>

              <p className="text-xs text-slate-600">
                Konfirmasikan bahwa paket kiriman pengembalian dari pembeli telah sampai di alamat toko Anda.
              </p>

              <form onSubmit={handleReceiptSubmit} className="space-y-3 text-xs">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Nama Penerima / Staff Gudang:</label>
                  <input
                    type="text"
                    required
                    value={receiptStaffName}
                    onChange={(e) => setReceiptStaffName(e.target.value)}
                    className="text-base sm:text-sm w-full p-2.5 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Jumlah Unit Diterima:</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={receiptQuantity}
                    onChange={(e) => setReceiptQuantity(parseInt(e.target.value, 10) || 1)}
                    className="text-base sm:text-sm w-full p-2.5 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Kondisi Kemasan Awal:</label>
                  <select
                    value={receiptPackageCondition}
                    onChange={(e) => setReceiptPackageCondition(e.target.value)}
                    className="text-base sm:text-sm w-full p-2.5 border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="BAIK_TERSEGEL">Baik &amp; Tersegel Rapi</option>
                    <option value="KEMASAN_RUSAK">Kemasan Luar Penyok / Rusak</option>
                    <option value="KEMASAN_TERBUKA">Kemasan Terbuka / Segel Sobek</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Catatan Penerimaan:</label>
                  <input
                    type="text"
                    value={receiptNotes}
                    onChange={(e) => setReceiptNotes(e.target.value)}
                    placeholder="Contoh: Paket diterima utuh via kurir JNE..."
                    className="text-base sm:text-sm w-full p-2.5 border border-slate-200 rounded-xl"
                  />
                </div>
                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setReceivingCase(null)}
                    className="px-4 py-2 font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-sm cursor-pointer"
                  >
                    Konfirmasi Penerimaan Paket
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal: Minta Bukti Tambahan (REQUEST_EVIDENCE) */}
      <AnimatePresence>
        {reqEvidenceCase && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl border border-slate-200"
            >
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <FilePlus size={18} className="text-amber-600" weight="bold" />
                <span>Minta Bukti Tambahan: #{reqEvidenceCase.caseNumber}</span>
              </h3>
              <p className="text-xs text-slate-600">
                Status kasus akan berubah menjadi <strong>UNDER_REVIEW (Menunggu Informasi Customer)</strong> hingga pembeli mengunggah bukti yang diminta.
              </p>
              <form onSubmit={handleRequestEvidenceSubmit} className="space-y-4 text-xs">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Rincian Bukti yang Diminta (Wajib):</label>
                  <textarea
                    rows={3}
                    required
                    value={reqEvidenceReason}
                    onChange={(e) => setReqEvidenceReason(e.target.value)}
                    placeholder="Contoh: Mohon lampirkan foto label nomor seri pada bagian belakang kompresor dan video saat dinyalakan..."
                    className="text-base sm:text-sm w-full p-2.5 border border-slate-200 rounded-xl"
                  />
                </div>
                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setReqEvidenceCase(null)}
                    className="px-4 py-2 font-bold text-slate-600 hover:bg-slate-100 rounded-xl"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 font-bold bg-amber-600 text-white rounded-xl shadow-sm"
                  >
                    Kirim Permintaan Bukti
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal: Selesaikan Kasus (completeCase) */}
      <AnimatePresence>
        {completingCase && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl border border-slate-200"
            >
              <h3 className="font-bold text-sm text-slate-900">
                Selesaikan Kasus Purnajual: #{completingCase.caseNumber}
              </h3>
              <p className="text-xs text-slate-600">
                Masukkan referensi bukti penyelesaian otoritatif (mis. nomor resi pengiriman pengganti atau referensi pencairan refund).
              </p>
              <form onSubmit={handleCompleteCaseSubmit} className="space-y-4 text-xs">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Referensi Bukti Penyelesaian (evidence_ref):</label>
                  <input
                    type="text"
                    required
                    value={completionEvidenceRef}
                    onChange={(e) => setCompletionEvidenceRef(e.target.value)}
                    placeholder="Contoh: RESI-JNE-88291022 / REF-FIN-001"
                    className="text-base sm:text-sm w-full p-2.5 border border-slate-200 rounded-xl"
                  />
                </div>
                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setCompletingCase(null)}
                    className="px-4 py-2 font-bold text-slate-600 hover:bg-slate-100 rounded-xl"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 font-bold bg-emerald-600 text-white rounded-xl shadow-sm"
                  >
                    Konfirmasi Selesai
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal: Tolak dengan Alasan */}
      <AnimatePresence>
        {rejectingCase && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl border border-slate-200"
            >
              <h3 className="font-bold text-sm text-slate-900">
                Tolak Pengajuan: #{rejectingCase.caseNumber}
              </h3>
              <p className="text-xs text-slate-600">
                Alasan penolakan wajib dituliskan dengan jelas dan akan dapat dibaca langsung oleh Customer.
              </p>
              <form onSubmit={handleRejectSubmit} className="space-y-4 text-xs">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Alasan Penolakan Sah (Wajib):</label>
                  <textarea
                    rows={4}
                    required
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    placeholder="Tuliskan bukti fisik atau ketentuan garansi yang tidak terpenuhi..."
                    className="text-base sm:text-sm w-full p-2.5 border border-slate-200 rounded-xl"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setRejectingCase(null)}
                    className="px-4 py-2 font-bold text-slate-600 hover:bg-slate-100 rounded-xl"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 font-bold bg-rose-600 text-white rounded-xl shadow-sm"
                  >
                    Kirim Penolakan
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal: Tawarkan Solusi Alternatif */}
      <AnimatePresence>
        {altCase && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl border border-slate-200"
            >
              <h3 className="font-bold text-sm text-slate-900">
                Tawarkan Solusi Alternatif: #{altCase.caseNumber}
              </h3>
              <p className="text-xs text-slate-600">
                Customer meminta: <strong>{altCase.customerRequestedSolution}</strong>. Anda dapat mengusulkan alternatif yang wajib disetujui Customer.
              </p>
              <form onSubmit={handleAltSubmit} className="space-y-4 text-xs">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Usulan Solusi Anda:</label>
                  <select
                    value={altSolution}
                    onChange={(e) => setAltSolution(e.target.value as AfterSalesSolutionType)}
                    className="text-base sm:text-sm w-full p-2.5 border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="REPLACEMENT">Tukar dengan Unit Baru (Replacement)</option>
                    <option value="REFUND">Pengembalian Dana (Refund)</option>
                    <option value="REPAIR">Perbaikan Sparepart (Repair)</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Penjelasan &amp; Alasan Tawaran (Wajib):</label>
                  <textarea
                    rows={3}
                    required
                    value={altNote}
                    onChange={(e) => setAltNote(e.target.value)}
                    placeholder="Contoh: Kami menyarankan menukar ke seri original tanpa biaya tambahan..."
                    className="text-base sm:text-sm w-full p-2.5 border border-slate-200 rounded-xl"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setAltCase(null)}
                    className="px-4 py-2 font-bold text-slate-600 hover:bg-slate-100 rounded-xl"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 font-bold bg-primary text-white rounded-xl shadow-sm"
                  >
                    Kirim Tawaran Alternatif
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
