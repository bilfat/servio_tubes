"use client";

import React, { useState, useMemo, useEffect, useCallback, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowsClockwise,
  CalendarBlank,
  ShieldCheck,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import { useOrderJasa, ORDER_JASA_UPDATED_EVENT } from "@/features/order-jasa/hooks/useOrderJasa";
import { useAutoRefresh } from "@/hooks/useAutoRefresh";
import { useAfterSales } from "@/features/afterSales/useAfterSales";
import { afterSalesApi, OrderWarrantyEntitlement } from "@/lib/afterSalesApi";
import { getWarrantyRowState, WarrantyRowState } from "@/components/features/afterSales/warrantyDisplayHelpers";
import { AfterSalesCase } from "@/types/afterSales";
import { ServiceOrder } from "@/features/order-jasa/types";
import { ProviderAssignWorkerModal } from "@/features/order-jasa/components/provider/ProviderAssignWorkerModal";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable, DataTableColumn } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/data-display/StatusBadge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Toast } from "@/components/feedback/Toast";
import { OperationalTabs, OperationalTabItem, SearchField } from "@/components/business/BusinessUi";
import {
  formatDateIndo,
  getPaymentStatusMeta,
  SemanticTone,
} from "@/components/business/BusinessDomainLabels";
import {
  getServiceOrderWarrantyState,
  isOrderAwaitingProviderDecision,
} from "@/features/order-jasa/utils/providerMetrics";

type OrdersTabKey =
  | "PERLU_DITANGANI"
  | "PENUGASAN"
  | "TERJADWAL"
  | "BERLANGSUNG"
  | "SELESAI"
  | "BATAL"
  | "SEMUA";

const VALID_PROVIDER_TABS: OrdersTabKey[] = [
  "PERLU_DITANGANI",
  "PENUGASAN",
  "TERJADWAL",
  "BERLANGSUNG",
  "SELESAI",
  "BATAL",
  "SEMUA",
];

function resolveRequestedTab(raw: string): OrdersTabKey | null {
  if (!raw) return null;
  if (raw === "BOOKING_MASUK" || raw === "OTORISASI") return "PERLU_DITANGANI";
  if (raw === "SELESAI_GARANSI" || raw === "RIWAYAT") return "SELESAI";
  return VALID_PROVIDER_TABS.includes(raw as OrdersTabKey) ? (raw as OrdersTabKey) : null;
}

