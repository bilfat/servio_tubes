"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  MapPin,
  User,
  Wrench,
  CalendarBlank,
  ShieldCheck,
  WarningCircle,
  CheckCircle,
  XCircle,
  UserPlus,
  Receipt,
  ArrowSquareOut,
  Clock,
  NavigationArrow,
  Broadcast,
  Camera,
  Cube,
  CaretDown,
  CaretUp,
  LockSimple,
  Phone,
  ClipboardText,
} from "@phosphor-icons/react";
import { Modal } from "@/components/ui/Modal";
import { OsmLocationMap } from "@/components/maps/OsmLocationMap";
import { ServiceOrder } from "@/features/order-jasa/types";
import { getSubStatusBadgeInfo } from "@/features/order-jasa/constants";
import {
  LIFECYCLE_STAGES,
  resolveCurrentStageIndex,
} from "@/features/order-jasa/components/common/ServiceOrderStageBanner";
import { AfterSalesCase } from "@/types/afterSales";
import { OrderWarrantyEntitlement } from "@/lib/afterSalesApi";
import { providerApi, ApiWorker } from "@/lib/servioApi";
import {
  formatCurrencyIdr,
  getServiceOrderWarrantyState,
  isOrderAwaitingProviderDecision,
} from "@/features/order-jasa/utils/providerMetrics";

export interface ProviderOrderModalProps {
  order: ServiceOrder | null;
  onClose: () => void;
  warrantyEntitlements?: OrderWarrantyEntitlement[];
  linkedCases?: AfterSalesCase[];
  onAcceptOrder: (order: ServiceOrder) => void;
  onRejectOrder: (order: ServiceOrder) => void;
  onAssignOrder: (order: ServiceOrder) => void;
}

const ACCEPTED_OR_LATER_SUB_STATUSES = new Set<string>([
  "WORKER_ACCEPTED",
  "WORKER_OTW",
  "WORKER_ARRIVED",
  "DIAGNOSING",
  "WAITING_CUSTOMER_CONSENT",
  "IN_PERSON_CONSENT_RECORDED",
  "PRICE_APPROVED",
  "EXECUTING",
  "WORK_FINISHED",
  "WAITING_WORKER_CLOSE_VISIT",
  "VISIT_CLOSED",
  "AWAITING_CUSTOMER_CONFIRMATION",
  "COMPLETED_NORMAL",
  "AUTO_COMPLETED_72H",
]);

function resolveProviderCaseTargetTab(cs: AfterSalesCase): "klaim" | "refund" {
  const sol = cs.approvedSolution || cs.chosenSolution || cs.customerRequestedSolution;
  return sol === "REFUND" ? "refund" : "klaim";
}

function isRenderableMediaUrl(ref?: string | null): boolean {
  if (!ref || typeof ref !== "string") return false;
  const t = ref.trim();
  return (
    t.startsWith("/storage/") ||
    t.startsWith("http://") ||
    t.startsWith("https://") ||
    t.startsWith("data:image/")
  );
}

