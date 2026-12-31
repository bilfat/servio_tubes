"use client";

import React, { useState, useMemo, Suspense } from "react";
import Link from "next/link";
import {
  CaretLeft,
  CaretRight,
  Clock,
  MapPin,
  User,
  ArrowsClockwise,
  ShieldCheck,
} from "@phosphor-icons/react";
import { useOrderJasa } from "@/features/order-jasa/hooks/useOrderJasa";
import { useAfterSales } from "@/features/afterSales/useAfterSales";
import { useActiveRole } from "@/context/RoleContext";
import { ServiceOrder } from "@/features/order-jasa/types";
import { AfterSalesCase } from "@/types/afterSales";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatusBadge } from "@/components/data-display/StatusBadge";
import { Button } from "@/components/ui/Button";
import { SectionCard } from "@/components/business/BusinessUi";
import { formatDateIndo, SemanticTone } from "@/components/business/BusinessDomainLabels";

function toLocalDateKey(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + deltaDays);
  return toLocalDateKey(dt);
}

function extractIsoDateKey(raw?: string | null): string | null {
  if (!raw) return null;
  const iso = raw.match(/(\d{4}-\d{2}-\d{2})/);
  if (iso) return iso[1];
  return null;
}

function getScheduleStatusBadge(order: ServiceOrder): { label: string; tone: SemanticTone } {
  if (order.status === "COMPLETED") return { label: "Selesai", tone: "success" };
  if (order.status === "CANCELLED") return { label: "Dibatalkan", tone: "error" };
  if (!order.assignment?.workerName) return { label: "Belum ditugaskan", tone: "warning" };
  if (order.assignment.status === "ASSIGNED") return { label: "Menunggu respons teknisi", tone: "warning" };
  if (order.subStatus === "WORKER_OTW") return { label: "Teknisi dalam perjalanan", tone: "info" };
  if (order.subStatus === "WORKER_ARRIVED" || order.subStatus === "DIAGNOSING") {
    return { label: "Survei & diagnosis", tone: "info" };
  }
  if (order.subStatus === "WAITING_CUSTOMER_CONSENT") {
    return { label: "Menunggu persetujuan biaya", tone: "warning" };
  }
  if (order.subStatus === "PRICE_APPROVED" || order.subStatus === "IN_PERSON_CONSENT_RECORDED" || order.subStatus === "EXECUTING") {
    return { label: "Sedang dikerjakan", tone: "info" };
  }
  if (order.subStatus === "WORK_FINISHED" || order.subStatus === "EXECUTION_PENDING" || order.subStatus === "PAYMENT_OVERDUE") {
    return { label: "Menunggu pelunasan", tone: "warning" };
  }
  if (order.subStatus === "WAITING_WORKER_CLOSE_VISIT") {
    return { label: "Menunggu tutup kunjungan", tone: "info" };
  }
  if (order.subStatus === "VISIT_CLOSED" || order.subStatus === "AWAITING_CUSTOMER_CONFIRMATION") {
    return { label: "Menunggu konfirmasi selesai", tone: "info" };
  }
  return { label: "Terjadwal", tone: "info" };
}

function getWarrantyVisitBadge(c: AfterSalesCase): { label: string; tone: SemanticTone } {
  const op = (c.warrantyJob?.operationalStatus || "").toUpperCase();
  const st = op || (c.mainStatus || "").toUpperCase();
  if (st === "DONE" || st === "COMPLETED" || st === "RESOLVED" || st === "CLOSED") {
    return { label: "Selesai", tone: "success" };
  }
  if (st === "CANCELLED" || st === "REJECTED") {
    return { label: "Dibatalkan", tone: "error" };
  }
  if (st === "OTW" || st === "ON_THE_WAY") {
    return { label: "Teknisi dalam perjalanan", tone: "info" };
  }
  if (st === "IN_PROGRESS" || st === "WORKING" || st === "IN_RESOLUTION") {
    return { label: "Sedang dikerjakan", tone: "info" };
  }
  if (st === "ACCEPTED") {
    return { label: "Diterima teknisi", tone: "info" };
  }
  return { label: "Terjadwal", tone: "warning" };
}

function isWarrantyCaseRework(c: AfterSalesCase): boolean {
  const agreed = c.approvedSolution || c.chosenSolution;
  if (agreed === "REFUND") return false;
  if (c.warrantyJob) return true;
  if (agreed === "REPAIR") return true;
  return c.customerRequestedSolution === "REPAIR" && c.mainStatus !== "SUBMITTED";
}

