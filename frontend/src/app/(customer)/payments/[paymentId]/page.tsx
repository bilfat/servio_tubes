"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { PriceBreakdown, PriceItem } from "@/components/data-display/PriceBreakdown";
import { ProcessingOverlay } from "@/components/feedback/ProcessingOverlay";
import {
  ArrowsClockwise,
  Bank,
  CheckCircle,
  CircleNotch,
  Clock,
  Copy,
  Info,
  QrCode,
  ShieldCheck,
  WarningCircle,
} from "@phosphor-icons/react";
import {
  
  BackendCustomerOrder,
  BackendPaymentObligation,
  orderJasaApi,
} from "@/lib/orderJasaApi";
import {
  ActivePaymentChannel,
  FinancePaymentDetail,
  financeServiceApi,
} from "@/lib/financeServiceApi";
import { emitSyncSignal } from "@/hooks/useAutoRefresh";
import { ORDER_JASA_UPDATED_EVENT } from "@/features/order-jasa/hooks/useOrderJasa";

type ServicePaymentMethodCode =
  | "QRIS"
  | "VA_BCA"
  | "VA_MANDIRI"
  | "VA_BRI"
  | "VA_BNI"
  | "VA_PERMATA";

interface MethodOption {
  code: ServicePaymentMethodCode;
  label: string;
  isQris: boolean;
}

const DEFAULT_METHODS: MethodOption[] = [
  { code: "QRIS", label: "QRIS (E-Wallet & Mobile Banking)", isQris: true },
  { code: "VA_BCA", label: "BCA Virtual Account", isQris: false },
  { code: "VA_MANDIRI", label: "Mandiri Bill / VA", isQris: false },
  { code: "VA_BRI", label: "BRI Virtual Account", isQris: false },
  { code: "VA_BNI", label: "BNI Virtual Account", isQris: false },
  { code: "VA_PERMATA", label: "Permata Virtual Account", isQris: false },
];

function normalizeMethodCode(raw?: string | null): ServicePaymentMethodCode {
  const upper = (raw || "").trim().toUpperCase();
  if (upper === "VA_BCA" || upper === "BCA_VA") return "VA_BCA";
  if (upper === "VA_MANDIRI" || upper === "MANDIRI_VA") return "VA_MANDIRI";
  if (upper === "VA_BRI" || upper === "BRI_VA") return "VA_BRI";
  if (upper === "VA_BNI" || upper === "BNI_VA") return "VA_BNI";
  if (upper === "VA_PERMATA" || upper === "PERMATA_VA") return "VA_PERMATA";
  return "QRIS";
}

function selectActiveObligation(
  obligations: BackendPaymentObligation[]
): BackendPaymentObligation | null {
  if (!obligations.length) return null;
  const pending = obligations.find((o) => o.state === "INVOICE_PENDING");
  if (pending) return pending;
  const overdue = obligations.find((o) => o.state === "OVERDUE");
  if (overdue) return overdue;
  const nonCancelled = obligations.filter((o) => o.state !== "CANCELLED");
  return nonCancelled.length
    ? nonCancelled[nonCancelled.length - 1]
    : obligations[obligations.length - 1];
}

function extractFinancePaymentId(
  obligation: BackendPaymentObligation | null
): string | null {
  if (!obligation) return null;
  const attempts = obligation.attempts || [];
  const current =
    attempts.find((a) => a.is_current) ||
    (attempts.length ? attempts[attempts.length - 1] : undefined);
  return current?.finance_payment_id || obligation.active_finance_payment_id || null;
}

function formatRemaining(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return hours > 0
    ? `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`
    : `${pad(minutes)}:${pad(seconds)}`;
}

