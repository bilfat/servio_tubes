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

function DokuReturnContent() {
  const searchParams = useSearchParams();
  const paymentId = (searchParams.get("payment_id") || "").trim();
  const invoice = (searchParams.get("invoice") || "").trim();
  const orderDomain = (searchParams.get("order_domain") || "PRODUCT").toUpperCase();
  const orderId = (searchParams.get("order_id") || "").trim();
  const checkoutGroupId = (searchParams.get("checkout_group_id") || "").trim();
  const source = (searchParams.get("source") || "web").toLowerCase();

  const [detail, setDetail] = useState<FinancePaymentDetail | null>(null);
  const [isSyncing, setIsSyncing] = useState<boolean>(source !== "mobile");
  const [syncError, setSyncError] = useState<string | null>(null);

  const mobileDeepLink = useMemo(() => {
    const q = new URLSearchParams();
    if (paymentId) q.set("payment_id", paymentId);
    if (invoice) q.set("invoice", invoice);
    if (orderDomain) q.set("order_domain", orderDomain);
    if (orderId) q.set("order_id", orderId);
    if (checkoutGroupId) q.set("checkout_group_id", checkoutGroupId);
    return `servio://payment-callback?${q.toString()}`;
  }, [paymentId, invoice, orderDomain, orderId, checkoutGroupId]);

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
  }, [paymentId]);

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
              Anda telah menyelesaikan sesi DOKU Checkout. Aplikasi Servio akan memeriksa status pembayaran resmi langsung ke backend.
            </p>
            {invoice && (
              <p className="text-[11px] font-mono text-slate-500 pt-1">
                Referensi Invoice: {invoice}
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
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#0F4C81] block">
              Verifikasi Pembayaran DOKU Checkout
            </span>
            <h1 className="text-xl font-display font-bold text-slate-900">
              {isSyncing
                ? "Memeriksa Status Pembayaran..."
                : isPaid
                ? "Pembayaran Terkonfirmasi Lunas"
                : isExpired
                ? "Tagihan Pembayaran Kedaluwarsa"
                : isFailed
                ? "Pembayaran Gagal / Dibatalkan"
                : "Menunggu Konfirmasi Pembayaran"}
            </h1>
            <p className="text-xs text-slate-600 leading-relaxed">
              {isSyncing
                ? "Menghubungi backend Servio untuk memastikan status transaksi resmi dari DOKU."
                : syncError
                ? syncError
                : detail?.sync_message ||
                  (isPaid
                    ? "Dana Anda telah diterima dan diverifikasi resmi oleh backend Servio."
                    : "Status pembayaran diperbarui hanya berdasarkan konfirmasi resmi backend/webhook DOKU.")}
            </p>
          </div>
        </div>

        {(detail || invoice) && (
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Status Resmi Backend</span>
              <span className="font-bold font-mono text-slate-900">{normalizedStatus}</span>
            </div>
            {(detail?.provider_reference || invoice) && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">No. Invoice DOKU</span>
                <span className="font-mono font-semibold text-slate-900 truncate">
                  {detail?.provider_reference || invoice}
                </span>
              </div>
            )}
            {typeof detail?.amount_idr === "number" && detail.amount_idr > 0 && (
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Total Tagihan</span>
                <span className="font-bold font-mono text-[#0F4C81]">
                  {formatRupiah(detail.amount_idr)}
                </span>
              </div>
            )}
            {detail?.channel_code && (
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Kanal</span>
                <span className="font-semibold text-slate-800">{detail.channel_code}</span>
              </div>
            )}
          </div>
        )}

        {syncError && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
            <WarningCircle size={16} weight="fill" className="text-amber-600 shrink-0 mt-0.5" />
            <span>
              Pastikan sesi login Anda aktif di browser ini, lalu klik tombol cek status atau buka halaman pesanan.
            </span>
          </div>
        )}

        <div className="space-y-2 pt-1">
          {!isPaid && paymentId && (
            <button
              type="button"
              disabled={isSyncing}
              onClick={verifyWithBackend}
              className="w-full py-3 px-4 rounded-xl bg-[#0F4C81] hover:bg-[#0c3c66] text-white text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <ArrowsClockwise size={15} weight="bold" className={isSyncing ? "animate-spin" : ""} />
              <span>{isSyncing ? "Memeriksa Status..." : "Cek Status Pembayaran"}</span>
            </button>
          )}

          {isPaid ? (
            <Link
              href={orderDetailHref}
              className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition flex items-center justify-center gap-2"
            >
              <Receipt size={15} weight="bold" />
              <span>Lihat Detail Pesanan</span>
            </Link>
          ) : (
            <Link
              href={paymentPageHref}
              className="w-full py-3 px-4 rounded-xl border border-[#0F4C81]/30 bg-sky-50 hover:bg-sky-100 text-[#0F4C81] text-xs font-bold transition flex items-center justify-center gap-2"
            >
              <span>Kembali ke Halaman Tagihan</span>
            </Link>
          )}

          <Link
            href="/orders"
            className="w-full py-2.5 px-4 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition flex items-center justify-center gap-2"
          >
            <House size={15} />
            <span>Daftar Pesanan Saya</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function DokuReturnPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3 font-body">
          <CircleNotch size={34} className="animate-spin text-[#0F4C81]" />
          <p className="text-xs font-medium text-slate-600">Menyiapkan verifikasi DOKU Checkout...</p>
        </div>
      }
    >
      <DokuReturnContent />
    </Suspense>
  );
}

