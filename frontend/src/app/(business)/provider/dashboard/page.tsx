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
  ClipboardText,
  UserPlus,
  Wrench,
  Users,
} from "@phosphor-icons/react";
import { useAutoRefresh } from "@/hooks/useAutoRefresh";
import { useActiveRole } from "@/context/RoleContext";
import { useProviderOperations } from "@/features/provider/useProviderOperations";
import { useOrderJasa } from "@/features/order-jasa/hooks/useOrderJasa";
import { useAfterSales } from "@/features/afterSales/useAfterSales";
import { ServiceOrder } from "@/features/order-jasa/types";
import { providerApi, ApiWorker } from "@/lib/servioApi";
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
  formatDateIndo,
  formatStoreOperationalStatus,
  isAfterSalesCaseActionable,
} from "@/components/business/BusinessDomainLabels";

function toLocalDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

function isDiagnosisPaymentPending(order: ServiceOrder): boolean {
  const diagStatus = order.paymentSummary?.diagnosisPayment?.status;
  const diagAmount = order.paymentSummary?.diagnosisPayment?.amount ?? 0;
  return order.subStatus === "DIAGNOSIS_PENDING" || (diagStatus === "PENDING" && diagAmount > 0);
}

function getWorkerInitials(name?: string | null): string {
  if (!name) return "T";
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
}

function ProviderDashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useActiveRole();
  const providerOrgId = user?.activeOrganization?.id || user?.organizationId || "";

  // Compatibility: /provider/dashboard?tab=analitik redirects to /provider/analytics
  useEffect(() => {
    if (searchParams.get("tab") === "analitik") {
      router.replace("/provider/analytics");
    }
  }, [searchParams, router]);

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

  // Exclusive, contract-aligned operational counts
  const counts = useMemo(() => {
    const activeOrders = orders.filter((o) => o.status !== "COMPLETED" && o.status !== "CANCELLED");
    const waitingPayment = activeOrders.filter((o) => isDiagnosisPaymentPending(o)).length;
    const awaitingDecision = activeOrders.filter(
      (o) => !isDiagnosisPaymentPending(o) && isOrderAwaitingProviderDecision(o)
    ).length;
    const needsAssign = activeOrders.filter(
      (o) =>
        !isDiagnosisPaymentPending(o) &&
        o.providerDecisionStatus === "ACCEPTED" &&
        (!o.assignment?.workerName ||
          o.assignment?.status === "REJECTED" ||
          o.assignment?.status === "EXPIRED")
    ).length;
    const awaitingWorkerResp = activeOrders.filter(
      (o) => o.assignment?.status === "ASSIGNED"
    ).length;
    const scheduled = activeOrders.filter(
      (o) =>
        o.assignment?.status === "ACCEPTED" &&
        (o.subStatus === "WORKER_ACCEPTED" || o.status === "SCHEDULED")
    ).length;
    const inProgress = activeOrders.filter(
      (o) =>
        !isDiagnosisPaymentPending(o) &&
        !isOrderAwaitingProviderDecision(o) &&
        o.assignment?.status === "ACCEPTED" &&
        !(o.subStatus === "WORKER_ACCEPTED" || o.status === "SCHEDULED")
    ).length;
    const completed = orders.filter((o) => o.status === "COMPLETED").length;

    const activeWorkerAccounts = apiWorkers.filter(
      (w) =>
        !w.is_suspended &&
        w.status !== "SUSPENDED" &&
        w.status !== "DEACTIVATED" &&
        w.status !== "INACTIVE"
    ).length;

    const pendingClaims = cases.filter(
      (c) =>
        c.caseType === "claim_service" &&
        (!providerOrgId || c.organizationId === providerOrgId) &&
        isAfterSalesCaseActionable(c.mainStatus)
    ).length;

    return {
      waitingPayment,
      awaitingDecision,
      needsAssign,
      awaitingWorkerResp,
      scheduled,
      inProgress,
      completed,
      activeWorkerAccounts,
      pendingClaims,
    };
  }, [orders, apiWorkers, cases, providerOrgId]);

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
    if (counts.pendingClaims > 0) {
      list.push({
        id: "prov-claims",
        title: "Klaim garansi menunggu tindak lanjut",
        count: counts.pendingClaims,
        description: "Ada kasus purnajual yang membutuhkan respons bengkel.",
        statusLabel: "Purnajual",
        tone: "warning",
        href: "/provider/warranty?tab=klaim",
        ctaLabel: "Tinjau klaim",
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
        .sort((a, b) =>
          (a.schedule?.timeSlot || "99:99").localeCompare(b.schedule?.timeSlot || "99:99")
        )
        .slice(0, 5),
    [orders, todayKey]
  );

  // Exclusive bucket distribution for Status Pekerjaan (only real counts, no fake percentages)
  const statusDistribution = useMemo(() => {
    const rows = [
      { id: "wait-pay", label: "Menunggu pembayaran", count: counts.waitingPayment, barClass: "bg-amber-500", href: "/provider/orders?tab=SEMUA" },
      { id: "confirm", label: "Perlu konfirmasi", count: counts.awaitingDecision, barClass: "bg-[#F59E0B]", href: "/provider/orders?tab=PERLU_DITANGANI" },
      { id: "assign", label: "Perlu penugasan", count: counts.needsAssign, barClass: "bg-primary", href: "/provider/orders?tab=PENUGASAN" },
      { id: "wait-worker", label: "Menunggu respons teknisi", count: counts.awaitingWorkerResp, barClass: "bg-[#8B5CF6]", href: "/provider/orders?tab=PENUGASAN" },
      { id: "scheduled", label: "Terjadwal", count: counts.scheduled, barClass: "bg-[#2674A8]", href: "/provider/orders?tab=TERJADWAL" },
      { id: "progress", label: "Sedang berlangsung", count: counts.inProgress, barClass: "bg-[#087F8C]", href: "/provider/orders?tab=BERLANGSUNG" },
      { id: "done", label: "Selesai", count: counts.completed, barClass: "bg-[#10B981]", href: "/provider/orders?tab=SELESAI" },
    ];
    const maxCount = Math.max(1, ...rows.map((r) => r.count));
    const totalCount = rows.reduce((s, r) => s + r.count, 0);
    return { rows, maxCount, totalCount };
  }, [counts]);

  const activeJobsPreview = useMemo(
    () =>
      orders
        .filter(
          (o) =>
            o.status !== "COMPLETED" &&
            o.status !== "CANCELLED" &&
            !isDiagnosisPaymentPending(o) &&
            o.assignment?.status === "ACCEPTED"
        )
        .slice(0, 5),
    [orders]
  );

  // Separate worker active account status from readiness/availability status
  const teamPreview = useMemo(() => {
    const activeJobCounts = new Map<string, number>();
    orders.forEach((o) => {
      if (o.status !== "COMPLETED" && o.status !== "CANCELLED" && o.assignment?.workerName) {
        const key = o.assignment.workerId || o.assignment.workerName;
        activeJobCounts.set(key, (activeJobCounts.get(key) || 0) + 1);
      }
    });
    return apiWorkers.slice(0, 5).map((w) => {
      const accountInactive =
        Boolean(w.is_suspended) ||
        w.status === "SUSPENDED" ||
        w.status === "DEACTIVATED" ||
        w.status === "INACTIVE";
      const availRaw = String((w as { availability_status?: string }).availability_status || "").toUpperCase();
      const readinessLabel = accountInactive
        ? "Akun nonaktif"
        : availRaw === "AVAILABLE"
        ? "Siap bertugas"
        : availRaw === "UNAVAILABLE"
        ? "Sedang istirahat"
        : "Akun aktif";
      const readinessTone = accountInactive
        ? "error"
        : availRaw === "AVAILABLE"
        ? "success"
        : availRaw === "UNAVAILABLE"
        ? "warning"
        : "info";
      const name = w.fullName || w.name || w.display_name || "Teknisi";
      const workerKeys = [w.user_id, w.userId, w.workerId, w.id, name]
        .filter(Boolean)
        .map((k) => String(k));
      const activeCount = workerKeys.reduce((acc, k) => acc || activeJobCounts.get(k) || 0, 0);
      return {
        id: w.id,
        name,
        readinessLabel,
        readinessTone: readinessTone as "success" | "warning" | "error" | "info",
        activeCount,
        photo: w.avatarUrl || w.avatar || null,
      };
    });
  }, [apiWorkers, orders]);

  const storeStatusMeta = formatStoreOperationalStatus(storeStatus);
  const orgName = user?.activeOrganization?.name || user?.organizationName || "Bengkel";

  if (storeStatus === "TEMPORARY_CLOSED") {
    return (
      <div className="min-h-[calc(100dvh-6rem)] w-full flex flex-col items-center justify-center p-4 sm:p-6 text-center bg-white rounded-xl border border-slate-200">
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
    <div className="space-y-5 pb-12 font-body">
      <PageHeader
        title="Dasbor Bengkel"
        description="Koordinasikan permintaan jasa, penugasan teknisi, jadwal hari ini, dan pekerjaan aktif."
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

      {/* Row 1: 4 Operational KPIs (V2 P01) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <MetricTile
          label="Pesanan Baru"
          value={!ordersLoading ? counts.awaitingDecision : null}
          helper="Menunggu konfirmasi"
          href="/provider/orders?tab=PERLU_DITANGANI"
          isLoading={ordersLoading && orders.length === 0}
          tone={counts.awaitingDecision > 0 ? "warning" : "default"}
          icon={<ClipboardText size={19} weight="duotone" />}
          iconTone="amber"
        />
        <MetricTile
          label="Perlu Penugasan"
          value={!ordersLoading ? counts.needsAssign : null}
          helper="Belum ada teknisi"
          href="/provider/orders?tab=PENUGASAN"
          isLoading={ordersLoading && orders.length === 0}
          tone={counts.needsAssign > 0 ? "primary" : "default"}
          icon={<UserPlus size={19} weight="duotone" />}
          iconTone="sky"
        />
        <MetricTile
          label="Berlangsung"
          value={!ordersLoading ? counts.inProgress : null}
          helper="Kunjungan & pengerjaan"
          href="/provider/orders?tab=BERLANGSUNG"
          isLoading={ordersLoading && orders.length === 0}
          icon={<Wrench size={19} weight="duotone" />}
          iconTone="violet"
        />
        <MetricTile
          label="Teknisi Aktif"
          value={workersLoaded && !workersError ? counts.activeWorkerAccounts : null}
          helper="Akun aktif, bukan slot jadwal"
          href="/provider/workers"
          isLoading={!workersLoaded}
          isError={workersError}
          icon={<Users size={19} weight="duotone" />}
          iconTone="emerald"
        />
      </div>

      {/* Row 2: Action Queue (7) + Today's Agenda (5) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
        <div className="lg:col-span-7 min-w-0">
          <SectionCard
            title="Perlu Ditangani"
            description="Pekerjaan dan klaim yang membutuhkan tindakan bengkel saat ini."
            actions={
              <Link
                href="/provider/orders?tab=PERLU_DITANGANI"
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
              >
                <span>Lihat Pekerjaan</span>
                <ArrowRight size={13} weight="bold" aria-hidden="true" />
              </Link>
            }
            noPadding
          >
            <ActionQueueList
              items={actionQueueItems}
              isLoading={ordersLoading && orders.length === 0}
              emptyTitle="Tidak ada pekerjaan yang perlu ditangani"
              emptyDescription="Semua pesanan baru, penugasan teknisi, dan klaim yang menunggu respons sudah tertangani."
            />
          </SectionCard>
        </div>

        <div className="lg:col-span-5 min-w-0">
          <SectionCard
            title="Agenda Hari Ini"
            description="Kunjungan terjadwal hari ini berdasarkan data pesanan."
            actions={
              <Link
                href="/provider/schedule"
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
              >
                <span>Buka Jadwal</span>
                <ArrowRight size={13} weight="bold" aria-hidden="true" />
              </Link>
            }
            noPadding
          >
            {ordersLoading && orders.length === 0 ? (
              <div className="p-4 space-y-2.5 animate-pulse">
                {[0, 1].map((i) => (
                  <div key={i} className="h-12 rounded-lg bg-slate-100" />
                ))}
              </div>
            ) : todayAgenda.length === 0 ? (
              <div className="px-4 py-8 text-center space-y-1">
                <p className="text-sm font-semibold text-neutral-dark">
                  Belum ada jadwal hari ini.
                </p>
                <p className="text-xs text-neutral-slate">
                  Jadwal tampil otomatis saat ada kunjungan pada tanggal hari ini.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {todayAgenda.map((ord) => (
                  <li key={ord.id}>
                    <Link
                      href={`/provider/orders/${encodeURIComponent(ord.id)}`}
                      className="px-4 py-3 sm:px-5 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary bg-sky-light px-2 py-1 rounded-md tabular-nums shrink-0">
                          <Clock size={13} aria-hidden="true" />
                          <span>{ord.schedule?.timeSlot || "Belum diatur"}</span>
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-neutral-dark truncate">
                            {ord.serviceSnapshot?.title || "Layanan Jasa"}
                          </p>
                          <p className="text-xs text-neutral-slate truncate">
                            {ord.assignment?.workerName || "Belum ditugaskan"} · {ord.customerName}
                          </p>
                        </div>
                      </div>
                      <ArrowRight size={14} className="text-neutral-muted shrink-0" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </div>
      </div>

      {/* Row 3: Status Distribution (5) + Technician Team (7) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
        <div className="lg:col-span-5 min-w-0">
          <SectionCard
            title="Status Pekerjaan"
            description="Jumlah pesanan berdasarkan kondisi saat ini."
            actions={
              <Link
                href="/provider/analytics"
                className="text-xs font-semibold text-primary hover:underline"
              >
                Laporan Kinerja
              </Link>
            }
          >
            {ordersLoading && orders.length === 0 ? (
              <div className="space-y-2.5 animate-pulse">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="h-6 rounded bg-slate-100" />
                ))}
              </div>
            ) : statusDistribution.totalCount === 0 ? (
              <p className="py-6 text-center text-xs text-neutral-slate">
                Belum ada data pekerjaan untuk diringkas.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {statusDistribution.rows.map((row) => (
                  <li key={row.id}>
                    <Link
                      href={row.href}
                      className="block group space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-neutral-slate group-hover:text-primary transition-colors">
                          {row.label}
                        </span>
                        <span className="font-semibold text-neutral-dark tabular-nums">
                          {row.count}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${row.barClass}`}
                          style={{
                            width: `${row.count > 0 ? Math.max(6, Math.round((row.count / statusDistribution.maxCount) * 100)) : 0}%`,
                          }}
                        />
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </div>

        <div className="lg:col-span-7 min-w-0">
          <SectionCard
            title="Tim Teknisi"
            description="Status akun dan kesiapan bertugas berdasarkan data terbaru."
            actions={
              <Link
                href="/provider/workers"
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
              >
                <span>Kelola Teknisi</span>
                <ArrowRight size={13} weight="bold" aria-hidden="true" />
              </Link>
            }
            noPadding
          >
            {!workersLoaded ? (
              <div className="p-4 space-y-2.5 animate-pulse">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-11 rounded-lg bg-slate-100" />
                ))}
              </div>
            ) : workersError ? (
              <div className="px-4 py-6 text-center text-xs text-neutral-slate">
                Data teknisi belum berhasil dimuat. Coba segarkan halaman.
              </div>
            ) : teamPreview.length === 0 ? (
              <div className="px-4 py-8 text-center space-y-1">
                <p className="text-sm font-semibold text-neutral-dark">Belum ada teknisi terdaftar</p>
                <p className="text-xs text-neutral-slate">
                  Undang teknisi melalui menu Teknisi untuk mulai menugaskan pekerjaan.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {teamPreview.map((w) => (
                  <li
                    key={w.id}
                    className="px-4 py-3 sm:px-5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-sky text-primary font-semibold text-xs flex items-center justify-center overflow-hidden shrink-0">
                        {w.photo ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={w.photo} alt={w.name} className="w-full h-full object-cover" />
                        ) : (
                          getWorkerInitials(w.name)
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-neutral-dark truncate">{w.name}</p>
                        <p className="text-xs text-neutral-muted">
                          {w.activeCount > 0 ? `${w.activeCount} pekerjaan aktif` : "Tidak ada pekerjaan aktif"}
                        </p>
                      </div>
                    </div>
                    <StatusBadge status={w.readinessTone} label={w.readinessLabel} size="sm" />
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </div>
      </div>

      {/* Row 4: Ongoing Jobs Preview */}
      <SectionCard
        title="Pekerjaan Berlangsung"
        description="Ringkasan kunjungan dan pengerjaan yang sedang berjalan."
        actions={
          <Link
            href="/provider/orders?tab=BERLANGSUNG"
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
          >
            <span>Lihat semua</span>
            <ArrowRight size={13} weight="bold" aria-hidden="true" />
          </Link>
        }
        noPadding
      >
        {ordersLoading && orders.length === 0 ? (
          <div className="p-4 space-y-2.5 animate-pulse">
            {[0, 1].map((i) => (
              <div key={i} className="h-10 rounded-lg bg-slate-100" />
            ))}
          </div>
        ) : activeJobsPreview.length === 0 ? (
          <div className="px-4 py-8 text-center text-xs text-neutral-slate">
            Belum ada pekerjaan yang sedang berlangsung saat ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-neutral-slate">
                <tr>
                  <th className="px-4 py-2.5 sm:px-5">Pekerjaan</th>
                  <th className="px-4 py-2.5">Layanan / Pelanggan</th>
                  <th className="px-4 py-2.5">Jadwal</th>
                  <th className="px-4 py-2.5">Teknisi</th>
                  <th className="px-4 py-2.5 sm:px-5 text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeJobsPreview.map((ord) => (
                  <tr key={ord.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3 sm:px-5 whitespace-nowrap font-semibold text-primary tabular-nums">
                      <Link
                        href={`/provider/orders/${encodeURIComponent(ord.id)}`}
                        className="hover:underline"
                      >
                        #{ord.orderNumber}
                      </Link>
                    </td>
                    <td className="px-4 py-3 max-w-[260px]">
                      <p className="font-medium text-neutral-dark truncate">
                        {ord.serviceSnapshot?.title || "Layanan Jasa"}
                      </p>
                      <p className="text-xs text-neutral-slate truncate">{ord.customerName}</p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-xs text-neutral-slate">
                      {ord.schedule?.date
                        ? `${formatDateIndo(ord.schedule.date)}${ord.schedule?.timeSlot ? ` · ${ord.schedule.timeSlot}` : ""}`
                        : "Belum dijadwalkan"}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-neutral-dark">
                      {ord.assignment?.workerName || "Belum ditugaskan"}
                    </td>
                    <td className="px-4 py-3 sm:px-5 text-right whitespace-nowrap">
                      <Link
                        href={`/provider/orders/${encodeURIComponent(ord.id)}`}
                        className="text-xs font-semibold text-primary hover:underline"
                      >
                        Lihat Detail
                      </Link>
                    </td>
                  </tr>
                ))}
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
