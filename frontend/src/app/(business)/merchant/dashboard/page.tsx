"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { ArrowsClockwise, ArrowRight } from "@phosphor-icons/react";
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
  formatIdr,
  formatRatingText,
  formatStoreOperationalStatus,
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

  // Stock counts follow existing threshold (<= 5 low, <= 0 empty)
  const stockStats = useMemo(() => {
    const lowCount = stockSummary.filter((s) => (s.available_qty || 0) > 0 && (s.available_qty || 0) <= 5).length;
    const emptyCount = stockSummary.filter((s) => (s.available_qty || 0) <= 0).length;
    return { lowCount, emptyCount, criticalCount: lowCount + emptyCount };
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
          ["SUBMITTED", "UNDER_REVIEW", "AWAITING_RETURN", "IN_RESOLUTION"].includes(c.mainStatus)
      ).length,
    [cases]
  );

  const actionQueueItems = useMemo<ActionQueueItem[]>(() => {
    const items: ActionQueueItem[] = [];

    if (merchantOrdersByTab.MASUK.length > 0) {
      items.push({
        id: "orders-incoming",
        title: "Pesanan menunggu diproses",
        count: merchantOrdersByTab.MASUK.length,
        description: "Pesanan sudah dibayar dan menunggu konfirmasi serta pengemasan toko.",
        statusLabel: "Perlu tindakan",
        tone: "warning",
        href: "/merchant/orders?tab=MASUK",
        ctaLabel: "Proses pesanan",
      });
    }

    if (pendingCancellationCount > 0) {
      items.push({
        id: "orders-cancel-req",
        title: "Pengajuan pembatalan pembeli",
        count: pendingCancellationCount,
        description: "Pembeli meminta pembatalan pesanan yang sedang diproses. Segera berikan keputusan.",
        statusLabel: "Mendesak",
        tone: "error",
        href: "/merchant/orders?tab=DIPROSES&sub=PENDING_DECISION",
        ctaLabel: "Tinjau pengajuan",
      });
    }

    if (packedCount > 0) {
      items.push({
        id: "orders-packed",
        title: "Siap diatur pengiriman",
        count: packedCount,
        description: "Pesanan telah selesai dikemas dan menunggu pemilihan kurir.",
        statusLabel: "Siap kirim",
        tone: "info",
        href: "/merchant/orders?tab=DIPROSES",
        ctaLabel: "Atur kurir",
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
        ctaLabel: "Tindak lanjuti",
      });
    }

    if (stockLoaded && !stockError && stockStats.criticalCount > 0) {
      items.push({
        id: "stock-critical",
        title: "Varian stok menipis atau habis",
        count: stockStats.criticalCount,
        description: `${stockStats.emptyCount} varian habis dan ${stockStats.lowCount} varian tersisa 1–5 unit.`,
        statusLabel: stockStats.emptyCount > 0 ? "Stok habis" : "Menipis",
        tone: stockStats.emptyCount > 0 ? "error" : "warning",
        href: "/merchant/stocks?stock=LOW",
        ctaLabel: "Tambah stok",
      });
    }

    if (pendingReturnCount > 0) {
      items.push({
        id: "returns-active",
        title: "Retur & refund sedang berjalan",
        count: pendingReturnCount,
        description: "Kasus purnajual membutuhkan tinjauan atau tindak lanjut toko.",
        statusLabel: "Purnajual",
        tone: "warning",
        href: "/merchant/warranty?tab=returns",
        ctaLabel: "Tinjau kasus",
      });
    }

    return items;
  }, [
    merchantOrdersByTab.MASUK.length,
    pendingCancellationCount,
    packedCount,
    failedDeliveryCount,
    stockLoaded,
    stockError,
    stockStats,
    pendingReturnCount,
  ]);

  // Simple sales trend (single visual)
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
      merchantOrders.forEach((o) => {
        if (
          o.status === "CANCELLED" ||
          o.paymentStatus === "PENDING" ||
          o.paymentStatus === "FAILED" ||
          o.paymentStatus === "EXPIRED"
        ) {
          return;
        }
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
      { label: "Minggu 1", minDays: 21, maxDays: 30, revenueIdr: 0, orderCount: 0 },
      { label: "Minggu 2", minDays: 14, maxDays: 21, revenueIdr: 0, orderCount: 0 },
      { label: "Minggu 3", minDays: 7, maxDays: 14, revenueIdr: 0, orderCount: 0 },
      { label: "Minggu 4", minDays: 0, maxDays: 7, revenueIdr: 0, orderCount: 0 },
    ];
    const nowMs = Date.now();
    merchantOrders.forEach((o) => {
      if (
        o.status === "CANCELLED" ||
        o.paymentStatus === "PENDING" ||
        o.paymentStatus === "FAILED" ||
        o.paymentStatus === "EXPIRED"
      ) {
        return;
      }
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
  }, [merchantOrders, salesTimeframe]);

  const periodSubtotal = salesChartData.reduce((sum, b) => sum + b.revenueIdr, 0);
  const periodOrderCount = salesChartData.reduce((sum, b) => sum + b.orderCount, 0);

  return (
    <div className="space-y-6 pb-12 font-body">
      <PageHeader
        title="Dasbor Toko"
        description="Ringkasan pekerjaan harian dan kondisi operasional toko Anda."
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

      {/* 4 Compact Operational KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <MetricTile
          label="Pesanan Baru"
          value={hasLoadedBackend ? merchantOrdersByTab.MASUK.length : null}
          helper="Menunggu diproses"
          href="/merchant/orders?tab=MASUK"
          isLoading={!hasLoadedBackend && isLoadingBackend}
          tone={merchantOrdersByTab.MASUK.length > 0 ? "warning" : "default"}
        />
        <MetricTile
          label="Dalam Pengiriman"
          value={hasLoadedBackend ? merchantOrdersByTab.DIKIRIM.length : null}
          helper={failedDeliveryCount > 0 ? `${failedDeliveryCount} kendala kirim` : "Sedang menuju pembeli"}
          href="/merchant/orders?tab=DIKIRIM"
          isLoading={!hasLoadedBackend && isLoadingBackend}
          tone={failedDeliveryCount > 0 ? "error" : "default"}
        />
        <MetricTile
          label="Stok Menipis"
          value={stockLoaded && !stockError ? stockStats.criticalCount : null}
          helper={stockLoaded && !stockError ? `${stockStats.emptyCount} habis · batas ≤ 5 unit` : "Status stok varian"}
          href="/merchant/stocks?stock=LOW"
          isLoading={!stockLoaded}
          isError={stockError}
          tone={stockStats.emptyCount > 0 ? "error" : stockStats.lowCount > 0 ? "warning" : "default"}
        />
        <MetricTile
          label="Saldo Tersedia S-Pay"
          value={spayLoaded && merchantSPay ? formatIdr(merchantSPay.available_idr) : null}
          helper="Siap dicairkan"
          href="/merchant/spay"
          isLoading={!spayLoaded}
          isError={spayError}
          tone="primary"
        />
      </div>

      {/* PRIMARY: Action Queue */}
      <SectionCard
        title="Perlu Ditangani"
        description="Pekerjaan yang membutuhkan respons atau tindakan dari toko Anda saat ini."
        actions={
          <Link
            href="/merchant/orders?tab=MASUK"
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
          >
            <span>Lihat semua pesanan</span>
            <ArrowRight size={13} weight="bold" aria-hidden="true" />
          </Link>
        }
        noPadding
      >
        <ActionQueueList
          items={actionQueueItems}
          isLoading={!hasLoadedBackend && isLoadingBackend}
          emptyTitle="Semua pekerjaan utama sudah tertangani"
          emptyDescription="Tidak ada pesanan baru, pengajuan pembatalan, stok kritis, atau retur yang memerlukan tindakan segera."
        />
      </SectionCard>

      {/* Secondary: One Simple Sales Trend Summary */}
      <SectionCard
        title="Ringkasan Penjualan"
        description={
          hasLoadedBackend
            ? `Subtotal barang pesanan lunas (${periodOrderCount} pesanan · ${formatIdr(periodSubtotal)}). Belum dikurangi biaya platform.`
            : "Tren penjualan barang pesanan lunas pada periode terpilih."
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => setSalesTimeframe("7_DAYS")}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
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
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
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
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline pl-1"
            >
              <span>Lihat laporan</span>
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
        <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-slate">
          <span>
            Rating toko:{" "}
            <strong className="text-neutral-dark">
              {formatRatingText(reviewSummary?.business_average_rating, reviewCount)}
            </strong>
            {reviewCount > 0 ? ` (${reviewCount} ulasan)` : ""}
          </span>
          <Link href="/merchant/reviews" className="font-semibold text-primary hover:underline">
            Kelola ulasan
          </Link>
        </div>
      </SectionCard>

      {toastMessage && (
        <Toast message={toastMessage} type="success" onClose={() => setToastMessage(null)} />
      )}
    </div>
  );
}