function buildOsmLink(lat: number, lng: number): string {
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`;
}

function formatTimeWib(dateStr?: string | null): string {
  if (!dateStr) return "-";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return (
    new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jakarta",
    }).format(d) + " WIB"
  );
}

function hasWorkerAcceptedOrder(order: ServiceOrder | null): boolean {
  if (!order) return false;
  return (
    order.assignment?.status === "ACCEPTED" ||
    ACCEPTED_OR_LATER_SUB_STATUSES.has(String(order.subStatus || ""))
  );
}

function getAssignmentStatusMeta(order: ServiceOrder): {
  label: string;
  description: string;
  className: string;
} {
  const assignment = order.assignment;
  if (!assignment || !assignment.workerName) {
    return {
      label: "Belum Ditugaskan",
      description: "Pesanan belum memiliki teknisi pelaksana.",
      className: "bg-slate-100 text-slate-700 border-slate-200",
    };
  }
  if (assignment.status === "ACCEPTED" || hasWorkerAcceptedOrder(order)) {
    return {
      label: "Diterima Teknisi",
      description: "Teknisi sudah menerima pekerjaan ini dan sedang/siap menjalankan tugas.",
      className: "bg-emerald-50 text-emerald-800 border-emerald-200",
    };
  }
  if (assignment.status === "REJECTED") {
    return {
      label: "Ditolak Teknisi",
      description: assignment.rejectReason
        ? `Alasan: ${assignment.rejectReason}`
        : "Teknisi menolak penugasan. Silakan tugaskan teknisi lain.",
      className: "bg-rose-50 text-rose-700 border-rose-200",
    };
  }
  if (assignment.status === "EXPIRED") {
    return {
      label: "Kedaluwarsa",
      description: "Batas waktu respons teknisi habis. Silakan tugaskan teknisi baru.",
      className: "bg-amber-50 text-amber-800 border-amber-200",
    };
  }
  return {
    label: "Menunggu Respons Teknisi",
    description: "Penugasan sudah dikirim. Menunggu teknisi menerima atau menolak tugas.",
    className: "bg-amber-50 text-amber-800 border-amber-200",
  };
}

function getConsentStatusMeta(order: ServiceOrder): {
  label: string;
  className: string;
} {
  const consentType = order.diagnosis?.consent?.type;
  const diagStatus = order.diagnosis?.status;
  if (consentType === "IN_PERSON_RECORDED") {
    return {
      label: "Disetujui Langsung di Lokasi",
      className: "bg-emerald-50 text-emerald-800 border-emerald-200",
    };
  }
  if (consentType === "REMOTE_APPROVED" || diagStatus === "APPROVED") {
    return {
      label: "Disetujui Pelanggan",
      className: "bg-emerald-50 text-emerald-800 border-emerald-200",
    };
  }
  if (consentType === "REMOTE_REJECTED" || diagStatus === "REJECTED") {
    return {
      label: "Ditolak Pelanggan",
      className: "bg-rose-50 text-rose-700 border-rose-200",
    };
  }
  if (consentType === "REMOTE_TIMEOUT") {
    return {
      label: "Batas Waktu Persetujuan Habis",
      className: "bg-rose-50 text-rose-700 border-rose-200",
    };
  }
  if (order.subStatus === "WAITING_CUSTOMER_CONSENT" || diagStatus === "SUBMITTED") {
    return {
      label: "Menunggu Persetujuan Pelanggan",
      className: "bg-orange-50 text-orange-800 border-orange-200",
    };
  }
  return {
    label: "Draf Diagnosis",
    className: "bg-slate-100 text-slate-700 border-slate-200",
  };
}

function getSparepartSourceLabel(source: string): string {
  switch (source) {
    case "PROVIDER":
      return "Bengkel / Mitra";
    case "MERCHANT_05A":
      return "Toko Sparepart SERVIO";
    case "CUSTOMER":
      return "Milik Pelanggan";
    default:
      return source;
  }
}

export function ProviderOrderModal({
  order,
  onClose,
  warrantyEntitlements = [],
  linkedCases = [],
  onAcceptOrder,
  onRejectOrder,
  onAssignOrder,
}: ProviderOrderModalProps) {
  const [workers, setWorkers] = useState<ApiWorker[]>([]);
  const [isLoadingWorkers, setIsLoadingWorkers] = useState(false);
  const [showAllStages, setShowAllStages] = useState(false);

  useEffect(() => {
    if (!order) {
      setShowAllStages(false);
      return;
    }
    let cancelled = false;
    setIsLoadingWorkers(true);
    providerApi
      .getWorkers()
      .then((res) => {
        if (!cancelled && res.success && Array.isArray(res.data)) {
          setWorkers(res.data);
        }
      })
      .catch(() => {
        if (!cancelled) setWorkers([]);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingWorkers(false);
      });
    return () => {
      cancelled = true;
    };
  }, [order?.id]);

  const matchedWorker = useMemo(() => {
    if (!order?.assignment) return null;
    const targetId = String(order.assignment.workerId || "").trim().toLowerCase();
    const targetName = String(order.assignment.workerName || "").trim().toLowerCase();
    return (
      workers.find((w) => {
        const ids = [w.id, w.workerId, w.userId, w.user_id, w.membership_id]
          .filter(Boolean)
          .map((v) => String(v).trim().toLowerCase());
        if (targetId && ids.includes(targetId)) return true;
        const names = [w.fullName, w.name, w.display_name]
          .filter(Boolean)
          .map((v) => String(v).trim().toLowerCase());
        return Boolean(targetName && names.includes(targetName));
      }) || null
    );
  }, [order?.assignment, workers]);

  const warranty = order ? getServiceOrderWarrantyState(order) : null;
  const canAcceptOrReject = isOrderAwaitingProviderDecision(order);
  const workerAccepted = hasWorkerAcceptedOrder(order);
  const canAssign = Boolean(
    order &&
      !canAcceptOrReject &&
      order.status !== "COMPLETED" &&
      order.status !== "CANCELLED" &&
      !workerAccepted
  );

  const assignButtonLabel = (() => {
    if (!order?.assignment?.workerName) return "Tugaskan Teknisi";
    if (order.assignment.status === "REJECTED" || order.assignment.status === "EXPIRED") {
      return "Tugaskan Teknisi Baru";
    }
    return "Ubah Teknisi";
  })();

  const defaultWarrantyTab =
    linkedCases.length > 0 ? resolveProviderCaseTargetTab(linkedCases[0]) : "warranties";

  const currentStageIndex = order ? resolveCurrentStageIndex(order) : 0;
  const currentStage = LIFECYCLE_STAGES[currentStageIndex] || LIFECYCLE_STAGES[0];
  const subStatusBadge = order ? getSubStatusBadgeInfo(order.subStatus) : null;
  const assignmentMeta = order ? getAssignmentStatusMeta(order) : null;
  const consentMeta = order?.diagnosis ? getConsentStatusMeta(order) : null;

  // 2-stage payment / provider net payout truth check
  const diagPayment = order?.paymentSummary?.diagnosisPayment;
  const execPayment = order?.paymentSummary?.executionPayment;
  const providerFunds = order?.paymentSummary?.providerFunds;
  const isDiagnosisPaid = Boolean(
    diagPayment?.status === "PAID" ||
      providerFunds?.diagnosisStatus === "PAID" ||
      providerFunds?.diagnosisStatus === "HELD" ||
      providerFunds?.diagnosisStatus === "AVAILABLE" ||
      order?.status === "COMPLETED"
  );
  const isExecutionPaid = Boolean(
    execPayment?.status === "PAID" || order?.status === "COMPLETED"
  );

  const workerLat = matchedWorker?.last_gps_lat ?? null;
  const workerLng = matchedWorker?.last_gps_lng ?? null;
  const hasWorkerGps =
    typeof workerLat === "number" &&
    typeof workerLng === "number" &&
    Number.isFinite(workerLat) &&
    Number.isFinite(workerLng);

  const customerLat = order?.addressSnapshot?.latitude ?? null;
  const customerLng = order?.addressSnapshot?.longitude ?? null;
  const hasCustomerCoords =
    typeof customerLat === "number" &&
    typeof customerLng === "number" &&
    Number.isFinite(customerLat) &&
    Number.isFinite(customerLng);

  const mapLat = hasWorkerGps ? workerLat : hasCustomerCoords ? customerLat : null;
  const mapLng = hasWorkerGps ? workerLng : hasCustomerCoords ? customerLng : null;

  const hasExecutionProof = Boolean(
    order?.execution &&
      (order.execution.finishedAt ||
        order.execution.beforePhotos?.length ||
        order.execution.afterPhotos?.length ||
        order.execution.workSummary ||
        order.execution.testResults)
  );

  return (
    <Modal
      isOpen={Boolean(order)}
      onClose={onClose}
      size="4xl"
      title={order ? `Detail Pesanan #${order.orderNumber}` : "Rincian Pesanan Jasa"}
      description={order?.serviceSnapshot?.title || "Rincian Lengkap Pesanan Jasa Bengkel"}
      footer={
        order && (
          <div className="w-full flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 transition cursor-pointer"
              >
                Tutup
              </button>
              <Link
                href={`/provider/orders/${encodeURIComponent(order.id)}`}
                onClick={onClose}
                className="px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-[#0F4C81] inline-flex items-center gap-1.5 transition"
              >
                <ClipboardText size={15} weight="bold" />
                <span>Halaman Detail Lengkap</span>
                <ArrowSquareOut size={13} weight="bold" />
              </Link>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {(order.status === "COMPLETED" || warrantyEntitlements.length > 0 || linkedCases.length > 0) && (
                <Link
                  href={`/provider/warranty?tab=${defaultWarrantyTab}&search=${encodeURIComponent(order.orderNumber)}`}
                  onClick={onClose}
                  className="px-3.5 py-2 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-xs font-bold text-emerald-800 inline-flex items-center gap-1.5 transition"
                >
                  <ShieldCheck size={15} weight="bold" />
                  <span>Garansi Bengkel</span>
                  <ArrowSquareOut size={13} weight="bold" />
                </Link>
              )}

              {canAcceptOrReject && (
                <>
                  <button
                    type="button"
                    onClick={() => onRejectOrder(order)}
                    className="px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-bold text-rose-700 inline-flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <XCircle size={15} weight="bold" />
                    <span>Tolak</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onAcceptOrder(order)}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs font-bold text-white inline-flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <CheckCircle size={15} weight="bold" />
                    <span>Terima &amp; Tugaskan</span>
                  </button>
                </>
              )}

              {workerAccepted && order.status !== "COMPLETED" && order.status !== "CANCELLED" && (
                <span className="px-3.5 py-2 rounded-xl border border-emerald-200 bg-emerald-50 text-xs font-bold text-emerald-800 inline-flex items-center gap-1.5">
                  <LockSimple size={14} weight="bold" />
                  <span>Teknisi Sudah Menerima</span>
                </span>
              )}

              {canAssign && (
                <button
                  type="button"
                  onClick={() => onAssignOrder(order)}
                  className="px-4 py-2 rounded-xl bg-[#0F4C81] hover:bg-[#0c3c66] text-xs font-bold text-white inline-flex items-center gap-1.5 transition cursor-pointer"
                >
                  <UserPlus size={15} weight="bold" />
                  <span>{assignButtonLabel}</span>
                </button>
              )}
            </div>
          </div>
        )
      }
    >
      {order && (
        <div className="space-y-4 text-xs">
          {/* 1. Order Tracking & Lifecycle Progress */}
          <div className="p-4 rounded-2xl border border-slate-200 bg-white space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Clock size={16} weight="duotone" className="text-[#0F4C81] shrink-0" />
                <div className="min-w-0">
                  <p className="font-bold text-slate-900">
                    Tracking Pesanan · Tahap {currentStageIndex + 1}/{LIFECYCLE_STAGES.length}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {currentStage.title} — {currentStage.descriptionProvider}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {subStatusBadge && (
                  <span className="px-2.5 py-1 rounded-full border border-sky-200 bg-sky-50 text-[#0F4C81] text-[11px] font-bold">
                    {subStatusBadge.label}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setShowAllStages((prev) => !prev)}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-bold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>{showAllStages ? "Ringkas" : "Lihat Semua Tahap"}</span>
                  {showAllStages ? <CaretUp size={12} /> : <CaretDown size={12} />}
                </button>
              </div>
            </div>

            <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  order.status === "CANCELLED"
                    ? "bg-rose-500"
                    : order.status === "COMPLETED"
                    ? "bg-emerald-500"
                    : "bg-[#0F4C81]"
                }`}
                style={{
                  width: `${Math.min(
                    100,
                    Math.max(8, ((currentStageIndex + 1) / LIFECYCLE_STAGES.length) * 100)
                  )}%`,
                }}
              />
            </div>

            {showAllStages && (
              <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1">
                {LIFECYCLE_STAGES.map((stage, idx) => {
                  const isDone = order.status === "COMPLETED" || idx < currentStageIndex;
                  const isCurrent = order.status !== "COMPLETED" && idx === currentStageIndex;
                  return (
                    <div
                      key={stage.id}
                      className={`p-2.5 rounded-xl border text-[11px] flex items-start gap-2 ${
                        isCurrent
                          ? "bg-sky-50 border-[#0F4C81] text-slate-900"
                          : isDone
                          ? "bg-emerald-50/50 border-emerald-200/70 text-emerald-950"
                          : "bg-slate-50 border-slate-100 text-slate-400"
                      }`}
                    >
                      {isDone ? (
                        <CheckCircle size={14} weight="fill" className="text-emerald-600 shrink-0 mt-0.5" />
                      ) : isCurrent ? (
                        <span className="w-3 h-3 rounded-full bg-[#0F4C81] shrink-0 mt-0.5" />
                      ) : (
                        <span className="w-3 h-3 rounded-full bg-slate-200 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <p className="font-bold leading-tight">
                          {stage.stepNo}. {stage.shortLabel}
                        </p>
                        <p className="text-[10px] opacity-80 leading-snug mt-0.5">
                          {stage.descriptionProvider}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {order.timeline && order.timeline.length > 0 && (
              <div className="pt-2 border-t border-slate-100 space-y-1.5">
                <p className="text-[11px] font-bold text-slate-500 uppercase">Riwayat Aktivitas Terbaru</p>
                <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                  {[...order.timeline].slice(-4).reverse().map((ev, idx) => (
                    <div
                      key={ev.id || idx}
                      className="flex items-start justify-between gap-3 text-[11px] bg-slate-50 border border-slate-100 rounded-xl px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-slate-800">{ev.title}</p>
                        <p className="text-slate-600">{ev.description}</p>
                      </div>
                      <span className="text-[10px] text-slate-500 font-mono shrink-0">
                        {formatTimeWib(ev.timestamp)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 1b. Laporan Keterlambatan Perjalanan Teknisi (VISIT_DELAYED) */}
          {order.visit?.delayMinutes &&
            order.visit.delayMinutes > 0 &&
            order.status !== "COMPLETED" &&
            order.status !== "CANCELLED" && (
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 space-y-1">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 font-bold text-xs">
                    <WarningCircle size={16} weight="fill" className="text-amber-700 shrink-0" />
                    <span>
                      Pemberitahuan Keterlambatan Teknisi (+{order.visit.delayMinutes} Menit)
                    </span>
                  </div>
                  {order.visit.delayedAt && (
                    <span className="text-[11px] font-medium text-amber-800 font-mono">
                      {formatTimeWib(order.visit.delayedAt)}
                    </span>
                  )}
                </div>
                {order.visit.delayReason && (
                  <p className="text-[11px] text-amber-900">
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

          {/* 1c. Laporan Kendala Lapangan / Pembayaran (PAYMENT_ISSUE_REPORTED) */}
          {(order.execution?.visitStatus === "PAYMENT_ISSUE_REPORTED" ||
            order.execution?.paymentIssueReason) && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-300 text-rose-950 space-y-1">
              <div className="flex items-center gap-2 font-bold text-xs">
                <WarningCircle size={16} weight="fill" className="text-rose-700 shrink-0" />
                <span>Laporan Kendala Lapangan / Pembayaran</span>
              </div>
              <p className="text-[11px] text-rose-900">
                {order.execution?.paymentIssueReason ||
                  "Teknisi melaporkan kendala saat penutupan kunjungan atau pelunasan pembayaran."}
              </p>
            </div>
          )}

          {/* 1d. Usulan Jadwal Lanjutan / Follow-Up (Draft Bebas Survei Rp 0) */}
          {order.followUpDraft && (
            <div
              className={`p-3.5 rounded-2xl border space-y-1.5 ${
                order.followUpDraft.status === "ACTIVATED"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-950"
                  : order.followUpDraft.status === "EXPIRED"
                  ? "bg-slate-50 border-slate-200 text-slate-700"
                  : "bg-sky-50 border-sky-200 text-slate-900"
              }`}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-bold text-xs flex items-center gap-1.5">
                  <CalendarBlank size={15} weight="duotone" className="text-[#0F4C81]" />
                  <span>
                    {order.followUpDraft.status === "ACTIVATED"
                      ? "Order Lanjutan Bebas Survei (Rp 0) Telah Diaktifkan"
                      : order.followUpDraft.status === "EXPIRED"
                      ? "Usulan Jadwal Lanjutan Kedaluwarsa"
                      : "Usulan Booking Lanjutan dari Teknisi (Rp 0 Survei)"}
                  </span>
                </span>
                {order.followUpDraft.status === "ACTIVATED" &&
                  order.followUpDraft.activatedOrderId && (
                    <Link
                      href={`/provider/orders/${encodeURIComponent(order.followUpDraft.activatedOrderId)}`}
                      onClick={onClose}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1"
                    >
                      <span>Buka Order Lanjutan</span>
                      <ArrowSquareOut size={11} />
                    </Link>
                  )}
              </div>
              {(order.followUpDraft.recommendedDate || order.followUpDraft.recommendedSlot) && (
                <p className="text-[11px] opacity-90">
                  Rekomendasi jadwal:{" "}
                  <strong>
                    {order.followUpDraft.recommendedDate || "-"}
                    {order.followUpDraft.recommendedSlot
                      ? ` (${order.followUpDraft.recommendedSlot})`
                      : ""}
                  </strong>
                </p>
              )}
              {order.followUpDraft.notes && (
                <p className="text-[11px] opacity-85">Catatan: {order.followUpDraft.notes}</p>
              )}
            </div>
          )}

          {/* 2. Status Garansi & Pengajuan Purnajual */}
          {(order.status === "COMPLETED" ||
            warrantyEntitlements.length > 0 ||
            linkedCases.length > 0 ||
            warranty?.isActive) && (
            <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/80 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-900 flex items-center gap-1.5">
                  <ShieldCheck size={16} weight="duotone" className="text-emerald-600" />
                  <span>Status Garansi &amp; Pengajuan Purnajual</span>
                </span>
                <Link
                  href={`/provider/warranty?tab=${defaultWarrantyTab}&search=${encodeURIComponent(order.orderNumber)}`}
                  onClick={onClose}
                  className="text-[11px] font-bold text-[#0F4C81] hover:underline shrink-0"
                >
                  Kelola Garansi
                </Link>
              </div>

              {linkedCases.length > 0 && (
                <div className="space-y-1.5">
                  {linkedCases.map((cs) => {
                    const targetTab = resolveProviderCaseTargetTab(cs);
                    const typeLabel =
                      targetTab === "refund" ? "Pengajuan Pengembalian Dana" : "Klaim Perbaikan Ulang";
                    return (
                      <div
                        key={cs.id}
                        className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0 flex items-start gap-2">
                          <WarningCircle size={16} weight="bold" className="text-amber-700 shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <p className="font-bold text-amber-950 text-[11px]">
                              #{cs.caseNumber} · {typeLabel}
                            </p>
                            <p className="text-[11px] text-amber-800 truncate">
                              Status kasus: {cs.mainStatus}
                            </p>
                          </div>
                        </div>
                        <Link
                          href={`/provider/warranty?tab=${targetTab}&search=${encodeURIComponent(order.orderNumber)}`}
                          onClick={onClose}
                          className="px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold shrink-0 transition"
                        >
                          Proses Klaim
                        </Link>
                      </div>
                    );
                  })}
                </div>
              )}

              {warrantyEntitlements.length > 0 ? (
                <div className="space-y-1.5">
                  {warrantyEntitlements.map((ent) => {
                    const isAct = ent.is_active ?? ent.status === "ACTIVE";
                    return (
                      <div
                        key={ent.id}
                        className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                          isAct
                            ? "bg-emerald-50/75 border-emerald-200 text-emerald-950"
                            : "bg-white border-slate-200 text-slate-700"
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-[11px] truncate">
                            {ent.snapshot_name || "Garansi Layanan Bengkel"}
                          </p>
                          <p className="text-[11px] opacity-80 truncate">
                            {ent.item_title || order.serviceSnapshot?.title}
                          </p>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border shrink-0 ${
                            isAct
                              ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                              : "bg-slate-100 text-slate-600 border-slate-200"
                          }`}
                        >
                          {isAct ? `Aktif (Sisa ${ent.remaining_days ?? 0} Hari)` : "Garansi Berakhir"}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : warranty?.hasWarranty ? (
                <div
                  className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                    warranty.isActive
                      ? "bg-emerald-50/75 border-emerald-200 text-emerald-950"
                      : "bg-white border-slate-200 text-slate-700"
                  }`}
                >
                  <div>
                    <p className="font-bold text-[11px]">
                      {warranty.isActive
                        ? `Garansi Servis Aktif (${warranty.warrantyDays} Hari)`
                        : `Garansi Servis Berakhir (${warranty.warrantyDays} Hari)`}
                    </p>
                    {warranty.expiresAt && (
                      <p className="text-[11px] opacity-80">
                        Berlaku hingga{" "}
                        {new Date(warranty.expiresAt).toLocaleDateString("id-ID", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </p>
                    )}
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border shrink-0 ${
                      warranty.isActive
                        ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                        : "bg-slate-100 text-slate-600 border-slate-200"
                    }`}
                  >
                    {warranty.isActive ? `Sisa ${warranty.remainingDays} Hari` : "Berakhir"}
                  </span>
                </div>
              ) : linkedCases.length === 0 ? (
                <p className="text-[11px] text-slate-500">
                  Pesanan selesai ini tidak memiliki masa garansi tambahan maupun pengajuan klaim aktif.
                </p>
              ) : null}
            </div>
          )}

          {/* 3. 2-Column Main Information */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Left Column: Customer, Worker Assignment, & Live Tracking Map */}
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex items-center gap-2 font-bold text-slate-900">
                  <User size={16} weight="duotone" className="text-[#0F4C81]" />
                  <span>Data Pelanggan &amp; Lokasi Kunjungan</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-slate-700">
                  <div>
                    <p className="text-[11px] text-slate-500">Nama Pelanggan</p>
                    <p className="font-bold text-slate-900">{order.customerName}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Nomor Telepon</p>
                    <p className="font-semibold text-slate-800">{order.customerPhone || "-"}</p>
                  </div>
                </div>
                <div className="pt-1 flex items-start gap-2 text-slate-600">
                  <MapPin size={15} className="shrink-0 mt-0.5 text-rose-500" weight="fill" />
                  <span>
                    {order.addressSnapshot?.fullAddress || "-"}
                    {order.addressSnapshot?.district ? `, ${order.addressSnapshot.district}` : ""}
                    {order.addressSnapshot?.city ? `, ${order.addressSnapshot.city}` : ""}
                  </span>
                </div>
              </div>

              {/* Assignment & Worker Status */}
              <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-bold text-slate-900">
                    <CalendarBlank size={16} weight="duotone" className="text-[#0F4C81]" />
                    <span>Jadwal &amp; Status Penugasan Teknisi</span>
                  </div>
                  {assignmentMeta && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold border shrink-0 ${assignmentMeta.className}`}
                    >
                      {assignmentMeta.label}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-[11px] text-slate-500">Jadwal Kedatangan</p>
                    <p className="font-bold text-slate-900">
                      {order.schedule?.date || "-"} ({order.schedule?.timeSlot || "-"})
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Teknisi Bertugas</p>
                    <p className="font-bold text-slate-900">
                      {order.assignment?.workerName || "Belum Ditugaskan"}
                    </p>
                    {order.assignment?.workerPhone && (
                      <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                        <Phone size={12} />
                        <span>{order.assignment.workerPhone}</span>
                      </p>
                    )}
                  </div>
                </div>
                {assignmentMeta && (
                  <p className="text-[11px] text-slate-600 bg-slate-50 border border-slate-100 rounded-xl px-3 py-2">
                    {assignmentMeta.description}
                  </p>
                )}
              </div>

              {/* Live Worker Map Tracking */}
              <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-bold text-slate-900">
                    <NavigationArrow size={16} weight="duotone" className="text-[#0F4C81]" />
                    <span>Peta Lokasi &amp; Tracking Teknisi</span>
                  </div>
                  <Link
                    href="/provider/workers?tab=RADAR"
                    onClick={onClose}
                    className="text-[11px] font-bold text-[#0F4C81] hover:underline shrink-0 inline-flex items-center gap-1"
                  >
                    <span>Radar Teknisi</span>
                    <ArrowSquareOut size={11} />
                  </Link>
                </div>

                {mapLat !== null && mapLng !== null ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold border ${
                          hasWorkerGps && matchedWorker?.is_gps_tracking
                            ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                            : hasWorkerGps
                            ? "bg-sky-50 text-sky-800 border-sky-200"
                            : "bg-slate-100 text-slate-600 border-slate-200"
                        }`}
                      >
                        <Broadcast size={12} weight="bold" />
                        <span>
                          {hasWorkerGps && matchedWorker?.is_gps_tracking
                            ? "Live GPS Teknisi Aktif"
                            : hasWorkerGps
                            ? "Lokasi GPS Terakhir Teknisi"
                            : "Lokasi Kunjungan Pelanggan"}
                        </span>
                      </span>
                      <a
                        href={buildOsmLink(mapLat, mapLng)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-bold text-[#0F4C81] hover:underline inline-flex items-center gap-1"
                      >
                        <span>Buka Peta</span>
                        <ArrowSquareOut size={11} />
                      </a>
                    </div>
                    <div className="rounded-xl overflow-hidden border border-slate-200 h-44 bg-slate-100">
                      <OsmLocationMap
                        title="Peta Tracking Lokasi Teknisi"
                        lat={mapLat}
                        lng={mapLng}
                        markerLabel={
                          hasWorkerGps
                            ? matchedWorker?.fullName || matchedWorker?.name || "Teknisi"
                            : "Lokasi Pelanggan"
                        }
                        pulse={Boolean(hasWorkerGps && matchedWorker?.is_gps_tracking)}
                        className="w-full h-full"
                      />
                    </div>
                    {hasWorkerGps ? (
                      <p className="text-[11px] text-slate-600">
                        {matchedWorker?.last_gps_address || `${workerLat!.toFixed(5)}, ${workerLng!.toFixed(5)}`}
                        {matchedWorker?.last_gps_updated_at
                          ? ` · Diperbarui ${formatTimeWib(matchedWorker.last_gps_updated_at)}`
                          : ""}
                      </p>
                    ) : (
                      <p className="text-[11px] text-slate-500">
                        {isLoadingWorkers
                          ? "Memuat lokasi GPS terbaru teknisi..."
                          : "Teknisi belum mengirim sinyal GPS terbaru; peta menampilkan titik kunjungan pelanggan."}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-100 rounded-xl p-3">
                    {isLoadingWorkers
                      ? "Memuat titik lokasi teknisi..."
                      : "Koordinat GPS teknisi dan lokasi pelanggan belum tersedia untuk pesanan ini."}
                  </p>
                )}
              </div>
            </div>

            {/* Right Column: Complaint, Full Diagnosis + Cost Proposal, & 2-Stage Payment */}
            <div className="space-y-4">
              {/* Complaint & Full Diagnosis */}
              <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-bold text-slate-900">
                    <Wrench size={16} weight="duotone" className="text-[#0F4C81]" />
                    <span>Keluhan &amp; Hasil Diagnosa</span>
                  </div>
                  {consentMeta && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${consentMeta.className}`}
                    >
                      {consentMeta.label}
                    </span>
                  )}
                </div>

                <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 space-y-1.5">
                  <p className="text-[11px] font-bold text-slate-500 uppercase">Keluhan Pelanggan</p>
                  <p className="text-slate-700 leading-relaxed">
                    {order.complaint?.description || "Tidak ada catatan keluhan tambahan."}
                  </p>
                  {order.complaint?.symptoms && order.complaint.symptoms.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {order.complaint.symptoms.map((sym, i) => (
                        <span
                          key={i}
                          className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-semibold text-slate-700"
                        >
                          {sym}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {order.diagnosis ? (
                  <div className="space-y-2.5 pt-2 border-t border-slate-100">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span>Oleh {order.diagnosis.workerName || order.assignment?.workerName || "Teknisi"}</span>
                      <span>Versi #{order.diagnosis.version}</span>
                    </div>

                    <div className="space-y-2 bg-sky-50/50 border border-sky-100 rounded-xl p-3">
                      <div>
                        <p className="text-[11px] font-bold text-slate-500 uppercase">Temuan Kerusakan</p>
                        <p className="text-slate-900 font-medium">{order.diagnosis.findings || "-"}</p>
                      </div>
                      {order.diagnosis.rootCause && (
                        <div>
                          <p className="text-[11px] font-bold text-slate-500 uppercase">Penyebab Utama</p>
                          <p className="text-slate-800">{order.diagnosis.rootCause}</p>
                        </div>
                      )}
                      {order.diagnosis.recommendedActions && (
                        <div>
                          <p className="text-[11px] font-bold text-slate-500 uppercase">Rekomendasi Tindakan</p>
                          <p className="text-slate-800">{order.diagnosis.recommendedActions}</p>
                        </div>
                      )}
                    </div>

                    {order.diagnosis.damagePhotos && order.diagnosis.damagePhotos.length > 0 && (
                      <div className="space-y-1">
                        <p className="text-[11px] font-bold text-slate-500 uppercase flex items-center gap-1">
                          <Camera size={13} />
                          <span>Foto Pemeriksaan ({order.diagnosis.damagePhotos.length})</span>
                        </p>
                        <div className="flex items-center gap-2 overflow-x-auto pb-1">
                          {order.diagnosis.damagePhotos.map((photo, idx) =>
                            isRenderableMediaUrl(photo) ? (
                              <a key={idx} href={photo} target="_blank" rel="noopener noreferrer" className="shrink-0">
                                <img
                                  src={photo}
                                  alt={`Foto pemeriksaan ${idx + 1}`}
                                  className="w-16 h-16 rounded-xl object-cover border border-slate-200 hover:opacity-85 transition"
                                />
                              </a>
                            ) : (
                              <span
                                key={idx}
                                className="px-2 py-1 rounded-lg bg-slate-50 border border-slate-200 text-[10px] font-mono text-slate-600 shrink-0"
                              >
                                {photo}
                              </span>
                            )
                          )}
                        </div>
                      </div>
                    )}

                    {/* Pengajuan Biaya Layanan (Work Items & Spareparts) */}
                    {order.diagnosis.costBreakdown && (
                      <div className="space-y-2 pt-2 border-t border-slate-100">
                        <p className="text-[11px] font-bold text-[#0F4C81] uppercase flex items-center gap-1">
                          <Cube size={13} weight="duotone" />
                          <span>Pengajuan Biaya Layanan &amp; Suku Cadang</span>
                        </p>

                        {order.diagnosis.costBreakdown.workItems.length > 0 && (
                          <div className="space-y-1">
                            <p className="text-[10px] font-bold text-slate-500">Biaya Perbaikan Jasa</p>
                            {order.diagnosis.costBreakdown.workItems.map((wi, idx) => (
                              <div
                                key={wi.id || idx}
                                className="flex items-start justify-between gap-2 text-[11px] bg-slate-50 border border-slate-100 rounded-lg px-2.5 py-1.5"
                              >
                                <div className="min-w-0">
                                  <p className="font-semibold text-slate-800">{wi.title || "Biaya Perbaikan Jasa"}</p>
                                  {wi.description && (
                                    <p className="text-[10px] text-slate-500">{wi.description}</p>
                                  )}
                                  <p className="text-[10px] text-slate-500">
                                    {wi.qty > 1
                                      ? `${wi.qty} × ${formatCurrencyIdr(wi.unitPrice)}`
                                      : "Uang jasa"}
                                  </p>
                                </div>
                                <span className="font-bold text-slate-900 font-mono shrink-0">
                                  {formatCurrencyIdr(wi.subtotal)}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}

                        {order.diagnosis.costBreakdown.spareparts.length > 0 && (
                          <div className="space-y-1">
                            <p className="text-[10px] font-bold text-slate-500">Suku Cadang</p>
                            {order.diagnosis.costBreakdown.spareparts.map((sp, idx) => (
                              <div
                                key={sp.id || idx}
                                className="flex items-start justify-between gap-2 text-[11px] bg-slate-50 border border-slate-100 rounded-lg px-2.5 py-1.5"
                              >
                                <div className="min-w-0">
                                  <p className="font-semibold text-slate-800">{sp.name || "Suku Cadang"}</p>
                                  <p className="text-[10px] text-slate-500">
                                    {getSparepartSourceLabel(sp.source)} · {sp.qty} × {formatCurrencyIdr(sp.unitPrice)}
                                    {!sp.isAvailableForVisit ? " · Stok Tidak Tersedia" : ""}
                                  </p>
                                  {sp.specification && (
                                    <p className="text-[10px] text-slate-500">{sp.specification}</p>
                                  )}
                                </div>
                                <span className="font-bold text-slate-900 font-mono shrink-0">
                                  {sp.source === "CUSTOMER" ? "Rp 0" : formatCurrencyIdr(sp.subtotal)}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="flex items-center justify-between pt-1.5 border-t border-slate-200 font-bold text-slate-900">
                          <span>Total Pengajuan Biaya Pengerjaan</span>
                          <span className="text-[#0F4C81] font-mono">
                            {formatCurrencyIdr(order.diagnosis.costBreakdown.grandTotal)}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500 italic">
                    Belum ada hasil diagnosa atau pengajuan biaya dari teknisi.
                  </p>
                )}
              </div>

              {/* 2-Stage Payment & Provider Payout Summary (Honest Timing!) */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center gap-2 font-bold text-slate-900">
                  <Receipt size={16} weight="duotone" className="text-[#0F4C81]" />
                  <span>Ringkasan Pembayaran &amp; Dana Mitra (2 Tahap)</span>
                </div>

                {/* Stage 1: Booking / Diagnosis Fee */}
                <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-800 text-[11px]">
                      Tahap 1 · Biaya Booking / Survei
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                        isDiagnosisPaid
                          ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                          : "bg-amber-50 text-amber-800 border-amber-200"
                      }`}
                    >
                      {isDiagnosisPaid ? "Lunas · Diterima" : "Belum Dibayar"}
                    </span>
                  </div>
                  {isDiagnosisPaid ? (
                    <div className="flex items-center justify-between text-slate-700">
                      <span>Uang diterima tahap booking/survei</span>
                      <span className="font-bold font-mono text-emerald-700">
                        {formatCurrencyIdr(
                          providerFunds?.diagnosisGross ??
                            diagPayment?.amount ??
                            order.serviceSnapshot?.diagnosisFee ??
                            0
                        )}
                      </span>
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-500">
                      Pelanggan belum menyelesaikan pembayaran booking/survei — belum ada dana yang diterima mitra.
                    </p>
                  )}
                </div>

                {/* Stage 2: Execution / Completion Payment */}
                <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-800 text-[11px]">
                      Tahap 2 · Pelunasan Pengerjaan
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                        isExecutionPaid
                          ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                          : "bg-slate-100 text-slate-600 border-slate-200"
                      }`}
                    >
                      {isExecutionPaid ? "Lunas · Selesai" : "Belum Dibayar"}
                    </span>
                  </div>

                  {isExecutionPaid ? (
                    <div className="space-y-1 pt-0.5">
                      <div className="flex items-center justify-between text-slate-600">
                        <span>Jasa Pengerjaan</span>
                        <span className="font-mono font-semibold text-slate-900">
                          {formatCurrencyIdr(
                            providerFunds?.laborAmount ??
                              order.diagnosis?.costBreakdown?.workTotal ??
                              execPayment?.laborSubtotal ??
                              0
                          )}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-slate-600">
                        <span>Suku Cadang</span>
                        <span className="font-mono font-semibold text-slate-900">
                          {formatCurrencyIdr(
                            providerFunds?.partsAmount ??
                              order.diagnosis?.costBreakdown?.sparepartTotal ??
                              execPayment?.partsSubtotal ??
                              0
                          )}
                        </span>
                      </div>
                      {providerFunds && (
                        <>
                          <div className="flex items-center justify-between text-rose-600">
                            <span>Potongan Biaya Platform</span>
                            <span className="font-mono font-bold">
                              -{formatCurrencyIdr(providerFunds.platformFee)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between pt-1.5 border-t border-slate-200 font-bold text-[#0F4C81]">
                            <span>Total Hak Bersih Mitra</span>
                            <span className="font-mono text-sm">
                              {formatCurrencyIdr(providerFunds.netAmount)}
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-500">
                            Status saldo:{" "}
                            <strong>
                              {providerFunds.status === "AVAILABLE"
                                ? "Siap Ditarik (AVAILABLE)"
                                : providerFunds.status === "WITHDRAWN"
                                ? "Sudah Ditarik"
                                : "Ditahan Sementara (HELD)"}
                            </strong>
                          </p>
                        </>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <p className="text-[11px] text-slate-500">
                        {order.diagnosis?.costBreakdown
                          ? "Biaya pengerjaan sudah diajukan, tetapi belum dibayar pelanggan sehingga belum menjadi pendapatan mitra."
                          : "Belum ada pelunasan pengerjaan karena diagnosa / pembayaran tahap 2 belum selesai."}
                      </p>
                      {order.diagnosis?.costBreakdown && (
                        <div className="flex items-center justify-between text-[11px] text-slate-600 pt-1 border-t border-slate-100">
                          <span>Nilai pengajuan (belum dibayar)</span>
                          <span className="font-mono font-semibold text-slate-700">
                            {formatCurrencyIdr(order.diagnosis.costBreakdown.grandTotal)}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* 4. Before & After Execution Proof */}
          {hasExecutionProof && order.execution && (
            <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-3">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                <h3 className="font-bold text-slate-900 flex items-center gap-1.5">
                  <CheckCircle size={16} weight="bold" className="text-emerald-600" />
                  <span>Bukti Hasil Pekerjaan (Before &amp; After)</span>
                </h3>
                {order.execution.finishedAt && (
                  <span className="text-[11px] text-slate-500 font-mono">
                    Selesai {formatTimeWib(order.execution.finishedAt)}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold text-slate-600">
                    Foto Sebelum ({order.execution.beforePhotos?.length || 0})
                  </p>
                  {order.execution.beforePhotos && order.execution.beforePhotos.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {order.execution.beforePhotos.map((p, i) =>
                        isRenderableMediaUrl(p) ? (
                          <a
                            key={i}
                            href={p}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Buka Foto Sebelum Pengerjaan"
                          >
                            <img
                              src={p}
                              alt={`Before ${i + 1}`}
                              className="w-24 h-24 rounded-xl object-cover border border-slate-200 hover:opacity-85 transition"
                            />
                          </a>
                        ) : (
                          <span
                            key={i}
                            className="px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-mono text-slate-700"
                          >
                            {p}
                          </span>
                        )
                      )}
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-400 italic">Tidak ada foto sebelum.</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold text-slate-600">
                    Foto Sesudah ({order.execution.afterPhotos?.length || 0})
                  </p>
                  {order.execution.afterPhotos && order.execution.afterPhotos.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {order.execution.afterPhotos.map((p, i) =>
                        isRenderableMediaUrl(p) ? (
                          <a
                            key={i}
                            href={p}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Buka Foto Sesudah Pengerjaan"
                          >
                            <img
                              src={p}
                              alt={`After ${i + 1}`}
                              className="w-24 h-24 rounded-xl object-cover border border-slate-200 hover:opacity-85 transition"
                            />
                          </a>
                        ) : (
                          <span
                            key={i}
                            className="px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-mono text-slate-700"
                          >
                            {p}
                          </span>
                        )
                      )}
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-400 italic">Tidak ada foto sesudah.</p>
                  )}
                </div>
              </div>

              {(order.execution.workSummary ||
                order.execution.testResults ||
                order.execution.notes ||
                (order.execution.usedSpareparts && order.execution.usedSpareparts.length > 0)) && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-2">
                  {order.execution.workSummary && (
                    <div>
                      <p className="text-[10px] font-bold text-slate-500 uppercase">Ringkasan Pekerjaan</p>
                      <p className="text-slate-800">{order.execution.workSummary}</p>
                    </div>
                  )}
                  {order.execution.testResults && (
                    <div className="text-emerald-800">
                      <span className="font-bold">Hasil Pengujian: </span>
                      <span>{order.execution.testResults}</span>
                    </div>
                  )}
                  {order.execution.notes && (
                    <div>
                      <p className="text-[10px] font-bold text-slate-500 uppercase">Catatan Tambahan Teknisi</p>
                      <p className="text-slate-700">{order.execution.notes}</p>
                    </div>
                  )}
                  {order.execution.usedSpareparts && order.execution.usedSpareparts.length > 0 && (
                    <div>
                      <p className="text-[10px] font-bold text-slate-500 uppercase mb-1">
                        Suku Cadang Terpakai
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {order.execution.usedSpareparts.map((part, idx) => (
                          <span
                            key={idx}
                            className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-semibold text-slate-700"
                          >
                            {part}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

export const ProviderOrderDrawer = ProviderOrderModal;