export default function PaymentEscrowPage() {
  const params = useParams();
  const router = useRouter();
  const routeId = (params?.paymentId as string) || "";

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<{
    tone: "info" | "success" | "warning" | "error";
    text: string;
  } | null>(null);

  const [order, setOrder] = useState<BackendCustomerOrder | null>(null);
  const [resolvedOrderId, setResolvedOrderId] = useState<string>(routeId);
  const [obligation, setObligation] = useState<BackendPaymentObligation | null>(null);
  const [financePaymentId, setFinancePaymentId] = useState<string | null>(null);
  const [financePayment, setFinancePayment] = useState<FinancePaymentDetail | null>(null);
  const [activeChannels, setActiveChannels] = useState<ActivePaymentChannel[]>([]);

  const [selectedMethod, setSelectedMethod] = useState<ServicePaymentMethodCode>("QRIS");
  const [isSwitchingMethod, setIsSwitchingMethod] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);
  const [qrImageError, setQrImageError] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);

  const hydratePaymentState = useCallback(
    async (
      detail: FinancePaymentDetail | null,
      fallbackMethod?: string | null,
      fallbackExpiresAt?: string | null
    ) => {
      setFinancePayment(detail);
      setQrImageError(false);
      if (detail) {
        setSelectedMethod(
          normalizeMethodCode(detail.channel_code || detail.method || fallbackMethod)
        );
      } else if (fallbackMethod) {
        setSelectedMethod(normalizeMethodCode(fallbackMethod));
      }
      const exp = detail?.expires_at || fallbackExpiresAt;
      if (exp) {
        const diff = Math.floor((new Date(exp).getTime() - Date.now()) / 1000);
        setRemainingSeconds(Number.isFinite(diff) ? Math.max(0, diff) : 0);
      } else {
        setRemainingSeconds(0);
      }
    },
    []
  );

  const loadPaymentData = useCallback(async () => {
    if (!routeId) {
      setLoadError("ID pembayaran atau pesanan tidak valid.");
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setLoadError(null);
    setStatusNotice(null);

    try {
      const orderRes = await orderJasaApi.getCustomerOrder(routeId).catch(() => null);

      if (orderRes?.data) {
        const loadedOrder = orderRes.data;
        setOrder(loadedOrder);
        setResolvedOrderId(loadedOrder.id);

        const paymentsRes = await orderJasaApi
          .getCustomerOrderPayments(loadedOrder.id)
          .catch(() => null);
        const obligations = paymentsRes?.data?.obligations || [];
        const activeObl = selectActiveObligation(obligations);
        setObligation(activeObl);

        const attempts = activeObl?.attempts || [];
        const currentAttempt =
          attempts.find((a) => a.is_current) ||
          (attempts.length ? attempts[attempts.length - 1] : undefined);
        const finId = extractFinancePaymentId(activeObl);
        setFinancePaymentId(finId);

        let detail: FinancePaymentDetail | null = null;
        if (finId) {
          const finRes = await financeServiceApi.customer
            .getPayment(finId)
            .catch(() => null);
          detail = finRes?.data || null;
        }

        await hydratePaymentState(
          detail,
          currentAttempt?.method || detail?.channel_code || detail?.method,
          currentAttempt?.expires_at
        );

        const amountForFees =
          detail?.base_amount_idr ||
          currentAttempt?.amount_due_idr ||
          activeObl?.principal_idr ||
          loadedOrder.diagnosis_fee_idr ||
          0;
        const channelsRes = await financeServiceApi.customer
          .getActiveChannels(amountForFees > 0 ? amountForFees : undefined)
          .catch(() => null);
        if (channelsRes?.data?.channels?.length) {
          setActiveChannels(channelsRes.data.channels);
        }
        return;
      }

      // Fallback when route param is a direct Finance payment ID.
      const finRes = await financeServiceApi.customer.getPayment(routeId);
      const detail = finRes?.data;
      if (!detail) {
        setLoadError("Data tagihan pembayaran tidak ditemukan.");
        return;
      }
      const finId = detail.id || detail.payment_id || routeId;
      setFinancePaymentId(finId);
      setResolvedOrderId(detail.source_id || routeId);
      await hydratePaymentState(detail);

      if (detail.source_id) {
        const linkedOrder = await orderJasaApi
          .getCustomerOrder(detail.source_id)
          .catch(() => null);
        if (linkedOrder?.data) {
          setOrder(linkedOrder.data);
          const paymentsRes = await orderJasaApi
            .getCustomerOrderPayments(linkedOrder.data.id)
            .catch(() => null);
          setObligation(selectActiveObligation(paymentsRes?.data?.obligations || []));
        }
      }

      const channelsRes = await financeServiceApi.customer
        .getActiveChannels(detail.base_amount_idr || detail.amount_idr || undefined)
        .catch(() => null);
      if (channelsRes?.data?.channels?.length) {
        setActiveChannels(channelsRes.data.channels);
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Gagal memuat instruksi pembayaran dari DOKU Checkout.";
      setLoadError(msg);
    } finally {
      setIsLoading(false);
    }
  }, [routeId, hydratePaymentState]);

  useEffect(() => {
    loadPaymentData();
  }, [loadPaymentData]);

  const paymentStatus = (
    financePayment?.status ||
    financePayment?.payment_status ||
    (obligation?.state === "PAID"
      ? "PAID"
      : obligation?.state === "OVERDUE"
      ? "EXPIRED"
      : obligation?.state === "CANCELLED"
      ? "CANCELLED"
      : "PENDING")
  ).toUpperCase();

  const isPaid = paymentStatus === "PAID" || obligation?.state === "PAID";
  const isFailed = paymentStatus === "FAILED";
  const isOverdue =
    obligation?.state === "OVERDUE" ||
    (!isPaid && (paymentStatus === "EXPIRED" || (financePayment?.expires_at ? remainingSeconds <= 0 : false)));
  const isCancelled =
    paymentStatus === "CANCELLED" ||
    obligation?.state === "CANCELLED" ||
    order?.status === "CANCELLED";
  const isPayable = !isPaid && !isCancelled;
  const hasRemainingTime = remainingSeconds > 0;

  useEffect(() => {
    if (!isPayable || !hasRemainingTime) return;
    const timer = window.setInterval(() => {
      setRemainingSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isPayable, hasRemainingTime]);

  const channelFeeMap = useMemo(() => {
    const map = new Map<string, ActivePaymentChannel>();
    for (const ch of activeChannels) {
      map.set(ch.code.toUpperCase(), ch);
    }
    return map;
  }, [activeChannels]);

  const methodOptions: MethodOption[] = useMemo(() => {
    if (!activeChannels.length) return DEFAULT_METHODS;
    const mapped: MethodOption[] = [];
    for (const ch of activeChannels) {
      const code = normalizeMethodCode(ch.code);
      if (mapped.some((m) => m.code === code)) continue;
      mapped.push({
        code,
        label: ch.display_title || ch.name || code,
        isQris: ch.category.toUpperCase() === "QRIS" || code === "QRIS",
      });
    }
    return mapped.length ? mapped : DEFAULT_METHODS;
  }, [activeChannels]);

  const instruction = financePayment?.payment_instruction || {};
  const dokuCheckoutUrl = (
    instruction.payment_url ||
    instruction.checkout_url ||
    instruction.redirect_url ||
    financePayment?.payment_url ||
    financePayment?.checkout_url ||
    ""
  ).trim();
  const qrUrl = (instruction.qr_url || "").trim();
  const qrString = (instruction.qr_string || financePayment?.qr_code_data || "").trim();
  const billerCode = (instruction.biller_code || "").trim();
  const billKey = (instruction.bill_key || "").trim();
  const vaNumber = (
    instruction.va_number ||
    financePayment?.virtual_account_number ||
    ""
  ).trim();
  const isMandiriBill = selectedMethod === "VA_MANDIRI" && Boolean(billerCode && billKey);

  const baseServiceAmount =
    financePayment?.base_amount_idr ??
    obligation?.principal_idr ??
    order?.diagnosis_fee_idr ??
    0;
  const gatewayFee = financePayment?.gateway_fee_idr ?? 0;
  const appFee = financePayment?.customer_app_fee_idr ?? 0;
  const taxAmount = financePayment?.tax_idr ?? 0;
  const totalAmount =
    financePayment?.amount_idr ??
    financePayment?.total_payable_idr ??
    baseServiceAmount + gatewayFee + appFee + taxAmount;

  const paymentItems: PriceItem[] = useMemo(() => {
    const purposeLabel =
      obligation?.purpose === "DIAGNOSIS"
        ? "Biaya Survei & Diagnosa"
        : order?.service_snapshot?.title ||
          order?.service_snapshot?.name ||
          "Pembayaran Layanan Jasa Servio";
    const items: PriceItem[] = [
      {
        id: "service",
        label: purposeLabel,
        amount: baseServiceAmount,
      },
    ];
    if (gatewayFee > 0) {
      items.push({
        id: "gateway",
        label: "Biaya Kanal Pembayaran",
        amount: gatewayFee,
      });
    }
    return items;
  }, [obligation?.purpose, order?.service_snapshot, baseServiceAmount, gatewayFee]);

  const handleCopy = async (value: string, key: string, label: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setStatusNotice({ tone: "info", text: `${label} berhasil disalin.` });
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2000);
    } catch {
      setStatusNotice({ tone: "warning", text: `Tidak dapat menyalin ${label} secara otomatis.` });
    }
  };

  const handleSwitchMethod = async (nextCode: ServicePaymentMethodCode) => {
    if (isSwitchingMethod || isVerifying || !isPayable) return;
    if (nextCode === selectedMethod && financePayment && dokuCheckoutUrl) return;
    if (!obligation?.id || !resolvedOrderId) {
      setStatusNotice({
        tone: "warning",
        text: "Sesi tagihan belum siap untuk mengganti metode pembayaran.",
      });
      return;
    }

    setIsSwitchingMethod(true);
    setStatusNotice(null);
    try {
      const res = await orderJasaApi.switchPaymentMethod(resolvedOrderId, {
        obligation_id: obligation.id,
        payment_method: nextCode,
      });
      const switched = res?.data as Record<string, unknown> | undefined;
      const newFinanceId = String(
        switched?.payment_id || switched?.finance_payment_id || ""
      ).trim();

      if (newFinanceId) {
        setFinancePaymentId(newFinanceId);
        const finRes = await financeServiceApi.customer
          .getPayment(newFinanceId)
          .catch(() => null);
        await hydratePaymentState(
          finRes?.data || (switched as unknown as FinancePaymentDetail | null),
          nextCode
        );
      } else {
        await loadPaymentData();
      }
      setStatusNotice({
        tone: "info",
        text: `Sesi DOKU Checkout untuk ${nextCode} siap digunakan.`,
      });
    } catch (err: unknown) {
      setStatusNotice({
        tone: "error",
        text:
          err instanceof Error
            ? err.message
            : "Gagal mengganti metode pembayaran. Silakan coba lagi.",
      });
    } finally {
      setIsSwitchingMethod(false);
    }
  };

  const handleRetryOverdue = async () => {
    if (isRetrying || !resolvedOrderId) return;
    setIsRetrying(true);
    setStatusNotice(null);
    try {
      await orderJasaApi.retryPayment(resolvedOrderId);
      await loadPaymentData();
      setStatusNotice({
        tone: "success",
        text: "Tagihan baru diterbitkan. Silakan selesaikan pembayaran.",
      });
    } catch (err: unknown) {
      setStatusNotice({
        tone: "error",
        text:
          err instanceof Error
            ? err.message
            : "Gagal menerbitkan ulang tagihan pembayaran.",
      });
    } finally {
      setIsRetrying(false);
    }
  };

  const handleVerify = async () => {
    if (isVerifying || !financePaymentId) {
      if (!financePaymentId) {
        setStatusNotice({
          tone: "warning",
          text: "Tagihan Finance belum tersedia untuk diverifikasi.",
        });
      }
      return;
    }

    setIsVerifying(true);
    setStatusNotice(null);
    try {
      const res = await financeServiceApi.customer.syncPaymentStatus(financePaymentId);
      const synced = res?.data;
      if (synced) {
        await hydratePaymentState(synced);
      }
      const nextStatus = (
        synced?.status ||
        synced?.payment_status ||
        ""
      ).toUpperCase();

      if (nextStatus === "PAID") {
        emitSyncSignal({
          eventName: ORDER_JASA_UPDATED_EVENT,
          detail: { orderId: resolvedOrderId },
        });
        setStatusNotice({
          tone: "success",
          text: "Pembayaran terkonfirmasi lunas oleh DOKU!",
        });
        router.push(`/orders/${resolvedOrderId}?paymentSuccess=true`);
        return;
      }

      if (nextStatus === "FAILED" || nextStatus === "EXPIRED") {
        setStatusNotice({
          tone: "error",
          text:
            nextStatus === "EXPIRED"
              ? "Tagihan DOKU Checkout telah kedaluwarsa. Buat ulang tagihan untuk membayar."
              : "Pembayaran gagal atau dibatalkan pada sesi DOKU. Silakan pilih kanal lain atau coba kembali.",
        });
        return;
      }

      setStatusNotice({
        tone: "info",
        text: "Pembayaran masih menunggu konfirmasi dari DOKU Checkout.",
      });
    } catch (err: unknown) {
      setStatusNotice({
        tone: "error",
        text:
          err instanceof Error
            ? err.message
            : "Gagal menyinkronkan status pembayaran dari DOKU Checkout.",
      });
    } finally {
      setIsVerifying(false);
    }
  };

  useEffect(() => {
    if (!isPayable || isOverdue || !financePaymentId) return;

    const runBackgroundSync = async () => {
      try {
        const res = await financeServiceApi.customer.syncPaymentStatus(financePaymentId);
        const synced = res?.data;
        if (synced) {
          await hydratePaymentState(synced);
          const nextStatus = (synced?.status || synced?.payment_status || "").toUpperCase();
          if (nextStatus === "PAID") {
            emitSyncSignal({
              eventName: ORDER_JASA_UPDATED_EVENT,
              detail: { orderId: resolvedOrderId },
            });
            router.push(`/orders/${resolvedOrderId}?paymentSuccess=true`);
          }
        }
      } catch {
        // Non-fatal background sync error
      }
    };

    const interval = window.setInterval(() => {
      void runBackgroundSync();
    }, 8000);

    const handleResume = () => {
      if (document.visibilityState === "visible") {
        void runBackgroundSync();
      }
    };
    window.addEventListener("focus", handleResume);
    document.addEventListener("visibilitychange", handleResume);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", handleResume);
      document.removeEventListener("visibilitychange", handleResume);
    };
  }, [isPayable, isOverdue, financePaymentId, resolvedOrderId, hydratePaymentState, router]);

  if (isLoading) {
    return (
      <div className="max-w-3xl mx-auto py-16 flex flex-col items-center justify-center gap-3 text-neutral-slate">
        <CircleNotch size={28} className="animate-spin text-primary" />
        <p className="text-sm font-medium">Memuat tagihan pembayaran DOKU Checkout...</p>
      </div>
    );
  }

  if (loadError || (!order && !financePayment)) {
    return (
      <div className="max-w-xl mx-auto py-16 px-4">
        <div className="bg-white border border-slate-200 shadow-servio-sm p-6 rounded-xl border border-rose-200 bg-rose-50/70 space-y-4 text-center">
          <WarningCircle size={36} weight="fill" className="text-rose-600 mx-auto" />
          <div className="space-y-1">
            <h1 className="text-lg font-display font-bold text-neutral-dark">
              Tagihan Tidak Dapat Dimuat
            </h1>
            <p className="text-xs text-neutral-slate">
              {loadError || `Data pembayaran "${routeId}" tidak ditemukan.`}
            </p>
          </div>
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => router.back()}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-neutral-dark hover:bg-slate-50"
            >
              Kembali
            </button>
            <button
              type="button"
              onClick={loadPaymentData}
              className="px-4 py-2 rounded-xl bg-primary text-xs font-bold text-white hover:bg-primary-dark"
            >
              Muat Ulang
            </button>
          </div>
        </div>
      </div>
    );
  }

  const noticeClass =
    statusNotice?.tone === "success"
      ? "bg-emerald-50 border-emerald-200 text-emerald-900"
      : statusNotice?.tone === "error"
      ? "bg-rose-50 border-rose-200 text-rose-900"
      : statusNotice?.tone === "warning"
      ? "bg-amber-50 border-amber-200 text-amber-900"
      : "bg-sky-50 border-sky-200 text-sky-900";

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-20">
      <ProcessingOverlay
        isProcessing={isVerifying}
        message="Memeriksa Status Pembayaran..."
        subMessage="Mohon tunggu sebentar selagi kami mengonfirmasi pembayaran Anda."
      />

      <div>
        <span className="text-xs font-bold text-primary uppercase tracking-wider">
          Pembayaran Tagihan Aman
        </span>
        <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-neutral-dark mt-1">
          {isPaid ? "Pembayaran Berhasil" : "Selesaikan Pembayaran Anda"}
        </h1>
        <p className="text-xs sm:text-sm text-neutral-slate mt-0.5">
          Order: <strong className="text-neutral-dark">{order?.order_no || resolvedOrderId}</strong>
          {financePaymentId ? (
            <>
              {" "}• Payment ID: <strong className="text-neutral-dark font-mono">{financePaymentId}</strong>
            </>
          ) : null}
        </p>
      </div>

      {statusNotice && (
        <div
          role="status"
          className={`p-4 rounded-2xl border text-xs font-medium flex items-start gap-2 ${noticeClass}`}
        >
          <Info size={16} weight="fill" className="shrink-0 mt-0.5" />
          <span>{statusNotice.text}</span>
        </div>
      )}

      {isPayable && (
        <div className="bg-white border border-slate-200 shadow-servio-sm p-5 rounded-xl border border-amber-200 bg-amber-50/60 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
            <Clock size={16} weight="fill" className="text-amber-600" />
            <span>
              {isOverdue
                ? "Batas waktu pembayaran telah berakhir"
                : "Selesaikan Pembayaran Sebelum Waktu Berakhir"}
            </span>
          </div>
          <span className="font-mono font-extrabold text-base text-amber-900 tabular-nums px-3 py-1 rounded-xl bg-white border border-amber-200">
            {formatRemaining(remainingSeconds)}
          </span>
        </div>
      )}

      {isPaid ? (
        <div className="bg-white border border-slate-200 shadow-servio-sm p-6 rounded-xl border border-emerald-200 bg-emerald-50/60 space-y-4 text-center">
          <CheckCircle size={44} weight="fill" className="text-emerald-600 mx-auto" />
          <div className="space-y-1">
            <h2 className="font-display font-bold text-lg text-neutral-dark">
              Pembayaran Telah Lunas
            </h2>
            <p className="text-xs text-neutral-slate">
              Dana sebesar <strong className="font-mono text-neutral-dark">Rp {totalAmount.toLocaleString("id-ID")}</strong> sudah diamankan oleh sistem Escrow Servio.
            </p>
          </div>
          <button
            type="button"
            onClick={() => router.push(`/orders/${resolvedOrderId}?paymentSuccess=true`)}
            className="px-5 py-2.5 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-dark"
          >
            Lihat Detail Pesanan
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-5">
            {isPayable && (
              <div className="bg-white border border-slate-200 shadow-servio-sm p-6 rounded-xl border border-slate-200/80 bg-white shadow-servio-sm space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display font-bold text-sm text-neutral-dark">
                    Pilih Metode Pembayaran
                  </h3>
                  {isSwitchingMethod && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-primary">
                      <CircleNotch size={13} className="animate-spin" />
                      Memperbarui kanal...
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {methodOptions.map((m) => {
                    const Icon = m.isQris ? QrCode : Bank;
                    const isSelected = selectedMethod === m.code;
                    const feeInfo = channelFeeMap.get(m.code);
                    return (
                      <button
                        key={m.code}
                        type="button"
                        disabled={isSwitchingMethod || isVerifying}
                        onClick={() => handleSwitchMethod(m.code)}
                        aria-pressed={isSelected}
                        className={`p-4 rounded-2xl border text-left transition-all flex items-center gap-3 disabled:opacity-60 ${
                          isSelected
                            ? "border-primary bg-sky/20 ring-2 ring-primary/20"
                            : "border-slate-200 hover:border-slate-300 bg-white"
                        }`}
                      >
                        <div
                          className={`p-2 rounded-xl shrink-0 ${
                            isSelected ? "bg-primary text-white" : "bg-slate-100 text-neutral-slate"
                          }`}
                        >
                          <Icon size={18} weight="duotone" />
                        </div>
                        <div className="min-w-0">
                          <span className="font-display font-semibold text-xs text-neutral-dark block">
                            {m.label}
                          </span>
                          {feeInfo ? (
                            <span className="text-[11px] text-neutral-slate font-mono tabular-nums">
                              Biaya Rp {(feeInfo.estimated_fee_idr || 0).toLocaleString("id-ID")}
                            </span>
                          ) : null}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="bg-white border border-slate-200 shadow-servio-sm p-6 rounded-xl border border-slate-200/80 bg-white shadow-servio-sm space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="font-display font-bold text-sm text-neutral-dark">
                  Instruksi Pembayaran
                </h3>
              </div>

              {isCancelled ? (
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-neutral-slate">
                  Tagihan ini sudah dibatalkan sehingga tidak dapat dibayar lagi.
                </div>
              ) : dokuCheckoutUrl ? (
                <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200 space-y-4">
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div className="space-y-1">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                        <ShieldCheck size={13} weight="fill" />
                        DOKU Checkout {financePayment?.gateway_env === "sandbox" ? "Sandbox" : "Production"}
                      </span>
                      <p className="text-xs font-semibold text-slate-900">
                        Kanal dipilih: {selectedMethod.replace("_", " ")} • Total{" "}
                        <span className="font-mono text-[#0F4C81]">Rp {totalAmount.toLocaleString("id-ID")}</span>
                      </p>
                      {financePayment?.provider_reference && (
                        <p className="text-[11px] text-slate-500 font-mono">
                          Invoice DOKU: {financePayment.provider_reference}
                        </p>
                      )}
                    </div>
                  </div>

                  {isFailed && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                      Percobaan pembayaran sebelumnya berstatus gagal/dibatalkan. Pilih kanal pembayaran di atas untuk membuat sesi DOKU Checkout baru.
                    </div>
                  )}

                  {!isOverdue && !isFailed && (
                    <div className="space-y-2">
                      <a
                        href={dokuCheckoutUrl}
                        className="w-full py-3.5 px-4 rounded-xl bg-[#0F4C81] hover:bg-[#0c3c66] text-white text-xs font-bold transition shadow-sm flex items-center justify-center gap-2"
                      >
                        <span>Bayar via DOKU Checkout</span>
                      </a>
                      <a
                        href={dokuCheckoutUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full py-2.5 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-bold transition flex items-center justify-center gap-2"
                      >
                        <span>Buka Halaman DOKU di Tab Baru</span>
                      </a>
                    </div>
                  )}

                  <p className="text-[11px] text-neutral-slate leading-relaxed">
                    Anda akan diarahkan ke halaman resmi DOKU Checkout untuk menyelesaikan pembayaran dengan aman, lalu kembali otomatis ke Servio untuk verifikasi status resmi backend.
                  </p>
                </div>
              ) : (selectedMethod === "QRIS" && (qrUrl || qrString)) ? (
                <div className="text-center p-6 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                  <div className="w-48 h-48 mx-auto bg-white p-2.5 rounded-2xl border border-slate-200 flex items-center justify-center shadow-xs overflow-hidden">
                    {qrUrl && !qrImageError ? (
                      <img
                        src={qrUrl}
                        alt="Kode QRIS Resmi Servio"
                        onError={() => setQrImageError(true)}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <img
                        src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(qrString)}`}
                        alt="Kode QR Pembayaran Servio"
                        className="w-full h-full object-contain"
                      />
                    )}
                  </div>
                  {qrUrl && (
                    <button
                      type="button"
                      onClick={() => handleCopy(qrUrl, "qr_url", "URL QRIS")}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-primary hover:bg-sky/20 transition-colors"
                    >
                      <Copy size={14} />
                      <span>{copiedKey === "qr_url" ? "URL Tersalin!" : "Salin URL QRIS"}</span>
                    </button>
                  )}
                  <p className="text-xs text-neutral-slate">
                    Scan kode QRIS melalui GoPay, OVO, DANA, ShopeePay, atau aplikasi mobile banking Anda.
                  </p>
                </div>
              ) : isMandiriBill && billerCode && billKey ? (
                <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                  <div>
                    <span className="text-[11px] text-neutral-muted block mb-1">Kode Perusahaan (Biller Code):</span>
                    <div className="flex items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-slate-200">
                      <span className="font-mono font-bold text-base text-neutral-dark tracking-wider tabular-nums">
                        {billerCode}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(billerCode, "biller", "Biller Code")}
                        className="px-3 py-1.5 rounded-lg bg-sky text-primary text-xs font-bold hover:bg-primary hover:text-white transition-colors flex items-center gap-1"
                      >
                        <Copy size={14} />
                        <span>{copiedKey === "biller" ? "Tersalin!" : "Salin"}</span>
                      </button>
                    </div>
                  </div>
                  <div>
                    <span className="text-[11px] text-neutral-muted block mb-1">Kode Pembayaran (Bill Key):</span>
                    <div className="flex items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-slate-200">
                      <span className="font-mono font-bold text-base text-neutral-dark tracking-wider tabular-nums">
                        {billKey}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(billKey, "billkey", "Bill Key")}
                        className="px-3 py-1.5 rounded-lg bg-sky text-primary text-xs font-bold hover:bg-primary hover:text-white transition-colors flex items-center gap-1"
                      >
                        <Copy size={14} />
                        <span>{copiedKey === "billkey" ? "Tersalin!" : "Salin"}</span>
                      </button>
                    </div>
                  </div>
                  <p className="text-[11px] text-neutral-slate">
                    Total tagihan: <strong className="text-primary font-mono tabular-nums">Rp {totalAmount.toLocaleString("id-ID")}</strong>
                  </p>
                </div>
              ) : vaNumber ? (
                <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                  <span className="text-[11px] text-neutral-muted block">Nomor Virtual Account:</span>
                  <div className="flex items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-slate-200">
                    <span className="font-mono font-bold text-base text-neutral-dark tracking-wider tabular-nums">
                      {vaNumber}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(vaNumber.replace(/\s/g, ""), "va", "Nomor VA")}
                      className="px-3 py-1.5 rounded-lg bg-sky text-primary text-xs font-bold hover:bg-primary hover:text-white transition-colors flex items-center gap-1"
                    >
                      <Copy size={14} />
                      <span>{copiedKey === "va" ? "Tersalin!" : "Salin"}</span>
                    </button>
                  </div>
                  <p className="text-[11px] text-neutral-slate">
                    Pastikan nominal transfer tepat sebesar{" "}
                    <strong className="text-primary font-mono tabular-nums">
                      Rp {totalAmount.toLocaleString("id-ID")}
                    </strong>{" "}
                    untuk verifikasi otomatis.
                  </p>
                </div>
              ) : (
                <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                    <WarningCircle size={13} weight="fill" />
                    Sesi DOKU Checkout Belum Siap
                  </span>
                  <p className="text-xs text-neutral-slate leading-relaxed">
                    Kode QRIS atau nomor Virtual Account resmi diterbitkan oleh DOKU di halaman DOKU Checkout setelah sesi dibuat.
                  </p>
                  <button
                    type="button"
                    disabled={isSwitchingMethod || isVerifying || !obligation?.id}
                    onClick={() => handleSwitchMethod(selectedMethod)}
                    className="w-full py-3 px-4 rounded-xl bg-[#0F4C81] hover:bg-[#0c3c66] text-white text-xs font-bold transition flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <ArrowsClockwise size={15} weight="bold" className={isSwitchingMethod ? "animate-spin" : ""} />
                    <span>{isSwitchingMethod ? "Menghubungkan ke DOKU..." : "Buat Sesi DOKU Checkout"}</span>
                  </button>
                  <p className="text-[11px] text-neutral-slate">
                    Total tagihan saat ini:{" "}
                    <strong className="text-primary font-mono tabular-nums">
                      Rp {totalAmount.toLocaleString("id-ID")}
                    </strong>
                  </p>
                </div>
              )}

              {Array.isArray(instruction.steps) && instruction.steps.length > 0 && (
                <ol className="list-decimal list-inside text-[11px] text-neutral-slate space-y-1 pt-2 border-t border-slate-100">
                  {instruction.steps.map((step, idx) => (
                    <li key={idx}>{step}</li>
                  ))}
                </ol>
              )}
            </div>
          </div>

          <div className="space-y-5">
            <div className="bg-white border border-slate-200 shadow-servio-sm p-5 rounded-xl border border-slate-200/80 bg-white shadow-servio-sm space-y-4">
              <h3 className="font-display font-bold text-sm text-neutral-dark">
                Rincian Pembayaran
              </h3>
              <PriceBreakdown
                items={paymentItems}
                applicationFee={appFee}
                applicationFeeLabel="Biaya Aplikasi"
                escrowProtected
                taxStatus={taxAmount > 0 ? "USED" : "NOT_USED"}
                taxAmount={taxAmount > 0 ? taxAmount : null}
                taxLabel="Pajak"
              />

              {isOverdue && isPayable && (
                <button
                  type="button"
                  disabled={isRetrying}
                  onClick={handleRetryOverdue}
                  className="w-full py-2.5 rounded-xl border border-primary text-primary font-display font-bold text-xs hover:bg-sky/20 transition-all flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  <ArrowsClockwise size={15} weight="bold" className={isRetrying ? "animate-spin" : ""} />
                  <span>{isRetrying ? "Menerbitkan Ulang..." : "Terbitkan Tagihan Baru"}</span>
                </button>
              )}

              <button
                type="button"
                disabled={!isPayable || isVerifying || !financePaymentId}
                onClick={handleVerify}
                className="w-full py-3 rounded-xl bg-primary text-white font-display font-bold text-xs hover:bg-primary-dark transition-all flex items-center justify-center gap-2 shadow-servio-sm active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <CheckCircle size={16} weight="fill" />
                <span>{isCancelled ? "Tagihan Dibatalkan" : "Cek Status Pembayaran"}</span>
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 space-y-1.5">
              <div className="flex items-center gap-1.5 font-bold">
                <ShieldCheck size={18} weight="fill" className="text-emerald-700" />
                <span>Proteksi Uang Aman Aktif</span>
              </div>
              <p className="text-[11px] leading-relaxed text-emerald-800">
                Uang Anda ditampung secara sah di rekening penampung resmi. Teknisi baru menerima pembayaran setelah pekerjaan tuntas dan Anda memberikan konfirmasi penyelesaian.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
