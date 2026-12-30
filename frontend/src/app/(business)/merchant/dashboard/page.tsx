"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import {
  ArrowsClockwise,
  ArrowRight,
  ClipboardText,
  Truck,
  WarningCircle,
  Wallet,
  Package,
} from "@phosphor-icons/react";
import { useAutoRefresh } from "@/hooks/useAutoRefresh";
import { RevenueVolumeComboChart } from "@/components/merchant/MerchantCharts";
import { useMerchantOperations, MerchantStoreStatus } from "@/features/merchant/useMerchantOperations";
import { useActiveRole } from "@/context/RoleContext";
import { useOrderBarang } from "@/features/order-barang/hooks/useOrderBarang";
import { useAfterSales } from "@/features/afterSales/useAfterSales";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatusBadge } from "@/components/data-display/StatusBadge";
import { Button } from "@/components/ui/Button";
import { Toast } from "@/components/feedback/Toast";
import {
  ActionQueueItem,
  ActionQueueList,
  MetricTile,
  SectionCard,
} from "@/components/business/BusinessUi";
import {
  formatDateIndo,
  formatIdr,
  formatRatingText,
  formatStoreOperationalStatus,
  getMerchantOrderStatusMeta,
  isAfterSalesCaseActionable,
} from "@/components/business/BusinessDomainLabels";
import { financeServiceApi, MerchantSPayAccount } from "@/lib/financeServiceApi";
import { afterSalesApi, BusinessReviewSummary } from "@/lib/afterSalesApi";
import { merchantStockApi, MerchantStockSummaryRow } from "@/lib/servioApi";

type SalesTimeframe = "7_DAYS" | "30_DAYS";

