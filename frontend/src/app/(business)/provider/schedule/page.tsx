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
} from "@phosphor-icons/react";
import { useOrderJasa } from "@/features/order-jasa/hooks/useOrderJasa";
import { ServiceOrder } from "@/features/order-jasa/types";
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

function getScheduleStatusBadge(order: ServiceOrder): { label: string; tone: SemanticTone } {
  if (order.status === "COMPLETED") return { label: "Selesai", tone: "success" };
  if (order.status === "CANCELLED") return { label: "Dibatalkan", tone: "error" };
  if (!order.assignment?.workerName) return { label: "Belum ditugaskan", tone: "warning" };
  if (order.assignment.status === "ASSIGNED") return { label: "Menunggu respons teknisi", tone: "warning" };
  if (order.subStatus === "WORKER_OTW") return { label: "Menuju lokasi", tone: "info" };
  if (order.subStatus === "WORKER_ARRIVED" || order.subStatus === "DIAGNOSING") {
    return { label: "Survei & diagnosis", tone: "info" };
  }
  if (order.subStatus === "EXECUTING") return { label: "Sedang dikerjakan", tone: "info" };
  return { label: "Terjadwal", tone: "info" };
}

function ProviderScheduleContent() {
  const { orders, isLoading, refresh } = useOrderJasa();
  const todayKey = useMemo(() => toLocalDateKey(new Date()), []);
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [workerFilter, setWorkerFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState<"ACTIVE" | "ALL" | "COMPLETED">("ACTIVE");
  const [isRefreshing, setIsRefreshing] = useState(false);

  const workerNames = useMemo(() => {
    const s = new Set<string>();
    orders.forEach((o) => {
      if (o.assignment?.workerName) s.add(o.assignment.workerName);
    });
    return Array.from(s).sort();
  }, [orders]);

  const scheduledForDate = useMemo(() => {
    return orders
      .filter((o) => {
        const d = (o.schedule?.date || "").slice(0, 10);
        if (d !== selectedDate) return false;
        if (statusFilter === "ACTIVE" && (o.status === "COMPLETED" || o.status === "CANCELLED")) return false;
        if (statusFilter === "COMPLETED" && o.status !== "COMPLETED") return false;
        if (workerFilter === "UNASSIGNED" && o.assignment?.workerName) return false;
        if (workerFilter !== "ALL" && workerFilter !== "UNASSIGNED" && o.assignment?.workerName !== workerFilter) {
          return false;
        }
        return true;
      })
      .sort((a, b) => (a.schedule?.timeSlot || "99:99").localeCompare(b.schedule?.timeSlot || "99:99"));
  }, [orders, selectedDate, statusFilter, workerFilter]);

  const unscheduledActive = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.status !== "COMPLETED" &&
          o.status !== "CANCELLED" &&
          !o.schedule?.date
      ),
    [orders]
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
        description="Agenda kunjungan berdasarkan jadwal pesanan jasa yang sudah tercatat (zona waktu WIB)."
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
          Jadwal Pekerjaan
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
            variant={selectedDate === todayKey ? "soft" : "outline"}
            size="sm"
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
            className="min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white text-base sm:text-sm text-neutral-dark cursor-pointer"
          >
            <option value="ALL">Semua Teknisi</option>
            <option value="UNASSIGNED">Belum Ditugaskan</option>
            {workerNames.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "ACTIVE" | "ALL" | "COMPLETED")}
            aria-label="Filter status agenda"
            className="min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white text-base sm:text-sm text-neutral-dark cursor-pointer"
          >
            <option value="ACTIVE">Aktif</option>
            <option value="ALL">Semua status</option>
            <option value="COMPLETED">Selesai</option>
          </select>
        </div>
      </div>

      {/* Agenda List */}
      <SectionCard
        title={`Agenda ${formatDateIndo(selectedDate)}`}
        description="Agenda bersifat baca-saja dari data pesanan yang sudah tercatat."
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
            {scheduledForDate.map((order) => {
              const badge = getScheduleStatusBadge(order);
              return (
                <li key={order.id}>
                  <Link
                    href={`/provider/orders/${encodeURIComponent(order.id)}`}
                    className="px-4 py-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="min-w-[96px] shrink-0 flex items-center gap-1.5 text-sm font-semibold text-neutral-dark tabular-nums">
                        <Clock size={15} className="text-primary shrink-0" aria-hidden="true" />
                        <span>{order.schedule?.timeSlot || "Belum diatur"}</span>
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-sm font-semibold text-neutral-dark truncate">
                          {order.serviceSnapshot?.title || "Layanan Jasa"}
                          <span className="text-neutral-muted font-normal ml-1.5 tabular-nums">
                            #{order.orderNumber}
                          </span>
                        </p>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-neutral-slate">
                          <span className="inline-flex items-center gap-1">
                            <User size={13} aria-hidden="true" />
                            <span>{order.assignment?.workerName || "Belum ditugaskan"}</span>
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin size={13} aria-hidden="true" />
                            <span>
                              {order.customerName}
                              {order.addressSnapshot?.city ? ` · ${order.addressSnapshot.city}` : ""}
                            </span>
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 sm:pl-2">
                      <StatusBadge status={badge.tone} label={badge.label} size="sm" />
                      <span className="text-xs font-semibold text-primary">Detail</span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </SectionCard>

      {/* Unscheduled Active Jobs */}
      {unscheduledActive.length > 0 && (
        <SectionCard
          title={`Belum Dijadwalkan (${unscheduledActive.length})`}
          description="Pesanan aktif yang belum memiliki tanggal kunjungan."
          noPadding
        >
          <ul className="divide-y divide-slate-100">
            {unscheduledActive.map((order) => (
              <li key={order.id}>
                <Link
                  href={`/provider/orders/${encodeURIComponent(order.id)}`}
                  className="px-4 py-3 sm:px-5 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-neutral-dark truncate">
                      {order.serviceSnapshot?.title || "Layanan Jasa"} · #{order.orderNumber}
                    </p>
                    <p className="text-xs text-neutral-slate">
                      {order.customerName} · {order.assignment?.workerName || "Belum ditugaskan"}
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
