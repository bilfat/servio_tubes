"use client";

import React from "react";
import Link from "next/link";
import { ShieldCheck, ArrowRight, Users, ClockCounterClockwise, X, Receipt, LockKey, Storefront, Wrench, HandCoins, Bank } from "@phosphor-icons/react";
import { formatCurrency } from "@/lib/utils";

export interface FinancePolicyAndFundsTabsProps {
  [key: string]: any;
}

export function FinancePolicyAndFundsTabs(props: FinancePolicyAndFundsTabsProps) {
  const {
    normalizedPayments,
    escrowHeldTotal,
    merchantPayable,
    providerPayable,
    customerRefund,
    platformRevenue,
    custProductFee,
    merchProductComm,
    custServiceFee,
    provServiceComm,
    paidExecutionCount,
    estimatedServiceEscrow,
    estimatedProductEscrow,
    activeTab,
    recentRefunds,
    recentWithdrawals,
    activePolicies,
    selectedPolicyForHistory,
    setSelectedPolicyForHistory,
  } = props;

  return (
    <>
              {activeTab === "POLICY_REVENUE" && (
                <div className="space-y-6">
                  {/* Banner Ringkasan Regulasi CEO */}
                  <div className="bg-white rounded-xl border border-slate-200/90 p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                        <span className="px-2.5 py-0.5 rounded-full bg-sky-50 text-[#0F4C81] text-[11px] font-bold uppercase tracking-wider border border-sky-200">
                          Tata Kelola Regulasi Finansial
                        </span>
                        <span className="text-xs text-neutral-muted">&bull; Kebijakan Authoritative Disahkan CEO</span>
                      </div>
                      <h2 className="text-lg sm:text-xl font-black font-display text-slate-900 tracking-tight">
                        Distribusi Potongan &amp; Pendapatan Kebijakan Platform
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5 max-w-2xl leading-relaxed">
                        Setiap kebijakan platform dapat membebankan potongan ke <strong>Pelanggan</strong> (Biaya Aplikasi), <strong>Mitra Toko</strong> (Komisi Penjualan Barang), <strong>Mitra Jasa</strong> (Komisi Pengerjaan Servis), kombinasi 2 role, maupun ketiga role sekaligus.
                      </p>
                    </div>

                    <div className="px-5 py-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-left sm:text-right shrink-0">
                      <span className="text-[11px] text-emerald-800 font-bold uppercase tracking-wider block">
                        Total Pendapatan Terkumpul
                      </span>
                      <span className="text-2xl font-black font-display text-emerald-900 mt-0.5 block">
                        {formatCurrency(platformRevenue)}
                      </span>
                      <span className="text-[11px] text-emerald-700 font-medium">
                        100% Diakui Akrual
                      </span>
                    </div>
                  </div>

                  {/* Grid Kartu Kebijakan Dinamis (Mengakomodasi 1 Role, 2 Role, dan 3 Role Sekaligus) */}
                  {(() => {
                    const activePoliciesOnly = activePolicies.filter(
                      (group: any) =>
                        group.business_status === "ACTIVE" &&
                        group.versions?.some((v: any) => v.status === "ACTIVE")
                    );

                    if (activePoliciesOnly.length === 0) {
                      return (
                        <div className="p-12 text-center bg-white rounded-xl border border-slate-200/80 shadow-xs space-y-3">
                          <ShieldCheck size={40} className="text-slate-300 mx-auto" weight="duotone" />
                          <h4 className="font-bold text-slate-800 text-sm">Belum Ada Kebijakan Biaya Aktif</h4>
                          <p className="text-xs text-neutral-muted max-w-md mx-auto">
                            Belum ada aturan kebijakan platform yang berstatus aktif di database Finance Service.
                          </p>
                          <Link
                            href="/finance/policies"
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F4C81] text-white text-xs font-bold hover:bg-[#0B3860] transition"
                          >
                            <span>Buka Pengaturan Kebijakan</span>
                            <ArrowRight size={14} weight="bold" />
                          </Link>
                        </div>
                      );
                    }

                    return (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        {activePoliciesOnly.map((group: any, idx: number) => {
                          const activeVer = group.versions?.find((v: any) => v.status === "ACTIVE");
                          if (!activeVer) return null;

                          // Ekstrak target role dari versi aktif
                          const custTarget = activeVer.targets?.find(
                            (t: any) =>
                              t.policy_code === "CUSTOMER_PRODUCT_APP_FEE" ||
                              t.policy_code === "CUSTOMER_SERVICE_APP_FEE" ||
                              t.payer_type === "CUSTOMER"
                          );
                          const merchTarget = activeVer.targets?.find(
                            (t: any) =>
                              t.policy_code === "MERCHANT_PRODUCT_COMMISSION" ||
                              (t.payer_type === "MERCHANT" && t.scope === "PRODUCT")
                          );
                          const provTarget = activeVer.targets?.find(
                            (t: any) =>
                              t.policy_code === "PROVIDER_SERVICE_COMMISSION" ||
                              t.payer_type === "PROVIDER" ||
                              (t.scope === "SERVICE" && t.payer_type !== "CUSTOMER")
                          );

                          const hasCustomer = !!custTarget;
                          const hasMerchant = !!merchTarget;
                          const hasProvider = !!provTarget;
                          const targetRolesCount =
                            (hasCustomer ? 1 : 0) + (hasMerchant ? 1 : 0) + (hasProvider ? 1 : 0);

                          const isServiceScope =
                            group.slug.includes("servis") ||
                            group.slug.includes("jasa") ||
                            group.display_name.toLowerCase().includes("jasa") ||
                            group.display_name.toLowerCase().includes("servis") ||
                            hasProvider ||
                            custTarget?.scope === "SERVICE";

                          // Nominal Pendapatan Riil untuk Kebijakan Ini
                          const custRev = hasCustomer
                            ? isServiceScope
                              ? custServiceFee
                              : custProductFee
                            : 0;
                          const merchRev = hasMerchant ? merchProductComm : 0;
                          const provRev = hasProvider ? provServiceComm : 0;
                          const policyTotalRev = custRev + merchRev + provRev;

                          // Hitungan Pesanan Riil
                          const servicePaidOrders = normalizedPayments.filter(
                            (p: any) =>
                              p.status === "PAID" &&
                              (p.channel === "JASA_DIAGNOSIS" || p.channel === "JASA_PENGERJAAN")
                          ).length;

                          const productPaidOrders = normalizedPayments.filter(
                            (p: any) => p.status === "PAID" && p.channel === "BARANG_05A"
                          ).length;

                          const relevantOrdersCount = isServiceScope
                            ? Math.max(servicePaidOrders, paidExecutionCount)
                            : productPaidOrders;

                          return (
                            <div
                              key={group.id || idx}
                              className="bg-white rounded-xl border border-slate-200/90 p-5 sm:p-6 shadow-xs hover:border-[#0F4C81]/50 transition flex flex-col justify-between space-y-4"
                            >
                              <div className="space-y-3">
                                {/* Header Kartu & Pill Target Role */}
                                <div className="flex items-start justify-between gap-2">
                                  <div className="space-y-1">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      {/* Tipe Penerapan Role (Bisa 1, 2, atau 3 Role) */}
                                      {hasCustomer && hasMerchant && hasProvider && (
                                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-light text-primary border border-sky flex items-center gap-1">
                                          <Users size={12} weight="bold" />
                                          Target: Pelanggan, Toko &amp; Jasa (3 Role)
                                        </span>
                                      )}
                                      {hasCustomer && hasMerchant && !hasProvider && (
                                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200 flex items-center gap-1">
                                          <Users size={12} weight="bold" />
                                          Target: Pelanggan &amp; Mitra Toko (2 Role)
                                        </span>
                                      )}
                                      {hasCustomer && hasProvider && !hasMerchant && (
                                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-50 text-sky-700 border border-sky-200 flex items-center gap-1">
                                          <Users size={12} weight="bold" />
                                          Target: Pelanggan &amp; Mitra Jasa (2 Role)
                                        </span>
                                      )}
                                      {hasMerchant && hasProvider && !hasCustomer && (
                                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-light text-primary border border-sky flex items-center gap-1">
                                          <Users size={12} weight="bold" />
                                          Target: Mitra Toko &amp; Mitra Jasa (2 Role)
                                        </span>
                                      )}
                                      {hasCustomer && !hasMerchant && !hasProvider && (
                                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200 flex items-center gap-1">
                                          <Users size={12} weight="bold" />
                                          Target: Khusus Pelanggan
                                        </span>
                                      )}
                                      {hasMerchant && !hasCustomer && !hasProvider && (
                                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-light text-primary border border-sky flex items-center gap-1">
                                          <Users size={12} weight="bold" />
                                          Target: Khusus Mitra Toko
                                        </span>
                                      )}
                                      {hasProvider && !hasCustomer && !hasMerchant && (
                                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-light text-primary border border-sky flex items-center gap-1">
                                          <Users size={12} weight="bold" />
                                          Target: Khusus Mitra Jasa
                                        </span>
                                      )}

                                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800">
                                        v{activeVer.version_no} AKTIF
                                      </span>
                                    </div>

                                    <h3 className="text-base font-black text-slate-900 font-display">
                                      {group.display_name}
                                    </h3>
                                  </div>

                                  <span className="text-[11px] font-mono text-neutral-muted bg-slate-50 px-2 py-0.5 rounded border border-slate-200 shrink-0">
                                    {group.slug}
                                  </span>
                                </div>

                                {/* Besaran Potongan Sesuai Role Masing-Masing */}
                                <div className="space-y-2 pt-1">
                                  <p className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                                    Aturan Besaran Potongan:
                                  </p>

                                  <div className="grid grid-cols-1 gap-2">
                                    {/* 1. Target Pelanggan */}
                                    {hasCustomer && custTarget && (
                                      <div className="p-2.5 rounded-xl bg-blue-50/60 border border-blue-200/80 flex items-center justify-between text-xs">
                                        <div>
                                          <span className="font-bold text-blue-900 flex items-center gap-1.5">
                                            <span className="w-2 h-2 rounded-full bg-[#0F4C81]" />
                                            Biaya Aplikasi Pelanggan:
                                          </span>
                                          <span className="text-[11px] text-blue-700">
                                            Dikenakan per transaksi pembayaran pembeli
                                          </span>
                                        </div>
                                        <div className="text-right">
                                          <span className="font-mono font-black text-blue-950 text-sm">
                                            {custTarget.fee_type === "FIXED"
                                              ? formatCurrency(custTarget.fixed_amount_idr || 0)
                                              : `${custTarget.percentage_rate}%`}
                                          </span>
                                          <span className="text-[11px] block text-blue-600 font-semibold uppercase">
                                            {custTarget.fee_type === "FIXED" ? "Nominal Tetap" : "Persentase"}
                                          </span>
                                        </div>
                                      </div>
                                    )}

                                    {/* 2. Target Mitra Toko */}
                                    {hasMerchant && merchTarget && (
                                      <div className="p-2.5 rounded-xl bg-emerald-50/60 border border-emerald-200/80 flex items-center justify-between text-xs">
                                        <div>
                                          <span className="font-bold text-emerald-900 flex items-center gap-1.5">
                                            <span className="w-2 h-2 rounded-full bg-emerald-600" />
                                            Komisi Penjualan Toko (05A):
                                          </span>
                                          <span className="text-[11px] text-emerald-700">
                                            Bagi hasil katalog penjualan produk resmi
                                          </span>
                                        </div>
                                        <div className="text-right">
                                          <span className="font-mono font-black text-emerald-950 text-sm">
                                            {merchTarget.fee_type === "PERCENTAGE"
                                              ? `${merchTarget.percentage_rate}%`
                                              : formatCurrency(merchTarget.fixed_amount_idr || 0)}
                                          </span>
                                          <span className="text-[11px] block text-emerald-600 font-semibold uppercase">
                                            {merchTarget.fee_type === "PERCENTAGE" ? "Persentase Omzet" : "Fixed"}
                                          </span>
                                        </div>
                                      </div>
                                    )}

                                    {/* 3. Target Mitra Jasa Servis */}
                                    {hasProvider && provTarget && (
                                      <div className="p-2.5 rounded-xl bg-sky-light border border-sky flex items-center justify-between text-xs">
                                        <div>
                                          <span className="font-bold text-neutral-dark flex items-center gap-1.5">
                                            <span className="w-2 h-2 rounded-full bg-primary" />
                                            Komisi Mitra Jasa Servis (05B):
                                          </span>
                                          <span className="text-[11px] text-primary">
                                            Bagi hasil pelunasan pengerjaan unit (Survei 0%)
                                          </span>
                                        </div>
                                        <div className="text-right">
                                          <span className="font-mono font-black text-neutral-dark text-sm">
                                            {provTarget.fee_type === "PERCENTAGE"
                                              ? `${provTarget.percentage_rate}%`
                                              : formatCurrency(provTarget.fixed_amount_idr || 0)}
                                          </span>
                                          <span className="text-[11px] block text-primary font-semibold uppercase">
                                            {provTarget.fee_type === "PERCENTAGE" ? "Persentase Servis" : "Fixed"}
                                          </span>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                </div>

                                {/* Rincian Hasil Potongan Riil */}
                                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
                                  <div className="flex items-center justify-between text-xs">
                                    <span className="font-medium text-slate-600">Total Order Diproses:</span>
                                    <span className="font-bold text-slate-900 font-mono">
                                      {relevantOrdersCount} {isServiceScope ? "Pesanan Jasa" : "Pesanan Toko"}
                                    </span>
                                  </div>

                                  {/* Rincian Sumber Dana jika Multi-Role (2 atau 3 Role) */}
                                  {targetRolesCount > 1 && (
                                    <div className="pt-2 border-t border-slate-200/70 space-y-1 text-[11px] text-slate-500">
                                      {hasCustomer && (
                                        <div className="flex items-center justify-between">
                                          <span className="flex items-center gap-1">
                                            <span className="w-1.5 h-1.5 rounded-full bg-[#0F4C81]" />
                                            Dari Pelanggan (Fee Aplikasi):
                                          </span>
                                          <strong className="text-slate-800 font-mono">
                                            {formatCurrency(custRev)}
                                          </strong>
                                        </div>
                                      )}
                                      {hasMerchant && (
                                        <div className="flex items-center justify-between">
                                          <span className="flex items-center gap-1">
                                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                                            Dari Mitra Toko (Komisi 05A):
                                          </span>
                                          <strong className="text-slate-800 font-mono">
                                            {formatCurrency(merchRev)}
                                          </strong>
                                        </div>
                                      )}
                                      {hasProvider && (
                                        <div className="flex items-center justify-between">
                                          <span className="flex items-center gap-1">
                                            <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                                            Dari Mitra Jasa (Komisi 05B):
                                          </span>
                                          <strong className="text-primary font-mono">
                                            {formatCurrency(provRev)}
                                          </strong>
                                        </div>
                                      )}
                                    </div>
                                  )}

                                  <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-200">
                                    <span className="font-bold text-slate-800">Total Uang Kebijakan Ini:</span>
                                    <span className="font-black text-emerald-800 text-sm font-display">
                                      {formatCurrency(policyTotalRev)}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              {/* Aksi Riwayat & Regulasi */}
                              <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                                <button
                                  type="button"
                                  onClick={() => setSelectedPolicyForHistory(group)}
                                  className="px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-[#0F4C81] hover:text-white text-slate-700 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                                >
                                  <ClockCounterClockwise size={14} weight="bold" />
                                  <span>Riwayat Transaksi</span>
                                </button>

                                <Link
                                  href="/finance/policies"
                                  className="text-xs font-bold text-slate-500 hover:text-[#0F4C81] transition flex items-center gap-1"
                                >
                                  <span>Atur di Modul Regulasi</span>
                                  <ArrowRight size={12} weight="bold" />
                                </Link>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}

                  {/* Modal Riwayat Transaksi Kebijakan (Filter Spesifik Berdasarkan Kebijakan Terpilih) */}
                  {selectedPolicyForHistory && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-in fade-in duration-150">
                      <div className="bg-white rounded-xl border border-slate-200 max-w-xl w-full p-6 shadow-2xl space-y-4 max-h-[85vh] flex flex-col animate-in zoom-in-95 duration-150">
                        <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#0F4C81] text-white">
                                Riwayat Transaksi Terpotong
                              </span>
                              <span className="text-xs font-mono text-neutral-muted">
                                {selectedPolicyForHistory.slug}
                              </span>
                            </div>
                            <h3 className="text-base font-black text-slate-900 font-display">
                              {selectedPolicyForHistory.display_name}
                            </h3>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSelectedPolicyForHistory(null)}
                            className="p-1.5 rounded-xl hover:bg-slate-100 text-neutral-muted hover:text-slate-700 transition cursor-pointer"
                          >
                            <X size={18} weight="bold" />
                          </button>
                        </div>

                        <div className="overflow-y-auto flex-1 space-y-3">
                          {normalizedPayments.length === 0 ? (
                            <div className="p-8 text-center bg-slate-50 rounded-2xl border border-slate-200/80 space-y-2">
                              <Receipt size={32} className="text-slate-300 mx-auto" weight="duotone" />
                              <p className="text-xs font-bold text-slate-700">Belum Ada Riwayat Transaksi</p>
                              <p className="text-[11px] text-neutral-muted max-w-xs mx-auto">
                                Belum ada transaksi kas masuk yang tercatat pada kebijakan ini.
                              </p>
                            </div>
                          ) : (
                            <div className="divide-y divide-slate-100 border border-slate-200/80 rounded-2xl overflow-hidden">
                              {normalizedPayments.slice(0, 10).map((pay: any) => (
                                <div
                                  key={pay.id}
                                  className="p-3 flex items-center justify-between text-xs bg-white hover:bg-slate-50 transition"
                                >
                                  <div className="space-y-0.5">
                                    <div className="flex items-center gap-1.5">
                                      <span
                                        className={`text-[11px] font-bold px-1.5 py-0.5 rounded ${
                                          pay.channel === "BARANG_05A"
                                            ? "bg-emerald-50 text-emerald-800"
                                            : pay.channel === "JASA_DIAGNOSIS"
                                            ? "bg-amber-50 text-amber-800"
                                            : "bg-sky-light text-primary"
                                        }`}
                                      >
                                        {pay.channel === "BARANG_05A"
                                          ? "BARANG"
                                          : pay.channel === "JASA_DIAGNOSIS"
                                          ? "DIAGNOSIS"
                                          : "SERVIS"}
                                      </span>
                                      <span className="font-mono font-bold text-slate-900">{pay.id}</span>
                                    </div>
                                    <p className="text-[11px] text-slate-600 line-clamp-1">{pay.serviceTitle}</p>
                                    <div className="text-[11px] text-neutral-muted">
                                      {new Date(pay.issuedAt).toLocaleDateString("id-ID")} &bull; {pay.method}
                                    </div>
                                  </div>
                                  <div className="text-right">
                                    <span className="font-extrabold text-slate-900 block font-display">
                                      {formatCurrency(pay.amount)}
                                    </span>
                                    <span
                                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full inline-block mt-0.5 ${
                                        pay.status === "PAID"
                                          ? "bg-emerald-100 text-emerald-800"
                                          : pay.status === "PENDING"
                                          ? "bg-amber-100 text-amber-800"
                                          : "bg-slate-100 text-slate-700"
                                      }`}
                                    >
                                      {pay.status === "PAID"
                                        ? "Lunas"
                                        : pay.status === "PENDING"
                                        ? "Menunggu"
                                        : "Batal"}
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                          <span className="text-neutral-muted">
                            Total sampel data: {normalizedPayments.length} transaksi
                          </span>
                          <button
                            type="button"
                            onClick={() => setSelectedPolicyForHistory(null)}
                            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold transition cursor-pointer"
                          >
                            Tutup
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* -------------------------------------------------------------
                  SUB-TAB 3: DANA MITRA, PELANGGAN & PENCAIRAN
                  ------------------------------------------------------------- */}
              {activeTab === "MANAGED_FUNDS" && (
                <div className="space-y-6">
                  {/* 4 Managed Funds Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {/* 1. Dana Ditahan Escrow */}
                    <div className="bg-white rounded-xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                          Uang Ditahan Escrow
                        </span>
                        <span className="p-2 rounded-xl bg-amber-50 text-amber-700">
                          <LockKey size={20} weight="duotone" />
                        </span>
                      </div>
                      <div>
                        <span className="text-2xl font-black font-display text-slate-900 block">
                          {formatCurrency(escrowHeldTotal)}
                        </span>
                        <div className="mt-2 pt-2 border-t border-slate-100 text-[11px] text-slate-500 space-y-1">
                          <div className="flex justify-between">
                            <span>Escrow Toko (120 Jam):</span>
                            <strong className="text-slate-800">{formatCurrency(estimatedProductEscrow)}</strong>
                          </div>
                          <div className="flex justify-between">
                            <span>Escrow Jasa Servis:</span>
                            <strong className="text-primary">{formatCurrency(estimatedServiceEscrow)}</strong>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* 2. S-Pay Merchant Siap Tarik */}
                    <div className="bg-white rounded-xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                          S-Pay Mitra Toko
                        </span>
                        <span className="p-2 rounded-xl bg-emerald-50 text-emerald-700">
                          <Storefront size={20} weight="duotone" />
                        </span>
                      </div>
                      <div>
                        <span className="text-2xl font-black font-display text-emerald-800 block">
                          {formatCurrency(merchantPayable)}
                        </span>
                        <span className="text-[11px] text-neutral-muted mt-1 block">
                          Saldo toko produk (05A) bebas kliring, siap dicairkan ke bank fisik.
                        </span>
                      </div>
                    </div>

                    {/* 3. S-Pay Mitra Jasa Siap Tarik */}
                    <div className="bg-white rounded-xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                          S-Pay Mitra Jasa
                        </span>
                        <span className="p-2 rounded-xl bg-sky-light text-primary">
                          <Wrench size={20} weight="duotone" />
                        </span>
                      </div>
                      <div>
                        <span className="text-2xl font-black font-display text-primary block">
                          {formatCurrency(providerPayable)}
                        </span>
                        <span className="text-[11px] text-neutral-muted mt-1 block">
                          Saldo bengkel/teknisi (05B) tuntas servis, siap ditarik ke bank.
                        </span>
                      </div>
                    </div>

                    {/* 4. S-Pay Pelanggan (Cadangan Refund) */}
                    <div className="bg-white rounded-xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                          S-Pay Pelanggan (Refund)
                        </span>
                        <span className="p-2 rounded-xl bg-sky-light text-primary">
                          <HandCoins size={20} weight="duotone" />
                        </span>
                      </div>
                      <div>
                        <span className="text-2xl font-black font-display text-primary block">
                          {formatCurrency(customerRefund)}
                        </span>
                        <span className="text-[11px] text-neutral-muted mt-1 block">
                          Saldo pengembalian 100% pesanan batal (bisa dibelanjakan lagi / ditarik).
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Tables Row: Recent Withdrawals & Recent Refunds dengan Penanda Tipe Mitra */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Recent Withdrawals */}
                    <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-sm space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Bank size={20} className="text-emerald-700" weight="duotone" />
                          <div>
                            <h3 className="text-sm font-black text-slate-900">
                              Antrean Penarikan Dana ke Rekening Bank
                            </h3>
                            <p className="text-[11px] text-neutral-muted">Pencairan saldo S-Pay oleh Mitra Toko, Mitra Jasa, &amp; Pelanggan</p>
                          </div>
                        </div>
                        <Link
                          href="/finance/payouts"
                          className="text-xs font-bold text-[#0F4C81] hover:underline"
                        >
                          Lihat Semua
                        </Link>
                      </div>

                      {recentWithdrawals.length === 0 ? (
                        <div className="p-8 text-center text-xs text-neutral-muted bg-slate-50/50 rounded-2xl border border-slate-200/80">
                          Belum ada permohonan penarikan dana ke rekening bank.
                        </div>
                      ) : (
                        <div className="divide-y divide-slate-100">
                          {recentWithdrawals.slice(0, 5).map((wd: any) => {
                            const isProvider =
                              wd.spay_account?.owner_type?.includes("PROVIDER") ||
                              wd.id?.includes("PRV");
                            const isCustomer = wd.spay_account?.owner_type === "CUSTOMER";

                            return (
                              <div key={wd.id} className="py-3 flex items-center justify-between text-xs">
                                <div className="space-y-0.5">
                                  <div className="flex items-center gap-1.5">
                                    <span
                                      className={`text-[11px] font-bold px-1.5 py-0.2 rounded ${
                                        isProvider
                                          ? "bg-sky-light text-primary"
                                          : isCustomer
                                          ? "bg-sky-light text-primary"
                                          : "bg-emerald-100 text-emerald-800"
                                      }`}
                                    >
                                      {isProvider ? "MITRA JASA" : isCustomer ? "PELANGGAN" : "MITRA TOKO"}
                                    </span>
                                    <span className="font-mono text-[11px] font-bold text-slate-900">
                                      {wd.id}
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-neutral-muted">
                                    Tujuan: {wd.bank_destination?.bank_name || "Bank Terdaftar"} (
                                    {wd.bank_destination?.account_number_masked || "****"})
                                  </div>
                                </div>
                                <div className="text-right">
                                  <div className="font-extrabold text-slate-900 font-display">
                                    {formatCurrency(wd.net_to_bank_idr)}
                                  </div>
                                  <span
                                    className={`text-[11px] font-bold px-2 py-0.5 rounded-full inline-block mt-0.5 ${
                                      wd.status === "SUCCEEDED"
                                        ? "bg-emerald-100 text-emerald-800"
                                        : wd.status === "PROCESSING"
                                        ? "bg-sky-100 text-sky-800"
                                        : "bg-amber-100 text-amber-800"
                                    }`}
                                  >
                                    {wd.status === "SUCCEEDED"
                                      ? "Berhasil"
                                      : wd.status === "PROCESSING"
                                      ? "Diproses"
                                      : "Menunggu"}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Recent Refunds */}
                    <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-sm space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <HandCoins size={20} className="text-primary" weight="duotone" />
                          <div>
                            <h3 className="text-sm font-black text-slate-900">
                              Pengembalian Dana (Batal &amp; Retur)
                            </h3>
                            <p className="text-[11px] text-neutral-muted">Pengembalian 100% pesanan toko batal &amp; survei diagnosis ke S-Pay</p>
                          </div>
                        </div>
                        <Link
                          href="/finance/refunds"
                          className="text-xs font-bold text-[#0F4C81] hover:underline"
                        >
                          Lihat Semua
                        </Link>
                      </div>

                      {recentRefunds.length === 0 ? (
                        <div className="p-8 text-center text-xs text-neutral-muted bg-slate-50/50 rounded-2xl border border-slate-200/80">
                          Belum ada permohonan pengembalian dana yang dieksekusi.
                        </div>
                      ) : (
                        <div className="divide-y divide-slate-100">
                          {recentRefunds.slice(0, 5).map((ref: any) => {
                            const isDiagnosis =
                              ref.payment_allocation_id?.includes("diagnosis") ||
                              ref.id?.includes("JSA");

                            return (
                              <div key={ref.id} className="py-3 flex items-center justify-between text-xs">
                                <div className="space-y-0.5">
                                  <div className="flex items-center gap-1.5">
                                    <span
                                      className={`text-[11px] font-bold px-1.5 py-0.2 rounded ${
                                        isDiagnosis
                                          ? "bg-amber-100 text-amber-800"
                                          : "bg-sky-light text-primary"
                                      }`}
                                    >
                                      {isDiagnosis ? "BATAL DIAGNOSIS" : "BATAL BELANJA TOKO"}
                                    </span>
                                    <span className="font-mono text-[11px] font-bold text-slate-900">
                                      {ref.id}
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-neutral-muted">
                                    Ref Alokasi: {ref.payment_allocation_id}
                                  </div>
                                </div>
                                <div className="text-right">
                                  <div className="font-extrabold text-slate-900 font-display">
                                    {formatCurrency(ref.credited_amount_idr)}
                                  </div>
                                  <span
                                    className={`text-[11px] font-bold px-2 py-0.5 rounded-full inline-block mt-0.5 ${
                                      ref.status === "SUCCEEDED"
                                        ? "bg-emerald-100 text-emerald-800"
                                        : "bg-amber-100 text-amber-800"
                                    }`}
                                  >
                                    {ref.status === "SUCCEEDED" ? "Berhasil (S-Pay)" : "Diproses"}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
    </>
  );
}
