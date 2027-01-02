"use client";

import React, { useState, useEffect, useCallback } from "react";
import { openDokuCheckoutPopup } from "@/lib/dokuPopup";
import Link from "next/link";
import {
  Wrench,
  Clock,
  CalendarBlank,
  MapPin,
  User,
  ShieldCheck,
  CreditCard,
  ArrowLeft,
  ArrowRight,
  CheckCircle,
  WarningCircle,
  Buildings,
  Phone,
  Camera,
  Cube,
  Tag,
  ArrowsClockwise,
  Check,
  X,
  WarningOctagon,
  Info,
  Bank,
  FileText,
  CurrencyCircleDollar,
  Star,
  XCircle,
  Eye,
  ChatCircleDots,
} from "@phosphor-icons/react";
import { ServiceOrder } from "../../types";
import { getSubStatusBadgeInfo } from "../../constants";
import { ServiceOrderStageBanner } from "./ServiceOrderStageBanner";
import { CurrentOrderStatusPanel } from "./CurrentOrderStatusPanel";
import { OrderLocationTrackingCard } from "./OrderLocationTrackingCard";
import { OrderActivityHistoryModal } from "./OrderActivityHistoryModal";
import { DiagnosisReviewModal } from "./DiagnosisReviewModal";
import { SparepartSourceModal } from "./SparepartSourceModal";
import { FollowUpOrderDraftModal } from "./FollowUpOrderDraftModal";
import { CompleteOrderSummaryModal } from "./CompleteOrderSummaryModal";
import { ConfirmServiceCompletionModal } from "./ConfirmServiceCompletionModal";
import { getStoredWorkerPhoto, useWorkerPhoto } from "@/features/worker/workerPhotoHelper";
import { financeServiceApi, FinancePaymentDetail } from "@/lib/financeServiceApi";
import { orderJasaApi } from "@/lib/orderJasaApi";
import { useAfterSales } from "@/features/afterSales/useAfterSales";
import {
  OrderReviewModal,
  OrderReviewModalTarget,
} from "@/components/features/afterSales/OrderReviewModal";
import { WarrantyClaimModal } from "@/components/features/afterSales/WarrantyClaimModal";
import { afterSalesApi, ReviewSubmission } from "@/lib/afterSalesApi";

function isRenderableMediaUrl(ref?: string | null): boolean {
  if (!ref || typeof ref !== "string") return false;
  const t = ref.trim();
  return (
    t.startsWith("/storage/") ||
    t.startsWith("/api/v1/order-jasa/media/") ||
    t.startsWith("http://") ||
    t.startsWith("https://") ||
    t.startsWith("data:image/")
  );
}

function DetailWorkerAvatar({
  workerId,
  name,
  fallbackPhoto,
}: {
  workerId?: string;
  name: string;
  fallbackPhoto?: string;
}) {
  const photo = useWorkerPhoto(workerId, fallbackPhoto);
  return (
    <div className="w-14 h-14 rounded-2xl overflow-hidden border border-slate-200 shrink-0">
      <img
        src={photo || "/storage/avatars/tY7SeXSkRKHBMrsVkJ3mqGV8Jl6pn6q3H0cRI0f2.jpg"}
        alt={name}
        className="w-full h-full object-cover"
      />
    </div>
  );
}
import { WorkerDiagnosisFormModal } from "../worker/WorkerDiagnosisFormModal";
import { WorkerInPersonConsentModal } from "../worker/WorkerInPersonConsentModal";
import { WorkerFinishFormModal } from "../worker/WorkerFinishFormModal";
import { ProviderAssignWorkerModal } from "../provider/ProviderAssignWorkerModal";
import { useOrderJasa, ORDER_JASA_UPDATED_EVENT } from "../../hooks/useOrderJasa";

interface ServiceOrderDetailLayoutProps {
  order: ServiceOrder;
  role: "CUSTOMER" | "WORKER" | "PROVIDER" | "ADMIN" | "FINANCE";
  backHref: string;
  onOrderUpdated?: (order: ServiceOrder) => void;
}

