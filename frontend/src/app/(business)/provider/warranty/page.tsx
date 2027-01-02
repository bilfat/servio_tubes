"use client";

import React, { useState, useEffect, useMemo, useCallback, Suspense } from "react";
import Link from "next/link";
import { useAutoRefresh } from "@/hooks/useAutoRefresh";
import { useSearchParams, useRouter } from "next/navigation";
import {
  ShieldCheck,
  Wrench,
  Bank,
  Package,
  ArrowsClockwise,
  ArrowSquareOut,
  MagnifyingGlass,
  Eye,
  Clock,
  CheckCircle,
  Play,
  FilePlus,
  X,
} from "@phosphor-icons/react";
import { useAfterSales } from "@/features/afterSales/useAfterSales";
import { useActiveRole } from "@/context/RoleContext";
import { WarrantyPresetManager } from "@/components/features/afterSales/WarrantyPresetManager";
import {
  computeWarrantyFilterCounts,
  getWarrantyRowState,
  matchesWarrantyFilter,
  UnifiedWarrantyFilter,
} from "@/components/features/afterSales/warrantyDisplayHelpers";
import { afterSalesApi, OrderWarrantyEntitlement } from "@/lib/afterSalesApi";
import { providerApi, ApiWorker } from "@/lib/servioApi";
import { AfterSalesCase, AfterSalesSolutionType } from "@/types/afterSales";
import { DataTable, DataTableColumn } from "@/components/ui/DataTable";
import { Modal } from "@/components/ui/Modal";
import { Toast } from "@/components/feedback/Toast";

type WarrantyTab = "klaim" | "refund" | "warranties" | "opsi";
type WarrantyStateFilter = UnifiedWarrantyFilter;

const REWORK_TIME_SLOTS = [
  "08:00 - 10:00 WIB",
  "10:00 - 12:00 WIB",
  "13:00 - 15:00 WIB",
  "15:00 - 17:00 WIB",
  "19:00 - 21:00 WIB",
] as const;

function toLocalIsoDate(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function getDefaultReworkDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return toLocalIsoDate(d);
}