export default function MerchantDashboardPage() {
  const { user, isAuthenticated, isLoadingAuth } = useActiveRole();
  const merchantOrgId = user?.activeOrganization?.id || user?.organizationId || "";
  const [merchantSPay, setMerchantSPay] = useState<MerchantSPayAccount | null>(null);
  const [spayLoaded, setSpayLoaded] = useState(false);
  const [spayError, setSpayError] = useState(false);

  const [stockSummary, setStockSummary] = useState<MerchantStockSummaryRow[]>([]);
  const [stockLoaded, setStockLoaded] = useState(false);
  const [stockError, setStockError] = useState(false);

  const [reviewSummary, setReviewSummary] = useState<BusinessReviewSummary | null>(null);
  const [reviewCount, setReviewCount] = useState<number>(0);

  const [salesTimeframe, setSalesTimeframe] = useState<SalesTimeframe>("7_DAYS");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const { storeStatus, updateStoreStatus } = useMerchantOperations();
  const {
    merchantOrders,
    merchantOrdersByTab,
    syncBackendOrders,
    isLoadingBackend,
    hasLoadedBackend,
  } = useOrderBarang();
  const { cases } = useAfterSales();

  const loadDashboardData = useCallback(
    async (manual = false) => {
      if (isLoadingAuth || !isAuthenticated) return;
      if (manual) setIsRefreshing(true);
      try {
        const [spayRes, revRes, stockRes] = await Promise.allSettled([
          merchantOrgId
            ? financeServiceApi.merchant.getSpay(merchantOrgId)
            : Promise.resolve(null),
          afterSalesApi.business.getReviews({ per_page: 20 }),
          merchantStockApi.summary(),
          syncBackendOrders(),
        ]);

        if (merchantOrgId) {
          if (spayRes.status === "fulfilled" && spayRes.value?.data) {
            setMerchantSPay(spayRes.value.data);
            setSpayError(false);
          } else if (spayRes.status === "rejected") {
            setSpayError(true);
          }
          setSpayLoaded(true);
        } else {
          setSpayLoaded(true);
        }

        if (stockRes.status === "fulfilled" && Array.isArray(stockRes.value?.data)) {
          setStockSummary(stockRes.value.data);
          setStockError(false);
        } else if (stockRes.status === "rejected") {
          setStockError(true);
        }
        setStockLoaded(true);

        if (revRes.status === "fulfilled" && revRes.value?.success) {
          if (revRes.value.meta?.summary) {
            setReviewSummary(revRes.value.meta.summary);
            setReviewCount(revRes.value.meta.summary.total_reviews ?? 0);
          } else if (Array.isArray(revRes.value.data)) {
            setReviewCount(revRes.value.data.length);
          }
        }
      } finally {
        if (manual) setIsRefreshing(false);
      }
    },
    [isLoadingAuth, isAuthenticated, merchantOrgId, syncBackendOrders]
  );

  useEffect(() => {
    void loadDashboardData(false);
  }, [loadDashboardData]);

  useAutoRefresh(() => loadDashboardData(false), {
    enabled: !isLoadingAuth && isAuthenticated,
    intervalMs: 20000,
    minGapMs: 3000,
  });

  const storeStatusMeta = formatStoreOperationalStatus(storeStatus);

  // Stock alerts follow existing backend threshold (<= 5 low, <= 0 empty)
  const stockAlerts = useMemo(() => {
    const critical = stockSummary
      .filter((s) => (s.available_qty || 0) <= 5)
      .sort((a, b) => (a.available_qty || 0) - (b.available_qty || 0));
    const emptyCount = critical.filter((s) => (s.available_qty || 0) <= 0).length;
    const lowCount = critical.length - emptyCount;
    return {
      lowCount,
      emptyCount,
      criticalCount: critical.length,
      preview: critical.slice(0, 5),
    };
  }, [stockSummary]);

  const pendingCancellationCount = useMemo(
    () =>
      merchantOrdersByTab.DIPROSES.filter(
        (o) => o.cancellationRequest?.status === "PENDING"
      ).length,
    [merchantOrdersByTab.DIPROSES]
  );

  const failedDeliveryCount = useMemo(
    () =>
      merchantOrdersByTab.DIKIRIM.filter(
        (o) => o.delivery?.deliveryStatus === "FAILED"
      ).length,
    [merchantOrdersByTab.DIKIRIM]
  );

  const packedCount = useMemo(
    () => merchantOrdersByTab.DIPROSES.filter((o) => o.status === "PACKED").length,
    [merchantOrdersByTab.DIPROSES]
  );

  const pendingReturnCount = useMemo(
    () =>
      cases.filter(
        (c) =>
          (c.caseType === "claim_product" || c.caseType === "return_product") &&
          (!merchantOrgId || c.organizationId === merchantOrgId) &&
          isAfterSalesCaseActionable(c.mainStatus)
      ).length,
    [cases, merchantOrgId]
  );

  // Action queue excludes stock details (stock has its own panel on the right — no double counting)
  const actionQueueItems = useMemo<ActionQueueItem[]>(() => {
    const items: ActionQueueItem[] = [];

    if (merchantOrdersByTab.MASUK.length > 0) {
      items.push({
        id: "orders-incoming",
        title: "Pesanan baru menunggu diproses",
        count: merchantOrdersByTab.MASUK.length,
        description: "Pesanan sudah dibayar dan menunggu konfirmasi serta pengemasan toko.",
        statusLabel: "Perlu tindakan",
        tone: "warning",
        href: "/merchant/orders?tab=MASUK",
        ctaLabel: "Tinjau pesanan",
      });
    }

    if (packedCount > 0) {
      items.push({
        id: "orders-packed",
        title: "Siap diatur pengiriman",
        count: packedCount,
        description: "Barang sudah selesai dikemas dan menunggu pemilihan kurir.",
        statusLabel: "Siap kirim",
        tone: "info",
        href: "/merchant/orders?tab=SIAP_DIKIRIM",
        ctaLabel: "Atur pengiriman",
      });
    }

    if (pendingCancellationCount > 0) {
      items.push({
        id: "orders-cancel-req",
        title: "Pengajuan pembatalan pembeli",
        count: pendingCancellationCount,
        description: "Pembeli meminta pembatalan pesanan yang sedang diproses.",
        statusLabel: "Mendesak",
        tone: "error",
        href: "/merchant/orders?tab=DIPROSES&sub=PENDING_DECISION",
        ctaLabel: "Tinjau pengajuan",
      });
    }

    if (failedDeliveryCount > 0) {
      items.push({
        id: "orders-failed-delivery",
        title: "Pengiriman gagal perlu tindak lanjut",
        count: failedDeliveryCount,
        description: "Periksa kendala kurir dan jadwalkan pengiriman ulang.",
        statusLabel: "Perlu perhatian",
        tone: "error",
        href: "/merchant/orders?tab=DIKIRIM",
        ctaLabel: "Lihat pesanan",
      });
    }

    if (pendingReturnCount > 0) {
      items.push({
        id: "returns-active",
        title: "Pengembalian barang & dana aktif",
        count: pendingReturnCount,
        description: "Kasus purnajual menunggu tinjauan atau keputusan toko.",
        statusLabel: "Purnajual",
        tone: "warning",
        href: "/merchant/warranty?tab=returns",
        ctaLabel: "Tinjau kasus",
      });
    }

    return items;
  }, [
    merchantOrdersByTab.MASUK.length,
    packedCount,
    pendingCancellationCount,
    failedDeliveryCount,
    pendingReturnCount,
  ]);

  const paidOrdersInTimeframe = useMemo(() => {
    const days = salesTimeframe === "7_DAYS" ? 7 : 30;
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    return merchantOrders.filter((o) => {
      if (
        o.status === "CANCELLED" ||
        o.paymentStatus === "PENDING" ||
        o.paymentStatus === "FAILED" ||
        o.paymentStatus === "EXPIRED"
      ) {
        return false;
      }
      const ts = new Date(o.paidAt || o.createdAt).getTime();
      return !Number.isNaN(ts) && ts >= cutoff;
    });
  }, [merchantOrders, salesTimeframe]);

  // Single sales trend visual
  const salesChartData = useMemo(() => {
    if (salesTimeframe === "7_DAYS") {
      const dayNames = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
      const buckets: { label: string; dateStr: string; revenueIdr: number; orderCount: number }[] = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        buckets.push({
          label: dayNames[d.getDay()],
          dateStr: d.toISOString().slice(0, 10),
          revenueIdr: 0,
          orderCount: 0,
        });
      }
      paidOrdersInTimeframe.forEach((o) => {
        const dt = (o.paidAt || o.createdAt || "").slice(0, 10);
        const match = buckets.find((b) => b.dateStr === dt);
        if (match) {
          match.revenueIdr += o.pricing?.itemsSubtotal ?? o.itemsSubtotal ?? 0;
          match.orderCount += 1;
        }
      });
      return buckets.map(({ label, revenueIdr, orderCount }) => ({
        label,
        revenueIdr,
        orderCount,
      }));
    }

    const weeks = [
      { label: "Minggu 1", minDays: 21, maxDays: 31, revenueIdr: 0, orderCount: 0 },
      { label: "Minggu 2", minDays: 14, maxDays: 21, revenueIdr: 0, orderCount: 0 },
      { label: "Minggu 3", minDays: 7, maxDays: 14, revenueIdr: 0, orderCount: 0 },
      { label: "Minggu 4", minDays: 0, maxDays: 7, revenueIdr: 0, orderCount: 0 },
    ];
    const nowMs = Date.now();
    paidOrdersInTimeframe.forEach((o) => {
      const diffDays = Math.floor(
        (nowMs - new Date(o.paidAt || o.createdAt).getTime()) / (1000 * 60 * 60 * 24)
      );
      const target = weeks.find((w) => diffDays >= w.minDays && diffDays < w.maxDays);
      if (target) {
        target.revenueIdr += o.pricing?.itemsSubtotal ?? o.itemsSubtotal ?? 0;
        target.orderCount += 1;
      }
    });
    return weeks.map(({ label, revenueIdr, orderCount }) => ({
      label,
      revenueIdr,
      orderCount,
    }));
  }, [paidOrdersInTimeframe, salesTimeframe]);

  // Top products ranked honestly from paid orders in the same timeframe
  const topProducts = useMemo(() => {
    const map = new Map<string, { id: string; title: string; qty: number; revenue: number; thumbnail?: string }>();
    paidOrdersInTimeframe.forEach((o) => {
      o.items.forEach((it) => {
        const key = it.productId || it.title;
        const cur = map.get(key) || {
          id: key,
          title: it.title,
          qty: 0,
          revenue: 0,
          thumbnail: it.thumbnailUrl || undefined,
        };
        cur.qty += Number(it.quantity) || 1;
        cur.revenue += Number(it.subtotal) || 0;
        map.set(key, cur);
      });
    });
    return Array.from(map.values())
      .sort((a, b) => b.qty - a.qty || b.revenue - a.revenue)
      .slice(0, 5);
  }, [paidOrdersInTimeframe]);

  const maxTopQty = topProducts[0]?.qty || 1;
  const periodSubtotal = salesChartData.reduce((sum, b) => sum + b.revenueIdr, 0);
  const periodOrderCount = salesChartData.reduce((sum, b) => sum + b.orderCount, 0);

  const recentOrders = useMemo(
    () =>
      [...merchantOrders]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 5),
    [merchantOrders]
  );

  return (
    <div className="space-y-5 pb-12 font-body">
      <PageHeader
        title="Dasbor Toko"
        description="Pantau pesanan yang perlu diproses, barang siap kirim, stok, dan penjualan harian."
        badge={<StatusBadge status={storeStatusMeta.tone} label={storeStatusMeta.label} size="sm" />}
        actions={
          <>
            <select
              value={storeStatus}
              aria-label="Ubah status penerimaan pesanan toko"
              onChange={(e) => {
                const val = e.target.value as MerchantStoreStatus;
                updateStoreStatus(val);
                setToastMessage(
                  `Status toko diubah menjadi: ${formatStoreOperationalStatus(val).label}.`
                );
              }}
              className="min-h-[38px] px-3 rounded-lg border border-slate-300 bg-white text-base sm:text-xs font-semibold text-neutral-dark cursor-pointer focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            >
              <option value="ONLINE_ACCEPTING">Buka (Normal)</option>
              <option value="BUSY_DELAYED">Mode Sibuk</option>
              <option value="TEMPORARY_CLOSED">Tutup Sementara</option>
            </select>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadDashboardData(true)}
              disabled={isLoadingBackend || isRefreshing}
              leftIcon={
                <ArrowsClockwise
                  size={15}
                  className={isLoadingBackend || isRefreshing ? "animate-spin" : ""}
                />
              }
            >
              Segarkan
            </Button>
          </>
        }
      />

      {/* Row 1: 4 Compact KPIs (V2 M01) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <MetricTile
          label="Pesanan Baru"
          value={hasLoadedBackend ? merchantOrdersByTab.MASUK.length : null}
          helper="Menunggu diproses"
          href="/merchant/orders?tab=MASUK"
          isLoading={!hasLoadedBackend && isLoadingBackend}
          tone={merchantOrdersByTab.MASUK.length > 0 ? "warning" : "default"}
          icon={<ClipboardText size={19} weight="duotone" />}
          iconTone="amber"
        />
        <MetricTile
          label="Siap Dikirim"
          value={hasLoadedBackend ? packedCount : null}
          helper="Menunggu pengaturan kurir"
          href="/merchant/orders?tab=SIAP_DIKIRIM"
          isLoading={!hasLoadedBackend && isLoadingBackend}
          tone={packedCount > 0 ? "primary" : "default"}
          icon={<Truck size={19} weight="duotone" />}
          iconTone="sky"
        />
        <MetricTile
          label="Stok Menipis"
          value={stockLoaded && !stockError ? stockAlerts.criticalCount : null}
          helper={
            stockLoaded && !stockError
              ? `${stockAlerts.emptyCount} habis · sisa ≤ 5 unit`
              : "Status stok varian"
          }
          href="/merchant/stocks?stock=LOW"
          isLoading={!stockLoaded}
          isError={stockError}
          tone={
            stockAlerts.emptyCount > 0
              ? "error"
              : stockAlerts.lowCount > 0
              ? "warning"
              : "default"
          }
          icon={<WarningCircle size={19} weight="duotone" />}
          iconTone={stockAlerts.emptyCount > 0 ? "rose" : "amber"}
        />
        <MetricTile
          label="Saldo Dompet S-Pay"
          value={spayLoaded && merchantSPay ? formatIdr(merchantSPay.available_idr) : null}
          helper="Saldo siap dicairkan"
          href="/merchant/spay?tab=WALLET"
          isLoading={!spayLoaded}
          isError={spayError}
          tone="primary"
          icon={<Wallet size={19} weight="duotone" />}
          iconTone="emerald"
        />
      </div>

      {/* Row 2: Action Queue (7) + Stock Alerts (5) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
        <div className="lg:col-span-7 min-w-0">
          <SectionCard
            title="Perlu Ditangani"
            description="Pesanan dan kasus purnajual yang membutuhkan tindakan toko saat ini."
            actions={
              <Link
                href="/merchant/orders?tab=PERLU_DITANGANI"
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
              >
                <span>Lihat semua</span>
                <ArrowRight size={13} weight="bold" aria-hidden="true" />
              </Link>
            }
            noPadding
          >
            <ActionQueueList
              items={actionQueueItems}
              isLoading={!hasLoadedBackend && isLoadingBackend}
              emptyTitle="Tidak ada pesanan yang perlu ditangani"
              emptyDescription="Semua pesanan baru, pengiriman siap atur, dan kasus purnajual sudah tertangani."
            />
          </SectionCard>
        </div>

        <div className="lg:col-span-5 min-w-0">
          <SectionCard
            title="Peringatan Stok"
            description="Varian dengan stok habis atau tersisa 5 unit ke bawah."
            actions={
              <Link
                href="/merchant/stocks?stock=LOW"
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
              >
                <span>Kelola Stok</span>
                <ArrowRight size={13} weight="bold" aria-hidden="true" />
              </Link>
            }
            noPadding
          >
            {!stockLoaded ? (
              <div className="p-4 space-y-2.5 animate-pulse">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-10 rounded-lg bg-slate-100" />
                ))}
              </div>
            ) : stockError ? (
              <div className="px-4 py-6 text-center text-xs text-neutral-slate">
                Data stok belum berhasil dimuat. Coba segarkan halaman.
              </div>
            ) : stockAlerts.preview.length === 0 ? (
              <div className="px-4 py-8 text-center space-y-1">
                <p className="text-sm font-semibold text-neutral-dark">Stok barang aman</p>
                <p className="text-xs text-neutral-slate">
                  Tidak ada varian yang menipis atau habis saat ini.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {stockAlerts.preview.map((row) => {
                  const qty = row.available_qty || 0;
                  const isEmpty = qty <= 0;
                  const label = row.variant_name
                    ? `${row.product_name} — ${row.variant_name}`
                    : row.product_name;
                  return (
                    <li key={row.variant_id || row.product_id}>
                      <Link
                        href={`/merchant/stocks?search=${encodeURIComponent(row.product_name || "")}`}
                        className="px-4 py-3 sm:px-5 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-neutral-dark truncate">
                            {label}
                          </p>
                          <p className="text-xs text-neutral-muted truncate">
                            {row.brand_name || "Varian produk"}
                          </p>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-semibold tabular-nums shrink-0 ${
                            isEmpty
                              ? "bg-[#FEE2E2] text-[#B91C1C]"
                              : "bg-[#FEF3C7] text-[#92400E]"
                          }`}
                        >
                          {isEmpty ? "Habis" : `Sisa ${qty}`}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </SectionCard>
        </div>
      </div>

      {/* Row 3: Sales Trend (7) + Top Products (5) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
        <div className="lg:col-span-7 min-w-0">
          <SectionCard
            title="Tren Penjualan"
            description={
              hasLoadedBackend
                ? `Subtotal barang pesanan lunas: ${formatIdr(periodSubtotal)} (${periodOrderCount} pesanan).`
                : "Perkembangan penjualan barang pesanan lunas."
            }
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                  <button
                    type="button"
                    onClick={() => setSalesTimeframe("7_DAYS")}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                      salesTimeframe === "7_DAYS"
                        ? "bg-white text-primary border border-slate-200"
                        : "text-neutral-slate hover:text-neutral-dark"
                    }`}
                  >
                    7 Hari
                  </button>
                  <button
                    type="button"
                    onClick={() => setSalesTimeframe("30_DAYS")}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                      salesTimeframe === "30_DAYS"
                        ? "bg-white text-primary border border-slate-200"
                        : "text-neutral-slate hover:text-neutral-dark"
                    }`}
                  >
                    30 Hari
                  </button>
                </div>
                <Link
                  href="/merchant/reports"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                >
                  <span>Lihat Laporan</span>
                  <ArrowRight size={13} weight="bold" aria-hidden="true" />
                </Link>
              </div>
            }
          >
            <RevenueVolumeComboChart
              data={salesChartData}
              revenueLabel="Subtotal Penjualan"
              orderLabel="Jumlah Pesanan"
              emptyMessage="Belum ada pesanan lunas pada periode ini."
            />
          </SectionCard>
        </div>

        <div className="lg:col-span-5 min-w-0">
          <SectionCard
            title="Produk Terlaris"
            description={`Berdasarkan pesanan lunas ${salesTimeframe === "7_DAYS" ? "7 hari" : "30 hari"} terakhir.`}
            actions={
              <Link
                href="/merchant/reviews"
                className="text-xs font-semibold text-primary hover:underline"
              >
                Ulasan toko
              </Link>
            }
          >
            {!hasLoadedBackend && isLoadingBackend ? (
              <div className="space-y-3 animate-pulse">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-10 rounded-lg bg-slate-100" />
                ))}
              </div>
            ) : topProducts.length === 0 ? (
              <div className="py-8 text-center space-y-1">
                <p className="text-sm font-semibold text-neutral-dark">Belum ada data penjualan</p>
                <p className="text-xs text-neutral-slate">
                  Daftar produk terlaris muncul setelah ada pesanan lunas pada periode ini.
                </p>
              </div>
            ) : (
              <ul className="space-y-3.5">
                {topProducts.map((item, idx) => {
                  const widthPct = Math.max(8, Math.round((item.qty / maxTopQty) * 100));
                  return (
                    <li key={item.id} className="space-y-1.5">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg border border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center shrink-0">
                          {item.thumbnail ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={item.thumbnail}
                              alt={item.title}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Package size={15} className="text-neutral-muted" aria-hidden="true" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-neutral-dark truncate">
                            {idx + 1}. {item.title}
                          </p>
                        </div>
                        <span className="text-xs font-semibold text-neutral-dark tabular-nums shrink-0">
                          {item.qty} unit
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs text-neutral-slate">
              <span>Rating toko</span>
              <strong className="text-neutral-dark">
                {formatRatingText(reviewSummary?.business_average_rating, reviewCount)}
                {reviewCount > 0 ? ` (${reviewCount})` : ""}
              </strong>
            </div>
          </SectionCard>
        </div>
      </div>

      {/* Row 4: Recent Orders Preview */}
      <SectionCard
        title="Pesanan Terakhir"
        description="Ringkasan pesanan terbaru yang masuk ke toko."
        actions={
          <Link
            href="/merchant/orders?tab=SEMUA"
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
          >
            <span>Lihat semua pesanan</span>
            <ArrowRight size={13} weight="bold" aria-hidden="true" />
          </Link>
        }
        noPadding
      >
        {!hasLoadedBackend && isLoadingBackend ? (
          <div className="p-4 space-y-2.5 animate-pulse">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-10 rounded-lg bg-slate-100" />
            ))}
          </div>
        ) : recentOrders.length === 0 ? (
          <div className="px-4 py-8 text-center text-xs text-neutral-slate">
            Belum ada pesanan yang masuk.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-neutral-slate">
                <tr>
                  <th className="px-4 py-2.5 sm:px-5">Pesanan</th>
                  <th className="px-4 py-2.5">Pembeli / Barang</th>
                  <th className="px-4 py-2.5 text-right">Total</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 sm:px-5 text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentOrders.map((ord) => {
                  const st = getMerchantOrderStatusMeta(ord.status);
                  return (
                    <tr key={ord.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3 sm:px-5 whitespace-nowrap">
                        <Link
                          href={`/merchant/orders/${encodeURIComponent(ord.id)}`}
                          className="font-semibold text-primary hover:underline tabular-nums block"
                        >
                          #{ord.orderNumber}
                        </Link>
                        <span className="text-xs text-neutral-muted">
                          {formatDateIndo(ord.createdAt)}
                        </span>
                      </td>
                      <td className="px-4 py-3 max-w-[260px]">
                        <p className="font-medium text-neutral-dark truncate">
                          {ord.items[0]?.title || "Produk"}
                          {ord.items.length > 1 ? ` +${ord.items.length - 1} lainnya` : ""}
                        </p>
                        <p className="text-xs text-neutral-slate truncate">
                          {ord.shippingAddressSnapshot?.recipientName || ord.customerName}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap font-semibold text-neutral-dark tabular-nums">
                        {formatIdr(ord.pricing?.merchantOrderTotal ?? ord.totalAmount ?? 0)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <StatusBadge status={st.tone} label={st.label} size="sm" />
                      </td>
                      <td className="px-4 py-3 sm:px-5 text-right whitespace-nowrap">
                        <Link
                          href={`/merchant/orders/${encodeURIComponent(ord.id)}`}
                          className="text-xs font-semibold text-primary hover:underline"
                        >
                          Lihat Detail
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      {toastMessage && (
        <Toast message={toastMessage} type="success" onClose={() => setToastMessage(null)} />
      )}
    </div>
  );
}
