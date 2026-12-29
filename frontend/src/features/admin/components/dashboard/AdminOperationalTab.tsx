"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { WarningCircle, Users, FolderSimple, Package, Storefront, Wrench, Eye, ShoppingBag, CaretRight, CheckCircle, HourglassMedium } from "@phosphor-icons/react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { formatCurrency } from "@/lib/utils";

export interface AdminOperationalTabProps {
  [key: string]: any;
}

export function AdminOperationalTab(props: AdminOperationalTabProps) {
  const {
    ongoingOrdersCount,
    getOrderStatusBadge,
    activeTab,
    monitoringTab,
    setMonitoringTab,
    partnerStats,
    recentApplications,
    taxonomyStats,
    orderCounts,
    recentOrders,
    productStats,
    serviceStats,
  } = props;

  return (
    <>
      {activeTab === "operasional" && (
        <motion.div
          key="tab-operasional"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="space-y-6"
        >
          {/* 1. HERO: KARTU PERHATIAN TINDAKAN (ACTION REQUIRED) */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 font-heading flex items-center gap-1.5">
                <WarningCircle size={15} className="text-amber-500" weight="fill" />
                <span>Kartu Perhatian Tindakan Mendesak (Action Required)</span>
              </h2>
              <span className="text-xs text-neutral-muted">
                Item yang membutuhkan persetujuan atau tinjauan admin
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Action Card 1: Pendaftaran Mitra */}
              <div className="bg-white rounded-2xl border border-amber-200/80 p-4 shadow-sm hover:shadow-md transition-all flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="p-2.5 rounded-xl bg-amber-50 text-amber-700 border border-amber-200">
                      <Users size={22} weight="duotone" />
                    </span>
                    {partnerStats.underReview > 0 ? (
                      <Badge variant="warning" size="sm" className="font-bold animate-pulse">
                        {partnerStats.underReview} Perlu Review
                      </Badge>
                    ) : (
                      <Badge variant="success" size="sm">
                        Terverifikasi Semua
                      </Badge>
                    )}
                  </div>
                  <h3 className="font-bold text-sm text-slate-900 mt-2">
                    Verifikasi Pendaftaran Mitra
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                    Calon Provider Jasa, Toko Merchant, dan Supplier menunggu validasi dokumen identitas KTP/NIB.
                  </p>
                </div>
                <div className="pt-4 mt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[11px] text-neutral-muted">
                    Total terdaftar: {partnerStats.total}
                  </span>
                  <Link href="/admin/registration-applications">
                    <Button variant="primary" size="sm" className="text-xs bg-amber-600 hover:bg-amber-700 py-1 px-3">
                      <span>Review Berkas &rarr;</span>
                    </Button>
                  </Link>
                </div>
              </div>

              {/* Action Card 2: Pengajuan Kategori & Subkategori Baru */}
              <div className="bg-white rounded-2xl border border-blue-200/80 p-4 shadow-sm hover:shadow-md transition-all flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="p-2.5 rounded-xl bg-blue-50 text-blue-700 border border-blue-200">
                      <FolderSimple size={22} weight="duotone" />
                    </span>
                    {taxonomyStats.pendingRequests > 0 ? (
                      <Badge variant="primary" size="sm" className="font-bold">
                        {taxonomyStats.pendingRequests} Usulan Baru
                      </Badge>
                    ) : (
                      <Badge variant="neutral" size="sm">
                        Tidak Ada Antrean
                      </Badge>
                    )}
                  </div>
                  <h3 className="font-bold text-sm text-slate-900 mt-2">
                    Pengajuan Kategori Baru
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                    Usulan kategori master atau sub-kategori baru dari mitra marketplace dan penyedia jasa teknisi.
                  </p>
                </div>
                <div className="pt-4 mt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[11px] text-neutral-muted">
                    {taxonomyStats.totalCategories} Kategori Live
                  </span>
                  <Link href="/admin/taxonomy">
                    <Button variant="primary" size="sm" className="text-xs bg-[#0F4C81] hover:bg-[#0c3c66] py-1 px-3">
                      <span>Tinjau Usulan &rarr;</span>
                    </Button>
                  </Link>
                </div>
              </div>

              {/* Action Card 3: Review Moderasi Produk */}
              <div className="bg-white rounded-2xl border border-sky p-4 shadow-sm hover:shadow-md transition-all flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="p-2.5 rounded-xl bg-sky-light text-primary border border-sky">
                      <Package size={22} weight="duotone" />
                    </span>
                    {productStats.pending > 0 ? (
                      <Badge variant="secondary" size="sm" className="font-bold">
                        {productStats.pending} Menunggu Kurasi
                      </Badge>
                    ) : (
                      <Badge variant="success" size="sm">
                        Katalog Terkurasi
                      </Badge>
                    )}
                  </div>
                  <h3 className="font-bold text-sm text-slate-900 mt-2">
                    Review Moderasi Produk
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                    Listing produk baru atau pembaruan suku cadang dari merchant yang butuh lolos moderasi kualitas.
                  </p>
                </div>
                <div className="pt-4 mt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[11px] text-neutral-muted">
                    {productStats.active} Tayang Aktif
                  </span>
                  <Link href="/admin/products">
                    <Button variant="primary" size="sm" className="text-xs bg-primary hover:bg-primary-dark py-1 px-3">
                      <span>Kurasi Produk &rarr;</span>
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          </div>

          {/* 2. DUA KOLOM: MARKETPLACE BARANG (MP) vs LAYANAN JASA SERVIS (OS) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* KOLOM KIRI: MARKETPLACE BARANG (MP) */}
            <div className="bg-white rounded-xl border border-slate-200/80 p-5 sm:p-6 shadow-sm space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <span className="p-2.5 rounded-2xl bg-sky-light text-primary border border-sky">
                    <Storefront size={22} weight="duotone" />
                  </span>
                  <div>
                    <h3 className="font-bold text-base text-slate-900 font-heading">
                      Marketplace Barang (MP)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Pengawasan transaksi retail, katalog suku cadang, dan toko merchant
                    </p>
                  </div>
                </div>
                <Link href="/admin/orders">
                  <Button variant="outline" size="sm" className="text-xs">
                    Detail &rarr;
                  </Button>
                </Link>
              </div>

              {/* Status Order Global Barang */}
              <div className="p-4 rounded-2xl bg-sky-light border border-sky space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-neutral-dark uppercase tracking-wide">
                    Status Order Global Barang
                  </span>
                  <span className="text-xs font-mono font-bold text-primary">
                    {orderCounts.total} Total Pesanan
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-center">
                  <div className="p-2.5 rounded-xl bg-white border border-sky shadow-servio-sm">
                    <p className="text-[11px] text-slate-500">Sedang Berjalan</p>
                    <p className="text-lg font-bold text-amber-600 font-display">
                      {ongoingOrdersCount}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white border border-sky shadow-servio-sm">
                    <p className="text-[11px] text-slate-500">Order Sukses</p>
                    <p className="text-lg font-bold text-emerald-600 font-display">
                      {orderCounts.selesai || 0}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white border border-sky shadow-servio-sm">
                    <p className="text-[11px] text-slate-500">Order Batal</p>
                    <p className="text-lg font-bold text-rose-600 font-display">
                      {orderCounts.batal || 0}
                    </p>
                  </div>
                </div>

                {/* Sub-status breakdown */}
                <div className="pt-2 border-t border-sky grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] text-slate-600">
                  <div className="flex justify-between bg-white/70 p-1.5 rounded-lg">
                    <span>Menunggu Bayar:</span>
                    <strong className="text-slate-900">{orderCounts.belum_bayar || 0}</strong>
                  </div>
                  <div className="flex justify-between bg-white/70 p-1.5 rounded-lg">
                    <span>Toko Memproses:</span>
                    <strong className="text-slate-900">{orderCounts.diproses || 0}</strong>
                  </div>
                  <div className="flex justify-between bg-white/70 p-1.5 rounded-lg">
                    <span>Siap Kirim:</span>
                    <strong className="text-slate-900">{orderCounts.dikemas || 0}</strong>
                  </div>
                  <div className="flex justify-between bg-white/70 p-1.5 rounded-lg">
                    <span>Kurir Mengantar:</span>
                    <strong className="text-slate-900">{orderCounts.dikirim || 0}</strong>
                  </div>
                </div>
              </div>

              {/* Status Katalog Produk Barang */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                    Status Katalog Suku Cadang
                  </span>
                  <Link href="/admin/products" className="text-[11px] text-primary hover:underline">
                    Kelola Katalog &rarr;
                  </Link>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="p-2.5 rounded-xl bg-white border border-slate-200/60">
                    <p className="text-[11px] text-slate-500">Menunggu Review</p>
                    <p className="text-base font-bold text-amber-600">{productStats.pending}</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white border border-slate-200/60">
                    <p className="text-[11px] text-slate-500">Aktif Tayang</p>
                    <p className="text-base font-bold text-emerald-600">{productStats.active}</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white border border-slate-200/60">
                    <p className="text-[11px] text-slate-500">Nonaktif / Habis</p>
                    <p className="text-base font-bold text-slate-600">{productStats.inactive}</p>
                  </div>
                </div>
              </div>

              {/* Kategori & Sub-Kategori Barang */}
              <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 border border-slate-100 text-xs">
                <div>
                  <p className="font-bold text-slate-900">Taksonomi Barang Aktif</p>
                  <p className="text-slate-500 text-[11px]">
                    {taxonomyStats.productCategories} Kategori Master &bull; {taxonomyStats.productSubcategories} Sub-kategori Suku Cadang
                  </p>
                </div>
                <Link href="/admin/taxonomy">
                  <Badge variant="primary" size="sm">
                    Atur Taksonomi
                  </Badge>
                </Link>
              </div>
            </div>

            {/* KOLOM KANAN: LAYANAN JASA SERVIS (OS) */}
            <div className="bg-white rounded-xl border border-slate-200/80 p-5 sm:p-6 shadow-sm space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <span className="p-2.5 rounded-2xl bg-sky-light text-primary border border-sky">
                    <Wrench size={22} weight="duotone" />
                  </span>
                  <div>
                    <h3 className="font-bold text-base text-slate-900 font-heading">
                      Layanan Jasa Servis
                    </h3>
                    <p className="text-xs text-slate-500">
                      Pengawasan katalog servis teknisi, taksonomi jasa, dan mitra provider
                    </p>
                  </div>
                </div>
                <Link href="/admin/services">
                  <Button variant="outline" size="sm" className="text-xs">
                    Detail &rarr;
                  </Button>
                </Link>
              </div>

              {/* Status Katalog Jasa Servis */}
              <div className="p-4 rounded-2xl bg-sky-light border border-sky space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-neutral-dark uppercase tracking-wide">
                    Status Katalog Jasa Servis
                  </span>
                  <span className="text-xs font-mono font-bold text-primary">
                    {serviceStats.total} Total Layanan
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-center">
                  <div className="p-2.5 rounded-xl bg-white border border-sky shadow-servio-sm">
                    <p className="text-[11px] text-slate-500">Layanan Aktif</p>
                    <p className="text-lg font-bold text-emerald-600 font-display">
                      {serviceStats.active}
                    </p>
                    <p className="text-[11px] text-neutral-muted">Siap dibooking</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white border border-sky shadow-servio-sm">
                    <p className="text-[11px] text-slate-500">Layanan Nonaktif</p>
                    <p className="text-lg font-bold text-amber-600 font-display">
                      {serviceStats.inactive}
                    </p>
                    <p className="text-[11px] text-neutral-muted">Ditangguhkan</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white border border-sky shadow-servio-sm">
                    <p className="text-[11px] text-slate-500">Diarsipkan</p>
                    <p className="text-lg font-bold text-slate-600 font-display">
                      {serviceStats.archived}
                    </p>
                    <p className="text-[11px] text-neutral-muted">Arsip lama</p>
                  </div>
                </div>
              </div>

              {/* Kategori & Sub-Kategori Jasa */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                    Kategori Layanan Servis
                  </span>
                  <Link href="/admin/taxonomy" className="text-[11px] text-primary hover:underline">
                    Lihat Master &rarr;
                  </Link>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 rounded-xl bg-white border border-slate-200/60">
                    <p className="text-[11px] text-slate-500">Kategori Master Jasa</p>
                    <p className="text-base font-bold text-primary">{taxonomyStats.serviceCategories} Bidang Layanan</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white border border-slate-200/60">
                    <p className="text-[11px] text-slate-500">Sub-kategori Layanan</p>
                    <p className="text-base font-bold text-primary">{taxonomyStats.serviceSubcategories} Spesialisasi</p>
                  </div>
                </div>
              </div>

              {/* Jumlah Mitra Provider */}
              <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 border border-slate-100 text-xs">
                <div>
                  <p className="font-bold text-slate-900">Mitra Provider Jasa Terdaftar</p>
                  <p className="text-slate-500 text-[11px]">
                    Teknisi dan vendor penyedia layanan servis di platform
                  </p>
                </div>
                <Badge variant="primary" size="sm" className="font-mono font-bold">
                  {partnerStats.providerCount} Provider
                </Badge>
              </div>
            </div>
          </div>

          {/* 3. TABEL MONITORING LIVE: TRANSAKSI ORDER BARANG & PENDAFTARAN MITRA TERBARU */}
          <div className="bg-white rounded-xl border border-slate-200/80 p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h3 className="font-bold text-base text-slate-900 font-heading flex items-center gap-2">
                  <Eye size={20} className="text-[#0F4C81]" weight="duotone" />
                  <span>Tabel Monitoring Operasional Live</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Sinkronisasi langsung dari microservice pesanan retail dan identitas mitra
                </p>
              </div>

              {/* Interactive Sub-Toggle Tabs */}
              <div className="flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200/70 text-xs self-start sm:self-auto">
                <button
                  onClick={() => setMonitoringTab("orders")}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1.5 ${monitoringTab === "orders"
                    ? "bg-white text-[#0F4C81] shadow-servio-sm"
                    : "text-slate-600 hover:text-slate-900"
                    }`}
                >
                  <ShoppingBag size={14} weight={monitoringTab === "orders" ? "fill" : "regular"} />
                  <span>Order Barang Real-time</span>
                  {recentOrders.length > 0 && (
                    <span className="w-4 h-4 rounded-full bg-sky-light text-primary text-[11px] flex items-center justify-center font-mono">
                      {recentOrders.length}
                    </span>
                  )}
                </button>

                <button
                  onClick={() => setMonitoringTab("mitra")}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1.5 ${monitoringTab === "mitra"
                    ? "bg-white text-[#0F4C81] shadow-servio-sm"
                    : "text-slate-600 hover:text-slate-900"
                    }`}
                >
                  <Users size={14} weight={monitoringTab === "mitra" ? "fill" : "regular"} />
                  <span>Pendaftaran Mitra Terbaru</span>
                  {recentApplications.length > 0 && (
                    <span className="w-4 h-4 rounded-full bg-amber-100 text-amber-700 text-[11px] flex items-center justify-center font-mono">
                      {recentApplications.length}
                    </span>
                  )}
                </button>
              </div>
            </div>

            {/* Sub-Tab 1: Order Barang Real-time */}
            {monitoringTab === "orders" && (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 uppercase font-semibold text-[11px]">
                      <th className="py-3 px-3">ID Pesanan</th>
                      <th className="py-3 px-3">Toko Merchant</th>
                      <th className="py-3 px-3">Pelanggan</th>
                      <th className="py-3 px-3 text-right">Total Transaksi</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3">Waktu Masuk</th>
                      <th className="py-3 px-3 text-center">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {recentOrders.length > 0 ? (
                      recentOrders.map((order: any) => {
                        const merchantName =
                          order.merchant_display_snapshot?.name ||
                          order.merchant_org_id ||
                          "Toko Suku Cadang Servio";
                        const customerName =
                          order.recipient_snapshot?.recipient_name ||
                          order.address_snapshot?.recipient_name ||
                          order.customer_id ||
                          "Pelanggan Marketplace";
                        const orderTotal =
                          order.customer_total_idr ||
                          order.product_subtotal_idr ||
                          0;

                        return (
                          <tr key={order.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="py-3 px-3 font-mono font-bold text-slate-900">
                              {order.order_number || order.id.slice(0, 12)}
                            </td>
                            <td className="py-3 px-3 font-medium text-slate-800">
                              {merchantName}
                            </td>
                            <td className="py-3 px-3 text-slate-600">
                              {customerName}
                            </td>
                            <td className="py-3 px-3 text-right font-mono font-bold text-slate-900">
                              {formatCurrency(orderTotal)}
                            </td>
                            <td className="py-3 px-3">
                              {getOrderStatusBadge(order.status)}
                            </td>
                            <td className="py-3 px-3 text-slate-500">
                              {order.created_at ? new Date(order.created_at).toLocaleDateString("id-ID", {
                                day: "numeric",
                                month: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                              }) : "-"}
                            </td>
                            <td className="py-3 px-3 text-center">
                              <Link
                                href={`/admin/orders`}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
                              >
                                <span>Lihat</span>
                                <CaretRight size={12} />
                              </Link>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-neutral-muted">
                          <ShoppingBag size={32} className="mx-auto mb-2 text-slate-300" />
                          <p>Belum ada order barang transaksi masuk</p>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* Sub-Tab 2: Pendaftaran Mitra Terbaru */}
            {monitoringTab === "mitra" && (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 uppercase font-semibold text-[11px]">
                      <th className="py-3 px-3">Nama Usaha / Brand</th>
                      <th className="py-3 px-3">Jenis Mitra</th>
                      <th className="py-3 px-3">Penanggung Jawab (PIC)</th>
                      <th className="py-3 px-3">Status Dokumen</th>
                      <th className="py-3 px-3">Tanggal Pengajuan</th>
                      <th className="py-3 px-3 text-center">Aksi Verifikasi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {recentApplications.length > 0 ? (
                      recentApplications.map((app: any) => {
                        const brand =
                          app.businessData?.brandName ||
                          app.businessData?.legalName ||
                          app.user?.fullName ||
                          "Calon Mitra Servio";
                        const pic = app.user?.fullName || app.picData?.fullName || "-";

                        let typeBadge = <Badge variant="neutral" size="sm">Mitra</Badge>;
                        if (app.applicantType === "SERVICE_PROVIDER") {
                          typeBadge = <Badge variant="primary" size="sm">Provider Jasa</Badge>;
                        } else if (app.applicantType === "MERCHANT") {
                          typeBadge = <Badge variant="secondary" size="sm">Merchant Toko</Badge>;
                        } else if (app.applicantType === "SUPPLIER") {
                          typeBadge = <Badge variant="neutral" size="sm">Supplier B2B</Badge>;
                        }

                        let statusBadge = <Badge variant="neutral" size="sm">{app.status}</Badge>;
                        if (app.status === "APPROVED") {
                          statusBadge = <Badge variant="success" size="sm" icon={<CheckCircle size={12} weight="fill" />}>Disetujui</Badge>;
                        } else if (app.status === "SUBMITTED" || app.status === "UNDER_REVIEW") {
                          statusBadge = <Badge variant="warning" size="sm" icon={<HourglassMedium size={12} weight="fill" />}>Menunggu Review</Badge>;
                        } else if (app.status === "REVISION_REQUIRED") {
                          statusBadge = <Badge variant="warning" size="sm">Perlu Revisi</Badge>;
                        } else if (app.status === "REJECTED") {
                          statusBadge = <Badge variant="danger" size="sm">Ditolak</Badge>;
                        }

                        return (
                          <tr key={app.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="py-3 px-3 font-semibold text-slate-900">
                              {brand}
                            </td>
                            <td className="py-3 px-3">
                              {typeBadge}
                            </td>
                            <td className="py-3 px-3 text-slate-600">
                              {pic}
                            </td>
                            <td className="py-3 px-3">
                              {statusBadge}
                            </td>
                            <td className="py-3 px-3 text-slate-500">
                              {app.createdAt ? new Date(app.createdAt).toLocaleDateString("id-ID", {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              }) : "-"}
                            </td>
                            <td className="py-3 px-3 text-center">
                              <Link href={`/admin/registration-applications`}>
                                <Button
                                  variant={app.status === "UNDER_REVIEW" || app.status === "SUBMITTED" ? "primary" : "outline"}
                                  size="sm"
                                  className="text-[11px] py-1 px-2.5"
                                >
                                  Verifikasi
                                </Button>
                              </Link>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-neutral-muted">
                          <Users size={32} className="mx-auto mb-2 text-slate-300" />
                          <p>Belum ada antrean pendaftaran mitra baru</p>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </motion.div>
      )}
    </>
  );
}