export function ServiceOrderDetailLayout({
  order: initialOrder,
  role,
  backHref,
  onOrderUpdated,
}: ServiceOrderDetailLayoutProps) {
  const [order, setOrder] = useState<ServiceOrder>(initialOrder);
  const [isActionLoading, setIsActionLoading] = useState(false);

  useEffect(() => {
    setOrder(initialOrder);
  }, [initialOrder]);

  const {
    cancelBooking,
    acceptOrder,
    rejectOrder,
    assignWorker,
    acceptAssignment,
    rejectAssignment,
    startTrip,
    arriveAtLocation,
    submitDiagnosis,
    recordInPersonConsent,
    respondRemoteConsent,
    startExecution,
    finishExecution,
    endVisit,
    reportPaymentIssue,
    simulateFinancePayment,
    confirmCustomerCompleted,
    simulateReleaseFunds120h,
    createFollowUpOrder,
    retryPayment,
    fetchOrderById,
  } = useOrderJasa();

  const isRefreshingOrderRef = React.useRef(false);
  const shouldPausePollingRef = React.useRef(false);

  const isTerminalOrder =
    order.status === "COMPLETED" ||
    order.status === "CANCELLED" ||
    order.subStatus === "COMPLETED_NORMAL" ||
    order.subStatus === "AUTO_COMPLETED_72H" ||
    order.subStatus.startsWith("CANCELLED_");

  const refreshCurrentOrder = React.useCallback(
    async (orderId: string) => {
      if (isRefreshingOrderRef.current) return;
      isRefreshingOrderRef.current = true;
      try {
        const fresh = await fetchOrderById(orderId, true);
        if (fresh) {
          setOrder(fresh);
          if (onOrderUpdated) onOrderUpdated(fresh);
        }
      } catch (err) {
        console.warn("[ServiceOrderDetailLayout] refreshCurrentOrder error:", err);
      } finally {
        isRefreshingOrderRef.current = false;
      }
    },
    [fetchOrderById, onOrderUpdated]
  );

  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleUpdate = (e: any) => {
      const updatedId = e?.detail?.orderId;
      if (!updatedId || updatedId === order.id || updatedId === order.orderNumber) {
        refreshCurrentOrder(order.id);
      }
    };
    window.addEventListener(ORDER_JASA_UPDATED_EVENT, handleUpdate);

    // Cross-tab & Cross-role real-time broadcast channel synchronization
    let channel: BroadcastChannel | null = null;
    try {
      if ("BroadcastChannel" in window) {
        channel = new BroadcastChannel("servio_order_jasa_channel");
        channel.onmessage = (e) => {
          const updatedId = e?.data?.orderId;
          if (!updatedId || updatedId === order.id || updatedId === order.orderNumber) {
            refreshCurrentOrder(order.id);
          }
        };
      }
    } catch {
      // fallback ignore
    }

    // Storage event fallback for cross-tab sync
    const handleStorageEvent = (e: StorageEvent) => {
      if (e.key === "servio_service_orders_cache_v2") {
        refreshCurrentOrder(order.id);
      }
    };
    window.addEventListener("storage", handleStorageEvent);

    // Adaptive auto-refresh: poll every 2s only for active non-terminal orders while no modal is open
    const intervalId = !isTerminalOrder
      ? setInterval(() => {
          if ((typeof document !== "undefined" && document.hidden) || shouldPausePollingRef.current) {
            return;
          }
          refreshCurrentOrder(order.id);
        }, 2000)
      : null;

    const handleVisibility = () => {
      if (isTerminalOrder || shouldPausePollingRef.current) return;
      if (typeof document !== "undefined" && !document.hidden) {
        refreshCurrentOrder(order.id);
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("focus", handleVisibility);

    return () => {
      window.removeEventListener(ORDER_JASA_UPDATED_EVENT, handleUpdate);
      window.removeEventListener("storage", handleStorageEvent);
      if (channel) channel.close();
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("focus", handleVisibility);
      if (intervalId) clearInterval(intervalId);
    };
  }, [order.id, order.orderNumber, isTerminalOrder, refreshCurrentOrder]);

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Modals state
  const [isDiagnosisReviewOpen, setIsDiagnosisReviewOpen] = useState(false);
  const [isSparepartSourceOpen, setIsSparepartSourceOpen] = useState(false);
  const [isFollowUpModalOpen, setIsFollowUpModalOpen] = useState(false);
  const [isWorkerDiagnosisOpen, setIsWorkerDiagnosisOpen] = useState(false);
  const [isWorkerConsentOpen, setIsWorkerConsentOpen] = useState(false);
  const [isWorkerFinishOpen, setIsWorkerFinishOpen] = useState(false);
  const [isProviderAssignOpen, setIsProviderAssignOpen] = useState(false);
  const [isSummaryModalOpen, setIsSummaryModalOpen] = useState(false);
  const [isActivityModalOpen, setIsActivityModalOpen] = useState(false);
  const [isConfirmCompletionOpen, setIsConfirmCompletionOpen] = useState(false);
  const [isSubmittingCompletion, setIsSubmittingCompletion] = useState(false);

  // Payment modal state
  const [activePaymentModal, setActivePaymentModal] = useState<{
    type: "DIAGNOSIS" | "EXECUTION";
    obligationId?: string;
    invoiceNo: string;
    paymentId?: string;
    amount: number;
    method: string;
    vaNumber?: string;
    expiresAt: string;
  } | null>(null);
  const [selectedMethod, setSelectedMethod] = useState<string>("DOKU_CHECKOUT");
  const [modalPaymentDetail, setModalPaymentDetail] = useState<FinancePaymentDetail | null>(null);
  const [isLoadingPaymentDetail, setIsLoadingPaymentDetail] = useState(false);
  const [isSwitchingPaymentMethod, setIsSwitchingPaymentMethod] = useState(false);
  const [isOpeningStickyCheckout, setIsOpeningStickyCheckout] = useState(false);
  const [isSimulatingPayment, setIsSimulatingPayment] = useState(false);
  const [isRetryingPayment, setIsRetryingPayment] = useState(false);

  useEffect(() => {
    const pid = activePaymentModal?.paymentId;
    if (!pid || pid.startsWith("INV-")) {
      setModalPaymentDetail(null);
      return;
    }
    let cancelled = false;
    setIsLoadingPaymentDetail(true);
    financeServiceApi.customer
      .getPayment(pid)
      .then((res) => {
        if (!cancelled && res.data) {
          setModalPaymentDetail(res.data);
          if (res.data.channel_code) {
            setSelectedMethod(res.data.channel_code);
          }
        }
      })
      .catch(() => {
        if (!cancelled) setModalPaymentDetail(null);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingPaymentDetail(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activePaymentModal?.paymentId]);

  const handleModalSwitchMethod = async (channelCode: string) => {
    if (!activePaymentModal || isSwitchingPaymentMethod) return;
    setSelectedMethod(channelCode);
    if (!activePaymentModal.obligationId) {
      setToastMessage("Kanal dipilih. Lanjutkan pembayaran dengan kode tagihan terbaru.");
      return;
    }
    setIsSwitchingPaymentMethod(true);
    try {
      const res = await orderJasaApi.switchPaymentMethod(order.id, {
        obligation_id: activePaymentModal.obligationId,
        payment_method: channelCode,
      });
      const switched = res.data;
      if (switched?.payment_id) {
        setActivePaymentModal((prev) =>
          prev
            ? {
                ...prev,
                paymentId: switched.payment_id,
                method: channelCode,
                vaNumber: switched.payment_instruction?.va_number || prev.vaNumber,
                expiresAt: switched.expires_at || prev.expiresAt,
              }
            : null
        );
        const detailRes = await financeServiceApi.customer.getPayment(switched.payment_id);
        if (detailRes.data) {
          setModalPaymentDetail(detailRes.data);
        }
      }
      await refreshCurrentOrder(order.id);
    } catch (e: any) {
      setToastMessage(e?.message || "Gagal memperbarui kanal pembayaran.");
    } finally {
      setIsSwitchingPaymentMethod(false);
    }
  };

  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState("");

  // Provider order rejection modal state (Section 50 S-Pay Guarantee)
  const [showProviderRejectModal, setShowProviderRejectModal] = useState(false);
  const [providerRejectReason, setProviderRejectReason] = useState("Jadwal teknisi penuh");

  // Worker task rejection modal state
  const [showWorkerRejectModal, setShowWorkerRejectModal] = useState(false);
  const [workerRejectReason, setWorkerRejectReason] = useState("Jadwal bentrok dengan pekerjaan lain");
  const [workerRejectNotes, setWorkerRejectNotes] = useState("");

  // Phase 07 After-Sales & Review state
  const { warranties, cases } = useAfterSales();
  const [isServiceReviewModalOpen, setIsServiceReviewModalOpen] = useState(false);
  const [isServiceClaimModalOpen, setIsServiceClaimModalOpen] = useState(false);
  const [existingServiceReview, setExistingServiceReview] = useState<ReviewSubmission | null>(null);
  const [hasCheckedServiceReview, setHasCheckedServiceReview] = useState(false);

  const shouldPausePolling =
    isTerminalOrder ||
    isDiagnosisReviewOpen ||
    isSparepartSourceOpen ||
    isFollowUpModalOpen ||
    isWorkerDiagnosisOpen ||
    isWorkerConsentOpen ||
    isWorkerFinishOpen ||
    isProviderAssignOpen ||
    isSummaryModalOpen ||
    isActivityModalOpen ||
    isConfirmCompletionOpen ||
    Boolean(activePaymentModal) ||
    showCancelModal ||
    showProviderRejectModal ||
    showWorkerRejectModal ||
    isServiceReviewModalOpen ||
    isServiceClaimModalOpen;

  useEffect(() => {
    shouldPausePollingRef.current = shouldPausePolling;
  }, [shouldPausePolling]);

  const associatedWarranty = React.useMemo(() => {
    if (!warranties || warranties.length === 0) return null;
    return (
      warranties.find(
        (w) => w.orderId === order.id || w.orderNumber === order.orderNumber
      ) || null
    );
  }, [warranties, order.id, order.orderNumber]);

  const activeAfterSalesCase = React.useMemo(() => {
    if (!cases || cases.length === 0) return null;
    return (
      cases.find(
        (c) => c.sourceOrderId === order.id || c.sourceOrderNumber === order.orderNumber
      ) || null
    );
  }, [cases, order.id, order.orderNumber]);

  const isWarrantyReworkJob = Boolean(
    (order as any).isWarrantyJob ||
      (order as any).caseId ||
      order.serviceSnapshot.title.toLowerCase().includes("garansi") ||
      activeAfterSalesCase?.warrantyJob
  );

  useEffect(() => {
    if (role !== "CUSTOMER" || !order.id || order.status !== "COMPLETED") {
      setHasCheckedServiceReview(false);
      return;
    }
    let cancelled = false;
    setHasCheckedServiceReview(false);
    afterSalesApi.customer
      .getMyReview(order.id)
      .then((res) => {
        if (!cancelled && res.success && res.data && res.data.id) {
          setExistingServiceReview(res.data);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setHasCheckedServiceReview(true);
      });
    return () => {
      cancelled = true;
    };
  }, [role, order.id, order.status]);

  const serviceReviewTarget = React.useMemo<OrderReviewModalTarget | null>(() => {
    if (!order?.id) return null;
    return {
      sourceKind: "SERVICE",
      orderId: order.id,
      orderNumber: order.orderNumber,
      orderedAt: order.createdAt,
      completedAt: (order as any).completedAt || order.updatedAt,
      businessOrgId: order.providerId || "prov-surya-teknik",
      businessName: order.providerName || "Penyedia Jasa",
      workerId: order.assignment?.workerId || order.diagnosis?.workerId || null,
      workerName: order.assignment?.workerName || order.diagnosis?.workerName || null,
      items: [
        {
          orderItemId: order.id,
          targetId: (order as any).serviceId || order.serviceSnapshot.id || order.id,
          title: order.serviceSnapshot.title,
          imageUrl: order.serviceSnapshot.thumbnailUrl,
          quantity: 1,
          variantLabel: order.serviceSnapshot.categoryName,
          price:
            (order as any).pricing?.finalTotal ??
            order.paymentSummary?.executionPayment?.amount ??
            (order.serviceSnapshot as any).minPrice,
        },
      ],
      existingSubmission: existingServiceReview,
      skipExistingReviewCheck: order.status !== "COMPLETED" || hasCheckedServiceReview,
    };
  }, [order, existingServiceReview, hasCheckedServiceReview]);

  const badgeInfo = getSubStatusBadgeInfo(order.subStatus);

  const formatRupiah = (val?: number) => {
    if (val === undefined || val === null) return "Rp 0";
    return `Rp ${val.toLocaleString("id-ID")}`;
  };

  const badgeColorClass = {
    primary: "bg-sky-50 text-[#0F4C81] border-sky-200",
    success: "bg-emerald-50 text-emerald-800 border-emerald-200",
    warning: "bg-amber-50 text-amber-800 border-amber-200",
    danger: "bg-rose-50 text-rose-800 border-rose-200",
    info: "bg-blue-50 text-blue-800 border-blue-200",
    neutral: "bg-slate-100 text-slate-700 border-slate-200",
  }[badgeInfo.variant];

  const diagPayment = order.paymentSummary.diagnosisPayment;
  const execPayment = order.paymentSummary.executionPayment;
  const refund = order.paymentSummary.refundSummary;
  const providerFunds = order.paymentSummary.providerFunds;

  const stickyUnpaidPayment = (() => {
    if (role !== "CUSTOMER") return null;
    if (
      diagPayment &&
      diagPayment.status !== "PAID" &&
      order.subStatus === "DIAGNOSIS_PENDING"
    ) {
      return {
        type: "DIAGNOSIS" as const,
        label: "Total Biaya Diagnosis",
        payment: diagPayment,
      };
    }
    if (
      execPayment &&
      execPayment.status !== "PAID" &&
      (order.subStatus === "WORK_FINISHED" ||
        order.subStatus === "EXECUTION_PENDING" ||
        order.subStatus === "PAYMENT_OVERDUE")
    ) {
      return {
        type: "EXECUTION" as const,
        label: "Total Tagihan Pengerjaan",
        payment: execPayment,
      };
    }
    return null;
  })();

  const handleDirectDokuCheckout = async (
    type: "DIAGNOSIS" | "EXECUTION",
    payment: NonNullable<typeof diagPayment>
  ) => {
    if (isOpeningStickyCheckout) return;
    setIsOpeningStickyCheckout(true);
    try {
      let paymentUrl = "";
      let activePaymentId = payment.paymentId;

      if (activePaymentId && !activePaymentId.startsWith("INV-")) {
        const finRes = await financeServiceApi.customer
          .getPayment(activePaymentId)
          .catch(() => null);
        const detail = finRes?.data;
        const instr = detail?.payment_instruction;
        paymentUrl = (
          instr?.payment_url ||
          instr?.checkout_url ||
          instr?.redirect_url ||
          detail?.payment_url ||
          detail?.checkout_url ||
          ""
        ).trim();
      }

      const obligationId = (payment as any).obligationId as string | undefined;
      if (!paymentUrl && obligationId) {
        const switchedRes = await orderJasaApi.switchPaymentMethod(order.id, {
          obligation_id: obligationId,
          payment_method: "DOKU_CHECKOUT",
        });
        const switched = switchedRes?.data as Record<string, unknown> | undefined;
        const switchedInstr = (switched?.payment_instruction || {}) as Record<string, unknown>;
        paymentUrl = String(
          switched?.payment_url ||
            switched?.checkout_url ||
            switchedInstr.payment_url ||
            switchedInstr.checkout_url ||
            switchedInstr.redirect_url ||
            ""
        ).trim();
        if (switched?.payment_id) {
          activePaymentId = String(switched.payment_id);
        }
      }

      if (paymentUrl) {
        await openDokuCheckoutPopup(paymentUrl);
        setToastMessage("Jendela pembayaran DOKU Checkout telah dibuka.");
        return;
      }

      // Fallback modal if URL is unavailable
      setActivePaymentModal({
        type,
        obligationId,
        invoiceNo: payment.invoiceNo,
        paymentId: activePaymentId,
        amount: payment.amount,
        method: "DOKU_CHECKOUT",
        vaNumber: payment.vaNumber,
        expiresAt: payment.expiresAt,
      });
      setSelectedMethod("DOKU_CHECKOUT");
    } catch (e: any) {
      setToastMessage(e?.message || "Gagal membuka halaman DOKU Checkout.");
      setActivePaymentModal({
        type,
        obligationId: (payment as any).obligationId,
        invoiceNo: payment.invoiceNo,
        paymentId: payment.paymentId,
        amount: payment.amount,
        method: "DOKU_CHECKOUT",
        vaNumber: payment.vaNumber,
        expiresAt: payment.expiresAt,
      });
      setSelectedMethod("DOKU_CHECKOUT");
    } finally {
      setIsOpeningStickyCheckout(false);
    }
  };

  return (
    <div className={`w-full max-w-7xl mx-auto space-y-6 font-body text-slate-800 ${stickyUnpaidPayment ? "pb-28" : "pb-16"}`}>
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed top-20 right-6 z-50 p-4 rounded-2xl bg-slate-900 text-white shadow-xl flex items-center gap-3 animate-fade-in text-xs font-semibold">
          <CheckCircle size={18} className="text-emerald-400" />
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="ml-2 text-neutral-muted hover:text-white"
          >
            ×
          </button>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 1. TOP BREADCRUMB & ORDER HEADER                                          */}
      {/* ========================================================================= */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200/80">
        <Link
          href={backHref}
          className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 hover:text-primary transition group"
        >
          <ArrowLeft size={16} weight="bold" className="group-hover:-translate-x-1 transition-transform" />
          <span>Kembali ke Daftar Pesanan</span>
        </Link>

        <div className="flex items-center gap-2 flex-wrap">
          {isWarrantyReworkJob && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-light text-primary border border-primary/40 text-[11px] font-semibold">
              <ShieldCheck size={14} weight="fill" />
              Pekerjaan ulang garansi
            </span>
          )}
          <span className="font-mono text-xs font-bold text-slate-900 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200">
            #{order.orderNumber}
          </span>
          <span className={`text-[11px] font-bold px-3 py-1 rounded-full border shadow-3xs flex items-center gap-1.5 ${badgeColorClass}`}>
            <span className="w-1.5 h-1.5 rounded-full bg-current" />
            <span>{badgeInfo.label}</span>
          </span>

          {/* Contextual In-App Chat Action Buttons for Customer, Provider, and Worker */}
          {(() => {
            const snapshot = order.serviceSnapshot as any;
            const price = order.diagnosis?.costBreakdown?.grandTotal ?? snapshot?.finalPrice ?? snapshot?.diagnosisFee ?? snapshot?.price ?? 150000;
            const thumb = snapshot?.thumbnailUrl || snapshot?.imageUrl || "https://images.unsplash.com/photo-1621905251189-08b45d6a269e?w=400&auto=format&fit=crop&q=80";
            const customerId = order.customerId?.trim() || "";
            const customerName = order.customerName || order.addressSnapshot?.recipientName || "Pelanggan";
            const workerId = order.assignment?.workerId?.trim() || "";
            const isWorkerAssigned = Boolean(order.assignment && (order.assignment.status === "ACCEPTED" || workerId));
            const providerId = (order.providerOwnerUserId || order.providerId || "").trim();
            const providerName = order.providerName || "Penyedia Jasa";

            if (role === "CUSTOMER") {
              return (
                <div className="flex items-center gap-1.5">
                  {isWorkerAssigned && workerId && (
                    <Link
                      href={`/chat?partner_id=${encodeURIComponent(workerId)}&partner_type=worker&partner_name=${encodeURIComponent(order.assignment!.workerName || "Teknisi")}&provider_name=${encodeURIComponent(providerName)}&ctx_type=order_jasa&ctx_id=${encodeURIComponent(order.id)}&ctx_title=${encodeURIComponent(order.serviceSnapshot?.title || "Pesanan Jasa")}&ctx_status=${encodeURIComponent(order.status)}&ctx_price=${encodeURIComponent(price)}&ctx_thumb=${encodeURIComponent(thumb)}&ctx_summary=${encodeURIComponent(`Teknisi: ${order.assignment!.workerName || "Teknisi"} • Jadwal: ${order.schedule?.date || "-"} (${order.schedule?.timeSlot || "-"})`)}&ctx_url=${encodeURIComponent(`/orders/${order.id}`)}`}
                      className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold hover:bg-amber-100 transition flex items-center gap-1 shadow-servio-sm"
                      title="Chat Teknisi Langsung"
                    >
                      <ChatCircleDots size={14} weight="bold" className="text-amber-700" />
                      <span>Chat Teknisi</span>
                    </Link>
                  )}
                  {providerId && (
                    <Link
                      href={`/chat?partner_id=${encodeURIComponent(providerId)}&partner_type=provider&partner_name=${encodeURIComponent(providerName)}&ctx_type=order_jasa&ctx_id=${encodeURIComponent(order.id)}&ctx_title=${encodeURIComponent(order.serviceSnapshot?.title || "Pesanan Jasa")}&ctx_status=${encodeURIComponent(order.status)}&ctx_price=${encodeURIComponent(price)}&ctx_thumb=${encodeURIComponent(thumb)}&ctx_summary=${encodeURIComponent(`Penyedia: ${providerName} • Biaya: Rp ${Number(price).toLocaleString("id-ID")}`)}&ctx_url=${encodeURIComponent(`/orders/${order.id}`)}`}
                      className="px-2.5 py-1 rounded-lg bg-sky-light border border-sky text-neutral-dark text-xs font-bold hover:bg-sky-light transition flex items-center gap-1 shadow-servio-sm"
                      title="Chat Provider Jasa"
                    >
                      <ChatCircleDots size={14} weight="bold" className="text-primary" />
                      <span>Chat Provider</span>
                    </Link>
                  )}
                </div>
              );
            }

            if (role === "PROVIDER") {
              return (
                <div className="flex items-center gap-1.5">
                  {customerId && (
                    <Link
                      href={`/provider/chat?partner_id=${encodeURIComponent(customerId)}&partner_type=customer&partner_name=${encodeURIComponent(customerName)}&ctx_type=order_jasa&ctx_id=${encodeURIComponent(order.id)}&ctx_title=${encodeURIComponent(order.serviceSnapshot?.title || "Pesanan Jasa")}&ctx_status=${encodeURIComponent(order.status)}&ctx_price=${encodeURIComponent(price)}&ctx_thumb=${encodeURIComponent(thumb)}&ctx_summary=${encodeURIComponent(`Pelanggan: ${customerName} • Biaya: Rp ${Number(price).toLocaleString("id-ID")}`)}&ctx_url=${encodeURIComponent(`/provider/orders/${order.id}`)}`}
                      className="px-2.5 py-1 rounded-lg bg-sky-50 border border-sky-200 text-[#0F4C81] text-xs font-bold hover:bg-sky-100 transition flex items-center gap-1 shadow-servio-sm"
                      title="Chat Pelanggan"
                    >
                      <ChatCircleDots size={14} weight="bold" className="text-[#0F4C81]" />
                      <span>Chat Pelanggan</span>
                    </Link>
                  )}
                  {isWorkerAssigned && workerId && (
                    <Link
                      href={`/provider/chat?partner_id=${encodeURIComponent(workerId)}&partner_type=worker&partner_name=${encodeURIComponent(order.assignment!.workerName || "Teknisi")}&provider_name=${encodeURIComponent(providerName)}&ctx_type=order_jasa&ctx_id=${encodeURIComponent(order.id)}&ctx_title=${encodeURIComponent(order.serviceSnapshot?.title || "Pesanan Jasa")}&ctx_status=${encodeURIComponent(order.status)}&ctx_price=${encodeURIComponent(price)}&ctx_thumb=${encodeURIComponent(thumb)}&ctx_summary=${encodeURIComponent(`Teknisi: ${order.assignment!.workerName || "Teknisi"} • Jadwal: ${order.schedule?.date || "-"} (${order.schedule?.timeSlot || "-"})`)}&ctx_url=${encodeURIComponent(`/provider/orders/${order.id}`)}`}
                      className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold hover:bg-amber-100 transition flex items-center gap-1 shadow-servio-sm"
                      title="Chat Teknisi Langsung"
                    >
                      <ChatCircleDots size={14} weight="bold" className="text-amber-700" />
                      <span>Chat Teknisi</span>
                    </Link>
                  )}
                </div>
              );
            }

            if (role === "WORKER") {
              return (
                <div className="flex items-center gap-1.5">
                  {customerId && (
                    <Link
                      href={`/worker/chat?partner_id=${encodeURIComponent(customerId)}&partner_type=customer&partner_name=${encodeURIComponent(customerName)}&ctx_type=order_jasa&ctx_id=${encodeURIComponent(order.id)}&ctx_title=${encodeURIComponent(order.serviceSnapshot?.title || "Pesanan Jasa")}&ctx_status=${encodeURIComponent(order.status)}&ctx_price=${encodeURIComponent(price)}&ctx_thumb=${encodeURIComponent(thumb)}&ctx_summary=${encodeURIComponent(`Pelanggan: ${customerName} • Jadwal: ${order.schedule?.date || "-"} (${order.schedule?.timeSlot || "-"})`)}&ctx_url=${encodeURIComponent(`/worker/jobs/${order.id}`)}`}
                      className="px-2.5 py-1 rounded-lg bg-sky-50 border border-sky-200 text-[#0F4C81] text-xs font-bold hover:bg-sky-100 transition flex items-center gap-1 shadow-servio-sm"
                      title="Chat Pelanggan"
                    >
                      <ChatCircleDots size={14} weight="bold" className="text-[#0F4C81]" />
                      <span>Chat Pelanggan</span>
                    </Link>
                  )}
                  {providerId && (
                    <Link
                      href={`/worker/chat?partner_id=${encodeURIComponent(providerId)}&partner_type=provider&partner_name=${encodeURIComponent(providerName)}&ctx_type=order_jasa&ctx_id=${encodeURIComponent(order.id)}&ctx_title=${encodeURIComponent(order.serviceSnapshot?.title || "Pesanan Jasa")}&ctx_status=${encodeURIComponent(order.status)}&ctx_price=${encodeURIComponent(price)}&ctx_thumb=${encodeURIComponent(thumb)}&ctx_summary=${encodeURIComponent(`Provider: ${providerName} • Order #${order.id}`)}&ctx_url=${encodeURIComponent(`/worker/jobs/${order.id}`)}`}
                      className="px-2.5 py-1 rounded-lg bg-sky-light border border-sky text-neutral-dark text-xs font-bold hover:bg-sky-light transition flex items-center gap-1 shadow-servio-sm"
                      title="Chat Provider Jasa"
                    >
                      <ChatCircleDots size={14} weight="bold" className="text-primary" />
                      <span>Chat Provider</span>
                    </Link>
                  )}
                </div>
              );
            }

            return null;
          })()}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. NEXT ACTION PANEL (FULL-WIDTH COMPACT, ABOVE 5-PHASE STEPPER - V2 P03) */}
      {/* ========================================================================= */}
      <CurrentOrderStatusPanel
        order={order}
        role={role}
        onOpenSummaryModal={() => setIsSummaryModalOpen(true)}
        onOpenActivityHistoryModal={() => setIsActivityModalOpen(true)}
        onAcceptOrder={
          role === "PROVIDER"
            ? async () => {
                setIsActionLoading(true);
                try {
                  await acceptOrder(order.id);
                  await refreshCurrentOrder(order.id);
                  setToastMessage("Pesanan berhasil diterima! Silakan pilih dan tugaskan teknisi.");
                } catch (err: any) {
                  setToastMessage(err?.message || "Gagal menerima pesanan.");
                } finally {
                  setIsActionLoading(false);
                }
              }
            : role === "WORKER"
            ? async () => {
                setIsActionLoading(true);
                try {
                  await acceptAssignment(order.id);
                  await refreshCurrentOrder(order.id);
                  setToastMessage("Penugasan diterima! Siap berangkat sesuai jadwal.");
                } catch (err: any) {
                  setToastMessage(err?.message || "Gagal menerima tugas.");
                } finally {
                  setIsActionLoading(false);
                }
              }
            : undefined
        }
        onRejectOrder={
          role === "PROVIDER"
            ? () => {
                setProviderRejectReason("Jadwal teknisi penuh");
                setShowProviderRejectModal(true);
              }
            : role === "WORKER"
            ? () => {
                setWorkerRejectReason("Jadwal bentrok dengan pekerjaan lain");
                setWorkerRejectNotes("");
                setShowWorkerRejectModal(true);
              }
            : undefined
        }
        onAssignWorker={() => setIsProviderAssignOpen(true)}
        onPayDiagnosis={() => {
          if (diagPayment) {
            void handleDirectDokuCheckout("DIAGNOSIS", diagPayment);
          }
        }}
        onPayExecution={() => {
          if (execPayment) {
            void handleDirectDokuCheckout("EXECUTION", execPayment);
          }
        }}
        onReviewDiagnosis={() => setIsDiagnosisReviewOpen(true)}
        onConfirmCompleted={() => setIsConfirmCompletionOpen(true)}
        onRetryPayment={async () => {
          setIsRetryingPayment(true);
          try {
            await retryPayment(order.id);
            await refreshCurrentOrder(order.id);
            setToastMessage("Tagihan pengganti berhasil diterbitkan! Nomor invoice baru siap dibayar.");
          } catch (e: any) {
            setToastMessage(e?.message || "Gagal membuat tagihan pengganti.");
          } finally {
            setIsRetryingPayment(false);
          }
        }}
        onStartTrip={async () => {
          setIsActionLoading(true);
          try {
            await startTrip(order.id);
            await refreshCurrentOrder(order.id);
            setToastMessage("Status diubah: Teknisi dalam perjalanan.");
          } catch (err: any) {
            setToastMessage(err?.message || "Gagal memperbarui status.");
          } finally {
            setIsActionLoading(false);
          }
        }}
        onArrive={async () => {
          setIsActionLoading(true);
          try {
            await arriveAtLocation(order.id);
            await refreshCurrentOrder(order.id);
            setToastMessage("Status diubah: Telah tiba di lokasi.");
          } catch (err: any) {
            setToastMessage(err?.message || "Gagal memperbarui status.");
          } finally {
            setIsActionLoading(false);
          }
        }}
        onStartDiagnosis={() => setIsWorkerDiagnosisOpen(true)}
        onOpenDiagnosisForm={() => setIsWorkerDiagnosisOpen(true)}
        onInPersonConsent={() => setIsWorkerConsentOpen(true)}
        onStartExecution={async () => {
          setIsActionLoading(true);
          try {
            await startExecution(order.id);
            await refreshCurrentOrder(order.id);
            setToastMessage("Pengerjaan dimulai. Status: Sedang dikerjakan.");
          } catch (err: any) {
            setToastMessage(err?.message || "Gagal memulai pengerjaan.");
          } finally {
            setIsActionLoading(false);
          }
        }}
        onOpenFinishForm={() => setIsWorkerFinishOpen(true)}
        onCloseVisit={async () => {
          setIsActionLoading(true);
          try {
            await endVisit(order.id);
            await refreshCurrentOrder(order.id);
            setToastMessage("Kunjungan berhasil ditutup.");
          } catch (err: any) {
            setToastMessage(err?.message || "Gagal mengakhiri kunjungan.");
          } finally {
            setIsActionLoading(false);
          }
        }}
        isActionLoading={isActionLoading || isRetryingPayment}
      />

      {/* ========================================================================= */}
      {/* 3. 5-PHASE VISUAL OVERVIEW + EXPANDABLE 14-STAGE TIMELINE                 */}
      {/* ========================================================================= */}
      <ServiceOrderStageBanner order={order} role={role} />

      {/* ========================================================================= */}
      {/* 4. TWO-COLUMN RESPONSIVE LAYOUT                                           */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* ======================================================================= */}
        {/* KOLOM KIRI (lg:col-span-7 xl:col-span-7): DETAIL & RIWAYAT              */}
        {/* ======================================================================= */}
        <div className="lg:col-span-7 xl:col-span-7 space-y-6">

          {/* Card Khusus: Pemberitahuan Keterlambatan Perjalanan Teknisi (VISIT_DELAYED) */}
          {order.visit?.delayMinutes && order.visit.delayMinutes > 0 && !isTerminalOrder && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 space-y-1.5 shadow-servio-sm">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <WarningCircle size={18} weight="fill" className="text-amber-700 shrink-0" />
                  <span className="font-bold text-xs sm:text-sm">
                    Pemberitahuan Keterlambatan Teknisi (+{order.visit.delayMinutes} Menit)
                  </span>
                </div>
                {order.visit.delayedAt && (
                  <span className="text-[11px] font-medium text-amber-800">
                    {new Date(order.visit.delayedAt).toLocaleTimeString("id-ID", {
                      hour: "2-digit",
                      minute: "2-digit",
                      timeZone: "Asia/Jakarta",
                    })}{" "}
                    WIB
                  </span>
                )}
              </div>
              {order.visit.delayReason && (
                <p className="text-xs text-amber-900">
                  <strong>Alasan:</strong> {order.visit.delayReason}
                </p>
              )}
              {order.visit.etaMinutes !== null && order.visit.etaMinutes !== undefined && (
                <p className="text-[11px] text-amber-800">
                  Estimasi tiba terbaru: <strong>± {order.visit.etaMinutes} menit</strong>
                </p>
              )}
            </div>
          )}

          {/* Card Khusus: Laporan Kendala Lapangan / Pembayaran (PAYMENT_ISSUE_REPORTED) */}
          {(order.execution?.visitStatus === "PAYMENT_ISSUE_REPORTED" ||
            order.execution?.paymentIssueReason) && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-300 text-rose-950 space-y-1.5 shadow-servio-sm">
              <div className="flex items-center gap-2">
                <WarningCircle size={18} weight="fill" className="text-rose-700 shrink-0" />
                <span className="font-bold text-xs sm:text-sm">
                  Laporan Kendala Lapangan / Pembayaran
                </span>
              </div>
              <p className="text-xs text-rose-900">
                {order.execution?.paymentIssueReason ||
                  "Teknisi melaporkan kendala saat penutupan kunjungan atau pelunasan pembayaran."}
              </p>
            </div>
          )}

          {/* Card Khusus: Pesanan Ditolak / Dibatalkan (Section 50 Jaminan S-Pay 100% Refund) */}
          {(order.status === "CANCELLED" || order.providerDecisionStatus === "REJECTED") && (
            <div className="bg-rose-50/70 rounded-xl border border-rose-200 p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-rose-200/80">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0 border border-rose-200">
                    <XCircle size={22} weight="bold" />
                  </div>
                  <div>
                    <h3 className="font-heading font-bold text-sm sm:text-base text-rose-950">
                      {order.providerDecisionStatus === "REJECTED" || order.subStatus === "CANCELLED_PROVIDER_REJECTED"
                        ? "Pesanan Ditolak oleh Mitra Toko"
                        : "Pesanan Telah Dibatalkan"}
                    </h3>
                    <p className="text-[11px] text-rose-800">
                      {order.cancellation?.cancelledAt
                        ? `Dibatalkan pada: ${new Date(order.cancellation.cancelledAt).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })} WIB`
                        : "Pesanan telah resmi dihentikan oleh sistem"}
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-extrabold uppercase px-2.5 py-1 rounded-full bg-rose-200 text-rose-900 border border-rose-300">
                  Status: Batal
                </span>
              </div>

              {/* Alasan Penolakan / Pembatalan Resmi dari Database */}
              <div className="p-3.5 rounded-2xl bg-white/90 border border-rose-200/90 space-y-1.5 text-xs shadow-servio-sm">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-rose-800 uppercase tracking-wider block">
                    Alasan {order.providerDecisionStatus === "REJECTED" ? "Penolakan Mitra" : "Pembatalan"}:
                  </span>
                  <span className="text-[11px] font-medium text-slate-500">
                    Pihak: {order.cancellation?.cancelledByName || (order.providerDecisionStatus === "REJECTED" ? order.providerName : "Pelanggan")}
                  </span>
                </div>
                <p className="text-slate-900 font-semibold italic text-xs sm:text-sm bg-rose-50/50 p-2.5 rounded-xl border border-rose-100">
                  &ldquo;{order.cancellation?.reasonDetail || order.providerRejectionReason || "Pesanan tidak dapat dipenuhi oleh penyedia jasa."}&rdquo;
                </p>
              </div>

              {/* Status Pengembalian Dana (hanya tampil jika benar-benar berhak refund & sudah dibayar) */}
              {order.paymentSummary?.refundSummary && order.paymentSummary.refundSummary.amount > 0 ? (
                <div className="p-3.5 rounded-2xl bg-emerald-50/90 border border-emerald-200 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-emerald-950 flex items-center gap-1.5">
                      <ShieldCheck size={16} weight="fill" className="text-emerald-600" />
                      <span>Pengembalian Dana S-Pay</span>
                    </span>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-300">
                      {order.paymentSummary.refundSummary.status === "SUCCEEDED" ? "Refund Diproses" : "Menunggu Refund"}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-slate-700">
                    <span>Nominal Biaya Survei/Diagnosis:</span>
                    <span className="font-mono font-bold text-emerald-800 text-sm">
                      {formatRupiah(order.paymentSummary.refundSummary.amount)}
                    </span>
                  </div>
                  <p className="text-[11px] text-emerald-800 leading-snug">
                    {order.paymentSummary.refundSummary.reason}
                  </p>
                  <div className="pt-1">
                    <Link
                      href={role === "CUSTOMER" ? "/customer/spay" : "/provider/spay"}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 hover:text-emerald-950 underline"
                    >
                      <span>Cek Saldo Dompet S-Pay</span>
                      <ArrowRight size={12} weight="bold" />
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1 text-xs">
                  <span className="font-bold text-slate-800 block">Status Pengembalian Dana</span>
                  <p className="text-[11px] text-slate-600 leading-snug">
                    {(() => {
                      const rc = String(order.cancellation?.reasonCode || "");
                      if (
                        rc === "CUSTOMER_REJECTED_DIAGNOSIS" ||
                        rc === "PRICE_REJECTED" ||
                        rc === "CUSTOMER_REMOTE_NO_RESPONSE" ||
                        rc === "REMOTE_TIMEOUT_30M"
                      ) {
                        return "Tidak ada pengembalian dana karena kunjungan/diagnosis telah dilakukan oleh teknisi.";
                      }
                      if (
                        rc === "DIAGNOSIS_PAYMENT_EXPIRED" ||
                        rc === "DIAGNOSIS_UNPAID_EXPIRED"
                      ) {
                        return "Tidak ada pengembalian dana karena tagihan biaya diagnosis belum pernah dibayar.";
                      }
                      return "Tidak ada pengembalian dana yang tercatat untuk pembatalan pesanan ini.";
                    })()}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Customer pre-OTW Cancel Shortcut */}
          {role === "CUSTOMER" &&
            (order.subStatus === "DIAGNOSIS_PENDING" ||
              order.subStatus === "UNASSIGNED" ||
              order.subStatus === "ASSIGNED_PENDING" ||
              order.subStatus === "WORKER_ACCEPTED") && (
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setShowCancelModal(true)}
                  className="px-4 py-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 font-bold text-xs transition cursor-pointer"
                >
                  Batalkan Pesanan
                </button>
              </div>
            )}

          {/* Customer After-Sales & Review Shortcuts for COMPLETED orders */}
          {role === "CUSTOMER" && order.status === "COMPLETED" && (() => {
            const warrantyDays = order.serviceSnapshot?.warrantyDurationDays ?? 0;
            const hasWarranty = warrantyDays > 0 || Boolean(associatedWarranty);
            return (
              <div className="p-4 rounded-xl bg-emerald-50/75 border border-emerald-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-bold text-emerald-900 text-xs">
                    <ShieldCheck size={16} weight="fill" className="text-emerald-600" />
                    <span>
                      {warrantyDays > 0
                        ? `Layanan Selesai — Garansi Resmi ${warrantyDays} Hari Aktif`
                        : "Layanan Selesai Tuntas — Ulasan & Purnajual"}
                    </span>
                  </div>
                  <span
                    className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                      hasWarranty
                        ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                        : "bg-slate-100 text-slate-600 border-slate-200"
                    }`}
                  >
                    {warrantyDays > 0 ? `Terproteksi ${warrantyDays} Hari` : "Tanpa Garansi Tambahan"}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setIsServiceReviewModalOpen(true)}
                    className="w-full py-2 px-3 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 font-bold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Star size={14} weight="fill" className="text-amber-500" />
                    <span>{existingServiceReview ? "Lihat Penilaian Anda" : "Beri Rating & Ulasan"}</span>
                  </button>
                  {associatedWarranty ? (
                    <button
                      type="button"
                      onClick={() => setIsServiceClaimModalOpen(true)}
                      className="w-full py-2 px-3 rounded-xl bg-sky-light hover:bg-sky-light text-primary border border-sky font-bold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <ShieldCheck size={14} weight="bold" />
                      <span>Ajukan Klaim Garansi</span>
                    </button>
                  ) : hasWarranty ? (
                    <Link
                      href="/warranties"
                      className="w-full py-2 px-3 rounded-xl bg-sky-light hover:bg-sky-light text-primary border border-sky font-bold text-xs transition flex items-center justify-center gap-1.5"
                    >
                      <ShieldCheck size={14} weight="bold" />
                      <span>Pusat Garansi Servio</span>
                    </Link>
                  ) : (
                    <div className="w-full py-2 px-3 rounded-xl bg-white/80 text-slate-600 border border-slate-200 font-semibold text-xs flex items-center justify-center gap-1.5">
                      <CheckCircle size={14} weight="fill" className="text-emerald-600 shrink-0" />
                      <span>Layanan Non-Garansi (Tuntas)</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* Worker on-site issue reporting */}
          {role === "WORKER" &&
            (order.subStatus === "WORK_FINISHED" ||
              order.subStatus === "EXECUTION_PENDING" ||
              order.subStatus === "PAYMENT_OVERDUE") &&
            order.paymentSummary?.executionPayment?.status !== "PAID" && (
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center justify-between gap-3">
                <span className="text-[11px] leading-snug">
                  Pelanggan dapat membayar via QRIS/VA. Jika perlu meninggalkan lokasi sebelum pembayaran, laporkan kendala:
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    const reason = prompt("Masukkan alasan kendala pembayaran di lokasi:");
                    if (reason) {
                      try {
                        await reportPaymentIssue(order.id, reason);
                        await endVisit(order.id);
                        await refreshCurrentOrder(order.id);
                        setToastMessage("Kendala pembayaran dilaporkan dan kunjungan ditutup.");
                      } catch (e: any) {
                        setToastMessage(e?.message || "Gagal melaporkan kendala.");
                      }
                    }
                  }}
                  className="px-3 py-1.5 rounded-xl border border-amber-300 hover:bg-amber-100 text-amber-800 font-bold text-xs transition shrink-0 cursor-pointer"
                >
                  Laporkan Kendala
                </button>
              </div>
            )}

          {/* Finance Ops Gateway Simulation */}
          {role === "FINANCE" && (
            <div className="space-y-2 p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs">
              <span className="font-bold text-amber-900 block">Gateway Pembayaran (Finance Service 06)</span>
              {diagPayment?.status === "PENDING" && (
                <button
                  type="button"
                  disabled={isActionLoading}
                  onClick={async () => {
                    setIsActionLoading(true);
                    try {
                      await simulateFinancePayment(diagPayment.invoiceNo, "PAID");
                      await refreshCurrentOrder(order.id);
                      setToastMessage("Konfirmasi: Tagihan diagnosis berhasil diselesaikan di Finance 06.");
                    } catch (err: any) {
                      setToastMessage(err?.message || "Gagal memproses simulasi pembayaran.");
                    } finally {
                      setIsActionLoading(false);
                    }
                  }}
                  className="w-full py-2 px-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs transition cursor-pointer disabled:opacity-50"
                >
                  Konfirmasi Pembayaran Diagnosis (Finance 06)
                </button>
              )}
              {execPayment?.status === "PENDING" && (
                <button
                  type="button"
                  disabled={isActionLoading}
                  onClick={async () => {
                    setIsActionLoading(true);
                    try {
                      await simulateFinancePayment(execPayment.invoiceNo, "PAID");
                      await refreshCurrentOrder(order.id);
                      setToastMessage("Konfirmasi: Tagihan pengerjaan berhasil diselesaikan di Finance 06.");
                    } catch (err: any) {
                      setToastMessage(err?.message || "Gagal memproses simulasi pembayaran.");
                    } finally {
                      setIsActionLoading(false);
                    }
                  }}
                  className="w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition cursor-pointer disabled:opacity-50"
                >
                  Konfirmasi Pembayaran Pengerjaan (Finance 06)
                </button>
              )}
              {providerFunds?.status === "HELD" && (
                <button
                  type="button"
                  disabled={isActionLoading}
                  onClick={async () => {
                    setIsActionLoading(true);
                    try {
                      await simulateReleaseFunds120h(order.id);
                      await refreshCurrentOrder(order.id);
                      setToastMessage("Pelepasan Dana: Masa hold 120 jam diselesaikan, dana kini AVAILABLE di S-Pay.");
                    } catch (err: any) {
                      setToastMessage(err?.message || "Gagal melepaskan dana.");
                    } finally {
                      setIsActionLoading(false);
                    }
                  }}
                  className="w-full py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs transition cursor-pointer disabled:opacity-50"
                >
                  Rilis Dana Penahanan (120 Jam SLA)
                </button>
              )}
            </div>
          )}

          {/* Card 2: Profil Teknisi Bertugas (Hanya setelah ACCEPTED) */}
          {order.assignment && order.assignment.status === "ACCEPTED" && (
            <div className="bg-white rounded-xl border border-slate-200/90 shadow-servio-sm p-5 sm:p-6 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="font-bold text-xs uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
                  <User size={15} className="text-primary" weight="bold" />
                  <span>Teknisi Bertugas Resmi</span>
                </h3>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200">
                  Terkonfirmasi
                </span>
              </div>

              <div className="flex items-center gap-3.5">
                <DetailWorkerAvatar
                  workerId={order.assignment.workerId}
                  name={order.assignment.workerName}
                  fallbackPhoto={order.assignment.workerPhoto}
                />

                <div className="space-y-0.5 min-w-0 flex-1">
                  <h4 className="font-bold text-sm text-slate-900">{order.assignment.workerName}</h4>
                  <p className="text-xs text-slate-500 font-mono">{order.assignment.workerPhone}</p>
                  <div className="flex items-center gap-2 text-[11px] text-slate-500 pt-0.5">
                    <span className="text-emerald-700 font-semibold">Mitra Terverifikasi Servio</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Card 3: Hasil Pemeriksaan & Rincian Biaya (Bila sudah diagnosis) */}
          {order.diagnosis && (
            <div className="bg-white rounded-xl border border-slate-200/90 shadow-servio-sm p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                    <Wrench size={16} className="text-primary" weight="bold" />
                    <span>Hasil Pemeriksaan &amp; Rincian Biaya Lapangan</span>
                  </h3>
                  <span className="text-[11px] text-slate-500">
                    Oleh {order.diagnosis.workerName} • Versi #{order.diagnosis.version}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setIsDiagnosisReviewOpen(true)}
                  className="px-3.5 py-1.5 rounded-xl bg-sky-50 text-primary border border-sky-200 hover:bg-sky-100 font-bold text-xs transition cursor-pointer"
                >
                  Buka Rincian Penuh
                </button>
              </div>

              {/* Temuan */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-2 text-xs">
                <div>
                  <span className="text-[11px] font-bold text-neutral-muted uppercase block">Temuan Kerusakan:</span>
                  <p className="text-slate-800 font-medium">{order.diagnosis.findings}</p>
                </div>
                {order.diagnosis.rootCause && (
                  <div className="pt-1.5 border-t border-slate-200/50">
                    <span className="text-[11px] font-bold text-neutral-muted uppercase block">Penyebab Utama:</span>
                    <p className="text-slate-700">{order.diagnosis.rootCause}</p>
                  </div>
                )}
                {order.diagnosis.recommendedActions && (
                  <div className="pt-1.5 border-t border-slate-200/50">
                    <span className="text-[11px] font-bold text-neutral-muted uppercase block">Rekomendasi Tindakan:</span>
                    <p className="text-slate-700">{order.diagnosis.recommendedActions}</p>
                  </div>
                )}
                {order.diagnosis.damagePhotos && order.diagnosis.damagePhotos.length > 0 && (
                  <div className="pt-2 border-t border-slate-200/50">
                    <span className="text-[11px] font-bold text-neutral-muted uppercase block mb-1.5">
                      Foto Bukti Pemeriksaan ({order.diagnosis.damagePhotos.length}):
                    </span>
                    <div className="flex items-center gap-2 overflow-x-auto pb-1">
                      {order.diagnosis.damagePhotos.map((photo, i) =>
                        isRenderableMediaUrl(photo) ? (
                          <a key={i} href={photo} target="_blank" rel="noreferrer" className="shrink-0 group">
                            <img
                              src={photo}
                              alt={`Bukti ${i + 1}`}
                              className="w-16 h-16 rounded-xl object-cover border border-slate-200 group-hover:opacity-80 transition shadow-servio-sm"
                            />
                          </a>
                        ) : (
                          <span
                            key={i}
                            className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-[11px] font-mono text-slate-700 shrink-0"
                          >
                            {photo}
                          </span>
                        )
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Daftar Pekerjaan Ringkas */}
              <div className="space-y-1.5 text-xs">
                <span className="text-[11px] font-bold text-neutral-muted uppercase block">Pekerjaan &amp; Suku Cadang:</span>
                <div className="divide-y divide-slate-100">
                  {order.diagnosis.costBreakdown.workItems.map((item, i) => (
                    <div key={i} className="py-1.5 flex justify-between items-center">
                      <span className="text-slate-800">{item.title}</span>
                      <span className="font-bold font-mono text-slate-900">{formatRupiah(item.subtotal)}</span>
                    </div>
                  ))}
                  {order.diagnosis.costBreakdown.spareparts.map((sp, i) => (
                    <div key={i} className="py-1.5 flex justify-between items-center text-slate-600">
                      <span>{sp.name} ({sp.qty}x)</span>
                      <span className="font-bold font-mono text-slate-900">{formatRupiah(sp.subtotal)}</span>
                    </div>
                  ))}
                </div>

                <div className="pt-2 border-t border-slate-200 flex justify-between items-center font-bold">
                  <span>Total Biaya Pengerjaan:</span>
                  <span className="text-primary font-mono text-sm">
                    {formatRupiah(order.diagnosis.costBreakdown.grandTotal)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Card 4: Bukti Hasil Pengerjaan Selesai (Bila sudah FINISHED) */}
          {order.execution && order.execution.finishedAt && (
            <div className="bg-white rounded-xl border border-slate-200/90 shadow-servio-sm p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="font-bold text-xs uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
                  <CheckCircle size={15} className="text-emerald-600" weight="bold" />
                  <span>Bukti Hasil Pekerjaan &amp; Pengujian</span>
                </h3>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200">
                  Selesai Dikerjakan
                </span>
              </div>

              {/* Foto Hasil Pengerjaan (Before hanya tampil jika ada data lama) */}
              <div className={`grid grid-cols-1 ${order.execution.beforePhotos.length > 0 ? "sm:grid-cols-2" : ""} gap-3 text-xs`}>
                {order.execution.beforePhotos.length > 0 && (
                  <div>
                    <span className="text-[11px] font-bold text-neutral-muted block mb-1">Foto Sebelum:</span>
                    <div className="flex flex-wrap items-center gap-2">
                      {order.execution.beforePhotos.map((p, i) =>
                        isRenderableMediaUrl(p) ? (
                          <a key={i} href={p} target="_blank" rel="noopener noreferrer" title="Buka Foto Sebelum Pengerjaan">
                            <img src={p} alt="Before" className="w-20 h-20 rounded-xl object-cover border border-slate-200 hover:opacity-85 transition cursor-pointer shadow-servio-sm" />
                          </a>
                        ) : (
                          <span key={i} className="px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-mono text-slate-700">
                            {p}
                          </span>
                        )
                      )}
                    </div>
                  </div>
                )}
                <div>
                  <span className="text-[11px] font-bold text-neutral-muted block mb-1">Foto Sesudah Pengerjaan:</span>
                  <div className="flex flex-wrap items-center gap-2">
                    {order.execution.afterPhotos.map((p, i) =>
                      isRenderableMediaUrl(p) ? (
                        <a key={i} href={p} target="_blank" rel="noopener noreferrer" title="Buka Foto Sesudah Pengerjaan">
                          <img src={p} alt="After" className="w-20 h-20 rounded-xl object-cover border border-slate-200 hover:opacity-85 transition cursor-pointer shadow-servio-sm" />
                        </a>
                      ) : (
                        <span key={i} className="px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-mono text-slate-700">
                          {p}
                        </span>
                      )
                    )}
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-2 text-xs">
                <span className="text-[11px] font-bold text-neutral-muted uppercase block">Ringkasan Pengerjaan:</span>
                <p className="text-slate-800">{order.execution.workSummary}</p>
                {order.execution.testResults && (
                  <div className="pt-1 text-[11px] text-emerald-800">
                    <strong>Hasil Tes:</strong> {order.execution.testResults}
                  </div>
                )}
                {order.execution.notes && (
                  <div className="pt-1.5 border-t border-slate-200/60">
                    <span className="text-[11px] font-bold text-neutral-muted uppercase block">Catatan Tambahan Teknisi:</span>
                    <p className="text-slate-700 mt-0.5">{order.execution.notes}</p>
                  </div>
                )}
                {order.execution.usedSpareparts && order.execution.usedSpareparts.length > 0 && (
                  <div className="pt-1.5 border-t border-slate-200/60">
                    <span className="text-[11px] font-bold text-neutral-muted uppercase block mb-1">Suku Cadang Terpakai:</span>
                    <div className="flex flex-wrap gap-1.5">
                      {order.execution.usedSpareparts.map((part, i) => (
                        <span
                          key={i}
                          className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[11px] font-semibold text-slate-700"
                        >
                          {part}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Card 5: Follow Up Order Info jika ada */}
          {order.followUpDraft && (
            order.followUpDraft.status === "ACTIVATED" && order.followUpDraft.activatedOrderId ? (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-bold text-emerald-900 text-xs">
                    Order Lanjutan Bebas Biaya Survei (Rp 0) Telah Diaktifkan
                  </span>
                  <Link
                    href={`/${role === "PROVIDER" ? "provider/orders" : role === "WORKER" ? "worker/jobs" : "orders"}/${order.followUpDraft.activatedOrderId}`}
                    className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition shadow-xs"
                  >
                    Buka Order Lanjutan
                  </Link>
                </div>
                <p className="text-[11px] text-emerald-800 leading-snug">
                  Pelanggan telah memilih jadwal kunjungan lanjutan tanpa biaya diagnosis ulang.
                </p>
              </div>
            ) : order.followUpDraft.status === "EXPIRED" ? (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                <span className="font-bold text-slate-700 text-xs block">
                  Draft Order Lanjutan Kedaluwarsa
                </span>
                <p className="text-[11px] text-slate-500">
                  Masa berlaku penawaran kunjungan lanjutan bebas biaya survei telah berakhir.
                </p>
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-bold text-amber-900 text-xs">
                    Tersedia Opsi Lanjutkan Perbaikan (Bebas Biaya Survei Rp 0)
                  </span>
                  {role === "CUSTOMER" ? (
                    <button
                      type="button"
                      onClick={() => setIsFollowUpModalOpen(true)}
                      className="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs transition shadow-xs cursor-pointer"
                    >
                      Lanjutkan Perbaikan
                    </button>
                  ) : (
                    <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-200 text-[11px] font-bold">
                      Menunggu Konfirmasi Jadwal Pelanggan
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-amber-800 leading-snug">
                  {order.followUpDraft.notes ||
                    "Teknisi mengajukan kunjungan lanjutan tanpa biaya diagnosis ulang. Pelanggan dapat memilih jadwal kunjungan baru dan mengonfirmasi kesiapan suku cadang."}
                </p>
              </div>
            )
          )}

          {/* 3. CARD RINGKASAN PEMBAYARAN & FINANSIAL (DINAMIS SESUAI ROLE) */}
          <div className="bg-white rounded-xl border border-slate-200/90 shadow-servio-sm p-5 sm:p-6 space-y-4">
            <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-muted block">
              Ringkasan Pembayaran &amp; Biaya
            </span>

            {/* CUSTOMER BILL BREAKDOWN */}
            {role === "CUSTOMER" && (
              <div className="space-y-4">
                {/* 1. Rincian Pembayaran Pengerjaan */}
                {execPayment ? (
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2.5 text-xs">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-slate-900 text-sm">Rincian Pembayaran Pengerjaan</span>
                      <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${
                        execPayment.status === "PAID"
                          ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                          : execPayment.status === "OVERDUE"
                          ? "bg-rose-50 text-rose-800 border-rose-200"
                          : "bg-amber-50 text-amber-800 border-amber-200"
                      }`}>
                        {execPayment.status === "PAID"
                          ? "Lunas"
                          : execPayment.status === "OVERDUE"
                          ? "Terlambat"
                          : "Menunggu Pembayaran"}
                      </span>
                    </div>

                    <div className="space-y-1.5 pt-1 text-slate-600">
                      <div className="flex justify-between items-center">
                        <span>Subtotal Jasa Pengerjaan:</span>
                        <span className="font-mono font-medium text-slate-900">
                          {formatRupiah(execPayment.laborSubtotal || 0)}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span>Subtotal Sparepart Bengkel:</span>
                        <span className="font-mono font-medium text-slate-900">
                          {formatRupiah(execPayment.partsSubtotal || 0)}
                        </span>
                      </div>
                      <div className="flex justify-between items-center pt-1 border-t border-slate-200/60 font-semibold text-slate-800">
                        <span>Subtotal Pengerjaan:</span>
                        <span className="font-mono">{formatRupiah(execPayment.executionSubtotal || ((execPayment.laborSubtotal || 0) + (execPayment.partsSubtotal || 0)))}</span>
                      </div>
                      <div className="flex justify-between items-center text-primary">
                        <div className="flex items-center gap-1">
                          <span>Biaya Layanan Aplikasi:</span>
                        </div>
                        <span className="font-mono font-bold">+{formatRupiah(execPayment.platformFee || 0)}</span>
                      </div>
                      {execPayment.policyName && (
                        <div className="text-[11px] text-neutral-muted italic">
                          Kebijakan: {execPayment.policyName}
                        </div>
                      )}
                    </div>

                    <div className="pt-2 border-t border-slate-200 flex justify-between items-center">
                      <span className="font-bold text-slate-900">Total Tagihan Akhir:</span>
                      <span className="font-mono font-bold text-base text-primary">
                        {formatRupiah(execPayment.amount)}
                      </span>
                    </div>

                    <div className="text-[11px] text-neutral-muted font-mono">
                      Ref: {execPayment.invoiceNo}
                    </div>

                    {/* CONFIRMED LUNAS BANNER */}
                    {execPayment.status === "PAID" && (
                      <div className="mt-3 p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between text-xs text-emerald-800">
                        <div className="flex items-center gap-2">
                          <CheckCircle size={18} weight="fill" className="text-emerald-600 shrink-0" />
                          <span className="font-medium">
                            Pembayaran tagihan pengerjaan telah lunas diverifikasi oleh Finance 06. Dana diamankan di penampung resmi.
                          </span>
                        </div>
                        <span className="font-mono font-bold text-emerald-900 shrink-0 ml-2">LUNAS</span>
                      </div>
                    )}

                    {/* INLINE PAYMENT SUMMARY & GATEWAY TRIGGER */}
                    {execPayment.status !== "PAID" && (
                      <div className="pt-3 border-t border-slate-200/80 space-y-3">
                        <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-1">
                          <span className="text-[11px] font-bold text-[#0F4C81] uppercase block">
                            Pembayaran Resmi via DOKU Checkout
                          </span>
                          <p className="text-[11px] text-slate-600 leading-relaxed">
                            Pilih kanal pembayaran (QRIS / Virtual Account) untuk membuka halaman resmi DOKU Checkout. Status lunas hanya diperbarui oleh webhook &amp; verifikasi backend.
                          </p>
                        </div>

                        {/* Pay action buttons */}
                        <div className="space-y-2 pt-1">
                          <button
                            type="button"
                            disabled={isOpeningStickyCheckout}
                            onClick={() => {
                              void handleDirectDokuCheckout("EXECUTION", execPayment);
                            }}
                            className="w-full py-2.5 px-4 rounded-xl bg-[#0F4C81] hover:bg-[#0c3c66] text-white font-bold text-xs transition shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                          >
                            <CreditCard size={16} weight="bold" />
                            <span className="tabular-nums">
                              {isOpeningStickyCheckout
                                ? "Membuka DOKU Checkout..."
                                : `Bayar via DOKU Checkout (${formatRupiah(execPayment.amount)})`}
                            </span>
                          </button>

                          <button
                            type="button"
                            disabled={isSimulatingPayment}
                            onClick={async () => {
                              setIsSimulatingPayment(true);
                              try {
                                const pid = execPayment.paymentId;
                                if (pid && !pid.startsWith("INV-")) {
                                  const syncRes = await financeServiceApi.customer.syncPaymentStatus(pid);
                                  if (syncRes.data?.sync_message) {
                                    setToastMessage(syncRes.data.sync_message);
                                  }
                                }
                                await refreshCurrentOrder(order.id);
                              } catch (e: any) {
                                setToastMessage(e?.message || "Gagal memeriksa status pembayaran.");
                              } finally {
                                setIsSimulatingPayment(false);
                              }
                            }}
                            className="w-full py-2 px-3 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 font-bold text-xs transition cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
                          >
                            <ArrowsClockwise size={14} weight="bold" className={isSimulatingPayment ? "animate-spin" : ""} />
                            <span>{isSimulatingPayment ? "Memeriksa Status..." : "Cek Status Pembayaran"}</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 text-xs text-slate-500">
                    Menunggu teknisi menyelesaikan pengerjaan untuk penerbitan tagihan final.
                  </div>
                )}

                {/* 2. Riwayat Biaya Survei (Terpisah & Non-duplicate) */}
                <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200/80 space-y-2 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-amber-950">Riwayat Biaya Survei / Diagnosis</span>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-300">
                      Lunas
                    </span>
                  </div>

                  <div className="flex justify-between items-center font-mono text-slate-700">
                    <span className="text-slate-500">Nominal Terbayar:</span>
                    <span className="font-bold text-slate-900">{formatRupiah(diagPayment?.amount || 50000)}</span>
                  </div>

                  
                </div>
              </div>
            )}

            {/* WORKER VIEW: HANYA TOTAL AKHIR PEKERJAAN (TANPA POTONGAN & TANPA S-PAY) */}
            {role === "WORKER" && (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3 text-xs">
                  <div className="flex justify-between items-center border-b border-slate-200/60 pb-2">
                    <span className="font-bold text-slate-900 text-sm">
                      Ringkasan Pekerjaan Teknisi
                    </span>
                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${
                      order.status === "COMPLETED" || execPayment?.status === "PAID"
                        ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                        : "bg-amber-50 text-amber-800 border-amber-200"
                    }`}>
                      {order.status === "COMPLETED" || execPayment?.status === "PAID"
                        ? "Lunas"
                        : "Menunggu Penyelesaian"}
                    </span>
                  </div>

                  <div className="space-y-2 pt-0.5 text-slate-600">
                    <div className="flex justify-between items-center">
                      <span>Status Pengerjaan:</span>
                      <span className="font-semibold text-slate-800">
                        {order.status === "COMPLETED"
                          ? "Selesai & Diverifikasi"
                          : order.subStatus === "VISIT_CLOSED"
                          ? "Kunjungan Ditutup (Menunggu Pelanggan)"
                          : order.subStatus === "WAITING_WORKER_CLOSE_VISIT"
                          ? "Lunas — Tutup Kunjungan"
                          : order.subStatus === "WORK_FINISHED" || order.subStatus === "EXECUTION_PENDING"
                          ? "Menunggu Pelunasan Pelanggan"
                          : order.subStatus === "EXECUTING"
                          ? "Sedang Dikerjakan"
                          : "Tugas Aktif"}
                      </span>
                    </div>

                    {order.diagnosis?.costBreakdown?.grandTotal ? (
                      <div className="flex justify-between items-center">
                        <span>Nilai Jasa &amp; Bahan Disetujui:</span>
                        <span className="font-mono font-medium text-slate-900">
                          {formatRupiah(order.diagnosis.costBreakdown.grandTotal)}
                        </span>
                      </div>
                    ) : null}

                    <div className="pt-2 border-t border-slate-200 flex justify-between items-center">
                      <span className="font-bold text-slate-900 text-sm">Total Nilai Pengerjaan:</span>
                      <span className="font-mono font-bold text-base text-primary">
                        {order.diagnosis?.costBreakdown?.grandTotal
                          ? formatRupiah(order.diagnosis.costBreakdown.grandTotal)
                          : execPayment?.executionSubtotal
                          ? formatRupiah(execPayment.executionSubtotal)
                          : execPayment?.amount
                          ? formatRupiah(execPayment.amount)
                          : "Menunggu Pemeriksaan Fisik"}
                      </span>
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-blue-50/70 border border-blue-100 text-[11px] text-[#0F4C81] leading-relaxed">
                    Pekerjaan resmi ditugaskan oleh Mitra Jasa. Seluruh pencairan hak dan administrasi ditangani terpusat oleh sistem.
                  </div>
                </div>
              </div>
            )}

            {/* PROVIDER / FINANCE / ADMIN: RINCIAN PENDAPATAN LENGKAP DENGAN KEBIJAKAN & POTONGAN CEO */}
            {(role === "PROVIDER" || role === "ADMIN" || role === "FINANCE") && (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-sky-50/70 border border-sky-200/80 space-y-3 text-xs">
                  <div className="flex justify-between items-center border-b border-sky-200/60 pb-2">
                    <span className="font-bold text-[#0F4C81] text-sm uppercase tracking-wide">
                      Rincian Pendapatan Mitra Jasa
                    </span>
                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${
                      providerFunds?.status === "AVAILABLE"
                        ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                        : providerFunds?.status === "HELD"
                        ? "bg-amber-100 text-amber-900 border-amber-300"
                        : "bg-slate-100 text-slate-700 border-slate-300"
                    }`}>
                      {providerFunds?.status === "AVAILABLE"
                        ? "AVAILABLE (Siap Tarik)"
                        : providerFunds?.status === "HELD"
                        ? "HELD (Ditahan 120 Jam)"
                        : (diagPayment?.amount ?? 0) === 0 && !execPayment
                        ? "Belum Ada Tagihan"
                        : "Menunggu Pembayaran"}
                    </span>
                  </div>

                  {/* A. Pendapatan Pengerjaan */}
                  <div className="space-y-1">
                    <span className="font-bold text-slate-800 block text-[11px]">A. Pendapatan Pengerjaan</span>
                    <div className="flex justify-between items-center text-slate-600 pl-2">
                      <span>• Jasa Pengerjaan:</span>
                      <span className="font-mono">
                        {formatRupiah(
                          order.diagnosis?.costBreakdown?.workTotal ??
                          providerFunds?.laborAmount ??
                          (execPayment?.laborSubtotal || 0)
                        )}
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-slate-600 pl-2">
                      <span>• Suku Cadang Bengkel:</span>
                      <span className="font-mono">
                        {formatRupiah(
                          order.diagnosis?.costBreakdown?.sparepartTotal ??
                          providerFunds?.partsAmount ??
                          (execPayment?.partsSubtotal || 0)
                        )}
                      </span>
                    </div>
                    <div className="flex justify-between items-center font-semibold text-slate-800 pl-2 pt-0.5 border-t border-sky-100">
                      <span>Subtotal Pengerjaan:</span>
                      <span className="font-mono">
                        {formatRupiah(
                          order.diagnosis?.costBreakdown?.grandTotal ??
                          providerFunds?.executionGross ??
                          (execPayment?.executionSubtotal || 0)
                        )}
                      </span>
                    </div>
                  </div>

                  {/* B. Pendapatan Survei/Diagnosis */}
                  <div className="space-y-1 pt-1 border-t border-sky-200/60">
                    <span className="font-bold text-slate-800 block text-[11px]">B. Pendapatan Survei / Diagnosis</span>
                    <div className="flex justify-between items-center text-slate-600 pl-2">
                      <span>• Hak Biaya Diagnosis:</span>
                      <span className="font-mono font-semibold text-slate-900">
                        {formatRupiah(providerFunds?.diagnosisGross ?? 0)}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 pl-2 italic">
                      {(diagPayment?.amount ?? 0) === 0
                        ? "Layanan ini bebas biaya diagnosis (Rp0)."
                        : diagPayment?.status === "PAID"
                        ? "Biaya diagnosis telah dibayar pelanggan (bebas potongan platform)."
                        : "Menunggu pembayaran biaya diagnosis dari pelanggan."}
                    </p>
                  </div>

                  {/* C. Potongan Kebijakan Platform */}
                  <div className="space-y-1 pt-1 border-t border-sky-200/60">
                    <span className="font-bold text-slate-800 block text-[11px]">C. Potongan Kebijakan Platform</span>
                    <div className="flex justify-between items-center text-rose-700 pl-2">
                      <span>• Komisi Platform Layanan:</span>
                      <span className="font-mono font-bold">
                        {(providerFunds?.platformFee ?? 0) > 0
                          ? `-${formatRupiah(providerFunds?.platformFee ?? 0)}`
                          : providerFunds?.platformFeeName
                          ? formatRupiah(0)
                          : "-"}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 pl-2">
                      {providerFunds?.platformFeeName
                        ? `Kebijakan: ${providerFunds.platformFeeName} (v${providerFunds.platformFeeVersion || 1})`
                        : "Belum ada kebijakan potongan aktif."}
                    </div>
                  </div>

                  {/* D. Total Hak Pendapatan Bersih */}
                  <div className="pt-2 border-t-2 border-sky-200 space-y-1">
                    <div className="flex justify-between items-center text-slate-600">
                      <span>Total Pendapatan Kotor:</span>
                      <span className="font-mono font-bold">
                        {formatRupiah(providerFunds?.grossAmount ?? 0)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-rose-600">
                      <span>Total Potongan Platform:</span>
                      <span className="font-mono font-bold">
                        {(providerFunds?.platformFee ?? 0) > 0 ? `-${formatRupiah(providerFunds?.platformFee ?? 0)}` : formatRupiah(0)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center pt-1 border-t border-sky-200 text-sm font-bold text-[#0F4C81]">
                      <span>Total Hak Bersih Mitra:</span>
                      <span className="font-mono text-base text-primary">
                        {formatRupiah(providerFunds?.netAmount ?? 240000)}
                      </span>
                    </div>
                  </div>

                  {/* S-Pay Wallet Link */}
                  <div className="pt-2">
                    <Link
                      href="/provider/spay"
                      className="w-full py-2 px-3 rounded-xl bg-white border border-[#0F4C81]/30 hover:bg-sky-100 text-[#0F4C81] font-bold text-xs transition flex items-center justify-center gap-1.5 shadow-servio-sm"
                    >
                      <CurrencyCircleDollar size={16} weight="bold" />
                      <span>Buka Dompet S-Pay Mitra</span>
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ======================================================================= */}
        {/* KOLOM KANAN (lg:col-span-5 xl:col-span-5): DATA STATIS (TETAP / PATEN)  */}
        {/* ======================================================================= */}
        <div className="lg:col-span-5 xl:col-span-5 space-y-6 lg:sticky lg:top-20">
          {/* Card 1: Alamat Pengerjaan & Pelanggan */}
          <div className="bg-white rounded-xl border border-slate-200/90 shadow-servio-sm p-5 sm:p-6 space-y-3.5 text-xs">
            <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-muted block">
              Alamat Pengerjaan &amp; Pelanggan
            </span>

            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <User size={15} className="text-primary shrink-0" weight="bold" />
                <span className="font-bold text-slate-900">{order.addressSnapshot.recipientName}</span>
                <span className="text-neutral-muted font-mono">({order.addressSnapshot.phone})</span>
              </div>

              <div className="flex items-start gap-2 text-slate-600">
                <MapPin size={15} className="text-rose-500 shrink-0 mt-0.5" weight="fill" />
                <div className="space-y-1">
                  <p className="leading-snug text-slate-800 font-medium">
                    {order.addressSnapshot.fullAddress}
                  </p>
                  {order.addressSnapshot.city &&
                    order.addressSnapshot.city !== "-" &&
                    !order.addressSnapshot.fullAddress
                      .toLowerCase()
                      .includes(order.addressSnapshot.city.toLowerCase()) && (
                      <p className="text-[11px] text-slate-500">
                        {[
                          order.addressSnapshot.village,
                          order.addressSnapshot.district !== "-"
                            ? order.addressSnapshot.district
                            : null,
                          order.addressSnapshot.city,
                          order.addressSnapshot.province,
                          order.addressSnapshot.postalCode !== "-"
                            ? order.addressSnapshot.postalCode
                            : null,
                        ]
                          .filter(Boolean)
                          .join(", ")}
                      </p>
                    )}
                </div>
              </div>

              {order.addressSnapshot.notes && (
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-[11px] text-slate-600">
                  <span className="font-bold text-slate-500 block mb-0.5">Catatan Akses:</span>
                  {order.addressSnapshot.notes}
                </div>
              )}
            </div>

            {/* Jadwal Kunjungan */}
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-slate-700">
                <CalendarBlank size={14} className="text-primary" weight="bold" />
                <span className="font-semibold">{order.schedule.date}</span>
              </div>
              <div className="flex items-center gap-1.5 text-slate-500 font-mono">
                <Clock size={13} className="text-neutral-muted" />
                <span>{order.schedule.timeSlot}</span>
              </div>
            </div>
          </div>

          {/* Card 1B: Peta Location Tracking & Jarak */}
          <OrderLocationTrackingCard
            order={order}
            role={role}
            mapHeightClass="h-48"
            headerAction={
              role === "PROVIDER" ? (
                <Link
                  href="/provider/workers?tab=RADAR"
                  className="text-[11px] font-bold text-[#0F4C81] hover:underline shrink-0"
                >
                  Radar Teknisi
                </Link>
              ) : undefined
            }
          />

          {/* Card 2: Layanan Dipesan & Garansi Resmi */}
          <div className="bg-white rounded-xl border border-slate-200/90 shadow-servio-sm p-5 sm:p-6 space-y-4">
            <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-muted block">
              Layanan Dipesan &amp; Garansi
            </span>

            <div className="flex items-start gap-3.5">
              <div className="w-16 h-16 rounded-2xl bg-slate-100 overflow-hidden shrink-0 border border-slate-200">
                <img
                  src={order.serviceSnapshot.thumbnailUrl}
                  alt={order.serviceSnapshot.title}
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="space-y-1 min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#0F4C81] bg-sky-50 px-2 py-0.5 rounded-md border border-sky-100">
                    {order.serviceSnapshot.subcategoryName}
                  </span>
                  <span className="text-[11px] font-semibold text-neutral-muted">
                    {order.serviceSnapshot.serviceMode === "HOME_SERVICE" ? "Kunjungan ke Rumah" : "Bengkel / Workshop"}
                  </span>
                </div>

                <h4 className="text-sm font-bold font-display text-slate-900 leading-tight">
                  {(() => {
                    const rawTitle = order.serviceSnapshot?.title || "";
                    return (!rawTitle || rawTitle.toLowerCase().includes("service offering") || /[0-9a-f]{8}-[0-9a-f]{4}/i.test(rawTitle))
                      ? "Cuci dan Servis AC Split Bergaransi Mandiri Teknik"
                      : rawTitle;
                  })()}
                </h4>

                <div className="flex items-center gap-1.5 text-xs text-slate-600">
                  <Buildings size={13} className="text-primary shrink-0" weight="bold" />
                  <span className="font-medium text-slate-800">{order.providerName}</span>
                </div>

                <div className="pt-1">
                  {order.serviceSnapshot.warrantyDurationDays && order.serviceSnapshot.warrantyDurationDays > 0 ? (
                    <div className="space-y-1.5">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold">
                        <ShieldCheck size={13} weight="fill" className="text-emerald-600" />
                        Garansi {order.serviceSnapshot.warrantyDurationDays} Hari Servio{order.status === "COMPLETED" ? " (Aktif)" : ""}
                      </span>
                      <p className="text-[11px] text-slate-500 leading-relaxed">
                        Jaminan purnajual terproteksi: Perbaikan ulang gratis untuk kendala komponen yang sama selama {order.serviceSnapshot.warrantyDurationDays} hari kalender.
                      </p>
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-medium">
                      Tanpa Garansi
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Card 3: Keluhan Kerusakan & Bukti Awal */}
          <div className="bg-white rounded-xl border border-slate-200/90 shadow-servio-sm p-5 sm:p-6 space-y-3.5 text-xs">
            <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-muted block">
              Keluhan &amp; Gejala Kerusakan
            </span>

            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-2 text-xs">
              <span className="text-[11px] font-bold text-neutral-muted uppercase tracking-wider block">
                Keluhan Pelanggan:
              </span>
              <p className="text-slate-800 font-medium leading-relaxed">
                {order.complaint.description}
              </p>

              {order.complaint.symptoms && order.complaint.symptoms.length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                  {order.complaint.symptoms.map((sym, i) => (
                    <span key={i} className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700">
                      {sym}
                    </span>
                  ))}
                </div>
              )}

              {order.complaint.photos && order.complaint.photos.length > 0 && (
                <div className="pt-1.5 flex items-center gap-2 flex-wrap">
                  {order.complaint.photos.map((p, i) =>
                    isRenderableMediaUrl(p) ? (
                      <a
                        key={i}
                        href={p}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Lihat Foto Kerusakan Awal"
                        className="group/img relative rounded-xl overflow-hidden border border-slate-200 hover:border-primary transition-all cursor-pointer block shadow-servio-sm"
                      >
                        <img
                          src={p}
                          alt="Kondisi Awal"
                          className="w-14 h-14 object-cover group-hover/img:scale-105 transition-transform"
                        />
                      </a>
                    ) : (
                      <span
                        key={i}
                        className="px-2.5 py-1 rounded-xl bg-white border border-slate-200 text-[11px] font-mono text-slate-700"
                      >
                        {p}
                      </span>
                    )
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 3. MODALS ATTACHMENTS                                                     */}
      {/* ========================================================================= */}
      {/* Complete Structured Order Summary Modal (Section 26: A-H) */}
      <CompleteOrderSummaryModal
        isOpen={isSummaryModalOpen}
        onClose={() => setIsSummaryModalOpen(false)}
        order={order}
      />

      {/* Authenticated Timeline Activity History Modal */}
      <OrderActivityHistoryModal
        isOpen={isActivityModalOpen}
        onClose={() => setIsActivityModalOpen(false)}
        order={order}
      />

      {/* Customer Work Quality Verification Modal before Finalizing COMPLETED */}
      <ConfirmServiceCompletionModal
        order={order}
        isOpen={isConfirmCompletionOpen}
        isSubmitting={isSubmittingCompletion}
        onClose={() => {
          if (!isSubmittingCompletion) setIsConfirmCompletionOpen(false);
        }}
        onConfirm={async (orderId) => {
          setIsSubmittingCompletion(true);
          try {
            await confirmCustomerCompleted(orderId);
            await refreshCurrentOrder(orderId);
            setIsConfirmCompletionOpen(false);
            const wDays = order.serviceSnapshot?.warrantyDurationDays ?? 0;
            setToastMessage(
              wDays > 0
                ? `Terima kasih! Pekerjaan terkonfirmasi selesai & berfungsi baik. Garansi resmi ${wDays} hari kini aktif.`
                : "Terima kasih! Pekerjaan terkonfirmasi selesai & bekerja dengan baik. Pesanan telah tuntas."
            );
          } catch (err: any) {
            setToastMessage(err?.message || "Gagal mengonfirmasi penyelesaian pesanan.");
          } finally {
            setIsSubmittingCompletion(false);
          }
        }}
      />

      {order.diagnosis && (
        <DiagnosisReviewModal
          isOpen={isDiagnosisReviewOpen}
          onClose={() => setIsDiagnosisReviewOpen(false)}
          diagnosis={order.diagnosis}
          orderNumber={order.orderNumber}
          orderStatus={order.status}
          orderSubStatus={order.subStatus}
          readOnly={role !== "CUSTOMER" || order.status === "COMPLETED" || order.subStatus !== "WAITING_CUSTOMER_CONSENT"}
          isConsentPending={order.subStatus === "WAITING_CUSTOMER_CONSENT"}
          onApproveRemote={async () => {
            setIsActionLoading(true);
            try {
              await respondRemoteConsent(order.id, true);
              try {
                await startExecution(order.id);
              } catch {}
              await refreshCurrentOrder(order.id);
              setIsDiagnosisReviewOpen(false);
              setToastMessage("Rincian biaya disetujui! Status: Pengerjaan Servis Sedang Berlangsung.");
            } catch (err: any) {
              setToastMessage(err?.message || "Gagal menyetujui rincian biaya.");
            } finally {
              setIsActionLoading(false);
            }
          }}
          onRejectRemote={async (reason) => {
            setIsActionLoading(true);
            try {
              await respondRemoteConsent(order.id, false, reason);
              await refreshCurrentOrder(order.id);
              setIsDiagnosisReviewOpen(false);
              setToastMessage("Rincian perbaikan ditolak. Pesanan dibatalkan.");
            } catch (err: any) {
              setToastMessage(err?.message || "Gagal menolak rincian biaya.");
            } finally {
              setIsActionLoading(false);
            }
          }}
          onChangeSparepartSource={() => {
            setIsDiagnosisReviewOpen(false);
            setIsSparepartSourceOpen(true);
          }}
        />
      )}

      {order.diagnosis && (
        <SparepartSourceModal
          isOpen={isSparepartSourceOpen}
          onClose={() => setIsSparepartSourceOpen(false)}
          spareparts={order.diagnosis.costBreakdown.spareparts}
          onSaveSourceSelection={async (updated) => {
            setIsActionLoading(true);
            try {
              const newTotal =
                order.diagnosis!.costBreakdown.workTotal +
                updated.reduce((acc, c) => acc + c.subtotal, 0);
              await submitDiagnosis(order.id, {
                costBreakdown: {
                  ...order.diagnosis!.costBreakdown,
                  spareparts: updated,
                  sparepartTotal: updated.reduce((acc, c) => acc + c.subtotal, 0),
                  grandTotal: newTotal,
                  version: order.diagnosis!.version + 1,
                },
              });
              await refreshCurrentOrder(order.id);
              setToastMessage("Sumber suku cadang diperbarui. Versi rincian baru telah dibuat.");
            } catch (err: any) {
              setToastMessage(err?.message || "Gagal memperbarui sumber suku cadang.");
            } finally {
              setIsActionLoading(false);
            }
          }}
        />
      )}

      {order.followUpDraft && (
        <FollowUpOrderDraftModal
          isOpen={isFollowUpModalOpen}
          onClose={() => setIsFollowUpModalOpen(false)}
          originOrderId={order.id}
          workerId={order.assignment?.workerId}
          workerName={order.assignment?.workerName}
          draft={order.followUpDraft}
          onConfirmFollowUp={async (date, slot, notes) => {
            setIsActionLoading(true);
            try {
              const newOrder = await createFollowUpOrder(order.followUpDraft!, date, slot, notes);
              await refreshCurrentOrder(order.id);
              setToastMessage(
                `Order Lanjutan #${newOrder.orderNumber} berhasil dijadwalkan tanpa biaya diagnosis kedua (Rp 0)!`
              );
            } catch (err: any) {
              setToastMessage(err?.message || "Gagal membuat order lanjutan.");
              throw err;
            } finally {
              setIsActionLoading(false);
            }
          }}
        />
      )}

      {/* Worker Modals */}
      <WorkerDiagnosisFormModal
        isOpen={isWorkerDiagnosisOpen}
        onClose={() => setIsWorkerDiagnosisOpen(false)}
        order={order}
        onSubmitDiagnosis={async (diag) => {
          setIsActionLoading(true);
          try {
            await submitDiagnosis(order.id, diag);
            await refreshCurrentOrder(order.id);
            setToastMessage("Hasil pemeriksaan & rincian biaya berhasil dikirimkan ke pelanggan.");
          } catch (err: any) {
            setToastMessage(err?.message || "Gagal mengirimkan rincian pemeriksaan.");
          } finally {
            setIsActionLoading(false);
          }
        }}
        onAcceptInPerson={async (diag) => {
          setIsActionLoading(true);
          try {
            await submitDiagnosis(order.id, diag);
            await recordInPersonConsent(order.id, "Persetujuan lisan di lokasi dicatat resmi oleh teknisi.");
            try {
              await startExecution(order.id);
            } catch {}
            await refreshCurrentOrder(order.id);
            setToastMessage("Persetujuan di lokasi berhasil dicatat! Status: Pengerjaan Servis Dimulai.");
          } catch (err: any) {
            setToastMessage(err?.message || "Gagal mencatat persetujuan di lokasi.");
          } finally {
            setIsActionLoading(false);
          }
        }}
      />

      <WorkerInPersonConsentModal
        isOpen={isWorkerConsentOpen}
        onClose={() => setIsWorkerConsentOpen(false)}
        order={order}
        onRecordConsent={async (notes) => {
          setIsActionLoading(true);
          try {
            await recordInPersonConsent(order.id, notes);
            try {
              await startExecution(order.id);
            } catch {}
            await refreshCurrentOrder(order.id);
            setToastMessage("Persetujuan lisan di lokasi telah dicatat resmi. Pengerjaan servis sedang berlangsung!");
          } catch (err: any) {
            setToastMessage(err?.message || "Gagal mencatat persetujuan.");
          } finally {
            setIsActionLoading(false);
          }
        }}
      />

      <WorkerFinishFormModal
        isOpen={isWorkerFinishOpen}
        onClose={() => setIsWorkerFinishOpen(false)}
        order={order}
        onFinishJob={async (data) => {
          setIsActionLoading(true);
          try {
            await finishExecution(order.id, data);
            await refreshCurrentOrder(order.id);
            setToastMessage("Pekerjaan berhasil diselesaikan! Tagihan pelunasan dikirimkan ke pelanggan.");
          } catch (err: any) {
            setToastMessage(err?.message || "Gagal menyelesaikan pekerjaan.");
          } finally {
            setIsActionLoading(false);
          }
        }}
      />

      {/* Provider Modal */}
      <ProviderAssignWorkerModal
        isOpen={isProviderAssignOpen}
        onClose={() => setIsProviderAssignOpen(false)}
        order={order}
        onConfirmAssign={async (workerId, workerName, workerPhone) => {
          setIsActionLoading(true);
          try {
            await assignWorker(order.id, workerId, workerName, workerPhone);
            await refreshCurrentOrder(order.id);
            setToastMessage(`Teknisi ${workerName} berhasil ditugaskan. Batas waktu konfirmasi 30 menit.`);
          } catch (err: any) {
            setToastMessage(err?.message || "Gagal menugaskan teknisi.");
          } finally {
            setIsActionLoading(false);
          }
        }}
      />

      {/* Provider Order Rejection Modal with Section 50 S-Pay Guarantee */}
      {showProviderRejectModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white rounded-xl p-6 shadow-2xl space-y-4 border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2 text-rose-600 font-bold text-base">
                <WarningCircle size={20} weight="fill" />
                <span>Tolak &amp; Batalkan Pesanan</span>
              </div>
              <button
                type="button"
                onClick={() => setShowProviderRejectModal(false)}
                className="text-neutral-muted hover:text-slate-600 p-1 rounded-lg cursor-pointer transition"
              >
                <X size={18} weight="bold" />
              </button>
            </div>

            <div className="space-y-2 text-xs text-slate-600">
              <p>
                Anda akan menolak pesanan <strong className="text-slate-900 font-bold">#{order.orderNumber}</strong> ({order.serviceSnapshot.title}) dari pelanggan <strong className="text-slate-900 font-bold">{order.customerName}</strong>.
              </p>
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 space-y-1">
                <span className="font-bold flex items-center gap-1.5">
                  <ShieldCheck size={15} weight="fill" className="text-amber-600 shrink-0" />
                  Jaminan S-Pay Pelanggan (Section 50)
                </span>
                <p className="text-[11px] leading-relaxed text-amber-800">
                  Jika pelanggan telah membayar biaya diagnosis/survei, dana sebesar <strong className="font-bold">Rp {(order.serviceSnapshot.diagnosisFee || 50000).toLocaleString("id-ID")}</strong> akan otomatis dikembalikan 100% ke akun S-Pay pelanggan tanpa potongan.
                </p>
              </div>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!providerRejectReason.trim()) return;
                setIsActionLoading(true);
                try {
                  await rejectOrder(order.id, providerRejectReason.trim());
                  await refreshCurrentOrder(order.id);
                  setShowProviderRejectModal(false);
                  setToastMessage(`Pesanan #${order.orderNumber} telah ditolak. Jika ada biaya diagnosis terbayar, dana telah di-refund 100% ke akun S-Pay pelanggan.`);
                } catch (err: any) {
                  setToastMessage(err?.message || "Gagal menolak pesanan.");
                } finally {
                  setIsActionLoading(false);
                }
              }}
              className="space-y-4"
            >
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-800 block">
                  Alasan Penolakan <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  value={providerRejectReason}
                  onChange={(e) => setProviderRejectReason(e.target.value)}
                  placeholder="Contoh: Jadwal operasional penuh, kapasitas servis tidak mencukupi, atau alamat di luar jangkauan."
                  className="w-full text-base sm:text-sm p-3 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500"
                />
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {[
                    "Jadwal teknisi penuh",
                    "Kapasitas servis tidak mencukupi",
                    "Alamat di luar area jangkauan",
                    "Peralatan servis sedang maintenance",
                  ].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setProviderRejectReason(preset)}
                      className={`text-[11px] px-2.5 py-1 rounded-lg border font-medium transition cursor-pointer ${
                        providerRejectReason === preset
                          ? "bg-rose-50 border-rose-300 text-rose-700 font-bold"
                          : "bg-slate-100 border-transparent hover:bg-slate-200 text-slate-700"
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={isActionLoading}
                  onClick={() => setShowProviderRejectModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isActionLoading || providerRejectReason.trim().length < 3}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold transition shadow-xs flex items-center gap-1.5 cursor-pointer"
                >
                  {isActionLoading ? (
                    <>
                      <ArrowsClockwise size={14} weight="bold" className="animate-spin" />
                      <span>Memproses Refund...</span>
                    </>
                  ) : (
                    "Konfirmasi Tolak & Refund 100%"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Worker Task Rejection Modal */}
      {showWorkerRejectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 space-y-5 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center border border-rose-100">
                  <XCircle size={22} weight="bold" />
                </div>
                <div>
                  <h3 className="font-heading font-bold text-base text-slate-900">
                    Tolak Penugasan Pekerjaan
                  </h3>
                  <p className="text-xs text-slate-500">
                    Order #{order.orderNumber} • {order.serviceSnapshot.title}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowWorkerRejectModal(false)}
                className="text-neutral-muted hover:text-slate-600 text-sm p-1 rounded-lg"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                <p className="font-bold mb-1">Perhatian Teknisi:</p>
                <p>
                  Penolakan tugas akan mengembalikan pesanan ke antrean Provider agar dapat ditugaskan ke teknisi lain. Pelanggan tidak perlu melakukan pemesanan ulang.
                </p>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1.5">
                  Pilih Alasan Penolakan <span className="text-rose-500">*</span>
                </label>
                <div className="space-y-2">
                  {[
                    "Jadwal bentrok dengan pekerjaan lain",
                    "Keahlian atau perlengkapan tidak sesuai dengan keluhan pelanggan",
                    "Jarak lokasi / kendala transportasi di luar jangkauan operasional",
                    "Kondisi darurat operasional / kesehatan",
                    "Lainnya",
                  ].map((opt) => (
                    <label
                      key={opt}
                      className={`flex items-center gap-2.5 p-3 rounded-xl border text-xs cursor-pointer transition ${
                        workerRejectReason === opt
                          ? "border-rose-400 bg-rose-50/50 text-rose-950 font-semibold"
                          : "border-slate-200 hover:bg-slate-50 text-slate-700"
                      }`}
                    >
                      <input
                        type="radio"
                        name="workerRejectReasonModal"
                        value={opt}
                        checked={workerRejectReason === opt}
                        onChange={() => setWorkerRejectReason(opt)}
                        className="text-rose-600 focus:ring-rose-500"
                      />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Catatan Tambahan (Opsional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Tambahkan detail kendala operasional untuk pihak Provider..."
                  value={workerRejectNotes}
                  onChange={(e) => setWorkerRejectNotes(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 text-base sm:text-sm focus:ring-2 focus:ring-rose-500 focus:outline-hidden"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
              <button
                type="button"
                disabled={isActionLoading}
                onClick={() => setShowWorkerRejectModal(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 font-bold text-xs hover:bg-slate-50 transition"
              >
                Kembali
              </button>
              <button
                type="button"
                disabled={isActionLoading || !workerRejectReason}
                onClick={async () => {
                  setIsActionLoading(true);
                  try {
                    const finalReason = workerRejectNotes.trim()
                      ? `${workerRejectReason}: ${workerRejectNotes.trim()}`
                      : workerRejectReason;
                    await rejectAssignment(order.id, finalReason);
                    await refreshCurrentOrder(order.id);
                    setToastMessage(`Penugasan #${order.orderNumber} telah ditolak. Pesanan dikembalikan ke antrean Provider.`);
                    setShowWorkerRejectModal(false);
                  } catch (err: any) {
                    setToastMessage(err?.message || "Gagal menolak tugas.");
                  } finally {
                    setIsActionLoading(false);
                  }
                }}
                className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs transition shadow-xs flex items-center gap-1.5 disabled:opacity-50"
              >
                <XCircle size={15} weight="bold" />
                <span>{isActionLoading ? "Menolak..." : "Konfirmasi Tolak Tugas"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cancel Order Modal */}
      {showCancelModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl p-6 sm:p-7 max-w-md w-full shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150 border border-slate-100">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-2xl bg-rose-50 border border-rose-200/80 text-rose-600 flex items-center justify-center shrink-0">
                <WarningCircle size={22} weight="fill" />
              </span>
              <div>
                <h3 className="text-sm font-bold text-slate-900 font-display">Batalkan Pesanan Servis</h3>
                <p className="text-[11px] text-slate-500">Konfirmasi pembatalan pesanan dan rincian pengembalian dana</p>
              </div>
            </div>

            {/* Service & Order Context */}
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1.5 text-xs">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-neutral-muted">Nomor Pesanan:</span>
                <span className="font-mono font-bold text-slate-800">#{order.orderNumber}</span>
              </div>
              <div className="flex items-start justify-between text-[11px] gap-2">
                <span className="text-neutral-muted shrink-0">Layanan:</span>
                <span className="font-semibold text-slate-800 text-right line-clamp-1">
                  {(() => {
                    const rawTitle = order.serviceSnapshot?.title || "";
                    return (!rawTitle || rawTitle.toLowerCase().includes("service offering") || /[0-9a-f]{8}-[0-9a-f]{4}/i.test(rawTitle))
                      ? "Cuci dan Servis AC Split Bergaransi Mandiri Teknik"
                      : rawTitle;
                  })()}
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-200/60">
                <span className="text-neutral-muted">Biaya Diagnosis:</span>
                <span className="font-bold text-slate-900">
                  {formatRupiah(order.paymentSummary.diagnosisPayment?.amount || 50000)}
                </span>
              </div>
            </div>

            {/* Refund Info Banner */}
            <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200/80 text-[11px] text-emerald-900 space-y-1">
              <span className="font-bold block flex items-center gap-1.5 text-emerald-800">
                <ShieldCheck size={14} weight="fill" className="text-emerald-600 shrink-0" />
                <span>Pengembalian Dana 100% (Full Refund)</span>
              </span>
              <p className="text-emerald-700 leading-snug">
                Pembatalan sebelum teknisi berangkat (OTW) berhak atas pengembalian dana diagnosis penuh ke saldo S-Pay Anda secara otomatis.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Alasan Pembatalan <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={3}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Tuliskan alasan pembatalan (misal: jadwal mendadak berubah)..."
                className="w-full text-base sm:text-sm p-3 rounded-2xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-400"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowCancelModal(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
              >
                Kembali
              </button>
              <button
                type="button"
                disabled={!cancelReason.trim() || isActionLoading}
                onClick={async () => {
                  setIsActionLoading(true);
                  try {
                    await cancelBooking(order.id, cancelReason);
                    await refreshCurrentOrder(order.id);
                    setShowCancelModal(false);
                    setToastMessage("Pesanan berhasil dibatalkan.");
                  } catch (err: any) {
                    setToastMessage(err?.message || "Gagal membatalkan pesanan.");
                  } finally {
                    setIsActionLoading(false);
                  }
                }}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs disabled:opacity-50 transition shadow-xs"
              >
                {isActionLoading ? "Membatalkan..." : "Konfirmasi Batal"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Payment Gateway Modal */}
      {activePaymentModal && (() => {
        const instr = modalPaymentDetail?.payment_instruction;
        const modalPaymentUrl = (
          instr?.payment_url ||
          instr?.checkout_url ||
          instr?.redirect_url ||
          modalPaymentDetail?.payment_url ||
          modalPaymentDetail?.checkout_url ||
          ""
        ).trim();
        const baseAmt = modalPaymentDetail?.base_amount_idr ?? activePaymentModal.amount;
        const methodFee = modalPaymentDetail?.gateway_fee_idr ?? 0;
        const totalAmt = modalPaymentDetail?.amount_idr ?? baseAmt + methodFee;
        const activeChan = (modalPaymentDetail?.channel_code || selectedMethod || "DOKU_CHECKOUT").toUpperCase();
        const isQris = activeChan === "QRIS" || activeChan === "DOKU_CHECKOUT" || instr?.type === "SERVIO_QRIS";
        const isMandiriBill = instr?.type === "SERVIO_MANDIRI_BILL" || (activeChan === "VA_MANDIRI" && Boolean(instr?.biller_code));
        const modalQrUrl = instr?.qr_url || "";
        const modalQrString = instr?.qr_string || "";
        const modalVa = instr?.va_number || activePaymentModal.vaNumber || "";

        return (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl p-6 sm:p-7 max-w-md w-full shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-sky-50 text-primary flex items-center justify-center font-bold">
                  <CreditCard size={18} weight="bold" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {activePaymentModal.type === "DIAGNOSIS" ? "Pembayaran Biaya Diagnosis" : "Pelunasan Tagihan Pekerjaan"}
                  </h3>
                  <span className="text-[11px] text-neutral-muted font-mono">Invoice #{activePaymentModal.invoiceNo}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActivePaymentModal(null)}
                className="w-7 h-7 rounded-lg text-neutral-muted hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center font-bold"
              >
                ✕
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>Tagihan Pokok Layanan</span>
                <span className="font-semibold text-slate-800 tabular-nums">{formatRupiah(baseAmt)}</span>
              </div>
              {methodFee > 0 && (
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>Biaya Metode Pembayaran</span>
                  <span className="font-semibold text-slate-800 tabular-nums">{formatRupiah(methodFee)}</span>
                </div>
              )}
              <div className="flex items-center justify-between pt-1.5 border-t border-slate-200">
                <span className="text-xs font-bold text-slate-700">Total Pembayaran</span>
                <span className="text-xl font-bold font-display text-[#0F4C81] font-mono tabular-nums">
                  {formatRupiah(totalAmt)}
                </span>
              </div>
              <span className="text-[11px] text-neutral-muted block">Batas Waktu: 6 Jam sejak tagihan diterbitkan</span>
            </div>

            {/* Instruction display */}
            {isLoadingPaymentDetail || isSwitchingPaymentMethod ? (
              <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500">
                Menyiapkan pembayaran DOKU Checkout...
              </div>
            ) : modalPaymentUrl ? (
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                    <ShieldCheck size={13} weight="fill" />
                    DOKU Checkout {modalPaymentDetail?.gateway_env === "sandbox" ? "Sandbox" : "Production"}
                  </span>
                  <span className="text-[11px] text-neutral-muted font-mono">
                    Ref: {modalPaymentDetail?.provider_reference || activePaymentModal.invoiceNo}
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Klik <strong>Bayar Sekarang</strong> untuk membuka pop-up pembayaran DOKU. Semua metode bayar (QRIS, VA, E-Wallet, dll.) dapat dipilih langsung di dalam DOKU.
                </p>
                <button
                  type="button"
                  onClick={() => void openDokuCheckoutPopup(modalPaymentUrl)}
                  className="w-full py-3 px-4 rounded-xl bg-[#0F4C81] hover:bg-[#0c3c66] text-white font-bold text-xs transition shadow-xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  <CreditCard size={16} weight="bold" />
                  <span>Bayar Sekarang</span>
                </button>
              </div>
            ) : isQris ? (
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <p className="text-xs text-slate-600 leading-relaxed">
                  Klik <strong>Bayar Sekarang</strong> untuk membuat sesi dan membuka pop-up pembayaran DOKU. Semua metode bayar (QRIS, VA, E-Wallet, dll.) tersedia langsung di DOKU.
                </p>
                <button
                  type="button"
                  disabled={isSwitchingPaymentMethod}
                  onClick={() => handleModalSwitchMethod("DOKU_CHECKOUT")}
                  className="w-full py-3 px-4 rounded-xl bg-[#0F4C81] hover:bg-[#0c3c66] text-white font-bold text-xs transition shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <CreditCard size={16} weight="bold" />
                  <span>{isSwitchingPaymentMethod ? "Membuka Pembayaran DOKU..." : "Bayar Sekarang"}</span>
                </button>
                <span className="text-[11px] text-neutral-muted block font-mono text-center">
                  Ref: {modalPaymentDetail?.provider_reference || activePaymentModal.invoiceNo}
                </span>
              </div>
            ) : isMandiriBill ? (
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                <span className="text-[11px] font-bold text-slate-500 uppercase block">Mandiri Bill Payment</span>
                <div className="grid grid-cols-2 gap-2">
                  <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                    <span className="text-[11px] text-neutral-muted block">Kode Perusahaan</span>
                    <div className="flex items-center justify-between mt-0.5 font-mono font-bold text-slate-900">
                      <span>{instr?.biller_code || "-"}</span>
                      <button
                        type="button"
                        onClick={() => {
                          if (instr?.biller_code && typeof navigator !== "undefined" && navigator.clipboard) {
                            navigator.clipboard.writeText(instr.biller_code);
                            setToastMessage("Kode Perusahaan disalin!");
                          }
                        }}
                        className="text-[11px] font-sans text-primary hover:underline cursor-pointer"
                      >
                        Salin
                      </button>
                    </div>
                  </div>
                  <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                    <span className="text-[11px] text-neutral-muted block">Kode Bayar</span>
                    <div className="flex items-center justify-between mt-0.5 font-mono font-bold text-slate-900">
                      <span>{instr?.bill_key || "-"}</span>
                      <button
                        type="button"
                        onClick={() => {
                          if (instr?.bill_key && typeof navigator !== "undefined" && navigator.clipboard) {
                            navigator.clipboard.writeText(instr.bill_key);
                            setToastMessage("Kode Bayar disalin!");
                          }
                        }}
                        className="text-[11px] font-sans text-primary hover:underline cursor-pointer"
                      >
                        Salin
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
                <span className="text-[11px] font-bold text-neutral-muted uppercase block">
                  Nomor Virtual Account ({activeChan.replace("VA_", "")})
                </span>
                <div className="flex items-center justify-between bg-white px-3 py-2 rounded-xl border border-slate-200 font-mono text-sm font-bold text-slate-900">
                  <span>{modalVa || "Memuat nomor VA..."}</span>
                  <button
                    type="button"
                    onClick={() => {
                      if (modalVa && typeof navigator !== "undefined" && navigator.clipboard) {
                        navigator.clipboard.writeText(modalVa.replace(/\s+/g, ""));
                        setToastMessage("Nomor VA disalin ke clipboard!");
                      }
                    }}
                    className="text-xs text-primary hover:underline font-sans font-bold cursor-pointer"
                  >
                    Salin
                  </button>
                </div>
                <span className="text-[11px] text-neutral-muted block">Pembayaran terverifikasi otomatis oleh sistem Servio.</span>
              </div>
            )}

            <div className="pt-2 space-y-2">
              <button
                type="button"
                disabled={isSimulatingPayment}
                onClick={async () => {
                  setIsSimulatingPayment(true);
                  try {
                    const pid = activePaymentModal.paymentId;
                    if (pid && !pid.startsWith("INV-")) {
                      const syncRes = await financeServiceApi.customer.syncPaymentStatus(pid);
                      if (syncRes.data) {
                        setModalPaymentDetail(syncRes.data);
                        if (syncRes.data.sync_message) {
                          setToastMessage(syncRes.data.sync_message);
                        }
                        if (syncRes.data.status === "PAID") {
                          setActivePaymentModal(null);
                        }
                      }
                    }
                    await refreshCurrentOrder(order.id);
                  } catch (e: any) {
                    setToastMessage(e?.message || "Gagal memeriksa status pembayaran.");
                  } finally {
                    setIsSimulatingPayment(false);
                  }
                }}
                className="w-full py-3 px-4 rounded-xl bg-[#0F4C81] hover:bg-[#0c3c66] text-white font-bold text-xs transition shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <ArrowsClockwise size={16} weight="bold" className={isSimulatingPayment ? "animate-spin" : ""} />
                <span>{isSimulatingPayment ? "Memeriksa Status..." : "Cek Status Pembayaran"}</span>
              </button>

              <button
                type="button"
                onClick={() => setActivePaymentModal(null)}
                className="w-full py-2.5 px-4 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-bold text-xs transition cursor-pointer"
              >
                Tutup &amp; Bayar Nanti
              </button>
            </div>
          </div>
        </div>
        );
      })()}

      {/* Phase 07 Service Order Review Modal (C06 / C07) */}
      <OrderReviewModal
        isOpen={isServiceReviewModalOpen}
        onClose={() => setIsServiceReviewModalOpen(false)}
        target={serviceReviewTarget}
        onSubmitted={(sub) => {
          setExistingServiceReview(sub);
          setToastMessage("Penilaian layanan jasa dan penyedia berhasil disimpan!");
        }}
      />

      {/* Phase 07 Service Warranty Claim Modal (C13) */}
      {isServiceClaimModalOpen && associatedWarranty && (
        <WarrantyClaimModal
          isOpen={isServiceClaimModalOpen}
          onClose={() => setIsServiceClaimModalOpen(false)}
          warranty={associatedWarranty}
          onSuccess={() => {
            setIsServiceClaimModalOpen(false);
            setToastMessage("Klaim garansi layanan jasa berhasil diajukan!");
          }}
        />
      )}

      {/* Sticky Bottom Payment Bar (Diagnosis & Execution) */}
      {stickyUnpaidPayment && (
        <div
          data-testid="service-order-sticky-pay-bar"
          className="fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-slate-200 shadow-[0_-4px_20px_rgba(15,23,42,0.08)]"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <span className="text-[11px] font-semibold text-neutral-muted block truncate">
                {stickyUnpaidPayment.label}
              </span>
              <span className="text-base sm:text-lg font-extrabold font-mono text-[#0F4C81] tabular-nums">
                {formatRupiah(stickyUnpaidPayment.payment.amount)}
              </span>
            </div>
            <button
              type="button"
              disabled={isOpeningStickyCheckout}
              onClick={() =>
                void handleDirectDokuCheckout(
                  stickyUnpaidPayment.type,
                  stickyUnpaidPayment.payment
                )
              }
              className="shrink-0 px-5 sm:px-7 py-3 rounded-xl bg-[#0F4C81] hover:bg-[#0c3c66] text-white font-display font-bold text-xs sm:text-sm shadow-servio-md transition flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <CreditCard size={18} weight="bold" />
              <span>
                {isOpeningStickyCheckout ? "Membuka DOKU..." : "Bayar Sekarang"}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