function isWarrantyCaseDone(c: AfterSalesCase): boolean {
  return ["COMPLETED", "RESOLVED", "CLOSED", "REJECTED", "CANCELLED"].includes(c.mainStatus);
}

interface UnifiedScheduleItem {
  key: string;
  kind: "ORDER" | "WARRANTY";
  dateKey: string | null;
  timeLabel: string;
  title: string;
  refNumber: string;
  customerName: string;
  cityLabel: string;
  workerName: string;
  badge: { label: string; tone: SemanticTone };
  href: string;
  isCompleted: boolean;
  isCancelled: boolean;
}

function ProviderScheduleContent() {
  const { user } = useActiveRole();
  const activeOrgId = user?.activeOrganization?.id || user?.organizationId || "";
  const { orders, isLoading, refresh } = useOrderJasa();
  const { cases: afterSalesCases } = useAfterSales();

  const todayKey = useMemo(() => toLocalDateKey(new Date()), []);
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [workerFilter, setWorkerFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState<"ACTIVE" | "ALL" | "COMPLETED">("ACTIVE");
  const [isRefreshing, setIsRefreshing] = useState(false);

  const warrantyReworkCases = useMemo(
    () =>
      afterSalesCases.filter(
        (c) =>
          c.caseType === "claim_service" &&
          (activeOrgId ? c.organizationId === activeOrgId : false) &&
          isWarrantyCaseRework(c)
      ),
    [afterSalesCases, activeOrgId]
  );

  const unifiedItems = useMemo<UnifiedScheduleItem[]>(() => {
    const orderItems: UnifiedScheduleItem[] = orders.map((order) => ({
      key: `order-${order.id}`,
      kind: "ORDER",
      dateKey: (order.schedule?.date || "").slice(0, 10) || null,
      timeLabel: order.schedule?.timeSlot || "Belum diatur",
      title: order.serviceSnapshot?.title || "Layanan Jasa",
      refNumber: `#${order.orderNumber}`,
      customerName: order.customerName,
      cityLabel: order.addressSnapshot?.city || "",
      workerName: order.assignment?.workerName || "",
      badge: getScheduleStatusBadge(order),
      href: `/provider/orders/${encodeURIComponent(order.id)}`,
      isCompleted: order.status === "COMPLETED",
      isCancelled: order.status === "CANCELLED",
    }));

    const warrantyItems: UnifiedScheduleItem[] = warrantyReworkCases.map((c) => {
      const rawSched = c.warrantyJob?.scheduledDate || "";
      const dateKey = extractIsoDateKey(rawSched);
      const timeOnly = dateKey
        ? rawSched.replace(dateKey, "").replace(/^[\s,·-]+/, "").trim()
        : rawSched;
      return {
        key: `warranty-${c.id}`,
        kind: "WARRANTY",
        dateKey,
        timeLabel: timeOnly || (dateKey ? "Sepanjang hari" : "Jadwal fleksibel"),
        title: c.itemTitle || "Perbaikan Ulang Garansi",
        refNumber: `#${c.caseNumber}`,
        customerName: c.customerName,
        cityLabel: "",
        workerName: c.warrantyJob?.workerName || "",
        badge: getWarrantyVisitBadge(c),
        href: `/provider/warranty?tab=klaim&search=${encodeURIComponent(c.caseNumber)}`,
        isCompleted: c.mainStatus === "COMPLETED" || c.warrantyJob?.operationalStatus === "DONE",
        isCancelled: c.mainStatus === "CANCELLED" || c.mainStatus === "REJECTED" || (isWarrantyCaseDone(c) && c.mainStatus !== "COMPLETED"),
      };
    });

    return [...orderItems, ...warrantyItems];
  }, [orders, warrantyReworkCases]);

  const workerNames = useMemo(() => {
    const s = new Set<string>();
    unifiedItems.forEach((it) => {
      if (it.workerName) s.add(it.workerName);
    });
    return Array.from(s).sort();
  }, [unifiedItems]);

  const matchesFilters = (it: UnifiedScheduleItem) => {
    if (statusFilter === "ACTIVE" && (it.isCompleted || it.isCancelled)) return false;
    if (statusFilter === "COMPLETED" && !it.isCompleted) return false;
    if (workerFilter === "UNASSIGNED" && it.workerName) return false;
    if (workerFilter !== "ALL" && workerFilter !== "UNASSIGNED" && it.workerName !== workerFilter) {
      return false;
    }
    return true;
  };

  const scheduledForDate = useMemo(
    () =>
      unifiedItems
        .filter((it) => it.dateKey === selectedDate && matchesFilters(it))
        .sort((a, b) => a.timeLabel.localeCompare(b.timeLabel)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [unifiedItems, selectedDate, statusFilter, workerFilter]
  );

  const flexibleWarrantyVisits = useMemo(
    () =>
      unifiedItems.filter(
        (it) => it.kind === "WARRANTY" && !it.dateKey && matchesFilters(it)
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [unifiedItems, statusFilter, workerFilter]
  );

  const unscheduledActiveOrders = useMemo(
    () =>
      unifiedItems.filter(
        (it) =>
          it.kind === "ORDER" &&
          !it.dateKey &&
          !it.isCompleted &&
          !it.isCancelled &&
          (workerFilter === "ALL" ||
            (workerFilter === "UNASSIGNED" ? !it.workerName : it.workerName === workerFilter))
      ),
    [unifiedItems, workerFilter]
  );

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await refresh(true);
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <div className="space-y-4 pb-12 font-body">
      <PageHeader
        title="Jadwal Pekerjaan"
        description="Agenda kunjungan pesanan reguler dan perbaikan ulang garansi (zona waktu WIB)."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={isRefreshing}
            leftIcon={<ArrowsClockwise size={15} className={isRefreshing ? "animate-spin" : ""} />}
          >
            Muat Ulang
          </Button>
        }
      />

      {/* Primary module view switcher */}
      <div className="flex items-center gap-4 border-b border-slate-200 text-sm">
        <Link
          href="/provider/orders"
          className="pb-2.5 border-b-2 border-transparent font-medium text-neutral-slate hover:text-neutral-dark transition-colors"
        >
          Pesanan Jasa
        </Link>
        <span className="pb-2.5 border-b-2 border-primary font-semibold text-primary">
          Jadwal
        </span>
      </div>

      {/* Date & Filter Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200 p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedDate((d) => shiftDateKey(d, -1))}
            aria-label="Hari sebelumnya"
            className="min-w-[44px] min-h-[44px] rounded-lg border border-slate-300 bg-white hover:bg-slate-50 flex items-center justify-center text-neutral-dark cursor-pointer"
          >
            <CaretLeft size={16} weight="bold" aria-hidden="true" />
          </button>

          <input
            type="date"
            value={selectedDate}
            onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
            aria-label="Pilih tanggal agenda"
            className="min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white text-base sm:text-sm text-neutral-dark focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
          />

          <button
            type="button"
            onClick={() => setSelectedDate((d) => shiftDateKey(d, 1))}
            aria-label="Hari berikutnya"
            className="min-w-[44px] min-h-[44px] rounded-lg border border-slate-300 bg-white hover:bg-slate-50 flex items-center justify-center text-neutral-dark cursor-pointer"
          >
            <CaretRight size={16} weight="bold" aria-hidden="true" />
          </button>

          <Button
            variant={selectedDate === todayKey ? "primary" : "outline"}
            size="md"
            onClick={() => setSelectedDate(todayKey)}
          >
            Hari Ini
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={workerFilter}
            onChange={(e) => setWorkerFilter(e.target.value)}
            aria-label="Filter teknisi"
            className="min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white text-base sm:text-sm text-neutral-dark cursor-pointer focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
          >
            <option value="ALL">Semua Teknisi</option>
            <option value="UNASSIGNED">Belum Ditugaskan</option>
            {workerNames.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "ACTIVE" | "ALL" | "COMPLETED")}
            aria-label="Filter status agenda"
            className="min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white text-base sm:text-sm text-neutral-dark cursor-pointer focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
          >
            <option value="ACTIVE">Aktif</option>
            <option value="COMPLETED">Selesai</option>
            <option value="ALL">Semua</option>
          </select>
        </div>
      </div>

      {/* Main Agenda List */}
      <SectionCard
        title={`Agenda ${formatDateIndo(selectedDate)}`}
        description="Gabungan kunjungan pesanan reguler dan kunjungan ulang garansi pada tanggal terpilih."
        noPadding
      >
        {isLoading && orders.length === 0 ? (
          <div className="p-5 space-y-3 animate-pulse">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-14 rounded-lg bg-slate-100" />
            ))}
          </div>
        ) : scheduledForDate.length === 0 ? (
          <div className="px-4 py-10 text-center space-y-2">
            <p className="text-sm font-semibold text-neutral-dark">
              Tidak ada pekerjaan terjadwal pada tanggal ini
            </p>
            <p className="text-xs text-neutral-slate">
              Pilih tanggal lain atau tinjau daftar seluruh pesanan jasa.
            </p>
            <div className="pt-1">
              <Link
                href="/provider/orders"
                className="inline-flex items-center justify-center min-h-[40px] px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-neutral-dark"
              >
                Buka Pesanan Jasa
              </Link>
            </div>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {scheduledForDate.map((item) => (
              <li key={item.key}>
                <Link
                  href={item.href}
                  className="px-4 py-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50 transition-colors"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="min-w-[104px] shrink-0 flex items-center gap-1.5 text-sm font-semibold text-neutral-dark tabular-nums">
                      <Clock size={15} className="text-primary shrink-0" aria-hidden="true" />
                      <span>{item.timeLabel}</span>
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-neutral-dark truncate">
                          {item.title}
                          <span className="text-neutral-muted font-normal ml-1.5 tabular-nums">
                            {item.refNumber}
                          </span>
                        </p>
                        {item.kind === "WARRANTY" && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-light text-primary border border-sky-200 text-[11px] font-semibold">
                            <ShieldCheck size={12} weight="fill" aria-hidden="true" />
                            <span>Garansi · Rp0</span>
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-neutral-slate">
                        <span className="inline-flex items-center gap-1">
                          <User size={13} aria-hidden="true" />
                          <span>{item.workerName || "Belum ditugaskan"}</span>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin size={13} aria-hidden="true" />
                          <span>
                            {item.customerName}
                            {item.cityLabel ? ` · ${item.cityLabel}` : ""}
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 sm:pl-2">
                    <StatusBadge status={item.badge.tone} label={item.badge.label} size="sm" />
                    <span className="text-xs font-semibold text-primary">
                      {item.kind === "WARRANTY" ? "Kelola Klaim" : "Detail"}
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>

      {/* Warranty Rework Visits with Flexible/Text Date */}
      {flexibleWarrantyVisits.length > 0 && (
        <SectionCard
          title={`Kunjungan Ulang Garansi (${flexibleWarrantyVisits.length})`}
          description="Kunjungan garansi tanpa tanggal spesifik pada format kalender. Klik untuk mengelola di tab Klaim."
          noPadding
        >
          <ul className="divide-y divide-slate-100">
            {flexibleWarrantyVisits.map((item) => (
              <li key={item.key}>
                <Link
                  href={item.href}
                  className="px-4 py-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-slate-50 transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-neutral-dark truncate">
                        {item.title} · {item.refNumber}
                      </p>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-light text-primary border border-sky-200 text-[11px] font-semibold">
                        <ShieldCheck size={12} weight="fill" aria-hidden="true" />
                        <span>Garansi · Rp0</span>
                      </span>
                    </div>
                    <p className="text-xs text-neutral-slate">
                      {item.timeLabel} · {item.customerName} · {item.workerName || "Belum ditugaskan"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusBadge status={item.badge.tone} label={item.badge.label} size="sm" />
                    <span className="text-xs font-semibold text-primary">Kelola Klaim</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </SectionCard>
      )}

      {/* Unscheduled Active Regular Orders */}
      {unscheduledActiveOrders.length > 0 && (
        <SectionCard
          title={`Pesanan Belum Dijadwalkan (${unscheduledActiveOrders.length})`}
          description="Pesanan reguler aktif yang belum memiliki tanggal kunjungan."
          noPadding
        >
          <ul className="divide-y divide-slate-100">
            {unscheduledActiveOrders.map((item) => (
              <li key={item.key}>
                <Link
                  href={item.href}
                  className="px-4 py-3 sm:px-5 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-neutral-dark truncate">
                      {item.title} · {item.refNumber}
                    </p>
                    <p className="text-xs text-neutral-slate">
                      {item.customerName} · {item.workerName || "Belum ditugaskan"}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-primary shrink-0">Detail</span>
                </Link>
              </li>
            ))}
          </ul>
        </SectionCard>
      )}
    </div>
  );
}

export default function ProviderSchedulePage() {
  return (
    <Suspense
      fallback={
        <div className="h-64 rounded-xl border border-slate-200 bg-white animate-pulse" />
      }
    >
      <ProviderScheduleContent />
    </Suspense>
  );
}