function normalizeKey(val?: string | null): string {
  return String(val || "").replace(/^#/, "").trim().toUpperCase();
}

function getStageStatusMeta(
  order: ServiceOrder,
  warrantyRow?: WarrantyRowState | null
): { label: string; tone: SemanticTone; hint?: string } {
  if (order.status === "COMPLETED") {
    if (warrantyRow) {
      if (warrantyRow.kind === "ACTIVE") {
        const days = Math.max(0, Number(warrantyRow.validitySubLabel.match(/\d+/)?.[0] ?? 0));
        return {
          label: days > 0 ? `Selesai · Garansi ${days} hari` : "Selesai · Garansi aktif",
          tone: "success",
        };
      }
      if (warrantyRow.kind === "CLAIM_ACTIVE") {
        return { label: "Selesai · Sedang diklaim", tone: "warning" };
      }
      if (warrantyRow.kind === "CLAIM_CLOSED") {
        return { label: "Selesai · Klaim selesai", tone: "neutral", hint: "Hak klaim terpakai" };
      }
      return { label: "Selesai", tone: "success", hint: "Garansi berakhir" };
    }
    const w = getServiceOrderWarrantyState(order);
    return {
      label: w.isActive ? `Selesai · Garansi ${w.remainingDays} hari` : "Selesai",
      tone: "success",
    };
  }
  if (order.status === "CANCELLED") {
    return { label: "Dibatalkan", tone: "error" };
  }
  const diagStatus = order.paymentSummary?.diagnosisPayment?.status;
  const diagAmount = order.paymentSummary?.diagnosisPayment?.amount ?? 0;
  const execStatus = order.paymentSummary?.executionPayment?.status;

  if (isOrderAwaitingProviderDecision(order)) {
    return {
      label: "Perlu konfirmasi",
      tone: "warning",
      hint: diagStatus === "PENDING" && diagAmount > 0 ? "Pembayaran survei tertunda" : undefined,
    };
  }
  if (order.subStatus === "WAITING_CUSTOMER_CONSENT") {
    return { label: "Menunggu persetujuan biaya", tone: "warning", hint: "Pihak: Pelanggan" };
  }
  if (order.subStatus === "EXECUTION_PENDING" || order.subStatus === "PAYMENT_OVERDUE" || execStatus === "OVERDUE") {
    return { label: "Menunggu pelunasan", tone: "warning", hint: "Pihak: Pelanggan" };
  }
  if (order.subStatus === "WORK_FINISHED") {
    return execStatus === "PAID"
      ? { label: "Pelunasan diterima · Tutup kunjungan", tone: "info", hint: "Pihak: Teknisi" }
      : { label: "Menunggu pelunasan", tone: "warning", hint: "Pihak: Pelanggan" };
  }
  if (order.subStatus === "WAITING_WORKER_CLOSE_VISIT") {
    return { label: "Pelunasan diterima · Tutup kunjungan", tone: "info", hint: "Pihak: Teknisi" };
  }
  if (order.subStatus === "AWAITING_CUSTOMER_CONFIRMATION" || order.subStatus === "VISIT_CLOSED") {
    return { label: "Menunggu konfirmasi selesai", tone: "info", hint: "Pihak: Pelanggan" };
  }
  if (order.assignment?.status === "ASSIGNED") {
    return { label: "Menunggu respons teknisi", tone: "warning" };
  }
  if (
    !order.assignment?.workerName ||
    order.assignment?.status === "REJECTED" ||
    order.assignment?.status === "EXPIRED"
  ) {
    return {
      label: "Perlu penugasan",
      tone: "info",
      hint: diagStatus === "PENDING" && diagAmount > 0 ? "Pembayaran survei tertunda" : undefined,
    };
  }
  if (order.subStatus === "WORKER_ACCEPTED" || order.status === "SCHEDULED") {
    return { label: "Terjadwal", tone: "info" };
  }
  if (order.subStatus === "WORKER_OTW") {
    return { label: "Teknisi dalam perjalanan", tone: "info" };
  }
  if (order.subStatus === "WORKER_ARRIVED" || order.subStatus === "DIAGNOSING") {
    return { label: "Survei & diagnosis", tone: "info" };
  }
  return { label: "Sedang dikerjakan", tone: "info" };
}

function isDiagnosisPaymentPending(order: ServiceOrder): boolean {
  const diagStatus = order.paymentSummary?.diagnosisPayment?.status;
  const diagAmount = order.paymentSummary?.diagnosisPayment?.amount ?? 0;
  return order.subStatus === "DIAGNOSIS_PENDING" || (diagStatus === "PENDING" && diagAmount > 0);
}

function canAssignWorkerNow(order: ServiceOrder): boolean {
  if (order.status === "COMPLETED" || order.status === "CANCELLED") return false;
  if (isDiagnosisPaymentPending(order)) return false;
  if (isOrderAwaitingProviderDecision(order)) return false;
  if (order.providerDecisionStatus !== "ACCEPTED") return false;
  return (
    !order.assignment?.workerName ||
    order.assignment?.status === "REJECTED" ||
    order.assignment?.status === "EXPIRED"
  );
}

function ProviderOrdersContent() {
  const searchParams = useSearchParams();
  const rawTabParam = (searchParams.get("tab") || "").toUpperCase();
  const rawSearchParam = searchParams.get("search") || searchParams.get("order") || "";
  const rawDateParam = searchParams.get("date") || "";

  const {
    orders,
    isLoading,
    providerOrdersByTab,
    acceptOrder,
    rejectOrder,
    assignWorker,
    refresh,
  } = useOrderJasa();

  const { cases: afterSalesCases } = useAfterSales();

  const initialTab: OrdersTabKey =
    resolveRequestedTab(rawTabParam) || (rawSearchParam ? "SEMUA" : "PERLU_DITANGANI");

  const [activeTab, setActiveTab] = useState<OrdersTabKey>(initialTab);
  const [searchQuery, setSearchQuery] = useState(rawSearchParam);
  const [dateFilter, setDateFilter] = useState(rawDateParam);
  const [workerFilter, setWorkerFilter] = useState("ALL");
  const [orderWarranties, setOrderWarranties] = useState<OrderWarrantyEntitlement[]>([]);
  const [assigningOrder, setAssigningOrder] = useState<ServiceOrder | null>(null);
  const [rejectingOrder, setRejectingOrder] = useState<ServiceOrder | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [isRejecting, setIsRejecting] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadOrderWarranties = useCallback(async () => {
    try {
      const res = await afterSalesApi.business.getWarranties({ per_page: 200 });
      if (res.success && Array.isArray(res.data)) {
        setOrderWarranties(res.data);
      }
    } catch {
      // keep order list usable if after-sales is unavailable
    }
  }, []);

  useEffect(() => {
    void loadOrderWarranties();
  }, [loadOrderWarranties]);

  useEffect(() => {
    const resolved = resolveRequestedTab(rawTabParam);
    if (resolved) setActiveTab(resolved);
    if (rawSearchParam) setSearchQuery(rawSearchParam);
    if (rawDateParam) setDateFilter(rawDateParam);
  }, [rawTabParam, rawSearchParam, rawDateParam]);

  useAutoRefresh(loadOrderWarranties, {
    enabled: true,
    intervalMs: 15000,
    minGapMs: 3000,
    paused: Boolean(assigningOrder || rejectingOrder),
    eventName: ORDER_JASA_UPDATED_EVENT,
    channelName: "servio_order_jasa_channel",
  });

  useEffect(() => {
    const syncAll = () => {
      void refresh(true);
    };
    window.addEventListener(ORDER_JASA_UPDATED_EVENT, syncAll);
    let channel: BroadcastChannel | null = null;
    try {
      if ("BroadcastChannel" in window) {
        channel = new BroadcastChannel("servio_order_jasa_channel");
        channel.onmessage = syncAll;
      }
    } catch {}
    return () => {
      window.removeEventListener(ORDER_JASA_UPDATED_EVENT, syncAll);
      channel?.close();
    };
  }, [refresh]);

  const persistQuery = useCallback((nextTab: OrdersTabKey, nextSearch: string, nextDate: string) => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.searchParams.set("tab", nextTab);
    if (nextSearch.trim()) url.searchParams.set("search", nextSearch.trim());
    else url.searchParams.delete("search");
    if (nextDate) url.searchParams.set("date", nextDate);
    else url.searchParams.delete("date");
    window.history.replaceState({}, "", url.toString());
  }, []);

  const { warrantiesByOrderKey, casesByOrderKey } = useMemo(() => {
    const wMap = new Map<string, OrderWarrantyEntitlement[]>();
    orderWarranties.forEach((w) => {
      [w.order_id || w.source_order_id, w.order_number].forEach((raw) => {
        const k = normalizeKey(raw);
        if (!k) return;
        const arr = wMap.get(k) || [];
        if (!arr.some((x) => x.id === w.id)) arr.push(w);
        wMap.set(k, arr);
      });
    });

    const cMap = new Map<string, AfterSalesCase[]>();
    afterSalesCases
      .filter((c) => c.caseType === "claim_service")
      .forEach((c) => {
        [c.sourceOrderId, c.sourceOrderNumber].forEach((raw) => {
          const k = normalizeKey(raw);
          if (!k) return;
          const arr = cMap.get(k) || [];
          if (!arr.some((x) => x.id === c.id)) arr.push(c);
          cMap.set(k, arr);
        });
      });

    return { warrantiesByOrderKey: wMap, casesByOrderKey: cMap };
  }, [orderWarranties, afterSalesCases]);

  const getOrderMeta = useCallback(
    (ord: ServiceOrder) => {
      const keys = [normalizeKey(ord.id), normalizeKey(ord.orderNumber)].filter(Boolean);
      const linkedCases: AfterSalesCase[] = [];
      const warranties: OrderWarrantyEntitlement[] = [];
      keys.forEach((k) => {
        (warrantiesByOrderKey.get(k) || []).forEach((w) => {
          if (!warranties.some((x) => x.id === w.id)) warranties.push(w);
        });
        (casesByOrderKey.get(k) || []).forEach((c) => {
          if (!linkedCases.some((x) => x.id === c.id)) linkedCases.push(c);
        });
      });
      const localW = getServiceOrderWarrantyState(ord);
      const entitlement = warranties[0] || null;
      const linkedCase = linkedCases[0];
      const warrantyRow = entitlement ? getWarrantyRowState(entitlement, linkedCase) : null;
      return {
        linkedCases,
        warrantyRow,
        hasActiveWarranty: warrantyRow
          ? warrantyRow.kind === "ACTIVE"
          : ord.status === "COMPLETED" && localW.isActive && linkedCases.length === 0,
        remainingDays: entitlement?.remaining_days ?? localW.remainingDays ?? 0,
      };
    },
    [warrantiesByOrderKey, casesByOrderKey]
  );

  const workerOptions = useMemo(() => {
    const names = new Set<string>();
    orders.forEach((o) => {
      if (o.assignment?.workerName) names.add(o.assignment.workerName);
    });
    return Array.from(names).sort();
  }, [orders]);

  const tabBuckets = useMemo(() => {
    const bookingMasuk = providerOrdersByTab.BOOKING_MASUK || [];
    const penugasan = orders.filter(
      (o) =>
        o.status !== "COMPLETED" &&
        o.status !== "CANCELLED" &&
        (canAssignWorkerNow(o) || o.assignment?.status === "ASSIGNED")
    );
    const perluDitangani = orders.filter(
      (o) =>
        o.status !== "COMPLETED" &&
        o.status !== "CANCELLED" &&
        (isDiagnosisPaymentPending(o) || isOrderAwaitingProviderDecision(o) || canAssignWorkerNow(o))
    );
    const terjadwal = orders.filter(
      (o) =>
        o.status !== "COMPLETED" &&
        o.status !== "CANCELLED" &&
        o.assignment?.status === "ACCEPTED" &&
        (o.subStatus === "WORKER_ACCEPTED" || o.status === "SCHEDULED")
    );
    const berlangsung = orders.filter(
      (o) =>
        o.status !== "COMPLETED" &&
        o.status !== "CANCELLED" &&
        !bookingMasuk.some((b) => b.id === o.id) &&
        !canAssignWorkerNow(o) &&
        o.assignment?.status !== "ASSIGNED" &&
        !(o.assignment?.status === "ACCEPTED" && (o.subStatus === "WORKER_ACCEPTED" || o.status === "SCHEDULED"))
    );
    const selesai = orders.filter((o) => o.status === "COMPLETED");
    const batal = orders.filter((o) => o.status === "CANCELLED");

    return {
      PERLU_DITANGANI: perluDitangani,
      PENUGASAN: penugasan,
      TERJADWAL: terjadwal,
      BERLANGSUNG: berlangsung,
      SELESAI: selesai,
      BATAL: batal,
      SEMUA: orders,
    };
  }, [orders, providerOrdersByTab]);

  const tabs: OperationalTabItem<OrdersTabKey>[] = [
    {
      id: "PERLU_DITANGANI",
      label: "Perlu Ditangani",
      count: !isLoading ? tabBuckets.PERLU_DITANGANI.length : undefined,
      alert: tabBuckets.PERLU_DITANGANI.length > 0,
    },
    {
      id: "PENUGASAN",
      label: "Penugasan",
      count: !isLoading ? tabBuckets.PENUGASAN.length : undefined,
    },
    {
      id: "TERJADWAL",
      label: "Terjadwal",
      count: !isLoading ? tabBuckets.TERJADWAL.length : undefined,
    },
    {
      id: "BERLANGSUNG",
      label: "Berlangsung",
      count: !isLoading ? tabBuckets.BERLANGSUNG.length : undefined,
    },
    {
      id: "SELESAI",
      label: "Selesai",
      count: !isLoading ? tabBuckets.SELESAI.length : undefined,
    },
    {
      id: "BATAL",
      label: "Dibatalkan",
      count: !isLoading ? tabBuckets.BATAL.length : undefined,
    },
    {
      id: "SEMUA",
      label: "Semua",
      count: !isLoading ? tabBuckets.SEMUA.length : undefined,
    },
  ];

  const filteredOrders = useMemo(() => {
    let base = tabBuckets[activeTab] || [];
    if (dateFilter) {
      base = base.filter((o) => (o.schedule?.date || "").startsWith(dateFilter));
    }
    if (workerFilter !== "ALL") {
      if (workerFilter === "UNASSIGNED") {
        base = base.filter((o) => !o.assignment?.workerName);
      } else {
        base = base.filter((o) => o.assignment?.workerName === workerFilter);
      }
    }
    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (o) =>
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        (o.serviceSnapshot?.title || "").toLowerCase().includes(q) ||
        (o.assignment?.workerName || "").toLowerCase().includes(q) ||
        (o.addressSnapshot?.city || "").toLowerCase().includes(q)
    );
  }, [tabBuckets, activeTab, dateFilter, workerFilter, searchQuery]);

  const handleAcceptOrder = async (order: ServiceOrder) => {
    if (!isOrderAwaitingProviderDecision(order)) {
      setToast({
        message: "Pesanan ini tidak lagi menunggu konfirmasi.",
        type: "error",
      });
      return;
    }
    try {
      await acceptOrder(order.id);
      setToast({
        message: `Pesanan #${order.orderNumber} diterima. Silakan pilih teknisi.`,
        type: "success",
      });
      setAssigningOrder(order);
    } catch (err) {
      setToast({
        message: err instanceof Error ? err.message : "Gagal menerima pesanan.",
        type: "error",
      });
    }
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingOrder || rejectReason.trim().length < 5) {
      setToast({ message: "Sertakan alasan penolakan minimal 5 karakter.", type: "error" });
      return;
    }
    setIsRejecting(true);
    try {
      await rejectOrder(rejectingOrder.id, rejectReason.trim());
      setToast({ message: `Pesanan #${rejectingOrder.orderNumber} ditolak.`, type: "success" });
      setRejectingOrder(null);
      setRejectReason("");
      await refresh(true);
    } catch (err) {
      setToast({
        message: err instanceof Error ? err.message : "Gagal menolak pesanan.",
        type: "error",
      });
    } finally {
      setIsRejecting(false);
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([refresh(true), loadOrderWarranties()]);
      setToast({ message: "Daftar pesanan diperbarui.", type: "success" });
    } finally {
      setIsRefreshing(false);
    }
  };

  const renderActions = (order: ServiceOrder, compact = false) => {
    const canDecide = isOrderAwaitingProviderDecision(order) && !isDiagnosisPaymentPending(order);
    const canAssign = canAssignWorkerNow(order);
    const btnHeight = compact ? "min-h-[40px]" : "min-h-[34px]";

    return (
      <div
        className="flex flex-wrap items-center justify-end gap-1.5"
        onClick={(e) => e.stopPropagation()}
      >
        {canDecide && (
          <>
            <button
              type="button"
              onClick={() => handleAcceptOrder(order)}
              className={`${btnHeight} px-3 rounded-lg bg-primary hover:bg-primary-dark text-white text-xs font-semibold transition-colors cursor-pointer`}
            >
              Terima
            </button>
            <button
              type="button"
              onClick={() => setRejectingOrder(order)}
              className={`${btnHeight} px-3 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold transition-colors cursor-pointer`}
            >
              Tolak
            </button>
          </>
        )}

        {canAssign && (
          <button
            type="button"
            onClick={() => setAssigningOrder(order)}
            className={`${btnHeight} px-3 rounded-lg bg-primary hover:bg-primary-dark text-white text-xs font-semibold transition-colors cursor-pointer`}
          >
            Tugaskan
          </button>
        )}

        <Link
          href={`/provider/orders/${encodeURIComponent(order.id)}`}
          className={`${btnHeight} px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-neutral-dark text-xs font-semibold transition-colors inline-flex items-center justify-center`}
        >
          Detail
        </Link>
      </div>
    );
  };

  const columns: DataTableColumn<ServiceOrder>[] = [
    {
      key: "order",
      header: "Pesanan",
      render: (order) => (
        <div className="space-y-0.5">
          <Link
            href={`/provider/orders/${encodeURIComponent(order.id)}`}
            className="font-semibold text-primary hover:underline tabular-nums block"
          >
            #{order.orderNumber}
          </Link>
          <span className="text-xs text-neutral-muted block">
            {formatDateIndo(order.createdAt)}
          </span>
        </div>
      ),
    },
    {
      key: "service_customer",
      header: "Layanan / Pelanggan",
      render: (order) => {
        const meta = getOrderMeta(order);
        return (
          <div className="space-y-0.5 max-w-[240px]">
            <p className="font-semibold text-neutral-dark truncate">
              {order.serviceSnapshot?.title || "Layanan Jasa"}
            </p>
            <p className="text-xs text-neutral-slate truncate">
              {order.customerName}
              {order.addressSnapshot?.city ? ` · ${order.addressSnapshot.city}` : ""}
            </p>
            {activeTab === "SELESAI" && meta.warrantyRow?.kind === "CLAIM_ACTIVE" && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700">
                <WarningCircle size={12} weight="fill" aria-hidden="true" />
                <span>Klaim sedang diproses</span>
              </span>
            )}
            {activeTab === "SELESAI" && meta.warrantyRow?.kind === "CLAIM_CLOSED" && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-slate">
                <ShieldCheck size={12} aria-hidden="true" />
                <span>Hak klaim terpakai</span>
              </span>
            )}
            {activeTab === "SELESAI" && !meta.warrantyRow && meta.linkedCases.length > 0 && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700">
                <WarningCircle size={12} weight="fill" aria-hidden="true" />
                <span>Ada pengajuan klaim</span>
              </span>
            )}
            {activeTab === "SELESAI" && meta.hasActiveWarranty && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                <ShieldCheck size={12} weight="fill" aria-hidden="true" />
                <span>Garansi aktif</span>
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: "schedule",
      header: "Jadwal",
      render: (order) => (
        <div className="whitespace-nowrap space-y-0.5">
          <p className="font-medium text-neutral-dark">
            {order.schedule?.date ? formatDateIndo(order.schedule.date) : "Belum dijadwalkan"}
          </p>
          {order.schedule?.timeSlot && (
            <p className="text-xs text-neutral-muted tabular-nums">{order.schedule.timeSlot}</p>
          )}
        </div>
      ),
    },
    {
      key: "worker",
      header: "Teknisi",
      render: (order) =>
        order.assignment?.workerName ? (
          <span className="font-medium text-neutral-dark">{order.assignment.workerName}</span>
        ) : (
          <span className="text-xs text-neutral-muted">Belum ditugaskan</span>
        ),
    },
    {
      key: "status",
      header: "Status",
      render: (order) => {
        const orderMeta = getOrderMeta(order);
        const meta = getStageStatusMeta(order, orderMeta.warrantyRow);
        const payStatus = order.paymentSummary?.diagnosisPayment?.status;
        return (
          <div className="space-y-1">
            <StatusBadge status={meta.tone} label={meta.label} size="sm" />
            {meta.hint && (
              <p className="text-[11px] text-neutral-muted">{meta.hint}</p>
            )}
            {!meta.hint && payStatus === "PENDING" && order.status !== "CANCELLED" && order.status !== "COMPLETED" && (
              <p className="text-[11px] text-amber-700">
                Survei: {getPaymentStatusMeta(payStatus).label}
              </p>
            )}
          </div>
        );
      },
    },
    {
      key: "actions",
      header: "Tindakan",
      align: "right",
      render: (order) => renderActions(order, false),
    },
  ];

  const hasActiveFilters = Boolean(searchQuery || dateFilter || workerFilter !== "ALL");

  return (
    <div className="space-y-4 pb-12 font-body">
      <PageHeader
        title="Pekerjaan"
        description="Kelola pesanan jasa, konfirmasi penerimaan, penugasan teknisi, dan pantau progres kunjungan."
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

      {/* Primary module view switcher (single home for Jadwal per V2 IA) */}
      <div className="flex items-center gap-4 border-b border-slate-200 text-sm">
        <span className="pb-2.5 border-b-2 border-primary font-semibold text-primary">
          Pesanan Jasa
        </span>
        <Link
          href="/provider/schedule"
          className="pb-2.5 border-b-2 border-transparent font-medium text-neutral-slate hover:text-neutral-dark transition-colors"
        >
          Jadwal
        </Link>
      </div>

      <OperationalTabs
        tabs={tabs}
        activeTab={activeTab}
        ariaLabel="Filter status pesanan jasa"
        onChange={(next) => {
          setActiveTab(next);
          persistQuery(next, searchQuery, dateFilter);
        }}
      />

      {/* Search & filters */}
      <div className="flex flex-col md:flex-row md:items-center gap-2.5">
        <SearchField
          value={searchQuery}
          onChange={(val) => {
            setSearchQuery(val);
            persistQuery(activeTab, val, dateFilter);
          }}
          placeholder="Cari nomor pesanan, pelanggan, layanan, atau teknisi..."
        />
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => {
              setDateFilter(e.target.value);
              persistQuery(activeTab, searchQuery, e.target.value);
            }}
            aria-label="Filter tanggal jadwal"
            className="min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white text-base sm:text-sm text-neutral-dark focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
          <select
            value={workerFilter}
            onChange={(e) => setWorkerFilter(e.target.value)}
            aria-label="Filter teknisi"
            className="min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white text-base sm:text-sm text-neutral-dark focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 cursor-pointer"
          >
            <option value="ALL">Semua Teknisi</option>
            <option value="UNASSIGNED">Belum Ditugaskan</option>
            {workerOptions.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
          {hasActiveFilters && (
            <Button
              variant="outline"
              size="md"
              onClick={() => {
                setSearchQuery("");
                setDateFilter("");
                setWorkerFilter("ALL");
                persistQuery(activeTab, "", "");
              }}
            >
              Reset
            </Button>
          )}
        </div>
      </div>

      {/* Desktop DataTable */}
      <div className="hidden md:block">
        <DataTable
          columns={columns}
          data={filteredOrders}
          rowKey={(order) => order.id}
          isLoading={isLoading && orders.length === 0}
          emptyTitle={hasActiveFilters ? "Tidak ada pesanan yang cocok" : "Belum ada pesanan pada kategori ini"}
          emptyDescription={
            hasActiveFilters
              ? "Coba ubah filter tanggal, teknisi, atau kata kunci pencarian."
              : "Pesanan jasa baru dari pelanggan akan muncul di sini."
          }
        />
      </div>

      {/* Mobile Record List */}
      <div className="md:hidden space-y-3">
        {isLoading && orders.length === 0 ? (
          [0, 1, 2].map((i) => (
            <div key={i} className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 animate-pulse">
              <div className="h-4 w-32 bg-slate-100 rounded" />
              <div className="h-4 w-52 bg-slate-100 rounded" />
              <div className="h-10 w-full bg-slate-100 rounded" />
            </div>
          ))
        ) : filteredOrders.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center space-y-1.5">
            <p className="text-sm font-semibold text-neutral-dark">
              {hasActiveFilters ? "Tidak ada pesanan yang cocok" : "Belum ada pesanan pada kategori ini"}
            </p>
            <p className="text-xs text-neutral-slate">
              {hasActiveFilters
                ? "Ubah filter atau kata kunci pencarian."
                : "Pesanan jasa baru akan muncul di sini."}
            </p>
          </div>
        ) : (
          filteredOrders.map((order) => {
            const orderMeta = getOrderMeta(order);
            const st = getStageStatusMeta(order, orderMeta.warrantyRow);
            return (
              <article
                key={order.id}
                className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      href={`/provider/orders/${encodeURIComponent(order.id)}`}
                      className="text-sm font-semibold text-primary hover:underline tabular-nums"
                    >
                      #{order.orderNumber}
                    </Link>
                    <p className="text-xs text-neutral-muted mt-0.5">
                      {order.schedule?.date
                        ? `${formatDateIndo(order.schedule.date)}${
                            order.schedule?.timeSlot ? ` · ${order.schedule.timeSlot}` : ""
                          }`
                        : "Belum dijadwalkan"}
                    </p>
                  </div>
                  <StatusBadge status={st.tone} label={st.label} size="sm" />
                </div>

                <div className="space-y-0.5 text-sm">
                  <p className="font-semibold text-neutral-dark line-clamp-2">
                    {order.serviceSnapshot?.title || "Layanan Jasa"}
                  </p>
                  <p className="text-xs text-neutral-slate">
                    {order.customerName}
                    {order.addressSnapshot?.city ? ` · ${order.addressSnapshot.city}` : ""}
                  </p>
                  <p className="text-xs text-neutral-muted">
                    Teknisi: {order.assignment?.workerName || "Belum ditugaskan"}
                  </p>
                </div>

                <div className="pt-2.5 border-t border-slate-100">{renderActions(order, true)}</div>
              </article>
            );
          })
        )}
      </div>

      {/* Reject Order Modal */}
      <Modal
        isOpen={Boolean(rejectingOrder)}
        onClose={() => {
          setRejectingOrder(null);
          setRejectReason("");
        }}
        title={rejectingOrder ? `Tolak Pesanan #${rejectingOrder.orderNumber}` : "Tolak Pesanan"}
        description="Jelaskan alasan mengapa pesanan tidak dapat dilayani. Dana survei yang sudah dibayar akan diproses kembali sesuai ketentuan."
        maxWidth="md"
      >
        <form onSubmit={handleConfirmReject} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="reject-reason-input" className="text-xs font-semibold text-neutral-dark block">
              Alasan Penolakan <span className="text-error">*</span>
            </label>
            <textarea
              id="reject-reason-input"
              rows={3}
              required
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Tuliskan alasan penolakan minimal 5 karakter..."
              className="w-full text-base sm:text-sm p-3 rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isRejecting}
              onClick={() => {
                setRejectingOrder(null);
                setRejectReason("");
              }}
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="danger"
              size="sm"
              isLoading={isRejecting}
              disabled={rejectReason.trim().length < 5}
            >
              Konfirmasi Tolak
            </Button>
          </div>
        </form>
      </Modal>

      {/* Assign Worker Modal (contextual action only) */}
      {assigningOrder && (
        <ProviderAssignWorkerModal
          isOpen={Boolean(assigningOrder)}
          onClose={() => setAssigningOrder(null)}
          order={assigningOrder}
          onConfirmAssign={async (workerId, workerName, workerPhone) => {
            try {
              await assignWorker(assigningOrder.id, workerId, workerName, workerPhone);
              setToast({
                message: `Penugasan dikirim kepada ${workerName}. Menunggu respons teknisi.`,
                type: "success",
              });
              setActiveTab("PENUGASAN");
              persistQuery("PENUGASAN", searchQuery, dateFilter);
              await refresh(true);
            } catch (err) {
              setToast({
                message: err instanceof Error ? err.message : "Gagal menugaskan teknisi.",
                type: "error",
              });
            } finally {
              setAssigningOrder(null);
            }
          }}
        />
      )}

      {toast && (
        <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />
      )}
    </div>
  );
}

export default function ProviderOrdersListPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-40 rounded bg-slate-100 animate-pulse" />
          <div className="h-64 w-full rounded-xl border border-slate-200 bg-white animate-pulse" />
        </div>
      }
    >
      <ProviderOrdersContent />
    </Suspense>
  );
}
