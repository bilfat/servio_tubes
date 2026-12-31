"use client";

import React, { useState, useEffect, useMemo, useCallback, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowsClockwise, ArrowUpRight } from "@phosphor-icons/react";
import { useAutoRefresh } from "@/hooks/useAutoRefresh";
import { useOrderJasa } from "@/features/order-jasa/hooks/useOrderJasa";
import { useAfterSales } from "@/features/afterSales/useAfterSales";
import { ServiceOrder } from "@/features/order-jasa/types";
import { providerApi, ApiWorker } from "@/lib/servioApi";
import { afterSalesApi, ReviewEntry, BusinessReviewSummary, OrderWarrantyEntitlement } from "@/lib/afterSalesApi";
import { getWarrantyRowState } from "@/components/features/afterSales/warrantyDisplayHelpers";
import { orderJasaApi, ServiceAnalyticsItem } from "@/lib/orderJasaApi";
import {
  computeServiceFunnelAnalytics,
  getServiceOrderWarrantyState,
} from "@/features/order-jasa/utils/providerMetrics";
import {
  RevenueOrdersComboChart,
  ServiceCompletionBarChart,
  OrderWarrantyDonutChart,
  TechnicianRatingBarChart,
  TechnicianWorkloadDonutChart,
  AfterSalesTrendChart,
} from "@/components/provider/ProviderCharts";
import { ServicePerformanceTab } from "@/components/provider/ServicePerformanceTab";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { Toast } from "@/components/feedback/Toast";
import { MetricTile, OperationalTabs, SectionCard } from "@/components/business/BusinessUi";
import { formatIdr, formatRatingText } from "@/components/business/BusinessDomainLabels";

type AnalyticsTimeframe = "7d" | "30d" | "6m";
type AnalyticsTab = "ringkasan" | "performa";

function getCompletedOrderValue(order: ServiceOrder): number {
  return (
    order.paymentSummary?.executionPayment?.amount ||
    order.paymentSummary?.diagnosisPayment?.amount ||
    order.diagnosis?.costBreakdown?.grandTotal ||
    0
  );
}

function ProviderAnalyticsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawTab = (searchParams.get("tab") || "").toLowerCase();
  const [activeTab, setActiveTab] = useState<AnalyticsTab>(
    rawTab === "performa" ? "performa" : "ringkasan"
  );

  useEffect(() => {
    setActiveTab(rawTab === "performa" ? "performa" : "ringkasan");
  }, [rawTab]);

  const [timeframe, setTimeframe] = useState<AnalyticsTimeframe>("30d");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const { orders, isLoading: ordersLoading, refresh: refreshOrders } = useOrderJasa();
  const { cases } = useAfterSales();

  const [apiWorkers, setApiWorkers] = useState<ApiWorker[]>([]);
  const [reviews, setReviews] = useState<ReviewEntry[]>([]);
  const [reviewSummary, setReviewSummary] = useState<BusinessReviewSummary | null>(null);
  const [serviceAnalytics, setServiceAnalytics] = useState<ServiceAnalyticsItem[]>([]);
  const [warranties, setWarranties] = useState<OrderWarrantyEntitlement[]>([]);
  const [warrantiesLoaded, setWarrantiesLoaded] = useState(false);
  const [hasLoadedSupport, setHasLoadedSupport] = useState(false);

  const loadAnalytics = useCallback(
    async (silent = false) => {
      if (!silent) setIsRefreshing(true);
      try {
        const [workersRes, reviewsRes, analyticsRes, warrantiesRes] = await Promise.allSettled([
          providerApi.getWorkers(),
          afterSalesApi.business.getReviews({ per_page: 100 }),
          orderJasaApi.getServiceAnalytics({ period: timeframe }),
          afterSalesApi.business.getWarranties({ per_page: 200 }),
        ]);

        if (workersRes.status === "fulfilled" && Array.isArray(workersRes.value?.data)) {
          setApiWorkers(workersRes.value.data);
        }
        if (reviewsRes.status === "fulfilled" && reviewsRes.value?.success) {
          if (Array.isArray(reviewsRes.value.data)) {
            setReviews(reviewsRes.value.data);
          }
          const metaSummary = (reviewsRes.value as { meta?: { summary?: BusinessReviewSummary } })?.meta?.summary;
          if (metaSummary) setReviewSummary(metaSummary);
        }
        if (analyticsRes.status === "fulfilled" && analyticsRes.value?.success && analyticsRes.value.data) {
          setServiceAnalytics(analyticsRes.value.data.services || []);
        }
        if (warrantiesRes.status === "fulfilled" && warrantiesRes.value?.success && Array.isArray(warrantiesRes.value.data)) {
          setWarranties(warrantiesRes.value.data);
          setWarrantiesLoaded(true);
        }
      } finally {
        setHasLoadedSupport(true);
        if (!silent) setIsRefreshing(false);
      }
    },
    [timeframe]
  );

  useEffect(() => {
    void loadAnalytics(false);
  }, [loadAnalytics]);

  useAutoRefresh(() => loadAnalytics(true), {
    enabled: true,
    intervalMs: 25000,
    minGapMs: 5000,
  });

  const periodStartMs = useMemo(() => {
    const now = new Date();
    if (timeframe === "7d") now.setDate(now.getDate() - 7);
    else if (timeframe === "30d") now.setDate(now.getDate() - 30);
    else now.setMonth(now.getMonth() - 6);
    return now.getTime();
  }, [timeframe]);

  const scopedOrders = useMemo(
    () =>
      orders.filter((o) => {
        const ts = new Date(o.createdAt).getTime();
        return Number.isNaN(ts) || ts >= periodStartMs;
      }),
    [orders, periodStartMs]
  );

  const kpi = useMemo(() => {
    const completedOrders = scopedOrders.filter((o) => o.status === "COMPLETED");
    const completedRevenue = completedOrders.reduce((s, o) => s + getCompletedOrderValue(o), 0);
    const activeWarrantyCount = warrantiesLoaded
      ? warranties.filter((w) => {
          const targetOrderNo = (w.order_number || "").replace(/^#/, "").trim().toUpperCase();
          const targetOrderId = (w.order_id || w.source_order_id || "").trim();
          const linked = cases.find(
            (c) =>
              c.caseType === "claim_service" &&
              ((targetOrderId && c.sourceOrderId === targetOrderId) ||
                (targetOrderNo && (c.sourceOrderNumber || "").replace(/^#/, "").trim().toUpperCase() === targetOrderNo))
          );
          return getWarrantyRowState(w, linked).kind === "ACTIVE";
        }).length
      : orders.filter((o) => getServiceOrderWarrantyState(o).isActive).length;
    const totalReviews = reviewSummary?.total_reviews ?? reviews.length;
    const avgRating =
      reviewSummary?.provider_average_rating && reviewSummary.provider_average_rating > 0
        ? reviewSummary.provider_average_rating
        : reviewSummary?.business_average_rating && reviewSummary.business_average_rating > 0
        ? reviewSummary.business_average_rating
        : reviews.length > 0
        ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length
        : 0;

    return {
      completedCount: completedOrders.length,
      completedRevenue,
      activeWarrantyCount,
      avgRating,
      totalReviews,
    };
  }, [orders, scopedOrders, reviewSummary, reviews, warrantiesLoaded, warranties, cases]);

  const revenueTrendData = useMemo(() => {
    const now = new Date();
    if (timeframe === "6m") {
      const buckets: Array<{ key: string; label: string; revenueIdr: number; orderCount: number }> = [];
      for (let i = 5; i >= 0; i -= 1) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        buckets.push({
          key,
          label: d.toLocaleDateString("id-ID", { month: "short", year: "2-digit" }),
          revenueIdr: 0,
          orderCount: 0,
        });
      }
      for (const order of orders) {
        const d = new Date(order.completedAt || order.createdAt);
        if (Number.isNaN(d.getTime())) continue;
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        const bucket = buckets.find((b) => b.key === key);
        if (bucket) {
          bucket.orderCount += 1;
          if (order.status === "COMPLETED") bucket.revenueIdr += getCompletedOrderValue(order);
        }
      }
      return buckets.map(({ label, revenueIdr, orderCount }) => ({ label, revenueIdr, orderCount }));
    }

    const totalDays = timeframe === "7d" ? 7 : 15;
    const stepDays = timeframe === "7d" ? 1 : 2;
    const buckets: Array<{ startMs: number; endMs: number; label: string; revenueIdr: number; orderCount: number }> = [];
    for (let i = totalDays - 1; i >= 0; i -= 1) {
      const endDate = new Date(now);
      endDate.setDate(endDate.getDate() - i * stepDays);
      endDate.setHours(23, 59, 59, 999);
      const startDate = new Date(endDate);
      startDate.setDate(startDate.getDate() - (stepDays - 1));
      startDate.setHours(0, 0, 0, 0);
      buckets.push({
        startMs: startDate.getTime(),
        endMs: endDate.getTime(),
        label: endDate.toLocaleDateString("id-ID", { day: "numeric", month: "short" }),
        revenueIdr: 0,
        orderCount: 0,
      });
    }
    for (const order of orders) {
      const ts = new Date(order.completedAt || order.createdAt).getTime();
      if (Number.isNaN(ts)) continue;
      const bucket = buckets.find((b) => ts >= b.startMs && ts <= b.endMs);
      if (bucket) {
        bucket.orderCount += 1;
        if (order.status === "COMPLETED") bucket.revenueIdr += getCompletedOrderValue(order);
      }
    }
    return buckets.map(({ label, revenueIdr, orderCount }) => ({ label, revenueIdr, orderCount }));
  }, [orders, timeframe]);

  const funnelChartItems = useMemo(() => {
    if (serviceAnalytics.length > 0) {
      return serviceAnalytics.map((item) => ({
        serviceId: item.service_id,
        serviceName: item.service_name,
        totalOrdered: item.total_ordered,
        completedCount: item.completed_count,
        diagnosisOnlyCount: item.diagnosis_only_count,
        inProgressCount: item.in_progress_count,
        cancelledBeforeDiagnosisCount: item.cancelled_before_diagnosis_count,
        completionRate: item.completion_rate,
      }));
    }
    return computeServiceFunnelAnalytics(scopedOrders);
  }, [serviceAnalytics, scopedOrders]);

  const donutSegments = useMemo(() => {
    let completedWarranty = 0;
    let completedPlain = 0;
    let inProgress = 0;
    let cancelled = 0;
    for (const order of scopedOrders) {
      if (order.status === "COMPLETED") {
        if (getServiceOrderWarrantyState(order).isActive) completedWarranty += 1;
        else completedPlain += 1;
      } else if (order.status === "CANCELLED") cancelled += 1;
      else inProgress += 1;
    }
    return [
      { key: "completed-warranty", label: "Selesai (Garansi Aktif)", count: completedWarranty, color: "#047857" },
      { key: "completed-plain", label: "Selesai (Tanpa Garansi)", count: completedPlain, color: "#0F4C81" },
      { key: "in-progress", label: "Aktif / Berjalan", count: inProgress, color: "#1A64A3" },
      { key: "cancelled", label: "Dibatalkan", count: cancelled, color: "#94A3B8" },
    ];
  }, [scopedOrders]);

  const technicianRatingItems = useMemo(() => {
    const ratingMap = new Map<string, { average: number; total: number; name?: string }>();
    for (const wr of reviewSummary?.worker_ratings ?? []) {
      ratingMap.set(wr.worker_id, {
        average: Number(wr.average_rating || 0),
        total: Number(wr.total_reviews || 0),
        name: wr.worker_name,
      });
    }
    return apiWorkers
      .map((w) => {
        const uid = w.userId || w.user_id || w.id;
        const stat = ratingMap.get(uid) || ratingMap.get(w.id);
        return {
          workerId: w.id,
          name: w.fullName || w.name || stat?.name || "Teknisi",
          averageRating: stat ? stat.average : Number(w.rating || 0),
          totalReviews: stat ? stat.total : 0,
          isSuspended: Boolean(w.is_suspended || w.status === "SUSPENDED"),
        };
      })
      .sort((a, b) => a.averageRating - b.averageRating);
  }, [apiWorkers, reviewSummary]);

  const technicianWorkloadSegments = useMemo(() => {
    const palette = ["#0F4C81", "#1A64A3", "#047857", "#B45309", "#6D28D9", "#64748B"];
    const counts = new Map<string, number>();
    for (const order of scopedOrders) {
      if (order.status === "CANCELLED") continue;
      const workerName = order.assignment?.workerName?.trim() || "Belum Ditugaskan";
      counts.set(workerName, (counts.get(workerName) ?? 0) + 1);
    }
    const sorted = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
    return sorted.slice(0, 6).map(([label, count], idx) => ({
      key: `wk-${idx}`,
      label,
      count,
      color: palette[idx % palette.length],
    }));
  }, [scopedOrders]);

  const afterSalesStats = useMemo(() => {
    const starCounts = new Map<number, number>([
      [5, 0],
      [4, 0],
      [3, 0],
      [2, 0],
      [1, 0],
    ]);
    for (const rev of reviews) {
      const star = Math.min(5, Math.max(1, Math.round(rev.rating || 5)));
      starCounts.set(star, (starCounts.get(star) ?? 0) + 1);
    }
    const providerCases = cases.filter(
      (c) => c.caseType === "claim_service" || c.organizationType === "PROVIDER"
    );
    let menunggu = 0;
    let diproses = 0;
    let selesai = 0;
    let ditolak = 0;
    for (const c of providerCases) {
      if (["PENDING", "WAITING_PROVIDER", "OPEN", "AWAITING_DECISION"].includes(c.mainStatus)) menunggu += 1;
      else if (["COMPLETED", "CLOSED", "RESOLVED"].includes(c.mainStatus)) selesai += 1;
      else if (["REJECTED", "CANCELLED"].includes(c.mainStatus)) ditolak += 1;
      else diproses += 1;
    }
    return {
      starDistribution: [5, 4, 3, 2, 1].map((star) => ({ star, count: starCounts.get(star) ?? 0 })),
      warrantyClaims: { menunggu, diproses, selesai, ditolak },
    };
  }, [reviews, cases]);

  const periodLabel = timeframe === "7d" ? "7 hari terakhir" : timeframe === "30d" ? "30 hari terakhir" : "6 bulan terakhir";

  return (
    <div className="space-y-5 pb-12 font-body">
      <PageHeader
        title="Laporan Kinerja"
        description="Ringkasan pendapatan pesanan selesai, performa per layanan, penilaian, dan ulasan bengkel."
        actions={
          activeTab === "ringkasan" ? (
            <>
              <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
                {(
                  [
                    { id: "7d", label: "7 Hari" },
                    { id: "30d", label: "30 Hari" },
                    { id: "6m", label: "6 Bulan" },
                  ] as Array<{ id: AnalyticsTimeframe; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTimeframe(opt.id)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                      timeframe === opt.id
                        ? "bg-sky text-primary"
                        : "text-neutral-slate hover:text-neutral-dark"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={async () => {
                  await Promise.allSettled([refreshOrders(true), loadAnalytics(false)]);
                  setToastMessage("Laporan kinerja diperbarui.");
                }}
                disabled={isRefreshing}
                leftIcon={<ArrowsClockwise size={15} className={isRefreshing ? "animate-spin" : ""} />}
              >
                Segarkan
              </Button>
            </>
          ) : undefined
        }
      />

      <OperationalTabs<AnalyticsTab>
        ariaLabel="Bagian laporan kinerja"
        activeTab={activeTab}
        onChange={(next) => {
          setActiveTab(next);
          router.replace(next === "ringkasan" ? "/provider/analytics" : "/provider/analytics?tab=performa");
        }}
        tabs={[
          { id: "ringkasan", label: "Ringkasan" },
          { id: "performa", label: "Performa Layanan" },
        ]}
      />

      {activeTab === "performa" ? (
        <ServicePerformanceTab
          onSelectServiceName={(name) => {
            router.push(`/provider/services?search=${encodeURIComponent(name)}`);
          }}
        />
      ) : (
        <>

      {/* 4 Defined Analytics KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <MetricTile
          label="Pesanan Selesai"
          value={!ordersLoading ? kpi.completedCount : null}
          helper={periodLabel}
          isLoading={ordersLoading && orders.length === 0}
        />
        <MetricTile
          label="Nilai Pesanan Selesai"
          value={!ordersLoading ? formatIdr(kpi.completedRevenue) : null}
          helper="Bukan saldo siap tarik"
          isLoading={ordersLoading && orders.length === 0}
          tone="primary"
        />
        <MetricTile
          label="Garansi Aktif"
          value={!ordersLoading ? kpi.activeWarrantyCount : null}
          helper="Seluruh pesanan selesai"
          href="/provider/warranty?tab=warranties"
          isLoading={ordersLoading && orders.length === 0}
        />
        <MetricTile
          label="Rata-Rata Penilaian"
          value={hasLoadedSupport ? formatRatingText(kpi.avgRating, kpi.totalReviews) : null}
          helper={kpi.totalReviews > 0 ? `${kpi.totalReviews} ulasan` : "Belum ada ulasan masuk"}
          href="/provider/reviews"
          isLoading={!hasLoadedSupport}
        />
      </div>

      {/* Revenue & Status Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7">
          <SectionCard
            title="Tren Nilai Pesanan & Volume"
            description={`Perbandingan nilai pesanan selesai dan total pesanan (${periodLabel}).`}
            actions={
              <Link href="/provider/spay" className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1">
                <span>Keuangan</span>
                <ArrowUpRight size={13} weight="bold" aria-hidden="true" />
              </Link>
            }
          >
            <RevenueOrdersComboChart data={revenueTrendData} />
          </SectionCard>
        </div>

        <div className="lg:col-span-5">
          <SectionCard
            title="Distribusi Status Pesanan"
            description={`Komposisi status seluruh pesanan pada ${periodLabel}.`}
            actions={
              <Link href="/provider/orders" className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1">
                <span>Pekerjaan</span>
                <ArrowUpRight size={13} weight="bold" aria-hidden="true" />
              </Link>
            }
          >
            <OrderWarrantyDonutChart segments={donutSegments} />
          </SectionCard>
        </div>
      </div>

      {/* Service Funnel & Technician Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6">
          <SectionCard
            title="Performa per Layanan"
            description="Ringkasan penyelesaian pesanan untuk setiap layanan jasa."
            actions={
              <button
                type="button"
                onClick={() => {
                  setActiveTab("performa");
                  router.replace("/provider/analytics?tab=performa");
                }}
                className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Buka Performa Layanan</span>
                <ArrowUpRight size={13} weight="bold" aria-hidden="true" />
              </button>
            }
          >
            <ServiceCompletionBarChart items={funnelChartItems} />
          </SectionCard>
        </div>

        <div className="lg:col-span-6">
          <SectionCard
            title="Rating & Beban Kerja Teknisi"
            description="Penilaian pelanggan serta distribusi pesanan per teknisi."
            actions={
              <Link href="/provider/workers?tab=RECAP" className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1">
                <span>Rekap teknisi</span>
                <ArrowUpRight size={13} weight="bold" aria-hidden="true" />
              </Link>
            }
          >
            <TechnicianRatingBarChart workers={technicianRatingItems} />
            <div className="mt-4 pt-4 border-t border-slate-100 space-y-2">
              <p className="text-xs font-semibold text-neutral-dark">Distribusi Pesanan per Teknisi</p>
              <TechnicianWorkloadDonutChart segments={technicianWorkloadSegments} />
            </div>
          </SectionCard>
        </div>
      </div>

      {/* Reviews & Claims */}
      <SectionCard
        title="Sebaran Bintang & Klaim Garansi"
        description="Distribusi penilaian pelanggan serta status klaim garansi layanan."
        actions={
          <div className="flex items-center gap-3">
            <Link href="/provider/reviews" className="text-xs font-semibold text-primary hover:underline">
              Ulasan
            </Link>
            <Link href="/provider/warranty?tab=klaim" className="text-xs font-semibold text-primary hover:underline">
              Klaim
            </Link>
          </div>
        }
      >
        <AfterSalesTrendChart stats={afterSalesStats} />
      </SectionCard>
        </>
      )}

      {toastMessage && (
        <Toast message={toastMessage} type="success" onClose={() => setToastMessage(null)} />
      )}
    </div>
  );
}

export default function ProviderAnalyticsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-44 rounded bg-slate-100 animate-pulse" />
          <div className="h-64 rounded-xl border border-slate-200 bg-white animate-pulse" />
        </div>
      }
    >
      <ProviderAnalyticsContent />
    </Suspense>
  );
}
