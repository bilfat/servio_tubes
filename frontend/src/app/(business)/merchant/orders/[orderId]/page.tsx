"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  ChatCircleDots,
  ShieldCheck,
  WarningCircle,
  Truck,
  MapPin,
  Package,
  CheckCircle,
  Clock,
  Receipt,
  ArrowSquareOut,
  ArrowsClockwise,
} from "@phosphor-icons/react";
import { useOrderBarang, mapBackendOrderToMock } from "@/features/order-barang/hooks/useOrderBarang";
import { orderBarangApi } from "@/lib/orderBarangApi";
import { afterSalesApi, OrderWarrantyEntitlement } from "@/lib/afterSalesApi";
import { useAfterSales } from "@/features/afterSales/useAfterSales";
import { MockMerchantOrder } from "@/types/order-barang";
import { AfterSalesCase } from "@/types/afterSales";
import {
  ConfigureDeliveryModal,
  RecordDeliveredModal,
  DeliveryFailedModal,
  RespondCancellationModal,
  OperationalCancelModal,
} from "@/features/order-barang/components/MerchantFulfillmentModals";
import { StatusBadge } from "@/components/data-display/StatusBadge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/feedback/EmptyState";
import { Toast } from "@/components/feedback/Toast";
import { Modal } from "@/components/ui/Modal";
import { SectionCard } from "@/components/business/BusinessUi";
import {
  formatCourierMethod,
  formatDateTimeIndoWib,
  formatIdr,
  formatReasonCodeLabel,
  getDeliveryStatusMeta,
  getMerchantOrderStatusMeta,
  getPaymentStatusMeta,
} from "@/components/business/BusinessDomainLabels";

