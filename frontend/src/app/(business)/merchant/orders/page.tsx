"use client";

import React, { useState, useMemo, useEffect, useCallback, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowsClockwise,
  ShieldCheck,
  WarningCircle,
  Truck,
  CheckCircle,
  X,
} from "@phosphor-icons/react";
import { useOrderBarang } from "@/features/order-barang/hooks/useOrderBarang";
import { useAfterSales } from "@/features/afterSales/useAfterSales";
import { afterSalesApi, OrderWarrantyEntitlement } from "@/lib/afterSalesApi";
import { AfterSalesCase } from "@/types/afterSales";
import { MockMerchantOrder } from "@/types/order-barang";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable, DataTableColumn } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/data-display/StatusBadge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Toast } from "@/components/feedback/Toast";
import { OperationalTabs, OperationalTabItem, SearchField } from "@/components/business/BusinessUi";
import {
  formatDateTimeIndoWib,
  formatIdr,
  getMerchantOrderStatusMeta,
  getPaymentStatusMeta,
} from "@/components/business/BusinessDomainLabels";
import {
  ConfigureDeliveryModal,
  RecordDeliveredModal,
  DeliveryFailedModal,
  RespondCancellationModal,
  OperationalCancelModal,
} from "@/features/order-barang/components/MerchantFulfillmentModals";
import { useAutoRefresh } from "@/hooks/useAutoRefresh";

type MerchantTab =
  | "PERLU_DITANGANI"
  | "SEMUA"
  | "MASUK"
  | "DIPROSES"
  | "SIAP_DIKIRIM"
  | "DIKIRIM"
  | "TIBA"
  | "SELESAI"
  | "BELUM_BAYAR"
  | "BATAL";

type SelesaiSubFilter = "ALL" | "ACTIVE_WARRANTY" | "HAS_CLAIM";

const VALID_MERCHANT_TABS: MerchantTab[] = [
  "PERLU_DITANGANI",
  "SEMUA",
  "MASUK",
  "DIPROSES",
  "SIAP_DIKIRIM",
  "DIKIRIM",
  "TIBA",
  "SELESAI",
  "BELUM_BAYAR",
  "BATAL",
];

