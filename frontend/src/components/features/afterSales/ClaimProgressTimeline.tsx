"use client";

import React, { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import {
  Check,
  Clock,
  X,
  WarningCircle,
  Truck,
  Wrench,
  ShieldCheck,
  Bank,
  Package,
  User,
  ArrowRight,
  Info,
  CalendarCheck,
  MapPin,
  CaretDown,
  CaretUp,
  ListChecks,
} from "@phosphor-icons/react";
import { AfterSalesCase, TimelineActivity } from "@/types/afterSales";

export interface TimelineStep {
  id: string;
  label: string;
  sublabel?: string;
  status: "COMPLETED" | "CURRENT" | "UPCOMING" | "REJECTED" | "WARNING";
  timestamp?: string;
  actor?: string;
  description?: string;
  evidenceRefs?: string[];
  icon?: React.ElementType;
}

interface ClaimProgressTimelineProps {
  caseData: AfterSalesCase;
  className?: string;
}

export function ClaimProgressTimeline({
  caseData,
  className = "",
}: ClaimProgressTimelineProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isPopupOpen, setIsPopupOpen] = useState(false);
  const [selectedStep, setSelectedStep] = useState<TimelineStep | null>(null);

  // Build adaptive steps based on resolution flow & current state
  const steps = buildAdaptiveTimelineSteps(caseData);

  const currentStepIndex = steps.findIndex((s) => s.status === "CURRENT");
  const currentStep =
    (currentStepIndex >= 0 ? steps[currentStepIndex] : steps.filter((s) => s.status === "COMPLETED").slice(-1)[0]) ||
    steps[0];

  const progressPercent =
    steps.length <= 1
      ? 100
      : Math.min(
          100,
          Math.max(
            0,
            ((currentStepIndex >= 0
              ? currentStepIndex
              : steps.filter((s) => s.status === "COMPLETED").length - 1) /
              (steps.length - 1)) *
              100
          )
        );

  const renderVerticalClaimSteps = () => (
    <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white overflow-hidden">
      {steps.map((step, idx) => {
        const Icon = step.icon || ShieldCheck;
        const isSelected = selectedStep?.id === step.id;
        return (
          <div key={step.id} className="bg-white">
            <button
              type="button"
              onClick={() => setSelectedStep(isSelected ? null : step)}
              className={`w-full p-3 flex items-start gap-3 text-left transition-colors cursor-pointer ${
                step.status === "CURRENT"
                  ? "bg-sky-50/75"
                  : step.status === "REJECTED"
                  ? "bg-rose-50/75"
                  : step.status === "COMPLETED"
                  ? "bg-emerald-50/35"
                  : "bg-slate-50/40"
              }`}
            >
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                  step.status === "COMPLETED"
                    ? "bg-emerald-600 text-white"
                    : step.status === "CURRENT"
                    ? "bg-primary text-white"
                    : step.status === "REJECTED"
                    ? "bg-rose-600 text-white"
                    : step.status === "WARNING"
                    ? "bg-amber-500 text-white"
                    : "bg-slate-200 text-neutral-muted"
                }`}
              >
                {step.status === "COMPLETED" ? (
                  <Check size={14} weight="bold" />
                ) : step.status === "REJECTED" ? (
                  <X size={14} weight="bold" />
                ) : step.status === "WARNING" ? (
                  <WarningCircle size={14} weight="fill" />
                ) : (
                  <Icon size={14} weight="bold" />
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-bold text-slate-900">
                    {idx + 1}. {step.label}
                  </span>
                  <span className="text-[11px] font-medium text-neutral-muted">
                    {step.timestamp ? formatShortDate(step.timestamp) : step.sublabel || ""}
                  </span>
                </div>
                {step.description && (
                  <p className="text-[11px] text-slate-600 leading-snug line-clamp-2">
                    {step.description}
                  </p>
                )}
              </div>
            </button>

            {isSelected && (
              <div className="px-3 pb-3 pt-2 bg-slate-50 border-t border-slate-100 text-[11px] space-y-1.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-semibold text-slate-700">
                    Waktu: {step.timestamp ? formatFullDate(step.timestamp) : "Menunggu tahap sebelumnya"}
                  </span>
                  {step.actor && (
                    <span className="font-semibold text-primary">{step.actor}</span>
                  )}
                </div>
                {step.description && <p className="text-slate-600">{step.description}</p>}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <div className={`space-y-3 ${className}`}>
      {/* Header Bar with Dropdown & Popup */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-xl bg-emerald-50/55 border border-emerald-200/80">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="w-2 h-2 rounded-full bg-emerald-600 shrink-0" />
            <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              Progres Klaim ({steps.length} Tahap)
            </h4>
            {currentStep && (
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-white text-emerald-800 border border-emerald-200">
                {currentStep.label}
              </span>
            )}
          </div>
          <div className="w-full max-w-xs h-1.5 bg-emerald-100 rounded-full overflow-hidden mt-1">
            <div
              className="h-full bg-emerald-600 rounded-full transition-all duration-500"
              style={{ width: `${Math.max(8, progressPercent)}%` }}
            />
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg border border-emerald-200 bg-white hover:bg-emerald-50 text-xs font-bold text-slate-800 cursor-pointer"
          >
            <span>{isExpanded ? "Tutup Alur" : "Lihat Tahapan"}</span>
            {isExpanded ? <CaretUp size={13} weight="bold" /> : <CaretDown size={13} weight="bold" />}
          </button>
          <button
            type="button"
            onClick={() => setIsPopupOpen(true)}
            className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 min-h-[36px] rounded-lg border border-sky-200 bg-white hover:bg-sky-50 text-xs font-bold text-primary cursor-pointer"
          >
            <ListChecks size={14} weight="bold" />
            <span>Popup</span>
          </button>
        </div>
      </div>

      {isExpanded && renderVerticalClaimSteps()}

      <Modal
        isOpen={isPopupOpen}
        onClose={() => setIsPopupOpen(false)}
        title="Riwayat & Alur Klaim Garansi"
        description={currentStep ? `Tahap saat ini: ${currentStep.label}` : undefined}
        maxWidth="lg"
        footer={
          <button
            type="button"
            onClick={() => setIsPopupOpen(false)}
            className="px-4 py-2 min-h-[40px] rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-dark cursor-pointer"
          >
            Tutup
          </button>
        }
      >
        {renderVerticalClaimSteps()}
      </Modal>
    </div>
  );
}

// -------------------------------------------------------------
// Timeline Step Builder: Adaptive based on Case Resolution Type
// -------------------------------------------------------------
function buildAdaptiveTimelineSteps(caseData: AfterSalesCase): TimelineStep[] {
  const activities = caseData.timeline || [];
  const findAct = (matcher: (a: TimelineActivity) => boolean) =>
    activities.find(matcher);

  const isCompleted = caseData.mainStatus === "COMPLETED";
  const isRejected = caseData.mainStatus === "REJECTED";
  const isNoResponse = caseData.isNoResponse;
  const isUnderReview =
    caseData.mainStatus === "UNDER_REVIEW" ||
    caseData.specialCondition === "WAITING_CUSTOMER_INFO";
  const isActionRequired =
    caseData.specialCondition === "WAITING_CUSTOMER_INFO" ||
    caseData.specialCondition === "WAITING_CUSTOMER_APPROVAL";
  const isAlternative = caseData.specialCondition === "WAITING_CUSTOMER_APPROVAL";
  const isInResolution = caseData.mainStatus === "IN_RESOLUTION";

  const resolvedSolution =
    caseData.approvedSolution ||
    caseData.chosenSolution ||
    caseData.customerRequestedSolution;

  // 1. Case Rejection Flow
  if (isRejected) {
    const rejAct = findAct(
      (a) =>
        a.title.toLowerCase().includes("tolak") ||
        a.description.toLowerCase().includes("tolak")
    );
    return [
      {
        id: "step-submitted",
        label: "Diajukan",
        status: "COMPLETED",
        timestamp: caseData.submittedAt,
        actor: "Pelanggan",
        description: `Klaim diajukan dengan alasan: ${caseData.issueReason}`,
        icon: ShieldCheck,
      },
      {
        id: "step-reviewed",
        label: "Ditinjau",
        status: "COMPLETED",
        timestamp: caseData.respondedAt || caseData.submittedAt,
        actor: caseData.organizationName,
        description: "Pemeriksaan data & kelayakan garansi dilakukan.",
        icon: Clock,
      },
      {
        id: "step-rejected",
        label: "Ditolak",
        status: "REJECTED",
        timestamp: caseData.respondedAt || activities[activities.length - 1]?.timestamp,
        actor: caseData.organizationName,
        description:
          caseData.rejectionReason ||
          rejAct?.description ||
          "Klaim tidak memenuhi kriteria garansi resmi.",
        icon: X,
      },
    ];
  }

  // 2. Case No Response Flow
  if (isNoResponse) {
    return [
      {
        id: "step-submitted",
        label: "Diajukan",
        status: "COMPLETED",
        timestamp: caseData.submittedAt,
        actor: "Pelanggan",
        description: `Klaim diajukan dengan alasan: ${caseData.issueReason}`,
        icon: ShieldCheck,
      },
      {
        id: "step-sla-breach",
        label: "72 Jam Lewat",
        status: "WARNING",
        timestamp: caseData.slaDeadlineAt,
        actor: "Sistem SERVIO",
        description:
          "Batas waktu respons 3 x 24 jam kalender pelaku usaha telah terlewati tanpa tanggapan.",
        icon: WarningCircle,
      },
      {
        id: "step-escalate",
        label: "Eskalasi Support",
        status: caseData.reportedToSupport ? "COMPLETED" : "CURRENT",
        timestamp: caseData.reportDetails?.reportedAt,
        actor: caseData.reportedToSupport ? "Pelanggan" : "Menunggu Pelanggan",
        description: caseData.reportedToSupport
          ? `Laporan diteruskan ke Pusat Bantuan SERVIO (Ref: ${caseData.reportDetails?.reportId}).`
          : "Anda berhak melaporkan masalah ini langsung ke tim mediasi SERVIO.",
        icon: Info,
      },
    ];
  }

  // 3. REFUND Flow
  if (resolvedSolution === "REFUND") {
    const isRefundProcessing =
      isInResolution && caseData.refundTrack?.status === "PROCESSING";
    const isRefundSuccess =
      isCompleted || caseData.refundTrack?.status === "SUCCEEDED";

    return [
      {
        id: "step-submitted",
        label: "Diajukan",
        status: "COMPLETED",
        timestamp: caseData.submittedAt,
        actor: "Pelanggan",
        description: `Klaim diajukan dengan permintaan solusi Refund.`,
        icon: ShieldCheck,
      },
      {
        id: "step-reviewed",
        label: isUnderReview
          ? "Sedang Ditinjau"
          : isAlternative
          ? "Tawaran Solusi"
          : "Ditinjau",
        status:
          isUnderReview || isActionRequired || isAlternative
            ? "CURRENT"
            : isInResolution || isCompleted
            ? "COMPLETED"
            : "UPCOMING",
        timestamp: caseData.respondedAt,
        actor: caseData.organizationName,
        description: isAlternative
          ? `Pelaku usaha menawarkan solusi alternatif. Menunggu persetujuan Anda.`
          : `Klaim diperiksa kelayakannya oleh ${caseData.organizationName}.`,
        icon: Clock,
      },
      {
        id: "step-approved",
        label: "Disetujui",
        status:
          isInResolution || isCompleted
            ? "COMPLETED"
            : isUnderReview || isActionRequired
            ? "UPCOMING"
            : "UPCOMING",
        timestamp: caseData.respondedAt,
        actor: caseData.organizationName,
        description: `Solusi Refund pengembalian dana telah disetujui.`,
        icon: Check,
      },
      {
        id: "step-refund-processing",
        label: "Refund Diproses",
        status: isRefundSuccess
          ? "COMPLETED"
          : isRefundProcessing
          ? "CURRENT"
          : "UPCOMING",
        timestamp: caseData.refundTrack?.approvedAt,
        actor: "Finance 06",
        description: `Pencairan dana ${
          caseData.refundTrack?.totalRefund
            ? "Rp " + Number(caseData.refundTrack.totalRefund).toLocaleString("id-ID")
            : ""
        } sedang diproses oleh sistem keuangan.`,
        icon: Bank,
      },
      {
        id: "step-completed",
        label: "Dana di S-Pay",
        status: isRefundSuccess ? "COMPLETED" : "UPCOMING",
        timestamp: caseData.refundTrack?.approvedAt,
        actor: "S-Pay Escrow",
        description: `Dana berhasil masuk ke saldo S-Pay akun pelanggan. Selesai.`,
        icon: ShieldCheck,
      },
    ];
  }

  // 4. REWORK Flow (Pengerjaan Ulang Jasa Digital Penuh)
  if (resolvedSolution === "REPAIR" || (resolvedSolution as any) === "REWORK") {
    const job = caseData.warrantyJob;
    const opStatus = job?.operationalStatus || (isCompleted ? "DONE" : isInResolution ? "ASSIGNED" : "NEW");
    const isJobAssigned = isInResolution || isCompleted || Boolean(job?.scheduledDate || job?.workerName);
    const isJobAccepted = isCompleted || opStatus === "ACCEPTED" || opStatus === "OTW" || opStatus === "IN_PROGRESS" || opStatus === "DONE";
    const isOtw = isCompleted || opStatus === "OTW" || opStatus === "IN_PROGRESS" || opStatus === "DONE";
    const isWorking = isCompleted || opStatus === "IN_PROGRESS" || opStatus === "DONE";
    const isDone = isCompleted || opStatus === "DONE";

    return [
      {
        id: "step-submitted",
        label: "Diajukan",
        status: "COMPLETED",
        timestamp: caseData.submittedAt,
        actor: "Pelanggan",
        description: `Pengajuan klaim garansi servis pengerjaan teknisi.`,
        icon: ShieldCheck,
      },
      {
        id: "step-assigned",
        label: "Ditugaskan",
        status: isJobAssigned ? "COMPLETED" : isUnderReview ? "CURRENT" : "UPCOMING",
        timestamp: caseData.respondedAt,
        actor: caseData.organizationName,
        description: job?.workerName
          ? `Teknisi ${job.workerName} ditugaskan untuk kunjungan ${job.scheduledDate || "sesuai jadwal"}.`
          : "Provider menyetujui servis ulang garansi Rp0 dan menugaskan teknisi resmi.",
        icon: CalendarCheck,
      },
      {
        id: "step-accepted",
        label: "Teknisi Terima",
        status: isJobAccepted ? "COMPLETED" : opStatus === "ASSIGNED" ? "CURRENT" : "UPCOMING",
        timestamp: undefined,
        actor: job?.workerName || "Teknisi",
        description: isJobAccepted
          ? `Teknisi ${job?.workerName || "Resmi"} telah menerima tugas dan siap berangkat.`
          : `Menunggu konfirmasi penerimaan tugas dari teknisi di aplikasi.`,
        icon: Check,
      },
      {
        id: "step-otw",
        label: "Teknisi OTW",
        status: isOtw ? (opStatus === "OTW" ? "CURRENT" : "COMPLETED") : opStatus === "ACCEPTED" ? "CURRENT" : "UPCOMING",
        timestamp: undefined,
        actor: job?.workerName || "Teknisi",
        description: opStatus === "OTW"
          ? `Teknisi sedang dalam perjalanan menuju lokasi Anda.`
          : isOtw
          ? `Teknisi telah sampai di lokasi perbaikan.`
          : `Teknisi bersiap menuju lokasi pelanggan.`,
        icon: Truck,
      },
      {
        id: "step-execution",
        label: "Pengerjaan Rp0",
        status: isDone ? "COMPLETED" : opStatus === "IN_PROGRESS" ? "CURRENT" : "UPCOMING",
        timestamp: undefined,
        actor: job?.workerName || "Teknisi",
        description: opStatus === "IN_PROGRESS"
          ? `Teknisi tiba di lokasi dan langsung melaksanakan perbaikan garansi bebas biaya.`
          : isDone
          ? `Pengerjaan fisik perbaikan selesai dan telah diuji tuntas.`
          : `Pengerjaan servis ulang garansi bebas biaya (tanpa diagnosa berbayar).`,
        icon: Wrench,
      },
      {
        id: "step-completed",
        label: "Selesai",
        status: isCompleted ? "COMPLETED" : isDone ? "CURRENT" : "UPCOMING",
        timestamp: isCompleted ? (caseData.respondedAt || caseData.submittedAt) : undefined,
        actor: "Pelanggan & Provider",
        description: isCompleted
          ? `Perbaikan garansi tuntas dan terverifikasi dengan bukti autentik hasil pengerjaan.`
          : `Menunggu konfirmasi akhir penyelesaian garansi.`,
        icon: ShieldCheck,
      },
    ];
  }

  // 5. REPLACEMENT Flow (Penggantian Barang / Retur Fisik)
  const rep = caseData.replacementShipment;
  const isDelivered = rep?.shippingStatus === "DELIVERED" || isCompleted;
  const isShipped = rep?.shippingStatus === "SHIPPED" || isDelivered;
  const isPacked = rep?.shippingStatus === "PREPARING" || isShipped;

  // Jika membutuhkan Retur Fisik ke Toko lebih dulu (Alur 6 Langkah Retur & Penggantian Unit)
  if (caseData.requiresReturn || caseData.returnShipping?.requiresPhysicalReturn || caseData.returnShipping) {
    const ret = caseData.returnShipping;
    const isAddressIssued = caseData.mainStatus !== "SUBMITTED";
    const isReturnShipped = Boolean(ret?.trackingNumber);
    const isQcPassed = Boolean(ret?.inspectedByMerchant);
    const isNewUnitShipped = rep?.shippingStatus === "SHIPPED" || isDelivered;

    return [
      {
        id: "step-submitted",
        label: "Diajukan",
        status: "COMPLETED",
        timestamp: caseData.submittedAt,
        actor: "Pelanggan",
        description: `Klaim retur dan penggantian unit diajukan oleh pembeli.`,
        icon: ShieldCheck,
      },
      {
        id: "step-address",
        label: "Alamat Terbit",
        status: isAddressIssued ? "COMPLETED" : "CURRENT",
        timestamp: caseData.respondedAt,
        actor: caseData.organizationName,
        description: isAddressIssued
          ? `Alamat gudang toko retur telah diterbitkan untuk pengiriman balik barang.`
          : `Menunggu penerbitan instruksi dan alamat gudang retur dari penjual.`,
        icon: MapPin,
      },
      {
        id: "step-return-shipped",
        label: "Kirim Retur",
        status: isReturnShipped ? "COMPLETED" : isAddressIssued ? "CURRENT" : "UPCOMING",
        timestamp: ret?.shippedAt,
        actor: "Pelanggan",
        description: isReturnShipped
          ? `Barang retur telah dikirim pembeli (Resi: ${ret?.trackingNumber || "-"}).`
          : `Pembeli menyiapkan dan mengirimkan barang rusak ke alamat retur toko.`,
        icon: Truck,
      },
      {
        id: "step-qc",
        label: "Toko QC",
        status: isQcPassed ? "COMPLETED" : isReturnShipped ? "CURRENT" : "UPCOMING",
        timestamp: ret?.receivedAt,
        actor: caseData.organizationName,
        description: isQcPassed
          ? `Barang retur telah diterima di gudang toko dan lulus inspeksi fisik.`
          : isReturnShipped
          ? `Barang retur dalam perjalanan atau antrian inspeksi QC toko.`
          : `Menunggu barang retur sampai di toko untuk pemeriksaan QC.`,
        icon: Check,
      },
      {
        id: "step-replacement-shipped",
        label: "Kirim Unit Baru",
        status: isDelivered ? "COMPLETED" : isNewUnitShipped ? "CURRENT" : isQcPassed ? "CURRENT" : "UPCOMING",
        timestamp: rep?.shippedAt,
        actor: rep?.courierName || caseData.organizationName,
        description: isNewUnitShipped
          ? (rep?.trackingUrl
              ? `Unit pengganti baru sedang diantar via ${rep?.courierName || "GoSend Instant"} (Ongkir Rp0). Pelanggan dapat memantau live tracking Gojek.`
              : `Unit baru dikirim via ${rep?.courierName || "Kurir Toko"} (Ongkir Rp0).`)
          : isQcPassed
          ? `Inspeksi QC lolos. Toko sedang menyiapkan unit baru untuk segera dikirimkan.`
          : `Pengiriman unit baru dilakukan setelah barang retur lolos inspeksi QC.`,
        icon: Truck,
      },
      {
        id: "step-completed",
        label: "Selesai",
        status: isCompleted ? "COMPLETED" : isDelivered ? "CURRENT" : "UPCOMING",
        timestamp: isCompleted ? (caseData.respondedAt || rep?.deliveredAt) : undefined,
        actor: "Pelanggan & Toko",
        description: isCompleted
          ? `Unit baru telah diterima dengan baik oleh pelanggan. Kasus retur selesai.`
          : `Menunggu penerimaan fisik dan konfirmasi unit pengganti dari pelanggan.`,
        icon: ShieldCheck,
      },
    ];
  }

  // Jika penggantian unit tanpa retur fisik (misal rusak total saat tiba)
  return [
    {
      id: "step-submitted",
      label: "Diajukan",
      status: "COMPLETED",
      timestamp: caseData.submittedAt,
      actor: "Pelanggan",
      description: `Klaim diajukan dengan permintaan unit pengganti baru.`,
      icon: ShieldCheck,
    },
    {
      id: "step-reviewed",
      label: isUnderReview ? "Sedang Ditinjau" : "Ditinjau",
      status:
        isUnderReview || isActionRequired
          ? "CURRENT"
          : isInResolution || isCompleted
          ? "COMPLETED"
          : "UPCOMING",
      timestamp: caseData.respondedAt,
      actor: caseData.organizationName,
      description: "Merchant memeriksa kelayakan klaim dan bukti kendala.",
      icon: Clock,
    },
    {
      id: "step-approved",
      label: "Disetujui",
      status: isInResolution || isCompleted ? "COMPLETED" : "UPCOMING",
      timestamp: caseData.respondedAt,
      actor: caseData.organizationName,
      description: "Penggantian unit baru disetujui tanpa biaya (Rp0).",
      icon: Check,
    },
    {
      id: "step-shipped",
      label: "Kirim Unit Baru",
      status: isDelivered ? "COMPLETED" : isShipped ? "CURRENT" : isPacked ? "CURRENT" : "UPCOMING",
      timestamp: rep?.shippedAt,
      actor: rep?.courierName || "Kurir Toko",
      description: (() => {
        if (!rep) return "Unit baru sedang disiapkan dan dikirim ke alamat Anda.";
        const isGoSend = rep.shippingMethod === "GOSEND" || rep.courierName?.toLowerCase().includes("gosend");
        if (isGoSend) {
          const driver = rep.driverName || "Driver GoSend";
          const phone = rep.driverPhone || "0812-9876-5432";
          return `Barang baru dikirim via GoSend Instant (${driver} - ${phone}) bebas ongkir.`;
        }
        const sender = rep.driverName || "Kurir Toko";
        const phone = rep.driverPhone || "0813-9876-5432";
        return `Barang baru diantar langsung oleh Kurir Toko (${sender} - ${phone}) bebas ongkir.`;
      })(),
      icon: Truck,
    },
    {
      id: "step-completed",
      label: "Selesai",
      status: isCompleted ? "COMPLETED" : isDelivered ? "CURRENT" : "UPCOMING",
      timestamp: rep?.deliveredAt,
      actor: "Pelanggan",
      description: isCompleted
        ? "Barang pengganti diterima dengan baik. Penyelesaian garansi selesai."
        : "Barang telah tiba. Silakan konfirmasi penerimaan unit pengganti.",
      icon: ShieldCheck,
    },
  ];
}

function formatShortDate(isoString: string): string {
  try {
    const d = new Date(isoString);
    return d.toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
    });
  } catch {
    return isoString;
  }
}

function formatFullDate(isoString: string): string {
  try {
    const d = new Date(isoString);
    return d.toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return isoString;
  }
}
