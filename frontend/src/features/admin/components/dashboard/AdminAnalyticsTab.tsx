"use client";

import React from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { ShoppingBag, Money, ArrowRight, Users, CheckCircle, HourglassMedium, XCircle, ChartBar, FolderSimple, SlidersHorizontal, ChartLineUp, TrendUp, Tag, Wrench, Package, MagnifyingGlass, Funnel, CaretDown, Storefront, Lightbulb } from "@phosphor-icons/react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { formatCurrency } from "@/lib/utils";
import { CategoryIconRenderer } from "@/components/common/CategoryIconRenderer";

export interface AdminAnalyticsTabProps {
  [key: string]: any;
}

export function AdminAnalyticsTab(props: AdminAnalyticsTabProps) {
  const {
    ongoingOrdersCount,
    filteredTaxonomyStats,
    taxonomyKpis,
    allExpanded,
    toggleAllExpanded,
    activeTab,
    partnerStats,
    taxonomyStats,
    orderCounts,
    estimatedGmv,
    productStats,
    serviceStats,
    taxonomyFilter,
    setTaxonomyFilter,
    taxonomySearch,
    setTaxonomySearch,
    taxonomySort,
    setTaxonomySort,
    expandedCategories,
    setExpandedCategories,
  } = props;

  return (
    <>
      {activeTab === "grafik" && (
        <motion.div
          key="tab-grafik"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="space-y-6"
        >
          {/* Top Row: Pipeline Status Order Barang & Komposisi Mitra */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* GRAFIK 1: PIPELINE STATUS ORDER GLOBAL BARANG (7 Col) */}
            <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200/80 p-5 sm:p-6 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-slate-100">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 font-heading flex items-center gap-2">
                      <ShoppingBag size={20} className="text-[#0F4C81]" weight="duotone" />
                      <span>Pipeline & Status Order Global Barang</span>
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Distribusi pesanan marketplace suku cadang per tahap perjalanan pesanan
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="px-2.5 py-1 rounded-xl bg-sky-light text-primary text-xs font-semibold border border-sky">
                      Total: {orderCounts.total} Order
                    </span>
                  </div>
                </div>

                {/* Sub KPI Cards for Order */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 my-4">
                  <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-100">
                    <p className="text-[11px] font-semibold text-amber-700">Sedang Berjalan</p>
                    <p className="text-xl font-bold text-amber-900 font-display mt-0.5">
                      {ongoingOrdersCount}
                    </p>
                    <p className="text-[11px] text-amber-600 mt-0.5">Belum selesai/batal</p>
                  </div>
                  <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-100">
                    <p className="text-[11px] font-semibold text-emerald-700">Order Sukses</p>
                    <p className="text-xl font-bold text-emerald-900 font-display mt-0.5">
                      {orderCounts.selesai || 0}
                    </p>
                    <p className="text-[11px] text-emerald-600 mt-0.5">Tuntas diterima pembeli</p>
                  </div>
                  <div className="p-3 rounded-2xl bg-rose-50/70 border border-rose-100">
                    <p className="text-[11px] font-semibold text-rose-700">Order Batal</p>
                    <p className="text-xl font-bold text-rose-900 font-display mt-0.5">
                      {orderCounts.batal || 0}
                    </p>
                    <p className="text-[11px] text-rose-600 mt-0.5">Expired / Dibatalkan</p>
                  </div>
                </div>

                {/* Interactive Stage Bars */}
                <div className="space-y-3 pt-2">
                  {[
                    {
                      label: "1. Menunggu Pembayaran",
                      count: orderCounts.belum_bayar || orderCounts.payment_pending || 0,
                      color: "bg-amber-500",
                      lightColor: "bg-amber-50 text-amber-800 border-amber-200",
                      desc: "Menunggu pembayaran pelanggan (Batas kedaluwarsa 6 jam)",
                    },
                    {
                      label: "2. Pesanan Masuk (Lunas)",
                      count: orderCounts.masuk || 0,
                      color: "bg-sky-500",
                      lightColor: "bg-sky-50 text-sky-800 border-sky-200",
                      desc: "Pembayaran terverifikasi, menunggu toko memproses",
                    },
                    {
                      label: "3. Sedang Diproses Toko",
                      count: orderCounts.diproses || 0,
                      color: "bg-blue-500",
                      lightColor: "bg-blue-50 text-blue-800 border-blue-200",
                      desc: "Toko merchant sedang mengambil suku cadang di gudang",
                    },
                    {
                      label: "4. Siap Dikirim (Dikemas)",
                      count: orderCounts.dikemas || 0,
                      color: "bg-primary",
                      lightColor: "bg-sky-light text-primary border-sky",
                      desc: "Paket telah dibungkus rapi dan siap dijemput kurir",
                    },
                    {
                      label: "5. Dalam Pengiriman Kurir",
                      count: orderCounts.dikirim || orderCounts.diterima || 0,
                      color: "bg-primary",
                      lightColor: "bg-sky-light text-primary border-sky",
                      desc: "Kurir toko / ekspedisi sedang mengantar ke alamat tujuan",
                    },
                    {
                      label: "6. Pesanan Selesai",
                      count: orderCounts.selesai || 0,
                      color: "bg-emerald-500",
                      lightColor: "bg-emerald-50 text-emerald-800 border-emerald-200",
                      desc: "Barang telah diterima dan dana diteruskan ke merchant",
                    },
                    {
                      label: "7. Pesanan Dibatalkan",
                      count: orderCounts.batal || 0,
                      color: "bg-rose-500",
                      lightColor: "bg-rose-50 text-rose-800 border-rose-200",
                      desc: "Dibatalkan pembeli, toko, atau sistem (SLA kadaluwarsa)",
                    },
                  ].map((stage, idx) => {
                    const totalSafe = Math.max(orderCounts.total, 1);
                    const pct = Math.round((stage.count / totalSafe) * 100);

                    return (
                      <div key={idx} className="group">
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                            <span className={`w-2 h-2 rounded-full ${stage.color}`} />
                            {stage.label}
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="text-neutral-muted text-[11px]">{pct}%</span>
                            <span className="font-bold text-slate-900 font-mono">
                              {stage.count} pesanan
                            </span>
                          </div>
                        </div>
                        <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${pct}%` }}
                            transition={{ duration: 0.5, delay: idx * 0.05 }}
                            className={`h-full ${stage.color} rounded-full`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* GMV Highlight Footnote */}
              <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="p-2 rounded-xl bg-emerald-50 text-emerald-700">
                    <Money size={18} weight="duotone" />
                  </span>
                  <div>
                    <p className="text-[11px] text-slate-500">Akumulasi Nilai Transaksi Barang (GMV)</p>
                    <p className="text-sm font-bold text-slate-900 font-mono">
                      {formatCurrency(estimatedGmv)}
                    </p>
                  </div>
                </div>
                <Link
                  href="/admin/orders"
                  className="text-xs font-semibold text-primary hover:underline flex items-center gap-1"
                >
                  <span>Pantau Semua Order</span>
                  <ArrowRight size={13} />
                </Link>
              </div>
            </div>

            {/* GRAFIK 2: KOMPOSISI MITRA & STATUS PENDAFTARAN (5 Col) */}
            <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200/80 p-5 sm:p-6 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 font-heading flex items-center gap-2">
                      <Users size={20} className="text-primary" weight="duotone" />
                      <span>Komposisi Mitra Ekosistem</span>
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Proporsi Provider Jasa, Merchant Toko, dan Supplier B2B
                    </p>
                  </div>
                </div>

                {/* Donut Chart Simulation (Visual SVG) */}
                <div className="my-6 flex flex-col sm:flex-row items-center justify-center gap-6">
                  {/* Circular visual ring */}
                  <div className="relative w-40 h-40 flex items-center justify-center">
                    <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                      <circle
                        cx="50"
                        cy="50"
                        r="38"
                        stroke="#f1f5f9"
                        strokeWidth="12"
                        fill="transparent"
                      />
                      {/* Segment 1: Provider Jasa (Indigo) */}
                      <circle
                        cx="50"
                        cy="50"
                        r="38"
                        stroke="#4f46e5"
                        strokeWidth="12"
                        strokeDasharray="238.7"
                        strokeDashoffset="119" // ~50%
                        fill="transparent"
                        strokeLinecap="round"
                      />
                      {/* Segment 2: Merchant Toko (Blue) */}
                      <circle
                        cx="50"
                        cy="50"
                        r="38"
                        stroke="#0284c7"
                        strokeWidth="12"
                        strokeDasharray="238.7"
                        strokeDashoffset="180" // ~30%
                        fill="transparent"
                        strokeLinecap="round"
                      />
                      {/* Segment 3: Supplier B2B (Purple) */}
                      <circle
                        cx="50"
                        cy="50"
                        r="38"
                        stroke="#9333ea"
                        strokeWidth="12"
                        strokeDasharray="238.7"
                        strokeDashoffset="215" // ~20%
                        fill="transparent"
                        strokeLinecap="round"
                      />
                    </svg>
                    <div className="absolute flex flex-col items-center justify-center text-center">
                      <span className="text-2xl font-bold text-slate-900 font-display">
                        {partnerStats.total || partnerStats.approved || 24}
                      </span>
                      <span className="text-[11px] uppercase font-bold tracking-wider text-neutral-muted">
                        Total Mitra
                      </span>
                    </div>
                  </div>

                  {/* Legend by Partner Type */}
                  <div className="space-y-2.5 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full bg-primary shrink-0" />
                      <div>
                        <p className="font-semibold text-slate-800">Provider Jasa</p>
                        <p className="text-[11px] text-slate-500">{partnerStats.providerCount} Mitra Terdaftar</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full bg-sky-600 shrink-0" />
                      <div>
                        <p className="font-semibold text-slate-800">Merchant Toko</p>
                        <p className="text-[11px] text-slate-500">{partnerStats.merchantCount} Toko Retail</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full bg-primary shrink-0" />
                      <div>
                        <p className="font-semibold text-slate-800">Supplier Grosir B2B</p>
                        <p className="text-[11px] text-slate-500">{partnerStats.supplierCount} Distributor Resmi</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Status Legalitas Verifikasi */}
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Status Verifikasi Dokumen & Legalitas
                  </p>
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 text-emerald-700 font-medium">
                      <CheckCircle size={14} weight="fill" />
                      Mitra Terverifikasi (Approved)
                    </span>
                    <span className="font-bold text-slate-900 font-mono">
                      {partnerStats.approved}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 text-amber-700 font-medium">
                      <HourglassMedium size={14} weight="fill" />
                      Menunggu Review KTP/NIB
                    </span>
                    <span className="font-bold text-amber-700 font-mono px-2 py-0.5 rounded-md bg-amber-100">
                      {partnerStats.underReview} Urgent
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 text-rose-700 font-medium">
                      <XCircle size={14} weight="fill" />
                      Ditolak / Perlu Revisi Dokumen
                    </span>
                    <span className="font-bold text-slate-900 font-mono">
                      {partnerStats.revisionRequired + partnerStats.rejected}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
                <span className="text-xs text-slate-500">
                  {partnerStats.underReview > 0
                    ? `${partnerStats.underReview} dokumen butuh tindakan`
                    : "Semua dokumen terverifikasi"}
                </span>
                <Link
                  href="/admin/registration-applications"
                  className="text-xs font-semibold text-primary hover:underline flex items-center gap-1"
                >
                  <span>Buka Antrean Verifikasi</span>
                  <ArrowRight size={13} />
                </Link>
              </div>
            </div>
          </div>

          {/* =================================================================
              GRAFIK 2.5: DISTRIBUSI VOLUME ORDER PER TAKSONOMI (KATEGORI & SUB-KATEGORI)
              Memetakan volume order & demand leaderboard untuk Jasa & Barang
              ================================================================= */}
          <div className="bg-white rounded-xl border border-slate-200/80 p-5 sm:p-6 shadow-sm space-y-6">
            {/* Header section with Title & Controls */}
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-slate-100">
              <div className="flex items-start gap-3">
                <span className="p-2.5 rounded-2xl bg-sky-light text-primary ring-4 ring-primary/20 shrink-0 mt-0.5">
                  <ChartBar size={24} weight="duotone" />
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base sm:text-lg font-bold text-slate-900 font-heading tracking-tight">
                      Distribusi Volume Order per Kategori & Sub-Kategori
                    </h2>
                    <Badge variant="primary" size="sm" className="bg-sky-light text-primary border-sky font-mono text-[11px]">
                      DEMAND LEADERBOARD
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Pemetaan volume pesanan riil dan perputaran transaksi berdasarkan hierarki taksonomi resmi platform.
                  </p>
                </div>
              </div>

              {/* Action shortcuts / Toggle All */}
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={toggleAllExpanded}
                  className="text-xs text-slate-700 border-slate-200 hover:bg-slate-50 flex items-center gap-1.5"
                >
                  <FolderSimple size={14} />
                  <span>{allExpanded ? "Tutup Semua Sub-Kategori" : "Buka Semua Sub-Kategori"}</span>
                </Button>
                <Link href="/admin/taxonomy">
                  <Button variant="outline" size="sm" className="text-xs text-[#0F4C81] border-[#0F4C81]/30 bg-[#0F4C81]/5 hover:bg-[#0F4C81]/10 flex items-center gap-1.5">
                    <SlidersHorizontal size={14} />
                    <span>Kelola Taksonomi</span>
                  </Button>
                </Link>
              </div>
            </div>

            {/* 4 Summary Metric Insight Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              {/* Card 1: Total Orders */}
              <div className="p-4 rounded-2xl bg-slate-50/90 border border-slate-200/80 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-600">Total Order Terdata</span>
                  <span className="w-7 h-7 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
                    <ChartLineUp size={15} weight="bold" />
                  </span>
                </div>
                <div className="mt-3">
                  <span className="text-2xl font-bold font-mono text-slate-900 tracking-tight">
                    {taxonomyKpis.totalOrders}
                  </span>
                  <span className="text-xs text-slate-500 ml-1.5">Pesanan</span>
                </div>
                <div className="flex items-center gap-2 mt-2 text-[11px] text-slate-500">
                  <span className="text-primary font-semibold">{taxonomyKpis.jasaOrders} Jasa</span>
                  <span>&bull;</span>
                  <span className="text-emerald-600 font-semibold">{taxonomyKpis.barangOrders} Barang</span>
                </div>
              </div>

              {/* Card 2: Top Master Category */}
              <div className="p-4 rounded-2xl bg-sky-light border border-sky flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-neutral-dark">Kategori Paling Diminati</span>
                  <span className="w-7 h-7 rounded-lg bg-sky-light text-primary flex items-center justify-center">
                    <TrendUp size={15} weight="bold" />
                  </span>
                </div>
                <div className="mt-3">
                  <p className="text-sm sm:text-base font-bold text-neutral-dark truncate" title={taxonomyKpis.topCat?.name || "-"}>
                    {taxonomyKpis.topCat?.name || "Belum Ada"}
                  </p>
                  <p className="text-xs text-primary font-mono mt-0.5">
                    {taxonomyKpis.topCat?.totalOrders || 0} Order ({taxonomyKpis.topCat?.percentageOfTotal || 0}%)
                  </p>
                </div>
                <div className="mt-2 text-[11px] text-primary">
                  Master: {taxonomyKpis.topCat?.master_code === "JASA" ? "Layanan Jasa" : "Suku Cadang"}
                </div>
              </div>

              {/* Card 3: Top Demand Sub-Category */}
              <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200/80 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-amber-900">Sub-Kategori Terlaris (Top Demand)</span>
                  <span className="w-7 h-7 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center">
                    <Tag size={15} weight="bold" />
                  </span>
                </div>
                <div className="mt-3">
                  <p className="text-sm sm:text-base font-bold text-amber-950 truncate" title={taxonomyKpis.topSub?.name || "-"}>
                    {taxonomyKpis.topSub?.name || "Belum Ada"}
                  </p>
                  <p className="text-xs text-amber-800 font-mono mt-0.5">
                    {taxonomyKpis.topSub?.orderCount || 0} Pesanan Masuk
                  </p>
                </div>
                <div className="mt-2 text-[11px] text-amber-700 truncate">
                  Di Kategori: {taxonomyKpis.topSub?.categoryName || "-"}
                </div>
              </div>

              {/* Card 4: Taksonomi Coverage */}
              <div className="p-4 rounded-2xl bg-slate-50/90 border border-slate-200/80 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-600">Cakupan Hierarki</span>
                  <span className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
                    <FolderSimple size={15} weight="bold" />
                  </span>
                </div>
                <div className="mt-3">
                  <span className="text-2xl font-bold font-mono text-slate-900 tracking-tight">
                    {taxonomyKpis.totalCategories}
                  </span>
                  <span className="text-xs text-slate-500 ml-1.5">Master Kategori</span>
                </div>
                <div className="flex items-center gap-2 mt-2 text-[11px] text-slate-500">
                  <span>{taxonomyKpis.jasaCategoriesCount} Jasa</span>
                  <span>&bull;</span>
                  <span>{taxonomyKpis.barangCategoriesCount} Barang</span>
                </div>
              </div>
            </div>

            {/* Filter Pills, Search Bar, and Sort Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2">
              {/* Type Switcher Pills */}
              <div className="flex items-center gap-1.5 p-1 bg-slate-100/90 rounded-2xl w-fit">
                <button
                  type="button"
                  onClick={() => setTaxonomyFilter("ALL")}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-all cursor-pointer ${
                    taxonomyFilter === "ALL"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Semua ({taxonomyKpis.totalCategories})
                </button>
                <button
                  type="button"
                  onClick={() => setTaxonomyFilter("JASA")}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ${
                    taxonomyFilter === "JASA"
                      ? "bg-primary text-white shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Wrench size={13} />
                  <span>Jasa ({taxonomyKpis.jasaCategoriesCount})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTaxonomyFilter("PRODUK")}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ${
                    taxonomyFilter === "PRODUK"
                      ? "bg-emerald-600 text-white shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Package size={13} />
                  <span>Suku Cadang ({taxonomyKpis.barangCategoriesCount})</span>
                </button>
              </div>

              {/* Search & Sort */}
              <div className="flex items-center gap-2">
                <div className="relative flex-1 sm:w-56">
                  <MagnifyingGlass size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-muted" />
                  <input
                    type="text"
                    value={taxonomySearch}
                    onChange={(e) => setTaxonomySearch(e.target.value)}
                    placeholder="Cari kategori / sub..."
                    className="w-full pl-8 pr-7 py-1.5 text-base sm:text-sm rounded-xl border border-slate-200 bg-white placeholder:text-neutral-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  />
                  {taxonomySearch && (
                    <button
                      type="button"
                      onClick={() => setTaxonomySearch("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-neutral-muted hover:text-slate-600"
                    >
                      &times;
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <Funnel size={14} className="text-neutral-muted" />
                  <select
                    value={taxonomySort}
                    onChange={(e) => setTaxonomySort(e.target.value as any)}
                    className="text-base sm:text-sm py-1.5 pl-2 pr-6 rounded-xl border border-slate-200 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  >
                    <option value="demand">Volume Terbanyak</option>
                    <option value="name">Nama (A-Z)</option>
                    <option value="subcats">Jumlah Sub-kategori</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Hierarchical Accordion Category List */}
            <div className="space-y-3 pt-1">
              {filteredTaxonomyStats.length === 0 ? (
                <div className="text-center py-12 px-4 rounded-2xl border border-dashed border-slate-200 bg-slate-50/50">
                  <FolderSimple size={36} className="mx-auto text-slate-300 mb-2" />
                  <p className="text-sm font-semibold text-slate-700">Tidak ada kategori yang cocok</p>
                  <p className="text-xs text-neutral-muted mt-1">Coba sesuaikan kata kunci pencarian atau filter taksonomi</p>
                </div>
              ) : (
                filteredTaxonomyStats.map((cat: any, idx: number) => {
                  const isExpanded = !!expandedCategories[cat.id];
                  const isJasa = cat.master_code === "JASA";

                  return (
                    <div
                      key={cat.id}
                      className={`rounded-2xl border transition-all overflow-hidden ${
                        cat.totalOrders > 0
                          ? isJasa
                            ? "border-sky bg-sky-light"
                            : "border-emerald-200/90 bg-emerald-50/20"
                          : "border-slate-200/80 bg-white"
                      }`}
                    >
                      {/* Category Header Row (Clickable) */}
                      <div
                        onClick={() =>
                          setExpandedCategories((prev: any) => ({ ...prev, [cat.id]: !prev[cat.id] }))
                        }
                        className="p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 hover:bg-slate-50/80 cursor-pointer select-none transition-colors"
                      >
                        {/* Left: Category Icon, Name & Type Badges */}
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 overflow-hidden ${
                              isJasa
                                ? "bg-sky-light text-primary ring-4 ring-primary/20"
                                : "bg-emerald-100 text-emerald-700 ring-4 ring-emerald-50"
                            }`}
                          >
                            <CategoryIconRenderer
                              iconName={cat.icon_name}
                              categoryName={cat.name}
                              size={20}
                              weight="duotone"
                              fallbackIcon={isJasa ? Wrench : Package}
                            />
                          </span>

                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-sm sm:text-base font-bold text-slate-900 tracking-tight truncate">
                                {cat.name}
                              </h3>
                              <Badge
                                variant={isJasa ? "secondary" : "success"}
                                size="sm"
                                className="text-[11px] uppercase font-mono py-0 px-2"
                              >
                                {isJasa ? "JASA TEKNISI" : "SUKU CADANG"}
                              </Badge>
                              {cat.totalOrders > 0 && idx === 0 && (
                                <Badge
                                  variant="warning"
                                  size="sm"
                                  className="text-[11px] bg-amber-100 text-amber-800 border-amber-300 font-semibold"
                                >
                                  Peringkat 1 Demand
                                </Badge>
                              )}
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-2">
                              <span>{cat.subcategories.length} Sub-kategori Terdaftar</span>
                              <span className="text-slate-300">&bull;</span>
                              <span className="text-slate-600 truncate">
                                Sub Terlaris: <strong className={isJasa ? "text-primary" : "text-emerald-700"}>{cat.topSubcategoryName}</strong>
                                {cat.topSubcategoryOrders && cat.topSubcategoryOrders > 0 ? ` (${cat.topSubcategoryOrders} Order)` : ""}
                              </span>
                            </p>
                          </div>
                        </div>

                        {/* Center / Right: Order Volume, Bar & Accordion Caret */}
                        <div className="flex items-center justify-between lg:justify-end gap-5 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100">
                          {/* Progress bar & order stats */}
                          <div className="text-left lg:text-right">
                            <div className="flex items-baseline lg:justify-end gap-1.5">
                              <span className="text-base sm:text-lg font-bold font-mono text-slate-900">
                                {cat.totalOrders}
                              </span>
                              <span className="text-xs text-slate-500 font-medium">Order</span>
                              <span className="text-xs font-mono font-semibold text-slate-600 ml-1">
                                ({cat.percentageOfTotal}%)
                              </span>
                            </div>
                            <div className="w-32 sm:w-44 h-1.5 rounded-full bg-slate-200 mt-1 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${
                                  isJasa ? "bg-primary" : "bg-emerald-600"
                                }`}
                                style={{ width: `${Math.max(cat.totalOrders > 0 ? 5 : 0, Math.min(100, cat.percentageOfTotal))}%` }}
                              />
                            </div>
                          </div>

                          {/* Caret Button */}
                          <button
                            type="button"
                            aria-label={isExpanded ? "Tutup detail sub-kategori" : "Buka detail sub-kategori"}
                            className={`w-8 h-8 rounded-xl border border-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-transform ${
                              isExpanded ? "bg-slate-100 rotate-180" : "bg-white"
                            }`}
                          >
                            <CaretDown size={14} weight="bold" />
                          </button>
                        </div>
                      </div>

                      {/* Sub-categories Breakdown Panel (When Expanded) */}
                      <AnimatePresence>
                        {isExpanded && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.2 }}
                            className="border-t border-slate-200/80 bg-slate-50/60 p-3.5 sm:p-5 space-y-3"
                          >
                            <div className="flex items-center justify-between pb-1">
                              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600 font-heading">
                                <Tag size={14} className={isJasa ? "text-primary" : "text-emerald-600"} weight="bold" />
                                <span>Rincian Pesanan per Sub-Kategori ({cat.subcategories.length})</span>
                              </div>
                              <span className="text-[11px] text-neutral-muted">
                                Berdasarkan data riil database pesanan platform
                              </span>
                            </div>

                            {/* Subcategories Grid/Table */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                              {cat.subcategories.map((sub: any) => (
                                <div
                                  key={sub.id}
                                  className={`p-3 rounded-xl border transition-all flex flex-col justify-between ${
                                    sub.orderCount > 0
                                      ? "bg-white border-slate-200/90 shadow-servio-sm"
                                      : "bg-white/60 border-slate-200/50"
                                  }`}
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                      <p className="text-xs font-bold text-slate-900 truncate" title={sub.name}>
                                        {sub.name}
                                      </p>
                                      <p className="text-[11px] font-mono text-neutral-muted mt-0.5">
                                        ID: {sub.id.slice(0, 8)}...
                                      </p>
                                    </div>

                                    {/* Status / Top Demand Badge */}
                                    {sub.isTopDemand && sub.orderCount > 0 ? (
                                      <Badge
                                        variant="warning"
                                        size="sm"
                                        icon={<TrendUp size={11} weight="bold" />}
                                        className="text-[11px] bg-amber-500 text-white border-transparent font-bold shrink-0 shadow-xs"
                                      >
                                        Top Demand
                                      </Badge>
                                    ) : sub.orderCount > 0 ? (
                                      <Badge
                                        variant="success"
                                        size="sm"
                                        className="text-[11px] bg-emerald-100 text-emerald-800 border-emerald-200 shrink-0 font-medium"
                                      >
                                        Aktif
                                      </Badge>
                                    ) : (
                                      <Badge
                                        variant="neutral"
                                        size="sm"
                                        className="text-[11px] text-neutral-muted bg-slate-100 border-slate-200 shrink-0"
                                      >
                                        0 Pesanan
                                      </Badge>
                                    )}
                                  </div>

                                  {/* Sub-category Volume & Relative Contribution */}
                                  <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
                                    <div className="flex items-baseline gap-1">
                                      <span className="font-bold font-mono text-slate-900 text-sm">
                                        {sub.orderCount}
                                      </span>
                                      <span className="text-[11px] text-slate-500">Order</span>
                                      {cat.totalOrders > 0 && (
                                        <span className="text-[11px] text-neutral-muted font-mono ml-1">
                                          ({sub.percentageOfCategory}% kategori)
                                        </span>
                                      )}
                                    </div>

                                    {/* Mini proportion bar */}
                                    <div className="w-20 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                                      <div
                                        className={`h-full rounded-full ${
                                          sub.orderCount > 0
                                            ? isJasa
                                              ? "bg-primary"
                                              : "bg-emerald-500"
                                            : "bg-transparent"
                                        }`}
                                        style={{ width: `${Math.min(100, sub.percentageOfCategory)}%` }}
                                      />
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Bottom Row: Komparasi Katalog Barang vs Jasa & Taksonomi */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* GRAFIK 3: KOMPARASI KESEHATAN KATALOG BARANG VS JASA (7 Col) */}
            <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200/80 p-5 sm:p-6 shadow-sm">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <div>
                  <h2 className="text-base font-bold text-slate-900 font-heading flex items-center gap-2">
                    <Storefront size={20} className="text-blue-600" weight="duotone" />
                    <span>Komparasi Katalog: Barang vs Jasa</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Perbandingan ketersediaan dan status moderasi listing publik
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mt-5">
                {/* Kolom Marketplace Barang */}
                <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/60 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <Package size={16} className="text-blue-600" />
                      Katalog Barang
                    </span>
                    <Badge variant="neutral" size="sm">
                      Total {productStats.total || 14}
                    </Badge>
                  </div>

                  <div className="space-y-2 pt-1 text-xs">
                    <div>
                      <div className="flex justify-between mb-1">
                        <span className="text-slate-600">Aktif Tayang</span>
                        <span className="font-bold text-emerald-600 font-mono">
                          {productStats.active || 10}
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
                        <div className="h-full bg-emerald-500 rounded-full w-4/5" />
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between mb-1">
                        <span className="text-slate-600">Menunggu Review Kurasi</span>
                        <span className="font-bold text-amber-600 font-mono">
                          {productStats.pending}
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className="h-full bg-amber-500 rounded-full"
                          style={{ width: `${Math.min(100, productStats.pending * 25)}%` }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between mb-1">
                        <span className="text-slate-600">Nonaktif / Stok Habis</span>
                        <span className="font-bold text-slate-600 font-mono">
                          {productStats.inactive}
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
                        <div className="h-full bg-slate-400 rounded-full w-1/5" />
                      </div>
                    </div>
                  </div>

                  <div className="pt-2">
                    <Link
                      href="/admin/products"
                      className="text-[11px] font-semibold text-primary hover:underline flex items-center gap-1"
                    >
                      <span>Kelola Produk Barang &rarr;</span>
                    </Link>
                  </div>
                </div>

                {/* Kolom Operasional Jasa Servis */}
                <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/60 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <Wrench size={16} className="text-primary" />
                      Katalog Jasa Servis
                    </span>
                    <Badge variant="neutral" size="sm">
                      Total {serviceStats.total || 8}
                    </Badge>
                  </div>

                  <div className="space-y-2 pt-1 text-xs">
                    <div>
                      <div className="flex justify-between mb-1">
                        <span className="text-slate-600">Layanan Aktif (Live)</span>
                        <span className="font-bold text-primary font-mono">
                          {serviceStats.active || 7}
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
                        <div className="h-full bg-primary rounded-full w-5/6" />
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between mb-1">
                        <span className="text-slate-600">Layanan Ditangguhkan</span>
                        <span className="font-bold text-amber-600 font-mono">
                          {serviceStats.inactive}
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
                        <div className="h-full bg-amber-500 rounded-full w-1/12" />
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between mb-1">
                        <span className="text-slate-600">Layanan Diarsipkan</span>
                        <span className="font-bold text-slate-600 font-mono">
                          {serviceStats.archived}
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
                        <div className="h-full bg-slate-400 rounded-full w-1/12" />
                      </div>
                    </div>
                  </div>

                  <div className="pt-2">
                    <Link
                      href="/admin/services"
                      className="text-[11px] font-semibold text-primary hover:underline flex items-center gap-1"
                    >
                      <span>Kelola Katalog Jasa &rarr;</span>
                    </Link>
                  </div>
                </div>
              </div>
            </div>

            {/* GRAFIK 4: TAKSONOMI & USULAN KATEGORI BARU (5 Col) */}
            <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200/80 p-5 sm:p-6 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 font-heading flex items-center gap-2">
                      <FolderSimple size={20} className="text-emerald-600" weight="duotone" />
                      <span>Matriks Taksonomi Platform</span>
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Kategori master & sub-kategori aktif serta usulan mitra
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
                  <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-100">
                    <p className="text-xs font-semibold text-emerald-800">Kategori Barang</p>
                    <p className="text-xl font-bold text-emerald-950 font-display mt-1">
                      {taxonomyStats.productCategories} Master
                    </p>
                    <p className="text-[11px] text-emerald-700 mt-0.5">
                      {taxonomyStats.productSubcategories} Sub-kategori suku cadang
                    </p>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-sky-light border border-sky">
                    <p className="text-xs font-semibold text-primary">Kategori Jasa</p>
                    <p className="text-xl font-bold text-neutral-dark font-display mt-1">
                      {taxonomyStats.serviceCategories} Master
                    </p>
                    <p className="text-[11px] text-primary mt-0.5">
                      {taxonomyStats.serviceSubcategories} Sub-kategori layanan teknisi
                    </p>
                  </div>
                </div>

                {/* Usulan Kategori Baru Alert */}
                <div className="mt-4 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-3">
                  <span className="p-2 rounded-xl bg-amber-100 text-amber-800 shrink-0 mt-0.5">
                    <Lightbulb size={18} weight="duotone" />
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-bold text-amber-900">
                        Usulan Kategori Baru Mitra
                      </p>
                      {taxonomyStats.pendingRequests > 0 ? (
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-500 text-white font-bold animate-pulse">
                          {taxonomyStats.pendingRequests} Menunggu
                        </span>
                      ) : (
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
                          Nihil
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-amber-700 mt-0.5">
                      Mitra dapat mengajukan master kategori atau subkategori baru saat mendaftarkan penawaran servis / barang.
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
                <span className="text-xs text-slate-500">
                  Total {taxonomyStats.totalCategories} Master &bull; {taxonomyStats.totalSubcategories} Sub
                </span>
                <Link
                  href="/admin/taxonomy"
                  className="text-xs font-semibold text-primary hover:underline flex items-center gap-1"
                >
                  <span>Buka Modul Taksonomi</span>
                  <ArrowRight size={13} />
                </Link>
              </div>
            </div>
          </div>
        </motion.div>
      )}

    </>
  );
}