function normalizeKey(val?: string | null): string {
  return String(val || "").replace(/^#/, "").trim().toUpperCase();
}

export default function MerchantOrderDetailPage() {
  const params = useParams();
  const orderId = decodeURIComponent(String(params?.orderId || ""));

  const {
    merchantOrders,
    merchantProcessOrder,
    merchantPackOrder,
    merchantSetupDelivery,
    merchantStartDelivery,
    merchantMarkDeliveryFailed,
    merchantRetryDelivery,
    merchantConfirmDelivered,
    respondCancellation,
    cancelOperationalMerchantOrder,
    syncBackendOrders,
    hasLoadedBackend,
    isLoadingBackend,
  } = useOrderBarang();

  const { cases: afterSalesCases } = useAfterSales();

  const matchedFromHook = useMemo(
    () =>
      merchantOrders.find(
        (o) =>
          o.id === orderId ||
          normalizeKey(o.orderNumber) === normalizeKey(orderId)
      ) || null,
    [merchantOrders, orderId]
  );

  const [fetchedOrder, setFetchedOrder] = useState<MockMerchantOrder | null>(null);
  const [isFetchingDirect, setIsFetchingDirect] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [warranties, setWarranties] = useState<OrderWarrantyEntitlement[]>([]);

  const [isActionBusy, setIsActionBusy] = useState(false);
  const [showDeliveryModal, setShowDeliveryModal] = useState(false);
  const [showDeliveredModal, setShowDeliveredModal] = useState(false);
  const [showFailedModal, setShowFailedModal] = useState(false);
  const [showCancelReqModal, setShowCancelReqModal] = useState(false);
  const [showOpCancelModal, setShowOpCancelModal] = useState(false);
  const [showProofModal, setShowProofModal] = useState(false);

  const [toast, setToast] = useState<{ message: string; type: "success" | "error" | "warning" } | null>(null);

  const loadDirect = useCallback(async () => {
    if (!orderId) return;
    setIsFetchingDirect(true);
    setFetchError(null);
    try {
      const res = await orderBarangApi.merchant.getOrder(orderId);
      if (res?.data) {
        setFetchedOrder(mapBackendOrderToMock(res.data));
      } else {
        setFetchError(res?.message || "Pesanan tidak ditemukan atau Anda tidak memiliki akses.");
      }
    } catch (err) {
      setFetchError(
        err instanceof Error
          ? err.message
          : "Gagal memuat detail pesanan dari server."
      );
    } finally {
      setIsFetchingDirect(false);
    }
  }, [orderId]);

  useEffect(() => {
    void loadDirect();
  }, [loadDirect]);

  useEffect(() => {
    let active = true;
    afterSalesApi.business
      .getWarranties({ per_page: 200 })
      .then((res) => {
        if (active && res.success && Array.isArray(res.data)) {
          setWarranties(res.data);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const order =
    fetchedOrder && typeof fetchedOrder.pricing?.merchantCommissionFee === "number"
      ? fetchedOrder
      : (matchedFromHook || fetchedOrder);

  const relatedWarranties = useMemo(() => {
    if (!order) return [];
    const keys = new Set([normalizeKey(order.id), normalizeKey(order.orderNumber)]);
    return warranties.filter(
      (w) =>
        keys.has(normalizeKey(w.order_id || w.source_order_id)) ||
        keys.has(normalizeKey(w.order_number)) ||
        keys.has(normalizeKey(w.merchant_order_id || w.source_merchant_order_id))
    );
  }, [order, warranties]);

  const relatedCases: AfterSalesCase[] = useMemo(() => {
    if (!order) return [];
    const keys = new Set([normalizeKey(order.id), normalizeKey(order.orderNumber)]);
    return afterSalesCases.filter(
      (c) =>
        (c.caseType === "claim_product" || c.caseType === "return_product") &&
        (keys.has(normalizeKey(c.sourceOrderId)) || keys.has(normalizeKey(c.sourceOrderNumber)))
    );
  }, [order, afterSalesCases]);

  const refreshAll = async () => {
    await Promise.allSettled([syncBackendOrders(), loadDirect()]);
  };

  if (!order && (isFetchingDirect || (isLoadingBackend && !hasLoadedBackend))) {
    return (
      <div className="space-y-4">
        <div className="h-6 w-36 rounded bg-slate-100 animate-pulse" />
        <div className="h-28 w-full rounded-xl border border-slate-200 bg-white animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 h-80 rounded-xl border border-slate-200 bg-white animate-pulse" />
          <div className="h-64 rounded-xl border border-slate-200 bg-white animate-pulse" />
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="py-12 max-w-lg mx-auto">
        <EmptyState
          title="Pesanan Tidak Ditemukan"
          description={
            fetchError ||
            `Pesanan "${orderId}" tidak ditemukan atau bukan milik toko Anda.`
          }
          action={
            <Link
              href="/merchant/orders"
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary-dark transition-colors"
            >
              <ArrowLeft size={16} weight="bold" />
              <span>Kembali ke Pesanan</span>
            </Link>
          }
        />
      </div>
    );
  }

  const orderStatusMeta = getMerchantOrderStatusMeta(order.status);
  const paymentStatusMeta = getPaymentStatusMeta(order.paymentStatus);
  const deliveryStatusMeta = getDeliveryStatusMeta(order.delivery?.deliveryStatus || order.delivery?.status);
  const isCancelPending = order.cancellationRequest?.status === "PENDING";
  const isDeliveryFailed =
    order.delivery?.deliveryStatus === "FAILED" || order.delivery?.status === "FAILED";

  // Next Action panel truth table (strictly follows backend status guards)
  const nextActionPanel = (() => {
    if (order.status === "CREATED" || order.status === "PAYMENT_PENDING") {
      return {
        title: "Menunggu pembayaran pembeli",
        responsible: "Pembeli",
        detail: "Pesanan belum dapat diproses sampai pembayaran dikonfirmasi oleh sistem.",
        tone: "warning" as const,
      };
    }
    if (order.status === "CONFIRMED") {
      return {
        title: "Pesanan siap ditinjau dan diproses",
        responsible: "Toko (Anda)",
        detail: "Periksa ketersediaan stok dan rincian barang, lalu mulai pengemasan atau tolak jika tidak dapat dipenuhi.",
        tone: "info" as const,
      };
    }
    if (order.status === "PROCESSING" && isCancelPending) {
      return {
        title: "Pengajuan pembatalan menunggu keputusan Anda",
        responsible: "Toko (Anda)",
        detail: `Alasan pembeli: ${formatReasonCodeLabel(order.cancellationRequest?.reason)}${
          order.cancellationRequest?.note ? ` (${order.cancellationRequest.note})` : ""
        }.`,
        tone: "warning" as const,
      };
    }
    if (order.status === "PROCESSING") {
      return {
        title: "Sedang dikemas untuk pengiriman",
        responsible: "Toko (Anda)",
        detail: "Pastikan jumlah dan kondisi barang sesuai pesanan, lalu tandai selesai dikemas.",
        tone: "info" as const,
      };
    }
    if (order.status === "PACKED") {
      return {
        title: "Siap diatur pengiriman",
        responsible: "Toko (Anda)",
        detail: "Pilih kurir yang tersedia, lengkapi informasi pengantaran atau nomor resi, lalu kirim pesanan.",
        tone: "info" as const,
      };
    }
    if (order.status === "DELIVERING" && isDeliveryFailed) {
      return {
        title: "Pengiriman sebelumnya mengalami kendala",
        responsible: "Toko (Anda)",
        detail: order.delivery?.failureReason || "Jadwalkan pengiriman ulang atau hubungi pembeli untuk memastikan alamat.",
        tone: "error" as const,
      };
    }
    if (order.status === "DELIVERING") {
      return {
        title: "Dalam proses pengiriman ke pembeli",
        responsible: "Kurir / Toko",
        detail: "Catat barang telah diterima saat serah terima selesai, atau laporkan kendala jika gagal kirim.",
        tone: "info" as const,
      };
    }
    if (order.status === "DELIVERED") {
      return {
        title: "Barang sudah tiba di tujuan",
        responsible: "Pembeli",
        detail: "Menunggu konfirmasi penerimaan oleh pembeli. Bukti serah terima tersedia untuk ditinjau.",
        tone: "success" as const,
      };
    }
    if (order.status === "COMPLETED") {
      return {
        title: "Pesanan telah selesai",
        responsible: "Sistem Keuangan",
        detail: "Dana penjualan diproses sesuai kebijakan pelepasan dana tertahan pada menu Keuangan.",
        tone: "success" as const,
      };
    }
    return {
      title: "Pesanan telah dibatalkan",
      responsible: "Sistem",
      detail: order.cancellationReason || "Transaksi ini tidak lagi dilanjutkan.",
      tone: "error" as const,
    };
  })();

  const handleRunSimpleAction = async (
    fn: () => void | Promise<unknown>,
    successMsg: string
  ) => {
    if (isActionBusy) return;
    setIsActionBusy(true);
    try {
      await fn();
      setToast({ message: successMsg, type: "success" });
      await refreshAll();
    } catch (err) {
      setToast({
        message: err instanceof Error ? err.message : "Gagal memperbarui status pesanan.",
        type: "error",
      });
    } finally {
      setIsActionBusy(false);
    }
  };

  const subtotalVal = order.pricing?.itemsSubtotal ?? order.itemsSubtotal ?? 0;
  const shippingVal = order.pricing?.shippingFee ?? order.shippingFee ?? 0;
  const buyerTotalVal = order.pricing?.merchantOrderTotal ?? order.totalAmount ?? 0;
  const commissionVal = order.pricing?.merchantCommissionFee;
  const netPayoutVal = order.pricing?.merchantNetPayout;

  const chatHref = `/merchant/chat?partner_id=${encodeURIComponent(order.customerId || "")}&partner_type=customer&partner_name=${encodeURIComponent(order.customerName || "Pembeli")}&ctx_type=order_barang&ctx_id=${encodeURIComponent(order.orderNumber || order.id)}`;

  const toneContainer: Record<string, string> = {
    info: "bg-sky-light/50 border-sky-200",
    warning: "bg-amber-50/70 border-amber-200",
    error: "bg-rose-50/70 border-rose-200",
    success: "bg-emerald-50/70 border-emerald-200",
  };

  return (
    <div className="space-y-5 pb-12 font-body">
      {/* Back navigation & Header */}
      <div className="space-y-3">
        <Link
          href="/merchant/orders"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-slate hover:text-primary transition-colors min-h-[36px]"
        >
          <ArrowLeft size={16} weight="bold" aria-hidden="true" />
          <span>Kembali ke Pesanan</span>
        </Link>

        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="type-h1 text-neutral-dark tabular-nums">
                Pesanan #{order.orderNumber}
              </h1>
              <StatusBadge status={orderStatusMeta.tone} label={orderStatusMeta.label} />
            </div>
            <p className="text-sm text-neutral-slate">
              Dibuat {formatDateTimeIndoWib(order.createdAt)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={refreshAll}
              disabled={isFetchingDirect}
              leftIcon={<ArrowsClockwise size={15} className={isFetchingDirect ? "animate-spin" : ""} />}
            >
              Segarkan
            </Button>
            <Link
              href={chatHref}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-neutral-dark transition-colors"
            >
              <ChatCircleDots size={16} className="text-primary" aria-hidden="true" />
              <span>Hubungi Pembeli</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Next Action Panel */}
      <div className={`rounded-xl border p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${toneContainer[nextActionPanel.tone]}`}>
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="type-h3 text-neutral-dark">{nextActionPanel.title}</h2>
            <span className="text-xs font-semibold text-neutral-slate">
              Penanggung jawab: {nextActionPanel.responsible}
            </span>
          </div>
          <p className="text-sm text-neutral-slate max-w-3xl leading-relaxed">
            {nextActionPanel.detail}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {order.status === "CONFIRMED" && (
            <>
              <Button
                variant="outline"
                size="md"
                onClick={() => setShowOpCancelModal(true)}
                className="border-rose-300 text-rose-700 hover:bg-rose-50"
              >
                Tolak Pesanan
              </Button>
              <Button
                variant="primary"
                size="md"
                isLoading={isActionBusy}
                onClick={() =>
                  handleRunSimpleAction(
                    () => merchantProcessOrder(order.id),
                    `Pesanan #${order.orderNumber} mulai diproses.`
                  )
                }
              >
                Proses Pesanan
              </Button>
            </>
          )}

          {order.status === "PROCESSING" && isCancelPending && (
            <Button variant="primary" size="md" onClick={() => setShowCancelReqModal(true)}>
              Tanggapi Pembatalan
            </Button>
          )}

          {order.status === "PROCESSING" && !isCancelPending && (
            <Button
              variant="primary"
              size="md"
              isLoading={isActionBusy}
              onClick={() =>
                handleRunSimpleAction(
                  () => merchantPackOrder(order.id),
                  `Pesanan #${order.orderNumber} selesai dikemas dan siap dikirim.`
                )
              }
            >
              Tandai Siap Dikirim
            </Button>
          )}

          {order.status === "PACKED" && (
            <Button variant="primary" size="md" onClick={() => setShowDeliveryModal(true)}>
              Atur Pengiriman
            </Button>
          )}

          {order.status === "DELIVERING" && isDeliveryFailed && (
            <Button
              variant="primary"
              size="md"
              isLoading={isActionBusy}
              onClick={() =>
                handleRunSimpleAction(
                  () => merchantRetryDelivery(order.id),
                  `Pengiriman ulang dijadwalkan untuk #${order.orderNumber}.`
                )
              }
            >
              Jadwalkan Kirim Ulang
            </Button>
          )}

          {order.status === "DELIVERING" && !isDeliveryFailed && (
            <>
              <Button
                variant="outline"
                size="md"
                onClick={() => setShowFailedModal(true)}
                className="border-rose-300 text-rose-700 hover:bg-rose-50"
              >
                Laporkan Kendala
              </Button>
              <Button variant="primary" size="md" onClick={() => setShowDeliveredModal(true)}>
                Catat Barang Diterima
              </Button>
            </>
          )}

          {order.status === "DELIVERED" && (
            <Button variant="outline" size="md" onClick={() => setShowProofModal(true)}>
              Lihat Bukti Serah Terima
            </Button>
          )}
        </div>
      </div>

      {/* Main 2/3 + Supporting 1/3 layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 space-y-5 min-w-0">
          {/* Items */}
          <SectionCard title={`Daftar Barang (${order.items.length})`} noPadding>
            <ul className="divide-y divide-slate-100">
              {order.items.map((item) => (
                <li key={item.id} className="px-4 py-3.5 sm:px-5 flex items-center gap-3.5">
                  <div className="w-14 h-14 rounded-lg border border-slate-200 bg-slate-50 overflow-hidden shrink-0 flex items-center justify-center">
                    {item.thumbnailUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.thumbnailUrl}
                        alt={item.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Package size={22} className="text-neutral-muted" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="text-sm font-semibold text-neutral-dark line-clamp-2">
                      {item.title}
                    </p>
                    <p className="text-xs text-neutral-slate">
                      {item.variantName || "Varian standar"} · {item.quantity} × {formatIdr(item.unitPrice)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-semibold text-neutral-dark tabular-nums">
                      {formatIdr(item.subtotal)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
            {order.customerNote && (
              <div className="px-4 py-3 sm:px-5 bg-slate-50 border-t border-slate-200 text-xs text-neutral-slate">
                <span className="font-semibold text-neutral-dark">Catatan pembeli: </span>
                {order.customerNote}
              </div>
            )}
          </SectionCard>

          {/* Delivery */}
          <SectionCard
            title="Pengiriman & Tujuan"
            actions={
              <StatusBadge status={deliveryStatusMeta.tone} label={deliveryStatusMeta.label} size="sm" />
            }
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-neutral-muted flex items-center gap-1.5">
                  <Truck size={14} aria-hidden="true" />
                  <span>Metode & Kurir</span>
                </p>
                <p className="font-semibold text-neutral-dark">
                  {order.delivery?.courierName || formatCourierMethod(order.delivery?.courierMethod || order.delivery?.provider)}
                </p>
                {order.delivery?.courierPhone && (
                  <p className="text-xs text-neutral-slate tabular-nums">{order.delivery.courierPhone}</p>
                )}
                {order.delivery?.trackingNumber && (
                  <p className="text-xs text-neutral-slate tabular-nums">
                    Nomor resi: <span className="font-semibold text-neutral-dark">{order.delivery.trackingNumber}</span>
                  </p>
                )}
                {order.delivery?.trackingUrl && (
                  <a
                    href={order.delivery.trackingUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline mt-1"
                  >
                    <span>Lacak pengiriman</span>
                    <ArrowSquareOut size={12} aria-hidden="true" />
                  </a>
                )}
              </div>

              <div className="space-y-1">
                <p className="text-xs font-semibold text-neutral-muted flex items-center gap-1.5">
                  <MapPin size={14} aria-hidden="true" />
                  <span>Alamat Penerima</span>
                </p>
                <p className="font-semibold text-neutral-dark">
                  {order.shippingAddressSnapshot?.recipientName || order.customerName}
                </p>
                <p className="text-xs text-neutral-slate tabular-nums">
                  {order.shippingAddressSnapshot?.phone || order.customerPhone || "-"}
                </p>
                <p className="text-xs text-neutral-slate leading-relaxed">
                  {order.shippingAddressSnapshot?.fullAddress}
                  {order.shippingAddressSnapshot?.city ? `, ${order.shippingAddressSnapshot.city}` : ""}
                  {order.shippingAddressSnapshot?.postalCode ? ` ${order.shippingAddressSnapshot.postalCode}` : ""}
                </p>
              </div>
            </div>

            {order.delivery?.proofPhotoUrl && (
              <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                <div className="text-xs text-neutral-slate">
                  Bukti serah terima tersedia ({order.delivery.proofType || "Foto paket sampai"}).
                </div>
                <Button variant="outline" size="sm" onClick={() => setShowProofModal(true)}>
                  Lihat Bukti
                </Button>
              </div>
            )}
          </SectionCard>

          {/* Timeline */}
          <SectionCard title="Riwayat Pesanan">
            {order.timeline && order.timeline.length > 0 ? (
              <ol className="space-y-3">
                {order.timeline.map((ev, idx) => (
                  <li key={`${ev.step}-${idx}`} className="flex items-start gap-3">
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                        ev.isCompleted
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : ev.isCurrent
                          ? "bg-sky text-primary border border-sky-200"
                          : "bg-slate-100 text-neutral-muted border border-slate-200"
                      }`}
                    >
                      {ev.isCompleted ? (
                        <CheckCircle size={13} weight="fill" aria-hidden="true" />
                      ) : (
                        <Clock size={13} aria-hidden="true" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <p className="text-sm font-semibold text-neutral-dark">{ev.title}</p>
                        {ev.timestamp && (
                          <span className="text-xs text-neutral-muted tabular-nums">
                            {formatDateTimeIndoWib(ev.timestamp)}
                          </span>
                        )}
                      </div>
                      {ev.description && (
                        <p className="text-xs text-neutral-slate mt-0.5">{ev.description}</p>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-neutral-slate">
                Riwayat perubahan status belum tersedia untuk pesanan ini.
              </p>
            )}
          </SectionCard>
        </div>

        {/* Supporting column */}
        <div className="lg:col-span-4 space-y-5 min-w-0">
          {/* Payment Breakdown */}
          <SectionCard
            title="Pembayaran"
            actions={
              <StatusBadge status={paymentStatusMeta.tone} label={paymentStatusMeta.label} size="sm" />
            }
          >
            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-neutral-slate">Subtotal barang</dt>
                <dd className="font-medium text-neutral-dark tabular-nums">{formatIdr(subtotalVal)}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-neutral-slate">Ongkos kirim</dt>
                <dd className="font-medium text-neutral-dark tabular-nums">{formatIdr(shippingVal)}</dd>
              </div>
              {order.customerServiceFee > 0 && (
                <div className="flex justify-between gap-2 text-xs">
                  <dt className="text-neutral-slate">Biaya layanan pembeli</dt>
                  <dd className="text-neutral-dark tabular-nums">{formatIdr(order.customerServiceFee)}</dd>
                </div>
              )}
              <div className="flex justify-between gap-2 pt-2.5 border-t border-slate-200">
                <dt className="font-semibold text-neutral-dark">Total pesanan</dt>
                <dd className="font-semibold text-neutral-dark tabular-nums">{formatIdr(buyerTotalVal)}</dd>
              </div>
              {typeof commissionVal === "number" ? (
                (() => {
                  const allFees = order.pricing?.merchantFeeBreakdown ?? [];
                  if (allFees.length === 0 && commissionVal === 0) {
                    return (
                      <div className="flex justify-between gap-2 text-xs">
                        <dt className="text-neutral-slate">Potongan kebijakan platform</dt>
                        <dd className="font-medium text-neutral-muted tabular-nums">-</dd>
                      </div>
                    );
                  }
                  if (commissionVal === 0) {
                    return (
                      <div className="space-y-1 text-xs">
                        <dt className="text-neutral-slate font-medium">Potongan kebijakan platform</dt>
                        {allFees.map((fee, idx) => (
                          <div key={idx} className="flex justify-between gap-2 text-neutral-slate pl-2">
                            <span>{fee.name}</span>
                            <dd className="font-medium text-emerald-700 tabular-nums">Rp0</dd>
                          </div>
                        ))}
                      </div>
                    );
                  }
                  const positiveFees = allFees.filter((fee) => Number(fee.amount) > 0);
                  return (
                    <div className="rounded-lg bg-rose-50/70 border border-rose-100 p-2.5 space-y-1 text-xs">
                      <dt className="font-semibold text-rose-800">Potongan kebijakan platform</dt>
                      {positiveFees.map((fee, idx) => (
                        <div key={idx} className="flex justify-between gap-2 text-rose-700">
                          <span>{fee.name}</span>
                          <dd className="tabular-nums">- {formatIdr(fee.amount)}</dd>
                        </div>
                      ))}
                      <div className="flex justify-between gap-2 font-semibold text-rose-800 pt-1 border-t border-rose-200/60">
                        <span>Total potongan</span>
                        <dd className="tabular-nums">- {formatIdr(commissionVal)}</dd>
                      </div>
                    </div>
                  );
                })()
              ) : (
                <div className="flex justify-between gap-2 text-xs">
                  <dt className="text-neutral-slate">Potongan kebijakan platform</dt>
                  <dd className="text-neutral-muted tabular-nums">
                    {isFetchingDirect ? "Memuat..." : "-"}
                  </dd>
                </div>
              )}
              {typeof netPayoutVal === "number" && (
                <div className="flex justify-between gap-2 pt-2 border-t border-slate-100 text-sm">
                  <dt className="font-semibold text-neutral-dark">Estimasi hak bersih</dt>
                  <dd className="font-semibold text-emerald-700 tabular-nums">{formatIdr(netPayoutVal)}</dd>
                </div>
              )}
            </dl>
            <p className="mt-3 pt-3 border-t border-slate-100 text-xs text-neutral-muted leading-relaxed">
              Dana pesanan yang sudah dibayar tidak otomatis menjadi saldo siap tarik sampai pesanan selesai dan melewati masa penahanan di{" "}
              <Link href="/merchant/spay?tab=HELD_FUNDS" className="text-primary font-semibold hover:underline">
                Keuangan
              </Link>
              .
            </p>
          </SectionCard>

          {/* Buyer */}
          <SectionCard title="Pembeli">
            <div className="space-y-1.5 text-sm">
              <p className="font-semibold text-neutral-dark">{order.customerName}</p>
              <p className="text-xs text-neutral-slate tabular-nums">
                {order.customerPhone || order.shippingAddressSnapshot?.phone || "-"}
              </p>
              <Link
                href={chatHref}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline pt-1"
              >
                <ChatCircleDots size={14} aria-hidden="true" />
                <span>Buka percakapan</span>
              </Link>
            </div>
          </SectionCard>

          {/* Warranty & After-Sales */}
          <SectionCard title="Garansi & Purnajual">
            {relatedCases.length === 0 && relatedWarranties.length === 0 ? (
              <p className="text-xs text-neutral-slate">
                Belum ada kartu garansi aktif atau pengajuan retur/klaim untuk pesanan ini.
              </p>
            ) : (
              <div className="space-y-3 text-xs">
                {relatedCases.map((cs) => (
                  <div key={cs.id} className="space-y-1 pb-2.5 border-b border-slate-100 last:border-b-0 last:pb-0">
                    <div className="flex items-center gap-1.5 text-amber-700 font-semibold">
                      <WarningCircle size={14} weight="fill" aria-hidden="true" />
                      <span>Kasus #{cs.caseNumber}</span>
                    </div>
                    <Link
                      href={`/merchant/warranty?tab=${
                        (cs.approvedSolution || cs.chosenSolution || cs.customerRequestedSolution) === "REFUND"
                          ? "refunds"
                          : "returns"
                      }&search=${encodeURIComponent(order.orderNumber)}`}
                      className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                    >
                      <span>Tinjau kasus di Purnajual</span>
                      <ArrowSquareOut size={12} aria-hidden="true" />
                    </Link>
                  </div>
                ))}
                {relatedWarranties.map((w) => {
                  const active = w.is_active ?? w.status === "ACTIVE";
                  return (
                    <div key={w.id} className="space-y-1 pb-2.5 border-b border-slate-100 last:border-b-0 last:pb-0">
                      <div className="flex items-center gap-1.5 font-semibold text-neutral-dark">
                        <ShieldCheck
                          size={14}
                          weight="fill"
                          className={active ? "text-emerald-700" : "text-neutral-muted"}
                          aria-hidden="true"
                        />
                        <span>
                          {active
                            ? `Garansi aktif (sisa ${w.remaining_days ?? 0} hari)`
                            : "Garansi berakhir"}
                        </span>
                      </div>
                      <Link
                        href={`/merchant/warranty?tab=warranties&search=${encodeURIComponent(order.orderNumber)}`}
                        className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                      >
                        <span>Lihat riwayat garansi</span>
                        <ArrowSquareOut size={12} aria-hidden="true" />
                      </Link>
                    </div>
                  );
                })}
              </div>
            )}
          </SectionCard>
        </div>
      </div>

      {/* Action Modals (short confirmations only) */}
      <ConfigureDeliveryModal
        order={showDeliveryModal ? order : null}
        isOpen={showDeliveryModal}
        onClose={() => setShowDeliveryModal(false)}
        onStartDelivery={async (
          id,
          courierMethod,
          courierProvider,
          courierName,
          courierPhone,
          trackingNumber,
          trackingUrl,
          deliveryNotes
        ) => {
          await handleRunSimpleAction(async () => {
            await merchantSetupDelivery(id, {
              courierMethod,
              provider: courierProvider,
              courierName,
              courierPhone,
              trackingReference: trackingNumber,
              trackingUrl,
              deliveryNotes,
            });
            await merchantStartDelivery(id);
            setShowDeliveryModal(false);
          }, "Pengiriman telah dimulai.");
        }}
      />

      <RecordDeliveredModal
        order={showDeliveredModal ? order : null}
        isOpen={showDeliveredModal}
        onClose={() => setShowDeliveredModal(false)}
        onConfirm={async (id, receivedBy, proofType, notes, photoUrl) => {
          await handleRunSimpleAction(async () => {
            await merchantConfirmDelivered(id, receivedBy, proofType, notes, photoUrl);
            setShowDeliveredModal(false);
          }, "Penerimaan barang berhasil dicatat.");
        }}
      />

      <DeliveryFailedModal
        order={showFailedModal ? order : null}
        isOpen={showFailedModal}
        onClose={() => setShowFailedModal(false)}
        onConfirm={async (id, reason) => {
          await handleRunSimpleAction(async () => {
            await merchantMarkDeliveryFailed(id, reason);
            setShowFailedModal(false);
          }, "Kendala pengiriman berhasil dicatat.");
        }}
      />

      <RespondCancellationModal
        order={showCancelReqModal ? order : null}
        isOpen={showCancelReqModal}
        onClose={() => setShowCancelReqModal(false)}
        onDecision={async (id, approved, rejectionReason) => {
          await handleRunSimpleAction(
            async () => {
              await respondCancellation(id, approved ? "APPROVED" : "REJECTED", rejectionReason);
              setShowCancelReqModal(false);
            },
            approved
              ? "Pembatalan disetujui. Pesanan dibatalkan."
              : "Pengajuan pembatalan ditolak."
          );
        }}
      />

      <OperationalCancelModal
        order={showOpCancelModal ? order : null}
        isOpen={showOpCancelModal}
        onClose={() => setShowOpCancelModal(false)}
        onConfirm={async (id, reason) => {
          await handleRunSimpleAction(async () => {
            await cancelOperationalMerchantOrder(id, reason);
            setShowOpCancelModal(false);
          }, "Pesanan berhasil dibatalkan.");
        }}
      />

      <Modal
        isOpen={showProofModal}
        onClose={() => setShowProofModal(false)}
        title={`Bukti Serah Terima #${order.orderNumber}`}
        maxWidth="lg"
        footer={
          <Button variant="primary" size="sm" onClick={() => setShowProofModal(false)}>
            Tutup
          </Button>
        }
      >
        <div className="space-y-3 text-sm">
          <div className="flex justify-between gap-2">
            <span className="text-neutral-slate">Penerima</span>
            <span className="font-semibold text-neutral-dark">
              {order.delivery?.recipientReceivedBy ||
                order.delivery?.deliveredToName ||
                order.shippingAddressSnapshot?.recipientName}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-neutral-slate">Jenis bukti</span>
            <span className="font-medium text-neutral-dark">
              {order.delivery?.proofType || "Foto serah terima"}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-neutral-slate">Waktu diterima</span>
            <span className="tabular-nums text-neutral-dark">
              {formatDateTimeIndoWib(order.delivery?.deliveredAt)}
            </span>
          </div>
          {order.delivery?.deliveredNotes && (
            <div className="pt-2 border-t border-slate-100">
              <p className="text-xs font-semibold text-neutral-muted mb-1">Catatan</p>
              <p className="text-neutral-dark">{order.delivery.deliveredNotes}</p>
            </div>
          )}
          {order.delivery?.proofPhotoUrl ? (
            <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={order.delivery.proofPhotoUrl}
                alt="Bukti serah terima paket"
                className="w-full max-h-[60vh] object-contain"
              />
            </div>
          ) : (
            <p className="text-xs text-neutral-slate flex items-center gap-1.5 pt-2">
              <Receipt size={14} aria-hidden="true" />
              <span>Foto bukti serah terima tidak dilampirkan.</span>
            </p>
          )}
        </div>
      </Modal>

      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}
    </div>
  );
}