function formatShortDateId(iso?: string | null): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function ProviderWarrantyContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useActiveRole();
  const {
    cases,
    warrantyPresets,
    activeOrgId: contextOrgId,
    isLoading,
    providerApproveWarrantyJob,
    providerAcceptCustomerSchedule,
    providerRequestScheduleRevision,
    providerRejectClaim,
    merchantProposeAlternative,
    merchantRequestEvidence,
    merchantStartResolution,
    merchantCompleteCase,
    getMainStatusDisplay,
  } = useAfterSales();

  const rawSearch = searchParams.get("search") || searchParams.get("order") || "";

  const resolveTab = (raw: string | null): WarrantyTab => {
    if (raw === "refund" || raw === "refunds") return "refund";
    if (raw === "warranties" || raw === "orders") return "warranties";
    if (raw === "opsi" || raw === "settings") return "opsi";
    return "klaim";
  };

  const [activeTab, setActiveTab] = useState<WarrantyTab>(() =>
    resolveTab(searchParams.get("tab"))
  );

  useEffect(() => {
    const t = searchParams.get("tab");
    if (t === "reviews") {
      router.replace("/provider/reviews");
      return;
    }
    if (t) {
      setActiveTab(resolveTab(t));
    }
  }, [searchParams, router]);

  const activeProviderOrgId =
    user?.activeOrganization?.id ||
    user?.organizationId ||
    contextOrgId ||
    "";

  const serviceClaims = useMemo(() => {
    return cases.filter(
      (c) =>
        c.caseType === "claim_service" &&
        (activeProviderOrgId ? c.organizationId === activeProviderOrgId : false)
    );
  }, [cases, activeProviderOrgId]);

  const isCaseRefund = (c: AfterSalesCase) => {
    const agreed = c.approvedSolution || c.chosenSolution || (c as any).agreedSolution || (c as any).agreed_solution;
    if (agreed) return agreed === "REFUND";
    return (
      c.customerRequestedSolution === "REFUND" ||
      (c as any).initial_solution === "REFUND" ||
      (c as any).initialSolution === "REFUND"
    );
  };

  const isCaseInRevision = (c: AfterSalesCase) =>
    c.mainStatus === "UNDER_REVIEW" &&
    (c.specialCondition === "WAITING_CUSTOMER_INFO" ||
      (c as any).substate === "AWAITING_CUSTOMER_INFO" ||
      c.scheduleStatus === "REVISION_REQUESTED");

  const reworkClaims = useMemo(() => serviceClaims.filter((c) => !isCaseRefund(c)), [serviceClaims]);
  const refundClaims = useMemo(() => serviceClaims.filter(isCaseRefund), [serviceClaims]);

  const activePresetsCount = useMemo(() => {
    return warrantyPresets.filter(
      (p) =>
        (p.organizationId === activeProviderOrgId || p.organizationType === "PROVIDER") &&
        p.isActive
    ).length;
  }, [warrantyPresets, activeProviderOrgId]);

  const [searchQuery, setSearchQuery] = useState(rawSearch);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [warrantyStateFilter, setWarrantyStateFilter] = useState<WarrantyStateFilter>("all");
  const [orderWarranties, setOrderWarranties] = useState<OrderWarrantyEntitlement[]>([]);
  const [isLoadingWarranties, setIsLoadingWarranties] = useState(false);
  const [selectedCase, setSelectedCase] = useState<AfterSalesCase | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    if (rawSearch) {
      setSearchQuery(rawSearch);
    }
  }, [rawSearch]);

  const loadOrderWarranties = useCallback(async (silent: unknown = false) => {
    const isSilent = silent === true;
    if (!isSilent) setIsLoadingWarranties(true);
    try {
      const res = await afterSalesApi.business.getWarranties({ per_page: 200 });
      if (res.success && Array.isArray(res.data)) {
        setOrderWarranties(res.data);
      }
    } catch {
      // Resilient fallback
    } finally {
      if (!isSilent) setIsLoadingWarranties(false);
    }
  }, []);

  useEffect(() => {
    void loadOrderWarranties(false);
  }, [loadOrderWarranties]);

  // Action Modals
  const [approvingClaim, setApprovingClaim] = useState<AfterSalesCase | null>(null);
  const [workerOptions, setWorkerOptions] = useState<ApiWorker[]>([]);
  const [isLoadingWorkers, setIsLoadingWorkers] = useState(false);
  const [workersError, setWorkersError] = useState<string | null>(null);
  const [workerName, setWorkerName] = useState("");
  const [reworkDate, setReworkDate] = useState(() => getDefaultReworkDate());
  const [reworkTimeSlot, setReworkTimeSlot] = useState<string>(REWORK_TIME_SLOTS[2]);
  const [customStartTime, setCustomStartTime] = useState("13:00");
  const [customEndTime, setCustomEndTime] = useState("15:00");
  const [jobNote, setJobNote] = useState("");
  const [isSubmittingRework, setIsSubmittingRework] = useState(false);
  const [reviewMode, setReviewMode] = useState<"ACC" | "REVISE">("ACC");
  const [suggestedSlots, setSuggestedSlots] = useState<Array<{ date: string; time: string }>>([
    { date: getDefaultReworkDate(), time: "10:00" },
  ]);
  const [revisionNote, setRevisionNote] = useState("");

  const formatSlotLabel = (date: string, time: string): string => {
    if (!date || !time) return "";
    const parsed = new Date(`${date}T${time}:00`);
    if (Number.isNaN(parsed.getTime())) return `${date} ${time} WIB`;
    const dateLabel = parsed.toLocaleDateString("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "short",
      year: "numeric",
    });
    return `${dateLabel}, ${time} WIB`;
  };

  const todayIso = useMemo(() => toLocalIsoDate(new Date()), []);

  useEffect(() => {
    if (!approvingClaim) return;
    let active = true;
    setIsLoadingWorkers(true);
    setWorkersError(null);
    providerApi
      .getWorkers()
      .then((res) => {
        if (!active) return;
        const rows = Array.isArray(res?.data) ? res.data : [];
        setWorkerOptions(rows);
        const firstActive = rows.find((w) => {
          const st = String(w.status || "ACTIVE").toUpperCase();
          return !w.is_suspended && st === "ACTIVE";
        });
        const fallbackWorker = firstActive || rows[0];
        if (fallbackWorker) {
          setWorkerName(
            fallbackWorker.fullName || fallbackWorker.name || fallbackWorker.display_name || ""
          );
        } else {
          setWorkerName("");
        }
      })
      .catch((err: unknown) => {
        if (!active) return;
        setWorkerOptions([]);
        setWorkersError(
          err instanceof Error ? err.message : "Gagal memuat daftar teknisi terdaftar."
        );
      })
      .finally(() => {
        if (active) setIsLoadingWorkers(false);
      });
    return () => {
      active = false;
    };
  }, [approvingClaim]);

  const resolvedReworkSlot =
    reworkTimeSlot === "CUSTOM"
      ? `${customStartTime} - ${customEndTime} WIB`
      : reworkTimeSlot;
  const formattedReworkSchedule = reworkDate ? `${reworkDate} ${resolvedReworkSlot}` : "";

  const [altClaim, setAltClaim] = useState<AfterSalesCase | null>(null);

  const refreshProviderWarrantiesSilent = useCallback(
    () => loadOrderWarranties(true),
    [loadOrderWarranties]
  );
  useAutoRefresh(refreshProviderWarrantiesSilent, {
    enabled: true,
    intervalMs: 12000,
    minGapMs: 2500,
    paused: Boolean(approvingClaim || altClaim),
  });
  const [altSolution, setAltSolution] = useState<AfterSalesSolutionType>("REFUND");
  const [altReason, setAltReason] = useState("");

  const [reqEvidenceClaim, setReqEvidenceClaim] = useState<AfterSalesCase | null>(null);
  const [reqEvidenceReason, setReqEvidenceReason] = useState("");

  const [completingClaim, setCompletingClaim] = useState<AfterSalesCase | null>(null);
  const [completionEvidenceRef, setCompletionEvidenceRef] = useState("");

  const [rejectingClaim, setRejectingClaim] = useState<AfterSalesCase | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");

  const currentDataset = activeTab === "refund" ? refundClaims : reworkClaims;

  const filteredClaims = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return currentDataset.filter((c) => {
      if (statusFilter === "NEED_ACTION") {
        if (!["SUBMITTED", "UNDER_REVIEW", "WAITING_RESPONSE"].includes(c.mainStatus)) return false;
      } else if (statusFilter === "IN_PROGRESS") {
        if (!["IN_RESOLUTION", "APPROVED", "RESOLUTION_ACTIVE"].includes(c.mainStatus)) return false;
      } else if (statusFilter === "DONE") {
        if (!["COMPLETED", "REJECTED", "CANCELLED"].includes(c.mainStatus)) return false;
      }
      if (!q) return true;
      return (
        c.caseNumber.toLowerCase().includes(q) ||
        (c.sourceOrderNumber || "").toLowerCase().includes(q) ||
        c.customerName.toLowerCase().includes(q) ||
        c.itemTitle.toLowerCase().includes(q)
      );
    });
  }, [currentDataset, statusFilter, searchQuery]);

  const findCaseForEntitlement = useCallback(
    (w: OrderWarrantyEntitlement): AfterSalesCase | undefined => {
      const targetOrderNo = (w.order_number || "").trim().toUpperCase();
      const targetOrderId = (w.order_id || w.source_order_id || "").trim();
      return serviceClaims.find(
        (c) =>
          (targetOrderId && c.sourceOrderId === targetOrderId) ||
          (targetOrderNo && (c.sourceOrderNumber || "").trim().toUpperCase() === targetOrderNo)
      );
    },
    [serviceClaims]
  );

  const warrantyCounts = useMemo(
    () => computeWarrantyFilterCounts(orderWarranties, findCaseForEntitlement),
    [orderWarranties, findCaseForEntitlement]
  );

  const filteredWarranties = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orderWarranties.filter((w) => {
      const linked = findCaseForEntitlement(w);
      const state = getWarrantyRowState(w, linked);
      if (!matchesWarrantyFilter(state, warrantyStateFilter)) return false;

      if (!q) return true;
      return (
        (w.order_number || "").toLowerCase().includes(q) ||
        (w.order_id || "").toLowerCase().includes(q) ||
        (w.item_title || "").toLowerCase().includes(q) ||
        (w.snapshot_name || "").toLowerCase().includes(q) ||
        (w.customer_name || "").toLowerCase().includes(q) ||
        (w.latest_case?.case_number || "").toLowerCase().includes(q) ||
        (linked?.caseNumber || "").toLowerCase().includes(q)
      );
    });
  }, [orderWarranties, warrantyStateFilter, searchQuery, findCaseForEntitlement]);

  const NEED_ACTION_STATUSES = ["SUBMITTED", "UNDER_REVIEW", "WAITING_RESPONSE"];
  const IN_PROGRESS_STATUSES = ["IN_RESOLUTION", "APPROVED", "RESOLUTION_ACTIVE"];
  const needActionCount = serviceClaims.filter((c) =>
    NEED_ACTION_STATUSES.includes(c.mainStatus)
  ).length;
  const inProgressReworkCount = reworkClaims.filter((c) =>
    IN_PROGRESS_STATUSES.includes(c.mainStatus)
  ).length;
  const pendingRefundCount = refundClaims.filter(
    (c) => !["COMPLETED", "REJECTED", "CANCELLED"].includes(c.mainStatus)
  ).length;
  const overdueCount = serviceClaims.filter((c) => c.isNoResponse).length;

  const handleSwitchTab = (tab: WarrantyTab) => {
    setActiveTab(tab);
    setStatusFilter("ALL");
    router.replace(`/provider/warranty?tab=${tab}`);
  };

  const columns: DataTableColumn<AfterSalesCase>[] = [
    {
      key: "caseNo",
      header: "No. Klaim & Pesanan",
      render: (c) => (
        <div>
          <span className="font-mono font-bold text-slate-900 block">#{c.caseNumber}</span>
          {c.sourceOrderNumber ? (
            <Link
              href={`/provider/orders?tab=SELESAI&search=${encodeURIComponent(c.sourceOrderNumber)}`}
              onClick={(e) => e.stopPropagation()}
              className="text-[11px] font-mono text-[#0F4C81] hover:underline inline-flex items-center gap-1"
            >
              <span>Order #{c.sourceOrderNumber}</span>
              <ArrowSquareOut size={10} weight="bold" />
            </Link>
          ) : (
            <span className="text-[11px] font-mono text-neutral-muted">Order #-</span>
          )}
        </div>
      ),
    },
    {
      key: "customer",
      header: "Pelanggan",
      render: (c) => <span className="font-bold text-slate-800">{c.customerName}</span>,
    },
    {
      key: "service",
      header: "Layanan & Keluhan",
      render: (c) => (
        <div className="max-w-[230px]">
          <p className="font-bold text-slate-900 truncate">{c.itemTitle}</p>
          <p className="text-[11px] text-slate-500 truncate">{c.issueReason || "-"}</p>
        </div>
      ),
    },
    {
      key: "solution",
      header: "Usulan Solusi",
      render: (c) => (
        <span
          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
            isCaseRefund(c)
              ? "bg-rose-50 text-rose-700 border-rose-200"
              : "bg-sky-light text-primary border-sky"
          }`}
        >
          {isCaseRefund(c) ? "Pengembalian Dana" : "Perbaikan Ulang Gratis"}
        </span>
      ),
    },
    {
      key: "sla",
      header: "Batas Waktu SLA",
      render: (c) =>
        c.isNoResponse ? (
          <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[11px] font-bold">
            Lewat Batas 72 Jam
          </span>
        ) : c.slaDeadlineAt ? (
          <span className="text-[11px] font-mono font-semibold text-slate-700">
            {new Date(c.slaDeadlineAt).toLocaleDateString("id-ID", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </span>
        ) : (
          "-"
        ),
    },
    {
      key: "status",
      header: "Status",
      render: (c) => {
        const badge = getMainStatusDisplay(c);
        return (
          <span className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${badge.color}`}>
            {badge.label}
          </span>
        );
      },
    },
    {
      key: "action",
      header: "Aksi",
      align: "right",
      render: (c) => (
        <div
          className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap"
          onClick={(e) => e.stopPropagation()}
        >
          {c.sourceOrderNumber && (
            <Link
              href={`/provider/orders?tab=SELESAI&search=${encodeURIComponent(c.sourceOrderNumber)}`}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[#0F4C81] text-[11px] font-bold inline-flex items-center gap-1"
              title="Buka pesanan jasa asal di Pesanan Provider"
            >
              <span>Pesanan</span>
              <ArrowSquareOut size={11} weight="bold" />
            </Link>
          )}
          {!isCaseInRevision(c) ? (
            <button
              type="button"
              onClick={() => setSelectedCase(c)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Eye size={13} weight="bold" />
              <span>Tinjau</span>
            </button>
          ) : (
            <span className="px-2.5 py-1.5 rounded-lg border border-orange-200 bg-orange-50 text-orange-700 text-[11px] font-semibold">
              Menunggu Pelanggan
            </span>
          )}
        </div>
      ),
    },
  ];

  const warrantyColumns: DataTableColumn<OrderWarrantyEntitlement>[] = [
    {
      key: "order",
      header: "Pesanan & Pelanggan",
      render: (w) => {
        const orderRef = w.order_number || w.order_id || w.source_order_id;
        return (
          <div className="min-w-[155px]">
            <Link
              href={`/provider/orders?tab=SELESAI&search=${encodeURIComponent(orderRef)}`}
              className="font-mono font-bold text-xs text-[#0F4C81] hover:underline inline-flex items-center gap-1"
            >
              <span>#{orderRef}</span>
              <ArrowSquareOut size={11} weight="bold" />
            </Link>
            <p className="text-[11px] text-slate-600 mt-0.5">
              {w.customer_name || "Pelanggan Servio"}
            </p>
          </div>
        );
      },
    },
    {
      key: "service_warranty",
      header: "Layanan & Paket Garansi",
      render: (w) => (
        <div className="min-w-[200px] max-w-[280px]">
          <p className="font-bold text-xs text-slate-900 line-clamp-1">
            {w.item_title || "Layanan Servis"}
          </p>
          <p className="text-[11px] text-slate-600 mt-0.5">
            {w.snapshot_name || "Garansi Layanan"} ·{" "}
            <span className="font-semibold">{w.snapshot_duration_days || 0} Hari</span>
          </p>
        </div>
      ),
    },
    {
      key: "validity",
      header: "Masa Berlaku Garansi",
      render: (w) => {
        const state = getWarrantyRowState(w, findCaseForEntitlement(w));
        return (
          <div className="min-w-[165px] text-[11px]">
            <p className="text-slate-700 font-medium">
              {formatShortDateId(w.starts_at)} s.d. {formatShortDateId(w.expires_at)}
            </p>
            <p className={`font-bold mt-0.5 ${state.validityTextClass}`}>
              {state.validitySubLabel}
            </p>
          </div>
        );
      },
    },
    {
      key: "status",
      header: "Status & Pengajuan",
      render: (w) => {
        const state = getWarrantyRowState(w, findCaseForEntitlement(w));
        return (
          <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border whitespace-nowrap ${state.badgeClass}`}
          >
            {state.badgeLabel}
          </span>
        );
      },
    },
    {
      key: "actions",
      header: "Aksi",
      align: "right",
      render: (w) => {
        const orderRef = w.order_number || w.order_id || w.source_order_id;
        const linked = findCaseForEntitlement(w);
        const state = getWarrantyRowState(w, linked);
        const targetTab: WarrantyTab = linked && isCaseRefund(linked) ? "refund" : "klaim";

        return (
          <div className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
            <Link
              href={`/provider/orders?tab=SELESAI&search=${encodeURIComponent(orderRef)}`}
              className="h-7 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1"
            >
              <span>Lihat Pesanan</span>
              <ArrowSquareOut size={11} weight="bold" />
            </Link>
            {state.actionMode === "OPEN_ACTIVE" && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery(orderRef);
                  setStatusFilter("ALL");
                  handleSwitchTab(targetTab);
                }}
                className="h-7 px-2.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold cursor-pointer"
              >
                Buka Klaim
              </button>
            )}
            {state.actionMode === "VIEW_RESULT" && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery(orderRef);
                  setStatusFilter("DONE");
                  handleSwitchTab(targetTab);
                }}
                className="h-7 px-2.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 text-[11px] font-bold cursor-pointer"
              >
                Lihat Hasil
              </button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6 pb-20 font-body text-slate-900">
      <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="type-h1 text-neutral-dark">
            Purnajual
          </h1>
          <p className="text-sm text-neutral-slate mt-0.5">
            Tangani klaim garansi, pengembalian dana, dan paket garansi layanan bengkel.
          </p>
        </div>
      </div>

      {/* 4 Summary Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-servio-sm">
          <span className="text-[11px] font-bold text-amber-800 uppercase">Perlu Tindakan</span>
          <p className="text-2xl font-black text-amber-900 mt-1">
            {needActionCount}
            {overdueCount > 0 && (
              <span className="text-xs font-bold text-rose-600 ml-1.5">({overdueCount} lewat SLA)</span>
            )}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-servio-sm">
          <span className="text-[11px] font-bold text-primary uppercase">Perbaikan Berjalan</span>
          <p className="text-2xl font-black text-neutral-dark mt-1">{inProgressReworkCount}</p>
        </div>
        <div className="bg-white rounded-2xl border border-rose-200 bg-rose-50/40 p-4">
          <span className="text-[11px] font-bold text-rose-700 uppercase">Refund Menunggu</span>
          <p className="text-2xl font-black text-rose-900 mt-1">{pendingRefundCount}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-servio-sm">
          <span className="text-[11px] font-bold text-emerald-800 uppercase">Garansi Order Aktif</span>
          <p className="text-2xl font-black text-emerald-900 mt-1">{warrantyCounts.active}</p>
        </div>
      </div>

      {/* 4 Clean Indonesian Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 overflow-x-auto scrollbar-none">
        {(
          [
            { id: "klaim", label: `Klaim (${reworkClaims.length})` },
            { id: "refund", label: `Pengembalian Dana (${refundClaims.length})` },
            { id: "warranties", label: `Riwayat Garansi (${warrantyCounts.all})` },
            { id: "opsi", label: `Paket Garansi (${activePresetsCount})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => handleSwitchTab(tab.id)}
            className={`px-4 py-2.5 min-h-[44px] text-[13px] border-b-2 transition whitespace-nowrap cursor-pointer ${
              activeTab === tab.id
                ? "border-primary text-primary font-semibold"
                : "border-transparent text-neutral-slate hover:text-neutral-dark font-medium"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "opsi" ? (
        <WarrantyPresetManager
          organizationId={activeProviderOrgId}
          organizationType="PROVIDER"
          title="Pengaturan Opsi Garansi Layanan Bengkel"
          subtitle="Daftar pilihan garansi ini dapat dipilih saat Anda membuat atau mengubah penawaran layanan."
        />
      ) : activeTab === "warranties" ? (
        <div className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Package size={18} className="text-emerald-600" />
                <span>Riwayat Garansi Order Servis</span>
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Buku induk arsip semua pesanan bergaransi. Untuk memproses pengajuan aktif, buka tab <strong>Klaim Perbaikan</strong> atau <strong>Pengajuan Refund</strong>.
              </p>
            </div>
            <button
              type="button"
              onClick={loadOrderWarranties}
              disabled={isLoadingWarranties}
              className="self-start md:self-auto px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <ArrowsClockwise size={14} className={isLoadingWarranties ? "animate-spin text-emerald-600" : "text-emerald-600"} />
              <span>Muat Ulang</span>
            </button>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {[
              { id: "all" as const, label: "Semua", count: warrantyCounts.all },
              { id: "active" as const, label: "Aktif", count: warrantyCounts.active },
              { id: "claiming" as const, label: "Sedang Diklaim", count: warrantyCounts.claiming },
              { id: "claimed_done" as const, label: "Sudah Diklaim", count: warrantyCounts.claimedDone },
              { id: "expired" as const, label: "Kedaluwarsa", count: warrantyCounts.expired },
            ].map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setWarrantyStateFilter(st.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  warrantyStateFilter === st.id
                    ? st.id === "claiming"
                      ? "bg-amber-600 text-white shadow-xs"
                      : st.id === "claimed_done" || st.id === "expired"
                      ? "bg-slate-700 text-white shadow-xs"
                      : "bg-emerald-700 text-white shadow-xs"
                    : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                <span>{st.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[11px] ${
                    warrantyStateFilter === st.id
                      ? "bg-black/20 text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {st.count}
                </span>
              </button>
            ))}
          </div>

          <DataTable
            columns={warrantyColumns}
            data={filteredWarranties}
            rowKey={(w) => w.id}
            isLoading={isLoadingWarranties}
            rowClassName={(w) => getWarrantyRowState(w, findCaseForEntitlement(w)).rowHighlightClass}
            toolbarLeft={
              <div className="flex items-center gap-2">
                <div className="relative w-64">
                  <MagnifyingGlass
                    size={14}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-muted"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari order, layanan, atau pelanggan..."
                    className="w-full h-9 pl-8 pr-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm"
                  />
                </div>
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="px-2.5 h-9 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>
            }
            emptyTitle="Belum Ada Garansi Pesanan Tercatat"
            emptyDescription="Garansi pesanan akan tampil otomatis setelah pesanan layanan bergaransi diselesaikan oleh pelanggan."
          />
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={filteredClaims}
          rowKey={(c) => c.id}
          isLoading={isLoading}
          onRowClick={(c) => setSelectedCase(c)}
          toolbarLeft={
            <div className="flex items-center gap-2 flex-wrap">
              <div className="relative w-64">
                <MagnifyingGlass
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-muted"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nomor klaim, pesanan, atau pelanggan..."
                  className="w-full h-9 pl-8 pr-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm font-semibold text-slate-700 cursor-pointer"
              >
                <option value="ALL">Semua Status ({currentDataset.length})</option>
                <option value="NEED_ACTION">Perlu Tindakan</option>
                <option value="IN_PROGRESS">Dalam Penanganan</option>
                <option value="DONE">Selesai &amp; Ditolak</option>
              </select>

              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="px-2.5 h-9 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>
          }
          emptyTitle="Belum ada pengajuan klaim"
          emptyDescription="Pengajuan klaim perbaikan ulang atau pengembalian dana dari pelanggan akan tercatat di tabel ini."
        />
      )}

      {/* Centered Pop-up Modal for Claim Details & Actions */}
      <Modal
        isOpen={Boolean(selectedCase)}
        onClose={() => setSelectedCase(null)}
        size="xl"
        title={selectedCase ? `Klaim #${selectedCase.caseNumber}` : "Rincian Klaim Garansi"}
        description={selectedCase ? `Pesanan #${selectedCase.sourceOrderNumber} • ${selectedCase.itemTitle}` : ""}
        footer={
          selectedCase && (
            <div className="w-full flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setSelectedCase(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
              >
                Tutup
              </button>
              {selectedCase.sourceOrderNumber && (
                <Link
                  href={`/provider/orders?tab=SELESAI&search=${encodeURIComponent(selectedCase.sourceOrderNumber)}`}
                  onClick={() => setSelectedCase(null)}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#0F4C81] inline-flex items-center gap-1.5"
                >
                  <span>Lihat Pesanan Asal</span>
                  <ArrowSquareOut size={13} weight="bold" />
                </Link>
              )}
            </div>
          )
        }
      >
        {selectedCase && (
          <div className="space-y-4 text-xs">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900">Pelanggan: {selectedCase.customerName}</span>
                <span
                  className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${
                    getMainStatusDisplay(selectedCase).color
                  }`}
                >
                  {getMainStatusDisplay(selectedCase).label}
                </span>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Masalah yang Dilaporkan</p>
                <p className="font-bold text-slate-900">{selectedCase.issueReason || "-"}</p>
              </div>
              {selectedCase.issueDescription && (
                <div>
                  <p className="text-[11px] text-slate-500">Kronologi Pelanggan</p>
                  <p className="p-3 rounded-xl bg-white border border-slate-200 text-slate-700 italic mt-1">
                    {selectedCase.issueDescription}
                  </p>
                </div>
              )}
              {selectedCase.rejectionReason && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800">
                  <strong>Catatan Penolakan:</strong> {selectedCase.rejectionReason}
                </div>
              )}
            </div>

            {selectedCase.evidenceMedia && selectedCase.evidenceMedia.length > 0 && (() => {
              const resolveEvidenceUrl = (raw: string) => {
                const trimmed = (raw || "").trim();
                if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith("data:")) return trimmed;
                const mediaMatch = trimmed.match(/\/api\/v1\/after-sales\/media\/([^/?#]+)/i);
                if (mediaMatch && mediaMatch[1]) {
                  return `/storage/after_sales_media/${mediaMatch[1]}`;
                }
                if (trimmed.startsWith("/storage/")) return trimmed;
                return trimmed;
              };
              const mediaItems = selectedCase.evidenceMedia.filter(
                (u) => u && !u.trim().startsWith("note://")
              );
              const noteItems = selectedCase.evidenceMedia
                .filter((u) => u && u.trim().startsWith("note://"))
                .map((u) => decodeURIComponent(u.trim().slice("note://".length)));
              return (
                <div className="space-y-2">
                  {mediaItems.length > 0 && (
                    <>
                      <p className="font-bold text-slate-800">Foto Bukti Pelanggan</p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {mediaItems.map((rawUrl, idx) => {
                          const resolved = resolveEvidenceUrl(rawUrl);
                          return (
                            <a
                              key={idx}
                              href={resolved}
                              target="_blank"
                              rel="noreferrer"
                              className="aspect-square rounded-xl overflow-hidden border border-slate-200 bg-slate-50 block"
                            >
                              <img
                                src={resolved}
                                alt={`Bukti ${idx + 1}`}
                                className="w-full h-full object-cover"
                              />
                            </a>
                          );
                        })}
                      </div>
                    </>
                  )}
                  {noteItems.length > 0 && (
                    <div className="space-y-1.5">
                      {noteItems.map((note, idx) => (
                        <div
                          key={idx}
                          className="p-2.5 rounded-xl bg-sky-50 border border-sky-200 text-slate-800 text-xs"
                        >
                          <strong>Catatan Tambahan Pelanggan:</strong> {note}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Case Action Buttons */}
            {!["COMPLETED", "REJECTED", "CANCELLED"].includes(selectedCase.mainStatus) && (
              <div className="pt-3 border-t border-slate-200 space-y-2">
                <p className="font-bold text-slate-900">Tindakan Bengkel</p>
                {isCaseInRevision(selectedCase) ? (
                  <div className="p-3 rounded-xl bg-orange-50 border border-orange-200 text-orange-800 text-xs">
                    <strong>Menunggu Revisi Pelanggan:</strong> Permintaan bukti tambahan atau revisi jadwal sedang ditunggu dari pelanggan. Tindakan bengkel akan aktif kembali setelah pelanggan mengajukan ulang.
                  </div>
                ) : (
                <div className="flex flex-wrap gap-2">
                  {isCaseRefund(selectedCase) &&
                    ["SUBMITTED", "UNDER_REVIEW", "WAITING_RESPONSE", "ACTION_REQUIRED"].includes(selectedCase.mainStatus) && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await providerAcceptCustomerSchedule(
                              selectedCase.id,
                              "Pengembalian dana garansi jasa disetujui oleh penyedia jasa."
                            );
                            setToastMsg(
                              `Pengembalian dana klaim #${selectedCase.caseNumber} disetujui dan diteruskan ke Finance untuk pencairan ke S-Pay pelanggan.`
                            );
                            setSelectedCase(null);
                          } catch (err: unknown) {
                            setToastMsg(
                              err instanceof Error
                                ? err.message
                                : "Gagal menyetujui pengembalian dana garansi."
                            );
                          }
                        }}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Bank size={14} weight="bold" />
                        <span>Setujui &amp; Proses Refund</span>
                      </button>
                    )}

                  {!isCaseRefund(selectedCase) &&
                    ["SUBMITTED", "UNDER_REVIEW", "WAITING_RESPONSE", "ACTION_REQUIRED"].includes(selectedCase.mainStatus) && (
                      <button
                        type="button"
                        onClick={() => {
                          setReviewMode("ACC");
                          setSuggestedSlots([{ date: getDefaultReworkDate(), time: "10:00" }]);
                          setRevisionNote("");
                          setApprovingClaim(selectedCase);
                          setSelectedCase(null);
                        }}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Wrench size={14} weight="bold" />
                        <span>Tinjau &amp; Konfirmasi Jadwal</span>
                      </button>
                    )}

                  {(["APPROVED", "RESOLUTION_ACTIVE"].includes(selectedCase.mainStatus) ||
                    (isCaseRefund(selectedCase) &&
                      selectedCase.mainStatus === "IN_RESOLUTION" &&
                      selectedCase.refundTrack?.status !== "SUCCEEDED")) && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await merchantStartResolution(selectedCase.id);
                          setToastMsg(
                            isCaseRefund(selectedCase)
                              ? `Permintaan pencairan refund klaim #${selectedCase.caseNumber} diteruskan ke Finance.`
                              : `Eksekusi penyelesaian klaim #${selectedCase.caseNumber} dimulai.`
                          );
                          setSelectedCase(null);
                        } catch (err: unknown) {
                          setToastMsg(
                            err instanceof Error ? err.message : "Gagal memulai penanganan klaim."
                          );
                        }
                      }}
                      className="px-3.5 py-2 rounded-xl bg-[#0F4C81] hover:bg-[#0c3c66] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Play size={14} weight="fill" />
                      <span>
                        {isCaseRefund(selectedCase) ? "Cairkan Refund ke S-Pay" : "Mulai Penanganan"}
                      </span>
                    </button>
                  )}

                  {["IN_RESOLUTION"].includes(selectedCase.mainStatus) && (
                    <button
                      type="button"
                      onClick={() => {
                        setCompletingClaim(selectedCase);
                        setSelectedCase(null);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle size={14} weight="fill" />
                      <span>Tandai Klaim Selesai</span>
                    </button>
                  )}

                  {["SUBMITTED", "UNDER_REVIEW"].includes(selectedCase.mainStatus) && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setAltClaim(selectedCase);
                          setSelectedCase(null);
                        }}
                        className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Clock size={14} />
                        <span>Tawarkan Solusi Lain</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setReqEvidenceClaim(selectedCase);
                          setSelectedCase(null);
                        }}
                        className="px-3.5 py-2 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <FilePlus size={14} />
                        <span>Minta Bukti Tambahan</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setRejectingClaim(selectedCase);
                          setSelectedCase(null);
                        }}
                        className="px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <X size={14} weight="bold" />
                        <span>Tolak Klaim</span>
                      </button>
                    </>
                  )}
                </div>
                )}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Review & Schedule Warranty Rework Modal */}
      <Modal
        isOpen={Boolean(approvingClaim)}
        onClose={() => {
          if (!isSubmittingRework) setApprovingClaim(null);
        }}
        title="Tinjau Jadwal Perbaikan Ulang Garansi"
        size="md"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!approvingClaim || isSubmittingRework) return;
            setIsSubmittingRework(true);
            try {
              if (reviewMode === "ACC") {
                await providerAcceptCustomerSchedule(approvingClaim.id, jobNote);
                setToastMsg(
                  `Jadwal perbaikan ulang klaim #${approvingClaim.caseNumber} disetujui dan langsung masuk ke jadwal teknisi asal.`
                );
                setApprovingClaim(null);
                setJobNote("");
              } else {
                const formatted = suggestedSlots
                  .map((s) => formatSlotLabel(s.date, s.time))
                  .filter(Boolean);
                if (formatted.length === 0) {
                  setToastMsg("Tambahkan minimal 1 opsi saran jadwal perbaikan ulang.");
                  setIsSubmittingRework(false);
                  return;
                }
                await providerRequestScheduleRevision(
                  approvingClaim.id,
                  formatted,
                  revisionNote
                );
                setToastMsg(
                  `Permintaan revisi jadwal (${formatted.length} opsi) dikirim ke pelanggan.`
                );
                setApprovingClaim(null);
                setRevisionNote("");
              }
            } catch (err: unknown) {
              setToastMsg(
                err instanceof Error ? err.message : "Gagal memproses jadwal garansi."
              );
            } finally {
              setIsSubmittingRework(false);
            }
          }}
          className="space-y-4 text-xs"
        >
          {/* Customer Requested Schedule Banner */}
          <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 space-y-1">
            <span className="text-[11px] font-bold text-sky-800 uppercase tracking-wide block">
              Jadwal Pilihan Pelanggan
            </span>
            <p className="text-sm font-bold text-slate-900">
              {approvingClaim?.requestedSchedule || "Belum diisi pelanggan"}
            </p>
            <p className="text-[11px] text-slate-600">
              Jika disetujui, pekerjaan garansi langsung masuk ke <strong>Jadwal</strong> dan otomatis ditugaskan ke teknisi pesanan asal (walaupun sedang tidak aktif).
            </p>
          </div>

          {/* Mode Switcher */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setReviewMode("ACC")}
              className={`p-2.5 rounded-xl border text-left font-bold transition cursor-pointer ${
                reviewMode === "ACC"
                  ? "border-emerald-600 bg-emerald-50 text-emerald-900"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              <span className="block text-xs">ACC Jadwal Customer</span>
              <span className="block text-[11px] font-normal text-slate-500 mt-0.5">
                Langsung masuk jadwal teknisi
              </span>
            </button>
            <button
              type="button"
              onClick={() => setReviewMode("REVISE")}
              className={`p-2.5 rounded-xl border text-left font-bold transition cursor-pointer ${
                reviewMode === "REVISE"
                  ? "border-amber-600 bg-amber-50 text-amber-900"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              <span className="block text-xs">Minta Revisi Jadwal</span>
              <span className="block text-[11px] font-normal text-slate-500 mt-0.5">
                Berikan 1 atau lebih saran
              </span>
            </button>
          </div>

          {reviewMode === "ACC" ? (
            <div className="space-y-1.5">
              <label className="font-bold text-slate-800 block">Catatan untuk Teknisi (Opsional)</label>
              <textarea
                rows={3}
                value={jobNote}
                onChange={(e) => setJobNote(e.target.value)}
                placeholder="Catatan perbaikan untuk teknisi lapangan..."
                className="text-base sm:text-sm w-full p-3 rounded-xl border border-slate-200"
              />
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="font-bold text-slate-800">
                  Saran Jadwal Tersedia (Bisa &gt; 1 opsi)
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setSuggestedSlots((prev) => [
                      ...prev,
                      { date: getDefaultReworkDate(), time: "14:00" },
                    ])
                  }
                  className="text-[11px] font-bold text-[#0F4C81] hover:underline cursor-pointer"
                >
                  + Tambah Opsi Jadwal
                </button>
              </div>
              <div className="space-y-2">
                {suggestedSlots.map((slot, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-12 gap-2 items-end p-2.5 rounded-xl bg-slate-50 border border-slate-200"
                  >
                    <div className="col-span-6 space-y-1">
                      <label className="text-[11px] font-semibold text-slate-600 block">
                        Tanggal Opsi {idx + 1}
                      </label>
                      <input
                        type="date"
                        required
                        min={todayIso}
                        value={slot.date}
                        onChange={(e) =>
                          setSuggestedSlots((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, date: e.target.value } : item
                            )
                          )
                        }
                        className="w-full h-9 px-2.5 text-sm border border-slate-200 rounded-lg bg-white"
                      />
                    </div>
                    <div className="col-span-4 space-y-1">
                      <label className="text-[11px] font-semibold text-slate-600 block">Jam</label>
                      <input
                        type="time"
                        required
                        value={slot.time}
                        onChange={(e) =>
                          setSuggestedSlots((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, time: e.target.value } : item
                            )
                          )
                        }
                        className="w-full h-9 px-2.5 text-sm border border-slate-200 rounded-lg bg-white"
                      />
                    </div>
                    <div className="col-span-2 flex justify-end">
                      {suggestedSlots.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setSuggestedSlots((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="h-9 px-2.5 rounded-lg text-rose-600 hover:bg-rose-50 font-bold cursor-pointer"
                          title="Hapus opsi"
                        >
                          <X size={14} weight="bold" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <div className="space-y-1.5">
                <label className="font-bold text-slate-800 block">Catatan Revisi (Opsional)</label>
                <textarea
                  rows={2}
                  value={revisionNote}
                  onChange={(e) => setRevisionNote(e.target.value)}
                  placeholder="Misal: Jadwal pilihan pelanggan bentrok dengan kunjungan lain..."
                  className="text-base sm:text-sm w-full p-3 rounded-xl border border-slate-200"
                />
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              disabled={isSubmittingRework}
              onClick={() => setApprovingClaim(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-700 cursor-pointer disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmittingRework}
              className={`px-4 py-2 rounded-xl text-white font-bold cursor-pointer disabled:opacity-50 ${
                reviewMode === "ACC"
                  ? "bg-emerald-600 hover:bg-emerald-700"
                  : "bg-amber-600 hover:bg-amber-700"
              }`}
            >
              {isSubmittingRework
                ? "Menyimpan..."
                : reviewMode === "ACC"
                ? "ACC & Masuk Jadwal Teknisi"
                : "Kirim Saran Revisi Jadwal"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Propose Alternative Modal */}
      <Modal
        isOpen={Boolean(altClaim)}
        onClose={() => setAltClaim(null)}
        title="Tawarkan Solusi Alternatif"
        size="md"
      >
        {(() => {
          const isTargetRework = Boolean(altClaim && isCaseRefund(altClaim));
          const targetAltSolution = (
            isTargetRework ? "REWORK" : "REFUND"
          ) as unknown as AfterSalesSolutionType;
          const targetAltLabel = isTargetRework
            ? "Perbaikan Ulang Gratis (Teknisi)"
            : "Pengembalian Dana ke S-Pay (Refund)";
          return (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!altClaim || !altReason.trim()) return;
                try {
                  await merchantProposeAlternative(
                    altClaim.id,
                    targetAltSolution,
                    altReason.trim()
                  );
                  setToastMsg(
                    `Solusi alternatif (${targetAltLabel}) dikirim untuk klaim #${altClaim.caseNumber}.`
                  );
                  setAltClaim(null);
                  setAltReason("");
                } catch (err: unknown) {
                  setToastMsg(
                    err instanceof Error
                      ? err.message
                      : "Gagal mengirim penawaran solusi alternatif."
                  );
                }
              }}
              className="space-y-4 text-xs"
            >
              <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 space-y-1">
                <span className="text-[11px] font-bold text-sky-800 uppercase tracking-wide block">
                  Solusi Alternatif yang Ditawarkan
                </span>
                <p className="text-sm font-bold text-slate-900">{targetAltLabel}</p>
                <p className="text-[11px] text-slate-600">
                  Otomatis menawarkan solusi lawan dari pengajuan pelanggan sebelumnya. Cukup tuliskan alasan penawaran Anda di bawah ini.
                </p>
              </div>
              <div className="space-y-1.5">
                <label className="font-bold text-slate-800 block">Alasan Penawaran</label>
                <textarea
                  rows={3}
                  required
                  value={altReason}
                  onChange={(e) => setAltReason(e.target.value)}
                  placeholder="Jelaskan alasan mengapa solusi alternatif ini ditawarkan..."
                  className="text-base sm:text-sm w-full p-3 rounded-xl border border-slate-200"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setAltClaim(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-700 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#0F4C81] text-white font-bold cursor-pointer"
                >
                  Kirim Penawaran
                </button>
              </div>
            </form>
          );
        })()}
      </Modal>

      {/* Request Evidence Modal */}
      <Modal
        isOpen={Boolean(reqEvidenceClaim)}
        onClose={() => setReqEvidenceClaim(null)}
        title="Minta Bukti Tambahan ke Pelanggan"
        size="md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!reqEvidenceClaim || !reqEvidenceReason.trim()) return;
            merchantRequestEvidence(reqEvidenceClaim.id, reqEvidenceReason.trim());
            setToastMsg(`Permintaan bukti tambahan dikirim untuk klaim #${reqEvidenceClaim.caseNumber}.`);
            setReqEvidenceClaim(null);
            setReqEvidenceReason("");
          }}
          className="space-y-4 text-xs"
        >
          <textarea
            rows={3}
            required
            value={reqEvidenceReason}
            onChange={(e) => setReqEvidenceReason(e.target.value)}
            placeholder="Jelaskan foto atau video tambahan yang dibutuhkan untuk verifikasi..."
            className="text-base sm:text-sm w-full p-3 rounded-xl border border-slate-200"
          />
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setReqEvidenceClaim(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-700 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-amber-600 text-white font-bold cursor-pointer"
            >
              Kirim Permintaan
            </button>
          </div>
        </form>
      </Modal>

      {/* Complete Case Modal */}
      <Modal
        isOpen={Boolean(completingClaim)}
        onClose={() => setCompletingClaim(null)}
        title="Selesaikan Klaim Garansi"
        size="md"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!completingClaim || !completionEvidenceRef.trim()) return;
            try {
              await merchantCompleteCase(completingClaim.id, completionEvidenceRef.trim());
              setToastMsg(`Klaim garansi #${completingClaim.caseNumber} telah diselesaikan.`);
              setCompletingClaim(null);
              setCompletionEvidenceRef("");
            } catch (err: unknown) {
              setToastMsg(
                err instanceof Error ? err.message : "Gagal menyelesaikan klaim garansi."
              );
            }
          }}
          className="space-y-4 text-xs"
        >
          <div className="space-y-1.5">
            <label className="font-bold text-slate-800 block">Catatan / Tautan Bukti Penyelesaian</label>
            <input
              type="text"
              required
              value={completionEvidenceRef}
              onChange={(e) => setCompletionEvidenceRef(e.target.value)}
              placeholder="Contoh: Pekerjaan ulang selesai, unit berjalan normal"
              className="text-base sm:text-sm w-full h-10 px-3 rounded-xl border border-slate-200"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setCompletingClaim(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-700 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer"
            >
              Simpan &amp; Selesaikan
            </button>
          </div>
        </form>
      </Modal>

      {/* Reject Claim Modal */}
      <Modal
        isOpen={Boolean(rejectingClaim)}
        onClose={() => setRejectingClaim(null)}
        title="Tolak Pengajuan Klaim"
        size="md"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!rejectingClaim || !rejectionReason.trim()) return;
            try {
              await providerRejectClaim(rejectingClaim.id, rejectionReason.trim());
              setToastMsg(`Klaim garansi #${rejectingClaim.caseNumber} telah ditolak.`);
              setRejectingClaim(null);
              setRejectionReason("");
            } catch (err: unknown) {
              setToastMsg(
                err instanceof Error ? err.message : "Gagal menolak klaim garansi."
              );
            }
          }}
          className="space-y-4 text-xs"
        >
          <textarea
            rows={3}
            required
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
            placeholder="Berikan alasan objektif penolakan klaim..."
            className="text-base sm:text-sm w-full p-3 rounded-xl border border-slate-200"
          />
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setRejectingClaim(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-700 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-rose-600 text-white font-bold cursor-pointer"
            >
              Konfirmasi Penolakan
            </button>
          </div>
        </form>
      </Modal>

      {toastMsg && (
        <Toast message={toastMsg} type="success" onClose={() => setToastMsg(null)} />
      )}
    </div>
  );
}

export default function ProviderWarrantyPage() {
  return (
    <Suspense fallback={null}>
      <ProviderWarrantyContent />
    </Suspense>
  );
}
