"use client";

import React, { useState, useEffect, useMemo, useCallback, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowsClockwise,
  ArrowRight,
  Clock,
  Storefront,
  CheckCircle,
} from "@phosphor-icons/react";
import { useAutoRefresh } from "@/hooks/useAutoRefresh";
import { useActiveRole } from "@/context/RoleContext";
import { useProviderOperations } from "@/features/provider/useProviderOperations";
import { useOrderJasa } from "@/features/order-jasa/hooks/useOrderJasa";
import { useAfterSales } from "@/features/afterSales/useAfterSales";
import { ServiceOrder } from "@/features/order-jasa/types";
import { providerApi, ApiWorker } from "@/lib/servioApi";
import { RevenueOrdersComboChart } from "@/components/provider/ProviderCharts";
import { isOrderAwaitingProviderDecision } from "@/features/order-jasa/utils/providerMetrics";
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
  formatStoreOperationalStatus,
} from "@/components/business/BusinessDomainLabels";

type DashboardTimeframe = "7d" | "30d" | "6m";

function getCompletedOrderValue(order: ServiceOrder): number {
  return (
    order.paymentSummary?.executionPayment?.amount ||
    order.paymentSummary?.diagnosisPayment?.amount ||
    order.diagnosis?.costBreakdown?.grandTotal ||
    0
  );
}

function toLocalDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

function ProviderDashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useActiveRole();

  // Compatibility: /provider/dashboard?tab=analitik redirects to dedicated /provider/analytics
  useEffect(() => {
    if (searchParams.get("tab") === "analitik") {
      router.replace("/provider/analytics");
    }
  }, [searchParams, router]);

  const [timeframe, setTimeframe] = useState<DashboardTimeframe>("30d");
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const { storeStatus, updateStoreStatus } = useProviderOperations();
  const { orders, isLoading: ordersLoading, refresh: refreshOrders } = useOrderJasa();
  const { cases } = useAfterSales();

  const [apiWorkers, setApiWorkers] = useState<ApiWorker[]>([]);
  const [workersLoaded, setWorkersLoaded] = useState(false);
  const [workersError, setWorkersError] = useState(false);

  const loadWorkers = useCallback(async () => {
    try {
      const res = await providerApi.getWorkers();
      if (Array.isArray(res?.data)) {
        setApiWorkers(res.data);
        setWorkersError(false);
      }
    } catch {
      setWorkersError(true);
    } finally {
      setWorkersLoaded(true);
    }
  }, []);

  useEffect(() => {
    void loadWorkers();
  }, [loadWorkers]);

  useAutoRefresh(loadWorkers, {
    enabled: true,
    intervalMs: 25000,
    minGapMs: 5000,
  });

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    try {
      await Promise.allSettled([refreshOrders(true), loadWorkers()]);
      setToastMessage("Ringkasan bengkel diperbarui.");
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleStatusChange = (
    nextStatus: "ONLINE_ACCEPTING" | "BUSY_DELAYED" | "TEMPORARY_CLOSED"
  ) => {
    updateStoreStatus(nextStatus);
    setToastMessage(
      `Status operasional bengkel diubah: ${formatStoreOperationalStatus(nextStatus).label}.`
    );
  };

  // Accurate operational counts from canonical guards
  const counts = useMemo(() => {
    const awaitingDecision = orders.filter((o) => isOrderAwaitingProviderDecision(o)).length;
    const needsAssign = orders.filter(
      (o) =>
        o.status !== "COMPLETED" &&
        o.status !== "CANCELLED" &&
        o.providerDecisionStatus === "ACCEPTED" &&
        (!o.assignment?.workerName ||
          o.assignment?.status === "REJECTED" ||
          o.assignment?.status === "EXPIRED")
    ).length;
    const awaitingWorkerResp = orders.filter(
      (o) =>
        o.status !== "COMPLETED" &&
        o.status !== "CANCELLED" &&
        o.assignment?.status === "ASSIGNED"
    ).length;
    const inProgress = orders.filter(
      (o) =>
        o.status !== "COMPLETED" &&
        o.status !== "CANCELLED" &&
        !isOrderAwaitingProviderDecision(o) &&
        o.assignment?.status === "ACCEPTED" &&
        o.subStatus !== "WORKER_ACCEPTED"
    ).length;
    const activeWorkerAccounts = apiWorkers.filter(
      (w) => !w.is_suspended && w.status !== "SUSPENDED" && w.status !== "DEACTIVATED" && w.status !== "INACTIVE"
    ).length;
    const pendingClaims = cases.filter(
      (c) =>
        (c.caseType === "claim_service" || c.organizationType === "PROVIDER") &&
        ["PENDING", "WAITING_PROVIDER", "OPEN", "AWAITING_DECISION", "SUBMITTED", "UNDER_REVIEW"].includes(
          c.mainStatus
        )
    ).length;

    return {
      awaitingDecision,
      needsAssign,
      awaitingWorkerResp,
      inProgress,
      activeWorkerAccounts,
      pendingClaims,
    };
  }, [orders, apiWorkers, cases]);

  const actionQueueItems = useMemo<ActionQueueItem[]>(() => {
    const list: ActionQueueItem[] = [];
    if (counts.awaitingDecision > 0) {
      list.push({
        id: "prov-confirm",
        title: "Pesanan baru menunggu konfirmasi",
        count: counts.awaitingDecision,
        description: "Tinjau keluhan dan jadwal kunjungan, lalu terima atau tolak pesanan.",
        statusLabel: "Perlu konfirmasi",
        tone: "warning",
        href: "/provider/orders?tab=PERLU_DITANGANI",
        ctaLabel: "Tinjau pesanan",
      });
    }
    if (counts.needsAssign > 0) {
      list.push({
        id: "prov-assign",
        title: "Pesanan perlu penugasan teknisi",
        count: counts.needsAssign,
        description: "Pesanan sudah diterima dan menunggu teknisi lapangan yang ditugaskan.",
        statusLabel: "Perlu penugasan",
        tone: "info",
        href: "/provider/orders?tab=PENUGASAN",
        ctaLabel: "Tugaskan teknisi",
      });
    }
    if (counts.awaitingWorkerResp > 0) {
      list.push({
        id: "prov-worker-wait",
        title: "Menunggu respons teknisi",
        count: counts.awaitingWorkerResp,
        description: "Penugasan sudah dikirim. Pantau apakah teknisi menerima atau menolak tugas.",
        statusLabel: "Pantauan",
        tone: "neutral",
        href: "/provider/orders?tab=PENUGASAN",
        ctaLabel: "Pantau tugas",
      });
    }
    if (counts.pendingClaims > 0) {
      list.push({
        id: "prov-claims",
        title: "Klaim garansi & refund menunggu tinjauan",
        count: counts.pendingClaims,
        description: "Ada kasus purnajual yang perlu respons bengkel.",
        statusLabel: "Purnajual",
        tone: "warning",
        href: "/provider/warranty?tab=klaim",
        ctaLabel: "Tinjau klaim",
      });
    }
    return list;
  }, [counts]);

  const todayKey = useMemo(() => toLocalDateKey(new Date()), []);
  const todayAgenda = useMemo(
    () =>
      orders
        .filter(
          (o) =>
            o.status !== "CANCELLED" &&
            (o.schedule?.date || "").slice(0, 10) === todayKey
        )
        .sort((a, b) => (a.schedule?.timeSlot || "99:99").localeCompare(b.schedule?.timeSlot || "99:99"))
        .slice(0, 6),
    [orders, todayKey]
  );

  // Real completed revenue trend ONLY (never substitutes wallet balance)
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
          if (order.status === "COMPLETED") {
            bucket.revenueIdr += getCompletedOrderValue(order);
          }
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
        if (order.status === "COMPLETED") {
          bucket.revenueIdr += getCompletedOrderValue(order);
        }
      }
    }
    return buckets.map(({ label, revenueIdr, orderCount }) => ({ label, revenueIdr, orderCount }));
  }, [orders, timeframe]);

  const periodCompletedRevenue = revenueTrendData.reduce((s, b) => s + b.revenueIdr, 0);
  const storeStatusMeta = formatStoreOperationalStatus(storeStatus);
  const orgName = user?.activeOrganization?.name || user?.organizationName || "Bengkel Mitra";

  if (storeStatus === "TEMPORARY_CLOSED") {
    return (
      <div className="min-h-[calc(100dvh-6rem)] w-full flex flex-col items-center justify-center p-4 sm:p-6 text-center bg-white">
        <div className="w-full max-w-md space-y-4">
          <div className="w-12 h-12 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center justify-center mx-auto">
            <Storefront size={24} weight="fill" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h1 className="type-h1 text-neutral-dark">Bengkel Sedang Tutup</h1>
            <p className="type-body text-neutral-slate">
              {orgName} tidak menerima pesanan jasa baru sementara waktu. Buka kembali bengkel untuk melanjutkan operasional.
            </p>
          </div>
          <Button
            variant="primary"
            size="lg"
            onClick={() => handleStatusChange("ONLINE_ACCEPTING")}
            leftIcon={<CheckCircle size={18} weight="fill" />}
            className="w-full sm:w-auto"
          >
            Buka Bengkel Sekarang
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12 font-body">
      <PageHeader
        title="Dasbor Bengkel"
        description="Fokus pada pesanan jasa yang menunggu keputusan, penugasan teknisi, dan jadwal hari ini."
        badge={<StatusBadge status={storeStatusMeta.tone} label={storeStatusMeta.label} size="sm" />}
        actions={
          <>
            <select
              value={storeStatus}
              aria-label="Ubah status operasional bengkel"
              onChange={(e) =>
                handleStatusChange(
                  e.target.value as "ONLINE_ACCEPTING" | "BUSY_DELAYED" | "TEMPORARY_CLOSED"
                )
              }
              className="min-h-[38px] px-3 rounded-lg border border-slate-300 bg-white text-base sm:text-xs font-semibold text-neutral-dark cursor-pointer focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            >
              <option value="ONLINE_ACCEPTING">Buka (Normal)</option>
              <option value="BUSY_DELAYED">Sibuk (Kapasitas Padat)</option>
              <option value="TEMPORARY_CLOSED">Tutup Sementara</option>
            </select>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void handleManualRefresh()}
              disabled={isRefreshing}
              leftIcon={<ArrowsClockwise size={15} className={isRefreshing ? "animate-spin" : ""} />}
            >
              Segarkan
            </Button>
          </>
        }
      />

      {/* 4 Operational KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <MetricTile
          label="Pesanan Baru"
          value={!ordersLoading ? counts.awaitingDecision : null}
          helper="Menunggu konfirmasi"
          href="/provider/orders?tab=PERLU_DITANGANI"
          isLoading={ordersLoading && orders.length === 0}
          tone={counts.awaitingDecision > 0 ? "warning" : "default"}
        />
        <MetricTile
          label="Perlu Penugasan"
          value={!ordersLoading ? counts.needsAssign : null}
          helper="Belum ada teknisi"
          href="/provider/orders?tab=PENUGASAN"
          isLoading={ordersLoading && orders.length === 0}
          tone={counts.needsAssign > 0 ? "primary" : "default"}
        />
        <MetricTile
          label="Sedang Dikerjakan"
          value={!ordersLoading ? counts.inProgress : null}
          helper="Kunjungan & pengerjaan"
          href="/provider/orders?tab=BERLANGSUNG"
          isLoading={ordersLoading && orders.length === 0}
        />
        <MetricTile
          label="Teknisi Aktif"
          value={workersLoaded && !workersError ? counts.activeWorkerAccounts : null}
          helper="Akun aktif (bukan slot tersedia)"
          href="/provider/workers"
          isLoading={!workersLoaded}
          isError={workersError}
        />
      </div>

      {/* PRIMARY: Action Queue */}
      <SectionCard
        title="Perlu Ditangani"
        description="Tindakan prioritas dan pantauan aktif untuk operasional bengkel hari ini."
        actions={
          <Link
            href="/provider/orders"
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
          >
            <span>Lihat pekerjaan</span>
            <ArrowRight size={13} weight="bold" aria-hidden="true" />
          </Link>
        }
        noPadding
      >
        <ActionQueueList
          items={actionQueueItems}
          isLoading={ordersLoading && orders.length === 0}
          emptyTitle="Tidak ada antrean yang mendesak"
          emptyDescription="Semua pesanan masuk dan penugasan teknisi yang memerlukan tindakan sudah tertangani."
        />
      </SectionCard>

      {/* Today's Agenda */}
      <SectionCard
        title="Agenda Hari Ini"
        description="Kunjungan yang dijadwalkan hari ini berdasarkan data pesanan."
        actions={
          <Link
            href="/provider/schedule"
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
          >
            <span>Lihat jadwal</span>
            <ArrowRight size={13} weight="bold" aria-hidden="true" />
          </Link>
        }
        noPadding
      >
        {ordersLoading && orders.length === 0 ? (
          <div className="p-5 space-y-3 animate-pulse">
            {[0, 1].map((i) => (
              <div key={i} className="h-12 rounded-lg bg-slate-100" />
            ))}
          </div>
        ) : todayAgenda.length === 0 ? (
          <div className="px-4 py-8 text-center space-y-1">
            <p className="text-sm font-semibold text-neutral-dark">
              Belum ada kunjungan terjadwal hari ini
            </p>
            <p className="text-xs text-neutral-slate">
              Jadwal akan muncul otomatis ketika ada pesanan dengan tanggal kunjungan hari ini.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {todayAgenda.map((ord) => (
              <li key={ord.id}>
                <Link
                  href={`/provider/orders/${encodeURIComponent(ord.id)}`}
                  className="px-4 py-3 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-neutral-dark tabular-nums min-w-[92px] shrink-0">
                      <Clock size={14} className="text-primary" aria-hidden="true" />
                      <span>{ord.schedule?.timeSlot || "Belum diatur"}</span>
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-neutral-dark truncate">
                        {ord.serviceSnapshot?.title || "Layanan Jasa"} · #{ord.orderNumber}
                      </p>
                      <p className="text-xs text-neutral-slate truncate">
                        {ord.assignment?.workerName || "Belum ditugaskan"} · {ord.customerName}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-primary shrink-0">Lihat detail</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>

      {/* Secondary: One Compact Revenue Summary */}
      <SectionCard
        title="Ringkasan Pendapatan"
        description={
          !ordersLoading
            ? `Nilai pesanan selesai pada periode terpilih: ${formatIdr(periodCompletedRevenue)}. Bukan saldo siap tarik S-Pay.`
            : "Tren nilai pesanan jasa selesai pada periode terpilih."
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              {(
                [
                  { id: "7d", label: "7 Hari" },
                  { id: "30d", label: "30 Hari" },
                  { id: "6m", label: "6 Bulan" },
                ] as Array<{ id: DashboardTimeframe; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTimeframe(opt.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    timeframe === opt.id
                      ? "bg-white text-primary border border-slate-200"
                      : "text-neutral-slate hover:text-neutral-dark"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <Link
              href="/provider/analytics"
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline pl-1"
            >
              <span>Lihat analitik</span>
              <ArrowRight size={13} weight="bold" aria-hidden="true" />
            </Link>
          </div>
        }
      >
        <RevenueOrdersComboChart data={revenueTrendData} />
      </SectionCard>

      {toastMessage && (
        <Toast message={toastMessage} type="success" onClose={() => setToastMessage(null)} />
      )}
    </div>
  );
}

export default function ProviderDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-44 rounded bg-slate-100 animate-pulse" />
          <div className="h-48 rounded-xl border border-slate-200 bg-white animate-pulse" />
        </div>
      }
    >
      <ProviderDashboardContent />
    </Suspense>
  );
}
