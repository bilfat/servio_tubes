"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowsClockwise,
  CheckCircle,
  CircleNotch,
  Clock,
  DeviceMobile,
  House,
  Receipt,
  WarningCircle,
  XCircle,
} from "@phosphor-icons/react";
import { FinancePaymentDetail, financeServiceApi } from "@/lib/financeServiceApi";
import { formatRupiah } from "@/features/order-barang/helpers";
import { emitSyncSignal } from "@/hooks/useAutoRefresh";
import {
  ORDER_BARANG_BROADCAST_CHANNEL,
  ORDER_BARANG_STORAGE_KEY,
  ORDER_BARANG_UPDATED_EVENT,
} from "@/features/order-barang/hooks/useOrderBarang";
import { ORDER_JASA_UPDATED_EVENT } from "@/features/order-jasa/hooks/useOrderJasa";

function PaymentReturnContent() {
  const searchParams = useSearchParams();
  const paymentId = (searchParams.get("payment_id") || "").trim();
  const invoice = (searchParams.get("invoice") || searchParams.get("reference_id") || "").trim();
  const trxId = (searchParams.get("trx_id") || "").trim();
  const orderDomain = (searchParams.get("order_domain") || "PRODUCT").toUpperCase();
  const orderId = (searchParams.get("order_id") || "").trim();
  const checkoutGroupId = (searchParams.get("checkout_group_id") || "").trim();
  const source = (searchParams.get("source") || "web").toLowerCase();
  const wasCancelled = searchParams.get("cancelled") === "1";

  const [detail, setDetail] = useState<FinancePaymentDetail | null>(null);
  const [isSyncing, setIsSyncing] = useState<boolean>(source !== "mobile");
  const [syncError, setSyncError] = useState<string | null>(null);

  const mobileDeepLink = useMemo(() => {
    const q = new URLSearchParams();
    if (paymentId) q.set("payment_id", paymentId);
    if (invoice) q.set("invoice", invoice);
    if (trxId) q.set("trx_id", trxId);
    if (orderDomain) q.set("order_domain", orderDomain);
    if (orderId) q.set("order_id", orderId);
    if (checkoutGroupId) q.set("checkout_group_id", checkoutGroupId);
    if (wasCancelled) q.set("cancelled", "1");
    return `servio://payment-callback?${q.toString()}`;
  }, [paymentId, invoice, trxId, orderDomain, orderId, checkoutGroupId, wasCancelled]);

  // Never trust return_url query params as proof of payment — ALWAYS verify via backend API.
  const verifyWithBackend = useCallback(async () => {
    if (!paymentId) {
      setIsSyncing(false);
      return;
    }
    setIsSyncing(true);
    setSyncError(null);
    try {
      const res = await financeServiceApi.customer.syncPaymentStatus(paymentId);
      if (res.data) {
        setDetail(res.data);
        const st = (res.data.status || res.data.payment_status || "").toUpperCase();
        if (st === "PAID") {
          if (orderDomain === "SERVICE") {
            emitSyncSignal({
              eventName: ORDER_JASA_UPDATED_EVENT,
              detail: { orderId: orderId || checkoutGroupId || paymentId },
            });
          } else {
            emitSyncSignal({
              eventName: ORDER_BARANG_UPDATED_EVENT,
              channelName: ORDER_BARANG_BROADCAST_CHANNEL,
              storageKey: ORDER_BARANG_STORAGE_KEY,
              detail: { checkoutGroupId: checkoutGroupId || orderId || paymentId },
            });
          }
        }
      }
    } catch (err) {
      setSyncError(
        err instanceof Error
          ? err.message
          : "Tidak dapat memverifikasi status pembayaran dari server saat ini."
      );
    } finally {
      setIsSyncing(false);
    }
  }, [paymentId, orderDomain, orderId, checkoutGroupId]);

  useEffect(() => {
    if (source === "mobile") {
      const timer = window.setTimeout(() => {
        window.location.href = mobileDeepLink;
      }, 300);
      return () => window.clearTimeout(timer);
    }

    void verifyWithBackend();
    return undefined;
  }, [source, mobileDeepLink, verifyWithBackend]);

  if (source === "mobile") {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 font-body">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm max-w-md w-full p-6 sm:p-7 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-sky-50 text-[#0F4C81] border border-sky-200 flex items-center justify-center mx-auto">
            <DeviceMobile size={30} weight="duotone" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-lg font-display font-bold text-slate-900">
              Kembali ke Aplikasi Servio
            </h1>
            <p className="text-xs text-slate-600 leading-relaxed">
              Aplikasi Servio akan memeriksa status pembayaran resmi Anda langsung ke server kami.
            </p>
            {(invoice || trxId) && (
              <p className="text-[11px] font-mono text-slate-500 pt-1">
                Referensi: {invoice || trxId}
              </p>
            )}
          </div>

          <a
            href={mobileDeepLink}
            className="w-full py-3 px-4 rounded-xl bg-[#0F4C81] hover:bg-[#0c3c66] text-white text-xs font-bold transition inline-flex items-center justify-center gap-2 shadow-sm"
          >
            <DeviceMobile size={16} weight="bold" />
            <span>Buka Aplikasi Servio</span>
          </a>

          <Link
            href="/"
            className="w-full py-2.5 px-4 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition inline-flex items-center justify-center gap-2"
          >
            <House size={15} />
            <span>Lanjutkan di Browser Web</span>
          </Link>
        </div>
      </div>
    );
  }

  const normalizedStatus = (detail?.status || detail?.payment_status || "PENDING").toUpperCase();
  const isPaid = normalizedStatus === "PAID";
  const isFailed = normalizedStatus === "FAILED" || normalizedStatus === "CANCELLED" || normalizedStatus === "VOIDED";
  const isExpired = normalizedStatus === "EXPIRED";

  const paymentPageHref =
    orderDomain === "SERVICE"
      ? `/payments/${orderId || checkoutGroupId || paymentId}`
      : `/payments/products/${checkoutGroupId || orderId || paymentId}`;

  const orderDetailHref =
    orderDomain === "SERVICE"
      ? orderId
        ? `/orders/${orderId}${isPaid ? "?paymentSuccess=true" : ""}`
        : "/orders?domain=SERVICE"
      : "/orders?domain=PRODUCT";

  const totalPaid = detail?.amount_idr ?? detail?.total_payable_idr ?? 0;
  const baseAmount = detail?.base_amount_idr ?? 0;
  const gatewayFee = detail?.gateway_fee_idr ?? 0;

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 font-body">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm max-w-lg w-full p-6 sm:p-8 space-y-5">
        <div className="text-center space-y-3">
          {isSyncing ? (
            <div className="w-14 h-14 rounded-2xl bg-sky-50 text-[#0F4C81] border border-sky-200 flex items-center justify-center mx-auto">
              <CircleNotch size={30} className="animate-spin" />
            </div>
          ) : isPaid ? (
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center mx-auto">
              <CheckCircle size={32} weight="fill" />
            </div>
          ) : isFailed || isExpired ? (
            <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center mx-auto">
              <XCircle size={32} weight="fill" />
            </div>
          ) : (
            <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center mx-auto">
              <Clock size={32} weight="fill" />
            </div>
          )}

          <div className="space-y-1">
            <h1 className="text-xl font-display font-bold text-slate-900">
              {isSyncing
                ? "Memverifikasi Pembayaran..."
                : isPaid
                ? "Pembayaran Berhasil Dikonfirmasi"
                : isExpired
                ? "Sesi Pembayaran Kedaluwarsa"
                : isFailed
                ? "Pembayaran Belum Selesai"
                : wasCancelled
                ? "Pembayaran Belum Dilakukan"
                : "Menunggu Konfirmasi Pembayaran"}
            </h1>
            <p className="text-xs text-slate-600 leading-relaxed">
              {isSyncing
                ? "Kami sedang mengecek status transaksi resmi langsung ke penyedia pembayaran."
                : detail?.sync_message ||
                  (isPaid
                    ? "Terima kasih! Pesanan Anda telah diteruskan untuk diproses."
                    : "Status akhir akan diperbarui otomatis setelah pembayaran terverifikasi.")}
            </p>
          </div>
        </div>

        {syncError && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
            <WarningCircle size={16} weight="fill" className="shrink-0 mt-0.5" />
            <span>{syncError}</span>
          </div>
        )}

        {(detail || invoice || trxId) && (
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
            {(detail?.provider_reference || invoice) && (
              <div className="flex justify-between gap-3">
                <span className="text-slate-500">Nomor Referensi</span>
                <span className="font-mono font-bold text-slate-900 text-right">
                  {detail?.provider_reference || invoice}
                </span>
              </div>
            )}
            {(detail?.provider_transaction_id || trxId) && (
              <div className="flex justify-between gap-3">
                <span className="text-slate-500">ID Transaksi</span>
                <span className="font-mono font-semibold text-slate-700 text-right">
                  {detail?.provider_transaction_id || trxId}
                </span>
              </div>
            )}
            {baseAmount > 0 && (
              <div className="flex justify-between gap-3">
                <span className="text-slate-500">Tagihan Servio</span>
                <span className="font-mono font-semibold text-slate-800">{formatRupiah(baseAmount)}</span>
              </div>
            )}
            {gatewayFee > 0 && detail?.fee_bearer === "CUSTOMER" && (
              <div className="flex justify-between gap-3">
                <span className="text-slate-500">Biaya Metode Pembayaran</span>
                <span className="font-mono font-semibold text-slate-800">{formatRupiah(gatewayFee)}</span>
              </div>
            )}
            {totalPaid > 0 && (
              <div className="flex justify-between gap-3 pt-2 border-t border-slate-200">
                <span className="font-semibold text-slate-900">
                  {isPaid ? "Total Dibayar" : "Total Tagihan"}
                </span>
                <span className="font-mono font-bold text-[#0F4C81]">{formatRupiah(totalPaid)}</span>
              </div>
            )}
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2.5">
          {!isPaid && paymentId && (
            <button
              type="button"
              onClick={() => void verifyWithBackend()}
              disabled={isSyncing}
              className="flex-1 py-2.5 px-4 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-bold transition inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <ArrowsClockwise size={15} className={isSyncing ? "animate-spin" : ""} />
              <span>Cek Status</span>
            </button>
          )}
          <Link
            href={isPaid ? orderDetailHref : paymentPageHref}
            className="flex-1 py-2.5 px-4 rounded-xl bg-[#0F4C81] hover:bg-[#0c3c66] text-white text-xs font-bold transition inline-flex items-center justify-center gap-1.5"
          >
            <Receipt size={15} weight="bold" />
            <span>{isPaid ? "Lihat Pesanan" : "Kembali ke Halaman Pembayaran"}</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function PaymentReturnPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
          <CircleNotch size={28} className="animate-spin text-[#0F4C81]" />
        </div>
      }
    >
      <PaymentReturnContent />
    </Suspense>
  );
}