function normalizeKey(val?: string | null): string {
  return String(val || "").replace(/^#/, "").trim().toUpperCase();
}

function MerchantOrdersContent() {
  const searchParams = useSearchParams();
  const rawTabParam = (searchParams.get("tab") || "").toUpperCase();
  const rawSearchParam = searchParams.get("search") || searchParams.get("order") || "";
  const rawSubParam = (searchParams.get("sub") || "").toUpperCase();

  const {
    merchantOrders,
    merchantOrdersByTab,
    merchantProcessOrder,
    merchantPackOrder,
    merchantSetupDelivery,
    merchantStartDelivery,
    merchantMarkDeliveryFailed,
    merchantRetryDelivery,
    merchantConfirmDelivered,
    respondCancellation,
    cancelOperationalMerchantOrder,
    currentTime,
    isLoadingBackend,
    hasLoadedBackend,
    syncBackendOrders,
  } = useOrderBarang();

  const { cases: afterSalesCases } = useAfterSales();

  const initialTab: MerchantTab = VALID_MERCHANT_TABS.includes(rawTabParam as MerchantTab)
    ? (rawTabParam as MerchantTab)
    : rawSearchParam
    ? "SEMUA"
    : "PERLU_DITANGANI";

  const [activeTab, setActiveTab] = useState<MerchantTab>(initialTab);
  const [diprosesSubFilter, setDiprosesSubFilter] = useState<"ALL" | "PENDING_DECISION">(
    rawSubParam === "PENDING_DECISION" ? "PENDING_DECISION" : "ALL"
  );
  const [selesaiSubFilter, setSelesaiSubFilter] = useState<SelesaiSubFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState(rawSearchParam);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [orderWarranties, setOrderWarranties] = useState<OrderWarrantyEntitlement[]>([]);

  const [selectedOrderForDelivery, setSelectedOrderForDelivery] = useState<MockMerchantOrder | null>(null);
  const [selectedOrderForRecordDelivered, setSelectedOrderForRecordDelivered] = useState<MockMerchantOrder | null>(null);
  const [selectedOrderForFailed, setSelectedOrderForFailed] = useState<MockMerchantOrder | null>(null);
  const [selectedOrderForCancellation, setSelectedOrderForCancellation] = useState<MockMerchantOrder | null>(null);
  const [selectedOrderForOperationalCancel, setSelectedOrderForOperationalCancel] = useState<MockMerchantOrder | null>(null);
  const [selectedOrderForProof, setSelectedOrderForProof] = useState<MockMerchantOrder | null>(null);

  const [toast, setToast] = useState<{ message: string; type: "success" | "error" | "warning" } | null>(null);

  const loadOrderWarranties = useCallback(async () => {
    try {
      const res = await afterSalesApi.business.getWarranties({ per_page: 200 });
      if (res.success && Array.isArray(res.data)) {
        setOrderWarranties(res.data);
      }
    } catch {
      // resilient if after-sales is temporarily unavailable
    }
  }, []);

  useEffect(() => {
    void loadOrderWarranties();
  }, [loadOrderWarranties]);

  // Reflect URL query updates (e.g. clicking a dashboard queue link while already on /merchant/orders)
  useEffect(() => {
    if (rawTabParam && VALID_MERCHANT_TABS.includes(rawTabParam as MerchantTab)) {
      setActiveTab(rawTabParam as MerchantTab);
    }
    if (rawSubParam === "PENDING_DECISION") {
      setDiprosesSubFilter("PENDING_DECISION");
    }
    if (rawSearchParam) {
      setSearchQuery(rawSearchParam);
    }
  }, [rawTabParam, rawSearchParam, rawSubParam]);

  const persistQuery = useCallback((nextTab: MerchantTab, nextSearch: string) => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.searchParams.set("tab", nextTab);
    if (nextSearch.trim()) url.searchParams.set("search", nextSearch.trim());
    else url.searchParams.delete("search");
    window.history.replaceState({}, "", url.toString());
  }, []);

  const hasOpenActionModal = Boolean(
    selectedOrderForDelivery ||
      selectedOrderForRecordDelivered ||
      selectedOrderForFailed ||
      selectedOrderForCancellation ||
      selectedOrderForOperationalCancel
  );

  useAutoRefresh(loadOrderWarranties, {
    enabled: true,
    intervalMs: 15000,
    minGapMs: 3000,
    paused: hasOpenActionModal,
  });

  const liveOrder = useCallback(
    (target: MockMerchantOrder | null) =>
      target ? merchantOrders.find((o) => o.id === target.id) || target : null,
    [merchantOrders]
  );

  const handleRefreshData = async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([syncBackendOrders(), loadOrderWarranties()]);
      setToast({ message: "Daftar pesanan diperbarui.", type: "success" });
    } catch {
      setToast({ message: "Gagal memuat ulang daftar pesanan.", type: "error" });
    } finally {
      setIsRefreshing(false);
    }
  };

  const { warrantiesByOrderKey, casesByOrderKey } = useMemo(() => {
    const wMap = new Map<string, OrderWarrantyEntitlement[]>();
    const addW = (kRaw: string | null | undefined, w: OrderWarrantyEntitlement) => {
      const k = normalizeKey(kRaw);
      if (!k) return;
      const arr = wMap.get(k) || [];
      if (!arr.some((x) => x.id === w.id)) arr.push(w);
      wMap.set(k, arr);
    };
    orderWarranties.forEach((w) => {
      addW(w.order_id || w.source_order_id, w);
      addW(w.order_number, w);
      addW(w.merchant_order_id || w.source_merchant_order_id, w);
    });

    const cMap = new Map<string, AfterSalesCase[]>();
    const addC = (kRaw: string | null | undefined, c: AfterSalesCase) => {
      const k = normalizeKey(kRaw);
      if (!k) return;
      const arr = cMap.get(k) || [];
      if (!arr.some((x) => x.id === c.id)) arr.push(c);
      cMap.set(k, arr);
    };
    afterSalesCases
      .filter((c) => c.caseType === "claim_product" || c.caseType === "return_product")
      .forEach((c) => {
        addC(c.sourceOrderId, c);
        addC(c.sourceOrderNumber, c);
      });

    return { warrantiesByOrderKey: wMap, casesByOrderKey: cMap };
  }, [orderWarranties, afterSalesCases]);

  const getOrderMeta = useCallback(
    (ord: MockMerchantOrder) => {
      const keys = [normalizeKey(ord.id), normalizeKey(ord.orderNumber)].filter(Boolean);
      const warranties: OrderWarrantyEntitlement[] = [];
      const linkedCases: AfterSalesCase[] = [];
      keys.forEach((k) => {
        (warrantiesByOrderKey.get(k) || []).forEach((w) => {
          if (!warranties.some((x) => x.id === w.id)) warranties.push(w);
        });
        (casesByOrderKey.get(k) || []).forEach((c) => {
          if (!linkedCases.some((x) => x.id === c.id)) linkedCases.push(c);
        });
      });
      const activeWarranty = warranties.find((w) => w.is_active ?? w.status === "ACTIVE");
      const hasClaim = linkedCases.length > 0 || warranties.some((w) => w.has_active_case);
      return { warranties, linkedCases, activeWarranty, hasClaim };
    },
    [warrantiesByOrderKey, casesByOrderKey]
  );

  const pendingCancellationCount = useMemo(
    () =>
      merchantOrdersByTab.DIPROSES.filter(
        (o) => o.cancellationRequest?.status === "PENDING"
      ).length,
    [merchantOrdersByTab.DIPROSES]
  );

  const selesaiCounts = useMemo(() => {
    const list = merchantOrdersByTab.SELESAI || [];
    let activeWarranty = 0;
    let hasClaim = 0;
    list.forEach((o) => {
      const m = getOrderMeta(o);
      if (m.activeWarranty) activeWarranty += 1;
      if (m.hasClaim) hasClaim += 1;
    });
    return { all: list.length, activeWarranty, hasClaim };
  }, [merchantOrdersByTab.SELESAI, getOrderMeta]);

  const readyToShipOrders = useMemo(
    () => merchantOrdersByTab.DIPROSES.filter((o) => o.status === "PACKED"),
    [merchantOrdersByTab.DIPROSES]
  );

  // V2 BR-G01: Actionable queue includes incoming, in-progress (incl. cancel requests), ready-to-ship (PACKED), and failed deliveries
  const actionableOrders = useMemo(() => {
    const seen = new Set<string>();
    const result: MockMerchantOrder[] = [];
    const pushUnique = (o: MockMerchantOrder) => {
      if (!seen.has(o.id)) {
        seen.add(o.id);
        result.push(o);
      }
    };
    merchantOrdersByTab.MASUK.forEach(pushUnique);
    merchantOrdersByTab.DIPROSES.forEach((o) => {
      if (o.status === "PACKED" || o.cancellationRequest?.status === "PENDING" || o.status === "PROCESSING") {
        pushUnique(o);
      }
    });
    merchantOrdersByTab.DIKIRIM.forEach((o) => {
      if (o.delivery?.deliveryStatus === "FAILED") {
        pushUnique(o);
      }
    });
    return result;
  }, [merchantOrdersByTab]);

  const tabs: OperationalTabItem<MerchantTab>[] = [
    {
      id: "PERLU_DITANGANI",
      label: "Perlu Ditangani",
      count: hasLoadedBackend ? actionableOrders.length : undefined,
      alert: actionableOrders.length > 0,
    },
    {
      id: "SEMUA",
      label: "Semua",
      count: hasLoadedBackend ? merchantOrders.length : undefined,
    },
    {
      id: "MASUK",
      label: "Baru",
      count: hasLoadedBackend ? merchantOrdersByTab.MASUK.length : undefined,
    },
    {
      id: "DIPROSES",
      label: "Diproses",
      count: hasLoadedBackend ? merchantOrdersByTab.DIPROSES.length : undefined,
      alert: pendingCancellationCount > 0,
    },
    {
      id: "SIAP_DIKIRIM",
      label: "Siap Dikirim",
      count: hasLoadedBackend ? readyToShipOrders.length : undefined,
    },
    {
      id: "DIKIRIM",
      label: "Dikirim",
      count: hasLoadedBackend ? merchantOrdersByTab.DIKIRIM.length : undefined,
    },
    {
      id: "TIBA",
      label: "Tiba",
      count: hasLoadedBackend ? merchantOrdersByTab.TIBA.length : undefined,
    },
    {
      id: "SELESAI",
      label: "Selesai",
      count: hasLoadedBackend ? merchantOrdersByTab.SELESAI.length : undefined,
    },
    {
      id: "BELUM_BAYAR",
      label: "Belum Bayar",
      count: hasLoadedBackend ? merchantOrdersByTab.BELUM_BAYAR?.length || 0 : undefined,
    },
    {
      id: "BATAL",
      label: "Dibatalkan",
      count: hasLoadedBackend ? merchantOrdersByTab.BATAL.length : undefined,
    },
  ];

  const currentOrders = useMemo(() => {
    let list =
      activeTab === "PERLU_DITANGANI"
        ? actionableOrders
        : activeTab === "SIAP_DIKIRIM"
        ? readyToShipOrders
        : activeTab === "SEMUA"
        ? merchantOrders
        : merchantOrdersByTab[activeTab] || [];

    if (activeTab === "DIPROSES" && diprosesSubFilter === "PENDING_DECISION") {
      list = list.filter((o) => o.cancellationRequest?.status === "PENDING");
    }
    if (activeTab === "SELESAI") {
      if (selesaiSubFilter === "ACTIVE_WARRANTY") {
        list = list.filter((o) => Boolean(getOrderMeta(o).activeWarranty));
      } else if (selesaiSubFilter === "HAS_CLAIM") {
        list = list.filter((o) => getOrderMeta(o).hasClaim);
      }
    }
    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (o) =>
        o.orderNumber.toLowerCase().includes(q) ||
        (o.shippingAddressSnapshot?.recipientName || "").toLowerCase().includes(q) ||
        (o.customerName || "").toLowerCase().includes(q) ||
        (o.delivery?.trackingNumber || "").toLowerCase().includes(q) ||
        o.items.some((it) => it.title.toLowerCase().includes(q))
    );
  }, [
    activeTab,
    actionableOrders,
    readyToShipOrders,
    merchantOrders,
    merchantOrdersByTab,
    diprosesSubFilter,
    selesaiSubFilter,
    searchQuery,
    getOrderMeta,
  ]);

  const resolveStatusDisplay = (ord: MockMerchantOrder) => {
    const isCancelPending = ord.cancellationRequest?.status === "PENDING";
    const isFailed = ord.delivery?.deliveryStatus === "FAILED";
    const isUnpaid = ord.status === "PAYMENT_PENDING" || ord.status === "CREATED";
    const expired =
      isUnpaid &&
      new Date(ord.createdAt).getTime() + 6 * 3600 * 1000 <=
        (currentTime?.getTime() || Date.now());

    if (expired || ord.status === "CANCELLED") {
      return { tone: "error" as const, label: "Dibatalkan" };
    }
    if (ord.status === "PROCESSING" && isCancelPending) {
      return { tone: "warning" as const, label: "Pengajuan Batal" };
    }
    if (ord.status === "DELIVERING" && isFailed) {
      return { tone: "error" as const, label: "Kirim Gagal" };
    }
    return getMerchantOrderStatusMeta(ord.status);
  };

  const renderOrderActions = (ord: MockMerchantOrder, compact = false) => {
    const isCancelPending = ord.cancellationRequest?.status === "PENDING";
    const isFailed = ord.delivery?.deliveryStatus === "FAILED";
    const btnHeight = compact ? "min-h-[40px]" : "min-h-[34px]";

    return (
      <div
        className="flex flex-wrap items-center justify-end gap-1.5"
        onClick={(e) => e.stopPropagation()}
      >
        {ord.status === "CONFIRMED" && (
          <button
            type="button"
            onClick={() => {
              merchantProcessOrder(ord.id);
              setActiveTab("DIPROSES");
              persistQuery("DIPROSES", searchQuery);
              setToast({
                message: `Pesanan #${ord.orderNumber} mulai diproses.`,
                type: "success",
              });
            }}
            className={`${btnHeight} px-3 rounded-lg bg-primary text-white hover:bg-primary-dark text-xs font-semibold transition-colors cursor-pointer`}
          >
            Proses
          </button>
        )}

        {ord.status === "PROCESSING" &&
          (isCancelPending ? (
            <button
              type="button"
              onClick={() => setSelectedOrderForCancellation(ord)}
              className={`${btnHeight} px-3 rounded-lg bg-amber-700 text-white hover:bg-amber-800 text-xs font-semibold transition-colors cursor-pointer`}
            >
              Respon Batal
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                merchantPackOrder(ord.id);
                setToast({
                  message: `Pesanan #${ord.orderNumber} ditandai siap dikirim.`,
                  type: "success",
                });
              }}
              className={`${btnHeight} px-3 rounded-lg bg-primary text-white hover:bg-primary-dark text-xs font-semibold transition-colors cursor-pointer`}
            >
              Siap Kirim
            </button>
          ))}

        {ord.status === "PACKED" && (
          <button
            type="button"
            onClick={() => setSelectedOrderForDelivery(ord)}
            className={`${btnHeight} px-3 rounded-lg bg-primary text-white hover:bg-primary-dark text-xs font-semibold transition-colors cursor-pointer`}
          >
            Atur Kurir
          </button>
        )}

        {ord.status === "DELIVERING" &&
          (isFailed ? (
            <button
              type="button"
              onClick={() => {
                merchantRetryDelivery(ord.id);
                setToast({
                  message: `Pengiriman ulang dijadwalkan untuk #${ord.orderNumber}.`,
                  type: "success",
                });
              }}
              className={`${btnHeight} px-3 rounded-lg bg-error text-white hover:bg-red-700 text-xs font-semibold transition-colors cursor-pointer`}
            >
              Kirim Ulang
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setSelectedOrderForRecordDelivered(ord)}
              className={`${btnHeight} px-3 rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 text-xs font-semibold transition-colors cursor-pointer`}
            >
              Catat Tiba
            </button>
          ))}

        {ord.status === "DELIVERED" && (
          <button
            type="button"
            onClick={() => setSelectedOrderForProof(ord)}
            className={`${btnHeight} px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-neutral-dark text-xs font-semibold transition-colors cursor-pointer`}
          >
            Bukti
          </button>
        )}

        <Link
          href={`/merchant/orders/${encodeURIComponent(ord.id)}`}
          className={`${btnHeight} px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-neutral-dark text-xs font-semibold transition-colors inline-flex items-center justify-center`}
        >
          {ord.status === "CONFIRMED" ? "Tinjau" : ord.status === "PACKED" ? "Lihat Detail" : "Detail"}
        </Link>
      </div>
    );
  };

  // Compact 5-column desktop table (fits cleanly inside 1024–1440px without horizontal scroll)
  const columns: DataTableColumn<MockMerchantOrder>[] = [
    {
      key: "order",
      header: "Pesanan",
      render: (ord) => (
        <div className="space-y-0.5">
          <Link
            href={`/merchant/orders/${encodeURIComponent(ord.id)}`}
            className="font-semibold text-primary hover:underline tabular-nums block"
          >
            #{ord.orderNumber}
          </Link>
          <span className="text-xs text-neutral-muted block">
            {formatDateTimeIndoWib(ord.createdAt)}
          </span>
        </div>
      ),
    },
    {
      key: "item_buyer",
      header: "Barang / Pembeli",
      render: (ord) => {
        const meta = getOrderMeta(ord);
        return (
          <div className="space-y-0.5 max-w-[260px]">
            <p className="font-semibold text-neutral-dark truncate">
              {ord.items[0]?.title || "Produk"} ({ord.items[0]?.quantity || 1}×)
              {ord.items.length > 1 ? ` +${ord.items.length - 1} lainnya` : ""}
            </p>
            <p className="text-xs text-neutral-slate truncate">
              {ord.shippingAddressSnapshot?.recipientName || ord.customerName}
              {ord.shippingAddressSnapshot?.city ? ` · ${ord.shippingAddressSnapshot.city}` : ""}
            </p>
            {activeTab === "SELESAI" && meta.linkedCases.length > 0 && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700">
                <WarningCircle size={12} weight="fill" aria-hidden="true" />
                <span>Ada pengajuan retur/klaim</span>
              </span>
            )}
            {activeTab === "SELESAI" && meta.linkedCases.length === 0 && meta.activeWarranty && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                <ShieldCheck size={12} weight="fill" aria-hidden="true" />
                <span>Garansi aktif (sisa {meta.activeWarranty.remaining_days ?? 0} hari)</span>
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: "total",
      header: "Total",
      align: "right",
      render: (ord) => (
        <div className="whitespace-nowrap">
          <p className="font-semibold text-neutral-dark tabular-nums">
            {formatIdr(ord.pricing?.merchantOrderTotal ?? ord.totalAmount ?? 0)}
          </p>
          <p className="text-xs text-neutral-muted">
            {getPaymentStatusMeta(ord.paymentStatus).label}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (ord) => {
        const st = resolveStatusDisplay(ord);
        return <StatusBadge status={st.tone} label={st.label} size="sm" />;
      },
    },
    {
      key: "actions",
      header: "Tindakan",
      align: "right",
      render: (ord) => renderOrderActions(ord, false),
    },
  ];

  const isLoading = isLoadingBackend && !hasLoadedBackend;

  return (
    <div className="space-y-4 pb-12 font-body">
      <PageHeader
        title="Pesanan"
        description="Tinjau pesanan masuk, proses pengemasan, dan atur pengiriman barang."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefreshData}
            disabled={isLoadingBackend || isRefreshing}
            leftIcon={
              <ArrowsClockwise
                size={15}
                className={isLoadingBackend || isRefreshing ? "animate-spin" : ""}
              />
            }
          >
            Muat Ulang
          </Button>
        }
      />

      <OperationalTabs
        tabs={tabs}
        activeTab={activeTab}
        ariaLabel="Filter status pesanan"
        onChange={(next) => {
          setActiveTab(next);
          persistQuery(next, searchQuery);
        }}
      />

      {/* Contextual secondary filters */}
      {activeTab === "DIPROSES" && pendingCancellationCount > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setDiprosesSubFilter("ALL")}
            className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
              diprosesSubFilter === "ALL"
                ? "bg-primary text-white border-primary"
                : "bg-white text-neutral-slate border-slate-300 hover:bg-slate-50"
            }`}
          >
            Semua diproses ({merchantOrdersByTab.DIPROSES.length})
          </button>
          <button
            type="button"
            onClick={() => setDiprosesSubFilter("PENDING_DECISION")}
            className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold border cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
              diprosesSubFilter === "PENDING_DECISION"
                ? "bg-amber-700 text-white border-amber-700"
                : "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100"
            }`}
          >
            <WarningCircle size={14} weight="bold" aria-hidden="true" />
            <span>Pengajuan pembatalan ({pendingCancellationCount})</span>
          </button>
        </div>
      )}

      {activeTab === "SELESAI" && (
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: "ALL" as const, label: `Semua selesai (${selesaiCounts.all})` },
            { id: "ACTIVE_WARRANTY" as const, label: `Garansi aktif (${selesaiCounts.activeWarranty})` },
            { id: "HAS_CLAIM" as const, label: `Ada klaim/retur (${selesaiCounts.hasClaim})` },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSelesaiSubFilter(opt.id)}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                selesaiSubFilter === opt.id
                  ? "bg-primary text-white border-primary"
                  : "bg-white text-neutral-slate border-slate-300 hover:bg-slate-50"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}

      {/* Search bar */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
        <SearchField
          value={searchQuery}
          onChange={(val) => {
            setSearchQuery(val);
            persistQuery(activeTab, val);
          }}
          placeholder="Cari nomor pesanan, nama penerima, barang, atau resi..."
        />
        {(searchQuery || diprosesSubFilter !== "ALL" || selesaiSubFilter !== "ALL") && (
          <Button
            variant="outline"
            size="md"
            onClick={() => {
              setSearchQuery("");
              setDiprosesSubFilter("ALL");
              setSelesaiSubFilter("ALL");
              persistQuery(activeTab, "");
            }}
          >
            Reset Filter
          </Button>
        )}
      </div>

      {/* Desktop DataTable */}
      <div className="hidden md:block">
        <DataTable<MockMerchantOrder>
          data={currentOrders}
          rowKey={(o) => o.id}
          isLoading={isLoading || isRefreshing}
          emptyTitle={searchQuery ? "Tidak ada pesanan yang cocok" : "Belum ada pesanan pada kategori ini"}
          emptyDescription={
            searchQuery
              ? "Coba ubah kata kunci pencarian atau reset filter untuk melihat pesanan lain."
              : "Pesanan baru dari pembeli akan tampil di sini sesuai statusnya."
          }
          columns={columns}
        />
      </div>

      {/* Mobile Responsive Record List (actions always visible, no horizontal scroll) */}
      <div className="md:hidden space-y-3">
        {isLoading || isRefreshing ? (
          [0, 1, 2].map((i) => (
            <div key={i} className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 animate-pulse">
              <div className="h-4 w-32 bg-slate-100 rounded" />
              <div className="h-4 w-52 bg-slate-100 rounded" />
              <div className="h-10 w-full bg-slate-100 rounded" />
            </div>
          ))
        ) : currentOrders.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center space-y-1.5">
            <p className="text-sm font-semibold text-neutral-dark">
              {searchQuery ? "Tidak ada pesanan yang cocok" : "Belum ada pesanan pada kategori ini"}
            </p>
            <p className="text-xs text-neutral-slate">
              {searchQuery
                ? "Coba ubah kata kunci pencarian atau reset filter."
                : "Pesanan baru dari pembeli akan tampil di sini."}
            </p>
          </div>
        ) : (
          currentOrders.map((ord) => {
            const st = resolveStatusDisplay(ord);
            return (
              <article
                key={ord.id}
                className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      href={`/merchant/orders/${encodeURIComponent(ord.id)}`}
                      className="text-sm font-semibold text-primary hover:underline tabular-nums"
                    >
                      #{ord.orderNumber}
                    </Link>
                    <p className="text-xs text-neutral-muted mt-0.5">
                      {formatDateTimeIndoWib(ord.createdAt)}
                    </p>
                  </div>
                  <StatusBadge status={st.tone} label={st.label} size="sm" />
                </div>

                <div className="space-y-0.5 text-sm">
                  <p className="font-semibold text-neutral-dark line-clamp-2">
                    {ord.items[0]?.title || "Produk"} ({ord.items[0]?.quantity || 1}×)
                    {ord.items.length > 1 ? ` +${ord.items.length - 1} lainnya` : ""}
                  </p>
                  <p className="text-xs text-neutral-slate">
                    {ord.shippingAddressSnapshot?.recipientName || ord.customerName}
                    {ord.shippingAddressSnapshot?.city ? ` · ${ord.shippingAddressSnapshot.city}` : ""}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-100">
                  <div>
                    <p className="text-sm font-semibold text-neutral-dark tabular-nums">
                      {formatIdr(ord.pricing?.merchantOrderTotal ?? ord.totalAmount ?? 0)}
                    </p>
                    <p className="text-xs text-neutral-muted">
                      {getPaymentStatusMeta(ord.paymentStatus).label}
                    </p>
                  </div>
                  {renderOrderActions(ord, true)}
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Short action modals only */}
      <ConfigureDeliveryModal
        order={liveOrder(selectedOrderForDelivery)}
        isOpen={Boolean(selectedOrderForDelivery)}
        onClose={() => setSelectedOrderForDelivery(null)}
        onStartDelivery={(
          orderId,
          courierMethod,
          courierProvider,
          courierName,
          courierPhone,
          trackingNumber,
          trackingUrl,
          deliveryNotes
        ) => {
          merchantSetupDelivery(orderId, {
            courierMethod,
            provider: courierProvider,
            courierName,
            courierPhone,
            trackingReference: trackingNumber,
            trackingUrl,
            deliveryNotes,
          });
          merchantStartDelivery(orderId);
          setSelectedOrderForDelivery(null);
          setActiveTab("DIKIRIM");
          persistQuery("DIKIRIM", searchQuery);
          setToast({ message: "Pengiriman dimulai.", type: "success" });
        }}
      />

      <RecordDeliveredModal
        order={liveOrder(selectedOrderForRecordDelivered)}
        isOpen={Boolean(selectedOrderForRecordDelivered)}
        onClose={() => setSelectedOrderForRecordDelivered(null)}
        onConfirm={(orderId, receivedBy, proofType, notes, photoUrl) => {
          merchantConfirmDelivered(orderId, receivedBy, proofType, notes, photoUrl);
          setSelectedOrderForRecordDelivered(null);
          setActiveTab("TIBA");
          persistQuery("TIBA", searchQuery);
          setToast({ message: "Penerimaan barang dicatat.", type: "success" });
        }}
      />

      <DeliveryFailedModal
        order={liveOrder(selectedOrderForFailed)}
        isOpen={Boolean(selectedOrderForFailed)}
        onClose={() => setSelectedOrderForFailed(null)}
        onConfirm={(orderId, failureReason) => {
          merchantMarkDeliveryFailed(orderId, failureReason);
          setSelectedOrderForFailed(null);
          setToast({ message: "Kendala pengiriman dicatat.", type: "warning" });
        }}
      />

      <RespondCancellationModal
        order={liveOrder(selectedOrderForCancellation)}
        isOpen={Boolean(selectedOrderForCancellation)}
        onClose={() => setSelectedOrderForCancellation(null)}
        onDecision={(orderId, approved, rejectionReason) => {
          respondCancellation(orderId, approved ? "APPROVED" : "REJECTED", rejectionReason);
          setSelectedOrderForCancellation(null);
          if (approved) {
            setActiveTab("BATAL");
            persistQuery("BATAL", searchQuery);
            setToast({ message: "Pembatalan disetujui.", type: "success" });
          } else {
            setToast({ message: "Pengajuan pembatalan ditolak.", type: "warning" });
          }
        }}
      />

      <OperationalCancelModal
        order={liveOrder(selectedOrderForOperationalCancel)}
        isOpen={Boolean(selectedOrderForOperationalCancel)}
        onClose={() => setSelectedOrderForOperationalCancel(null)}
        onConfirm={(orderId, reason) => {
          cancelOperationalMerchantOrder(orderId, reason);
          setSelectedOrderForOperationalCancel(null);
          setActiveTab("BATAL");
          persistQuery("BATAL", searchQuery);
          setToast({ message: "Pesanan berhasil dibatalkan.", type: "success" });
        }}
      />

      <Modal
        isOpen={Boolean(selectedOrderForProof)}
        onClose={() => setSelectedOrderForProof(null)}
        title={
          selectedOrderForProof
            ? `Bukti Serah Terima #${selectedOrderForProof.orderNumber}`
            : "Bukti Serah Terima"
        }
        maxWidth="lg"
        footer={
          <Button variant="primary" size="sm" onClick={() => setSelectedOrderForProof(null)}>
            Tutup
          </Button>
        }
      >
        {selectedOrderForProof && (
          <div className="space-y-3 text-sm">
            <div className="flex justify-between gap-2">
              <span className="text-neutral-slate">Penerima</span>
              <span className="font-semibold text-neutral-dark">
                {selectedOrderForProof.delivery.recipientReceivedBy ||
                  selectedOrderForProof.delivery.deliveredToName ||
                  selectedOrderForProof.shippingAddressSnapshot.recipientName}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-neutral-slate">Waktu diterima</span>
              <span className="tabular-nums text-neutral-dark">
                {formatDateTimeIndoWib(selectedOrderForProof.delivery.deliveredAt)}
              </span>
            </div>
            {selectedOrderForProof.delivery.deliveredNotes && (
              <p className="text-xs text-neutral-slate pt-2 border-t border-slate-100">
                {selectedOrderForProof.delivery.deliveredNotes}
              </p>
            )}
            {selectedOrderForProof.delivery.proofPhotoUrl ? (
              <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={selectedOrderForProof.delivery.proofPhotoUrl}
                  alt="Bukti serah terima paket"
                  className="w-full max-h-[55vh] object-contain"
                />
              </div>
            ) : (
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-neutral-slate flex items-center gap-2">
                <CheckCircle size={15} className="text-emerald-700 shrink-0" aria-hidden="true" />
                <span>Tidak ada foto bukti yang dilampirkan.</span>
              </div>
            )}
          </div>
        )}
      </Modal>

      {toast && (
        <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />
      )}
    </div>
  );
}

export default function MerchantOrdersPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-40 rounded bg-slate-100 animate-pulse" />
          <div className="h-64 w-full rounded-xl border border-slate-200 bg-white animate-pulse" />
        </div>
      }
    >
      <MerchantOrdersContent />
    </Suspense>
  );
}
