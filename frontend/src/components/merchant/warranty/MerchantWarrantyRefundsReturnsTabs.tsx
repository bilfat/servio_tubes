"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Bank,
  ArrowsClockwise,
  MagnifyingGlass,
  Eye,
  Clock,
  CheckCircle,
  Truck,
  SlidersHorizontal,
  ChatCircleDots,
  ArrowSquareOut,
} from "@phosphor-icons/react";
import type { AfterSalesCase } from "@/types/afterSales";
import { DataTable, DataTableColumn } from "@/components/ui/DataTable";

export interface MerchantWarrantyRefundsReturnsTabsProps {
  [key: string]: any;
}

export function MerchantWarrantyRefundsReturnsTabs(props: MerchantWarrantyRefundsReturnsTabsProps) {
  const {
    activeTab,
    merchantRefunds,
    merchantReturns,
    filteredRefunds,
    filteredReturns,
    searchQuery,
    setSearchQuery,
    returnStatusFilter,
    setReturnStatusFilter,
    refundStatusFilter,
    setRefundStatusFilter,
    setToastMsg,
    merchantCompleteCase,
    setApprovingCase,
    setChosenApprovalSolution,
    setRequiresPhysicalReturn,
    setNoReturnReason,
    setReceivingCase,
    setReceiptStaffName,
    setReceiptQuantity,
    setReceiptPackageCondition,
    setReceiptNotes,
    setRejectingCase,
    setCompletingCase,
    setCompletionEvidenceRef,
    setViewingDetailCase,
    setInspectingCase,
    setInspectPackageIntact,
    setInspectSealIntact,
    setInspectSerialMatched,
    setInspectionNotes,
    setInspectionResultPass,
    setShippingReplacementCase,
    setShippingMethod,
    setGojekTrackingUrl,
    setDriverName,
    setDriverPhone,
    setShippingNotes,
  } = props;

  return (
    <>
        {/* TAB 2: REFUND */}
        {activeTab === "refunds" && (
          <div className="space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200">
              <div>
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Bank size={18} className="text-rose-600" />
                  <span>Daftar Permohonan Refund Produk</span>
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Tindak lanjuti permohonan pengembalian dana dari pembeli produk dengan persetujuan refund, penawaran unit alternatif, atau penolakan beralasan.
                </p>
              </div>

              <div className="relative">
                <MagnifyingGlass size={15} className="absolute left-3 top-2.5 text-neutral-muted" />
                <input
                  type="text"
                  placeholder="Cari nomor klaim / customer..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full sm:w-64 pl-8 pr-3 py-1.5 text-base sm:text-sm rounded-xl border border-slate-200"
                />
              </div>
            </div>

            {/* Sub-tab Status Filters */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {[
                { id: "ALL", label: "Semua", count: merchantRefunds.length },
                { id: "SUBMITTED", label: "Menunggu Respon", count: merchantRefunds.filter((c: any) => c.mainStatus === "SUBMITTED").length },
                { id: "UNDER_REVIEW", label: "Ditinjau / Info", count: merchantRefunds.filter((c: any) => c.mainStatus === "UNDER_REVIEW").length },
                { id: "IN_RESOLUTION", label: "Proses Refund", count: merchantRefunds.filter((c: any) => c.mainStatus === "IN_RESOLUTION").length },
                { id: "COMPLETED", label: "Selesai", count: merchantRefunds.filter((c: any) => c.mainStatus === "COMPLETED").length },
                { id: "REJECTED", label: "Ditolak", count: merchantRefunds.filter((c: any) => c.mainStatus === "REJECTED").length },
              ].map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setRefundStatusFilter(st.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    refundStatusFilter === st.id
                      ? "bg-rose-600 text-white shadow-xs"
                      : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <span>{st.label}</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[11px] ${
                      refundStatusFilter === st.id
                        ? "bg-rose-800 text-rose-100"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {st.count}
                  </span>
                </button>
              ))}
            </div>

            <DataTable<AfterSalesCase>
              data={filteredRefunds}
              rowKey={(c: any) => c.id}
              emptyTitle="Belum Ada Pengajuan Pengembalian Dana"
              emptyDescription="Belum ada permohonan pengembalian dana barang yang sesuai dengan filter ini."
              onRowClick={(c: any) => setViewingDetailCase(c)}
              columns={[
                {
                  key: "case",
                  header: "No. Kasus & Pesanan",
                  render: (c: any) => (
                    <div>
                      <p className="font-mono font-bold text-xs text-slate-900">#{c.caseNumber}</p>
                      {c.sourceOrderNumber ? (
                        <Link
                          href={`/merchant/orders?tab=SELESAI&search=${encodeURIComponent(c.sourceOrderNumber)}`}
                          onClick={(e) => e.stopPropagation()}
                          className="font-mono text-[11px] text-[#0F4C81] hover:underline inline-flex items-center gap-1"
                        >
                          <span>Order #{c.sourceOrderNumber}</span>
                          <ArrowSquareOut size={10} weight="bold" />
                        </Link>
                      ) : (
                        <p className="font-mono text-[11px] text-slate-500">Order #-</p>
                      )}
                    </div>
                  ),
                },
                {
                  key: "item",
                  header: "Produk & Pembeli",
                  render: (c: any) => (
                    <div className="min-w-[180px] max-w-[240px]">
                      <p className="font-bold text-xs text-slate-900 line-clamp-1">{c.itemTitle}</p>
                      <p className="text-[11px] text-slate-500">{c.customerName || "Pembeli"}</p>
                    </div>
                  ),
                },
                {
                  key: "reason",
                  header: "Alasan",
                  render: (c: any) => <p className="text-xs text-slate-600 line-clamp-2 max-w-xs">{c.issueReason || c.issueDescription || "-"}</p>,
                },
                {
                  key: "status",
                  header: "Status",
                  align: "center",
                  render: (c: any) => {
                    const isOverdue = c.slaDeadlineAt && new Date(c.slaDeadlineAt).getTime() < Date.now() && ["SUBMITTED", "UNDER_REVIEW"].includes(c.mainStatus);
                    const tone =
                      c.mainStatus === "COMPLETED"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : c.mainStatus === "REJECTED"
                        ? "bg-rose-50 text-rose-700 border-rose-200"
                        : isOverdue
                        ? "bg-amber-50 text-amber-800 border-amber-300"
                        : "bg-sky-50 text-[#0F4C81] border-sky-200";
                    return (
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${tone}`}>
                        {isOverdue ? "Lewat Batas Waktu" : c.mainStatus}
                      </span>
                    );
                  },
                },
                {
                  key: "actions",
                  header: "Aksi",
                  align: "right",
                  render: (c: any) => (
                    <div className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      {(c.mainStatus === "SUBMITTED" || c.mainStatus === "UNDER_REVIEW") && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setApprovingCase(c);
                              setChosenApprovalSolution("REFUND");
                              setRequiresPhysicalReturn(false);
                              setNoReturnReason("Pengembalian dana disetujui tanpa pengiriman fisik kembali.");
                            }}
                            className="h-7 px-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer"
                          >
                            Setujui
                          </button>
                          <button
                            type="button"
                            onClick={() => setRejectingCase(c)}
                            className="h-7 px-2 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 text-[11px] font-bold cursor-pointer"
                          >
                            Tolak
                          </button>
                        </>
                      )}
                      {c.mainStatus === "IN_RESOLUTION" && c.chosenSolution === "REFUND" && (
                        <button
                          type="button"
                          onClick={() => {
                            setCompletingCase(c);
                            setCompletionEvidenceRef("");
                          }}
                          className="h-7 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                        >
                          Selesaikan
                        </button>
                      )}
                      {c.sourceOrderNumber && (
                        <Link
                          href={`/merchant/orders?tab=SELESAI&search=${encodeURIComponent(c.sourceOrderNumber)}`}
                          className="h-7 px-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[#0F4C81] text-[11px] font-bold inline-flex items-center gap-1"
                          title="Buka pesanan asal di Pesanan Toko"
                        >
                          <span>Pesanan</span>
                          <ArrowSquareOut size={11} weight="bold" />
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={() => setViewingDetailCase(c)}
                        className="h-7 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                      >
                        <Eye size={12} weight="bold" />
                        <span>Detail</span>
                      </button>
                    </div>
                  ),
                },
              ] as DataTableColumn<AfterSalesCase>[]}
            />
          </div>
        )}

        {/* TAB 3: RETUR BARANG */}
        {activeTab === "returns" && (
          <div className="space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200">
              <div>
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <ArrowsClockwise size={18} className="text-blue-600" />
                  <span>Daftar Permintaan Retur &amp; Ganti Unit</span>
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Kelola pengembalian barang fisik dari pembeli, verifikasi kedatangan paket kurir, inspeksi kondisi QC fisik, dan selesaikan penggantian unit baru.
                </p>
              </div>

              <div className="relative">
                <MagnifyingGlass size={15} className="absolute left-3 top-2.5 text-neutral-muted" />
                <input
                  type="text"
                  placeholder="Cari nomor kasus / item / order..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full sm:w-64 pl-8 pr-3 py-1.5 text-base sm:text-sm rounded-xl border border-slate-200"
                />
              </div>
            </div>

            {/* Sub-tab Status Filters */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {[
                { id: "ALL", label: "Semua", count: merchantReturns.length },
                { id: "SUBMITTED", label: "Menunggu Respon", count: merchantReturns.filter((c: any) => c.mainStatus === "SUBMITTED").length },
                { id: "AWAITING_RETURN", label: "Menunggu Kirim", count: merchantReturns.filter((c: any) => c.mainStatus === "AWAITING_RETURN").length },
                { id: "UNDER_REVIEW", label: "Sedang Diperiksa", count: merchantReturns.filter((c: any) => c.mainStatus === "UNDER_REVIEW").length },
                { id: "IN_RESOLUTION", label: "Ganti Unit / Resolusi", count: merchantReturns.filter((c: any) => c.mainStatus === "IN_RESOLUTION").length },
                { id: "COMPLETED", label: "Selesai", count: merchantReturns.filter((c: any) => c.mainStatus === "COMPLETED").length },
                { id: "REJECTED", label: "Ditolak", count: merchantReturns.filter((c: any) => c.mainStatus === "REJECTED").length },
              ].map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setReturnStatusFilter(st.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    returnStatusFilter === st.id
                      ? "bg-blue-600 text-white shadow-xs"
                      : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <span>{st.label}</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[11px] ${
                      returnStatusFilter === st.id
                        ? "bg-blue-800 text-blue-100"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {st.count}
                  </span>
                </button>
              ))}
            </div>

            <DataTable<AfterSalesCase>
              data={filteredReturns}
              rowKey={(c: any) => c.id}
              emptyTitle="Belum Ada Permintaan Retur Barang"
              emptyDescription="Belum ada permintaan retur barang yang sesuai dengan filter ini."
              onRowClick={(c: any) => setViewingDetailCase(c)}
              columns={[
                {
                  key: "case",
                  header: "No. Kasus & Pesanan",
                  render: (c: any) => (
                    <div>
                      <p className="font-mono font-bold text-xs text-slate-900">#{c.caseNumber}</p>
                      {c.sourceOrderNumber ? (
                        <Link
                          href={`/merchant/orders?tab=SELESAI&search=${encodeURIComponent(c.sourceOrderNumber)}`}
                          onClick={(e) => e.stopPropagation()}
                          className="font-mono text-[11px] text-[#0F4C81] hover:underline inline-flex items-center gap-1"
                        >
                          <span>Order #{c.sourceOrderNumber}</span>
                          <ArrowSquareOut size={10} weight="bold" />
                        </Link>
                      ) : (
                        <p className="font-mono text-[11px] text-slate-500">Order #-</p>
                      )}
                    </div>
                  ),
                },
                {
                  key: "item",
                  header: "Produk & Pembeli",
                  render: (c: any) => (
                    <div className="min-w-[180px] max-w-[240px]">
                      <p className="font-bold text-xs text-slate-900 line-clamp-1">{c.itemTitle}</p>
                      <p className="text-[11px] text-slate-500">{c.customerName || "Pembeli"}</p>
                    </div>
                  ),
                },
                {
                  key: "logistics",
                  header: "Resi & QC Fisik",
                  render: (c: any) => (
                    <div className="text-[11px] space-y-0.5">
                      <p className="font-mono text-slate-700">
                        Resi: {c.returnShipping?.trackingNumber || "Menunggu kirim"}
                      </p>
                      <p className="text-slate-500">
                        {c.returnShipping?.inspectedByMerchant
                          ? "Sudah diperiksa fisik"
                          : c.returnShipping?.receivedByMerchant
                          ? "Paket diterima toko"
                          : "Belum tiba di toko"}
                      </p>
                    </div>
                  ),
                },
                {
                  key: "status",
                  header: "Status",
                  align: "center",
                  render: (c: any) => {
                    const isOverdue = c.slaDeadlineAt && new Date(c.slaDeadlineAt).getTime() < Date.now() && ["SUBMITTED", "UNDER_REVIEW"].includes(c.mainStatus);
                    const tone =
                      c.mainStatus === "COMPLETED"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : c.mainStatus === "REJECTED"
                        ? "bg-rose-50 text-rose-700 border-rose-200"
                        : isOverdue
                        ? "bg-amber-50 text-amber-800 border-amber-300"
                        : "bg-blue-50 text-blue-700 border-blue-200";
                    return (
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${tone}`}>
                        {isOverdue ? "Lewat Batas Waktu" : c.mainStatus}
                      </span>
                    );
                  },
                },
                {
                  key: "actions",
                  header: "Aksi",
                  align: "right",
                  render: (c: any) => (
                    <div className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      {(c.mainStatus === "SUBMITTED" || c.mainStatus === "UNDER_REVIEW") && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setApprovingCase(c);
                              setChosenApprovalSolution("REPLACEMENT");
                              setRequiresPhysicalReturn(true);
                              setNoReturnReason("");
                            }}
                            className="h-7 px-2.5 rounded-lg bg-[#0F4C81] hover:bg-[#0B3B63] text-white text-[11px] font-bold cursor-pointer"
                          >
                            Setujui Retur
                          </button>
                          <button
                            type="button"
                            onClick={() => setRejectingCase(c)}
                            className="h-7 px-2 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 text-[11px] font-bold cursor-pointer"
                          >
                            Tolak
                          </button>
                        </>
                      )}
                      {c.mainStatus === "AWAITING_RETURN" && c.returnShipping?.trackingNumber && !c.returnShipping.receivedByMerchant && (
                        <button
                          type="button"
                          onClick={() => {
                            setReceivingCase(c);
                            setReceiptQuantity(c.affectedQuantity || 1);
                            setReceiptPackageCondition("BAIK_TERSEGEL");
                            setReceiptStaffName("Staf Gudang Toko");
                            setReceiptNotes("");
                          }}
                          className="h-7 px-2.5 rounded-lg bg-blue-600 text-white text-[11px] font-bold cursor-pointer"
                        >
                          Terima Paket
                        </button>
                      )}
                      {c.mainStatus === "AWAITING_RETURN" && c.returnShipping?.receivedByMerchant && !c.returnShipping.inspectedByMerchant && (
                        <button
                          type="button"
                          onClick={() => {
                            setInspectingCase(c);
                            setInspectPackageIntact(true);
                            setInspectSealIntact(true);
                            setInspectSerialMatched(true);
                            setInspectionResultPass(true);
                            setInspectionNotes("");
                          }}
                          className="h-7 px-2.5 rounded-lg bg-primary text-white text-[11px] font-bold cursor-pointer"
                        >
                          Periksa Fisik
                        </button>
                      )}
                      {c.mainStatus === "IN_RESOLUTION" &&
                        c.chosenSolution === "REPLACEMENT" &&
                        (!c.replacementShipment || c.replacementShipment.shippingStatus === "PREPARING") && (
                          <button
                            type="button"
                            onClick={() => {
                              setShippingReplacementCase(c);
                              setShippingMethod("GOSEND");
                              setGojekTrackingUrl("");
                              setDriverName("");
                              setDriverPhone("");
                              setShippingNotes(`Penggantian unit baru untuk pesanan #${c.sourceOrderNumber}`);
                            }}
                            className="h-7 px-2.5 rounded-lg bg-blue-600 text-white text-[11px] font-bold cursor-pointer"
                          >
                            Kirim Unit Baru
                          </button>
                        )}
                      {c.mainStatus === "IN_RESOLUTION" && c.chosenSolution === "REPLACEMENT" && c.replacementShipment?.shippingStatus === "SHIPPED" && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await merchantCompleteCase(c.id, "MERCHANT_CONFIRMED_DELIVERED");
                              setToastMsg(`Penggantian unit baru untuk #${c.caseNumber} telah diselesaikan.`);
                            } catch (err: unknown) {
                              setToastMsg(
                                err instanceof Error
                                  ? err.message
                                  : "Gagal menyelesaikan penggantian unit baru."
                              );
                            }
                          }}
                          className="h-7 px-2.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                        >
                          Selesai
                        </button>
                      )}
                      {c.sourceOrderNumber && (
                        <Link
                          href={`/merchant/orders?tab=SELESAI&search=${encodeURIComponent(c.sourceOrderNumber)}`}
                          className="h-7 px-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[#0F4C81] text-[11px] font-bold inline-flex items-center gap-1"
                          title="Buka pesanan asal di Pesanan Toko"
                        >
                          <span>Pesanan</span>
                          <ArrowSquareOut size={11} weight="bold" />
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={() => setViewingDetailCase(c)}
                        className="h-7 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                      >
                        <Eye size={12} weight="bold" />
                        <span>Detail</span>
                      </button>
                    </div>
                  ),
                },
              ] as DataTableColumn<AfterSalesCase>[]}
            />
          </div>
        )}

    </>
  );
}
