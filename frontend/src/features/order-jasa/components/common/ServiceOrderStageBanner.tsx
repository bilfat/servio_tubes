"use client";

import React, { useState, useEffect, useRef } from "react";
import { Modal } from "@/components/ui/Modal";
import {
  CheckCircle,
  CaretDown,
  CaretUp,
  CalendarBlank,
  Wrench,
  User,
  Truck,
  MapPin,
  CurrencyCircleDollar,
  ShieldCheck,
  Clock,
  HourglassMedium,
  Handshake,
  HouseLine,
  ListChecks,
  XCircle,
} from "@phosphor-icons/react";
import { ServiceOrder } from "../../types";

export interface ServiceOrderStageBannerProps {
  order: ServiceOrder;
  role: "CUSTOMER" | "PROVIDER" | "WORKER" | "ADMIN" | "FINANCE";
}

interface StageStep {
  stepNo: number;
  id: string;
  shortLabel: string;
  title: string;
  descriptionCustomer: string;
  descriptionProvider: string;
  descriptionWorker: string;
  icon: React.ComponentType<any>;
}

export const LIFECYCLE_STAGES: StageStep[] = [
  {
    stepNo: 1,
    id: "BOOKING_CREATED",
    shortLabel: "Booking & Survei",
    title: "Booking & Pembayaran Survei",
    descriptionCustomer: "Permohonan booking diajukan dan biaya survei/diagnosis telah diamankan di penampung escrow Servio.",
    descriptionProvider: "Customer mengajukan permohonan booking baru dengan jaminan biaya survei terverifikasi aman.",
    descriptionWorker: "Order baru masuk dalam antrean sistem penyedia jasa.",
    icon: CalendarBlank,
  },
  {
    stepNo: 2,
    id: "PROVIDER_REVIEW",
    shortLabel: "Konfirmasi Toko",
    title: "Keputusan Mitra Toko",
    descriptionCustomer: "Menunggu konfirmasi penerimaan pesanan oleh mitra toko.",
    descriptionProvider: "Tinjau jadwal dan keluhan pelanggan, lalu putuskan untuk Menerima atau Menolak order.",
    descriptionWorker: "Penyedia jasa sedang meninjau ketersediaan tim dan jadwal servis.",
    icon: Handshake,
  },
  {
    stepNo: 3,
    id: "WORKER_DISPATCH",
    shortLabel: "Penugasan Teknisi",
    title: "Penugasan Teknisi",
    descriptionCustomer: "Pesanan diterima mitra toko. Penyedia jasa sedang memilih teknisi yang bertugas.",
    descriptionProvider: "Pilih dan tugaskan teknisi bersertifikasi dari daftar tim bengkel Anda.",
    descriptionWorker: "Penyedia jasa sedang menugaskan teknisi untuk jadwal ini.",
    icon: User,
  },
  {
    stepNo: 4,
    id: "WORKER_REVIEW",
    shortLabel: "Respons Teknisi",
    title: "Respons Penugasan Teknisi",
    descriptionCustomer: "Teknisi telah dipilih dan sedang mengonfirmasi kesiapan jadwal kunjungan.",
    descriptionProvider: "Menunggu teknisi menerima lembar tugas kunjungan lapangan.",
    descriptionWorker: "Tugas baru masuk! Tinjau detail keluhan dan putuskan untuk Menerima atau Menolak tugas.",
    icon: Clock,
  },
  {
    stepNo: 5,
    id: "WAITING_SCHEDULE",
    shortLabel: "Jadwal Servis",
    title: "Kunjungan Terjadwal / Siap Berangkat",
    descriptionCustomer: "Penugasan teknisi terkonfirmasi. Teknisi akan berangkat pada jadwal yang ditentukan.",
    descriptionProvider: "Teknisi telah siap. Menunggu waktu keberangkatan sesuai slot jadwal.",
    descriptionWorker: "Jadwal kunjungan telah terkonfirmasi. Bersiap berangkat ke lokasi hunian pelanggan.",
    icon: HourglassMedium,
  },
  {
    stepNo: 6,
    id: "WORKER_OTW",
    shortLabel: "Teknisi OTW",
    title: "Teknisi Menuju Lokasi",
    descriptionCustomer: "Teknisi sedang dalam perjalanan menuju ke alamat hunian Anda.",
    descriptionProvider: "Teknisi sedang dalam perjalanan (OTW) menuju lokasi pelanggan.",
    descriptionWorker: "Anda sedang dalam perjalanan ke lokasi pelanggan. Berkendaralah dengan aman.",
    icon: Truck,
  },
  {
    stepNo: 7,
    id: "WORKER_ARRIVED",
    shortLabel: "Teknisi Tiba",
    title: "Teknisi Tiba di Lokasi",
    descriptionCustomer: "Teknisi telah tiba di lokasi hunian Anda dan bersiap memulai pemeriksaan.",
    descriptionProvider: "Teknisi telah sampai di lokasi hunian pelanggan.",
    descriptionWorker: "Anda telah tiba di lokasi hunian pelanggan. Siapkan peralatan inspeksi unit.",
    icon: MapPin,
  },
  {
    stepNo: 8,
    id: "DIAGNOSIS_IN_PROGRESS",
    shortLabel: "Diagnosa Unit",
    title: "Pemeriksaan & Diagnosa Unit",
    descriptionCustomer: "Teknisi sedang melakukan diagnosa menyeluruh pada unit untuk menentukan penyebab kendala.",
    descriptionProvider: "Teknisi sedang menginspeksi fisik unit dan menyusun rincian estimasi perbaikan.",
    descriptionWorker: "Lakukan pengujian fisik, analisa kerusakan, dan isi formulir hasil diagnosa lapangan.",
    icon: Wrench,
  },
  {
    stepNo: 9,
    id: "COST_APPROVAL",
    shortLabel: "Persetujuan Biaya",
    title: "Persetujuan Estimasi Biaya",
    descriptionCustomer: "Silakan tinjau rincian biaya pengerjaan & suku cadang yang diajukan oleh teknisi.",
    descriptionProvider: "Menunggu persetujuan biaya pengerjaan dari pelanggan (di aplikasi atau tatap muka langsung).",
    descriptionWorker: "Menunggu persetujuan rincian biaya oleh pelanggan sebelum perbaikan dapat dimulai.",
    icon: CurrencyCircleDollar,
  },
  {
    stepNo: 10,
    id: "EXECUTION_IN_PROGRESS",
    shortLabel: "Pengerjaan Servis",
    title: "Pelaksanaan Perbaikan Unit",
    descriptionCustomer: "Rincian biaya telah disetujui. Teknisi sedang melakukan tindakan servis dan penggantian part.",
    descriptionProvider: "Persetujuan biaya sah. Teknisi sedang melaksanakan pengerjaan servis di lokasi.",
    descriptionWorker: "Pengerjaan sedang berjalan. Laksanakan tindakan servis terstandar sesuai rincian.",
    icon: Wrench,
  },
  {
    stepNo: 11,
    id: "EXECUTION_FINISHED",
    shortLabel: "Servis Selesai",
    title: "Pengerjaan Servis Selesai",
    descriptionCustomer: "Teknisi telah menyelesaikan perbaikan dan menyerahkan hasil uji fungsi unit.",
    descriptionProvider: "Pekerjaan teknis di lokasi telah tuntas diselesaikan oleh teknisi.",
    descriptionWorker: "Pekerjaan fisik telah selesai. Bukti foto dan hasil pengujian unit telah diunggah.",
    icon: CheckCircle,
  },
  {
    stepNo: 12,
    id: "PAYMENT_EXECUTION",
    shortLabel: "Pelunasan Tagihan",
    title: "Pembayaran Pengerjaan",
    descriptionCustomer: "Silakan selesaikan pelunasan tagihan pengerjaan & suku cadang melalui platform Servio.",
    descriptionProvider: "Menunggu pelanggan menyelesaikan pembayaran tagihan pengerjaan ke rekening escrow penampung.",
    descriptionWorker: "Menunggu konfirmasi pelunasan tagihan pengerjaan oleh pelanggan.",
    icon: CurrencyCircleDollar,
  },
  {
    stepNo: 13,
    id: "VISIT_CLOSED",
    shortLabel: "Kunjungan Ditutup",
    title: "Penutupan Kunjungan Operasional",
    descriptionCustomer: "Pembayaran pengerjaan telah lunas terverifikasi. Teknisi telah menutup kunjungan kerja di lokasi.",
    descriptionProvider: "Kunjungan kerja lapangan telah ditutup oleh teknisi pasca pembayaran terverifikasi.",
    descriptionWorker: "Kunjungan lapangan selesai ditutup. Berikan rekomendasi perawatan berkala kepada pelanggan.",
    icon: HouseLine,
  },
  {
    stepNo: 14,
    id: "COMPLETED",
    shortLabel: "Selesai & Garansi",
    title: "Pesanan Selesai & Garansi Aktif",
    descriptionCustomer: "Pesanan selesai tuntas! Dana diteruskan ke mitra, garansi resmi aktif, dan Anda dapat memberi ulasan.",
    descriptionProvider: "Pesanan selesai sukses (COMPLETED). Dana masuk masa penahanan escrow 120 jam dan garansi aktif.",
    descriptionWorker: "Pekerjaan selesai sukses dan tercatat di riwayat performa kerja teknisi Anda.",
    icon: ShieldCheck,
  },
];

export function resolveCancelledStageIndex(order: ServiceOrder): number {
  if (
    order.providerDecisionStatus === "REJECTED" ||
    order.subStatus === "CANCELLED_PROVIDER_REJECTED" ||
    order.cancellation?.reasonCode === "PROVIDER_UNABLE"
  ) {
    return 1; // Tahap 2: Konfirmasi Toko
  }
  if (order.subStatus === "CANCELLED_DIAGNOSIS_UNPAID") {
    return 0; // Tahap 1: Booking & Survei
  }
  if (
    order.subStatus === "CANCELLED_PRICE_REJECTED" ||
    order.subStatus === "CANCELLED_SPAREPART_UNAVAILABLE" ||
    order.subStatus === "CANCELLED_REMOTE_TIMEOUT"
  ) {
    return 8; // Tahap 9: Persetujuan Biaya
  }
  if (order.subStatus === "CANCELLED_BEFORE_OTW") {
    if (order.assignment?.status === "ACCEPTED") {
      return 4; // Tahap 5: Jadwal Servis
    }
    if (order.assignment?.status === "ASSIGNED") {
      return 3; // Tahap 4: Respons Teknisi
    }
    if (order.providerDecisionStatus === "ACCEPTED") {
      return 2; // Tahap 3: Penugasan Teknisi
    }
    return 1; // Tahap 2: Konfirmasi Toko
  }
  if (order.assignment?.status === "ACCEPTED" || order.subStatus === "WORKER_ACCEPTED") {
    return 4; // Tahap 5: Jadwal Servis
  }
  if (order.assignment?.status === "ASSIGNED" || order.subStatus === "ASSIGNED_PENDING") {
    return 3; // Tahap 4: Respons Teknisi
  }
  if (order.providerDecisionStatus === "ACCEPTED") {
    return 2; // Tahap 3: Penugasan Teknisi
  }
  return 1; // Default ke Tahap 2: Konfirmasi Toko
}

export function resolveCurrentStageIndex(order: ServiceOrder): number {
  const status = (order.status || "") as string;
  const subStatus = (order.subStatus || "") as string;
  const providerDecision = (order.providerDecisionStatus || "") as string;
  const visitStatus = ((order.execution?.visitStatus || order.visit?.status || "") as string);
  const consentType = (order.diagnosis?.consent?.type || "") as string;
  const diagStatus = (order.diagnosis?.status || "") as string;
  const execPayment = order.paymentSummary?.executionPayment;

  // Step 14: Completed & Warranty Active
  if (
    status === "COMPLETED" ||
    subStatus === "COMPLETED_NORMAL" ||
    subStatus === "AUTO_COMPLETED_72H"
  ) {
    return 13; // Tahap 14 (Index 13)
  }

  // Cancelled or Rejected by Provider
  if (
    status === "CANCELLED" ||
    providerDecision === "REJECTED" ||
    subStatus === "CANCELLED_PROVIDER_REJECTED" ||
    subStatus.startsWith("CANCELLED_")
  ) {
    return resolveCancelledStageIndex(order);
  }

  // Step 13: Visit Closed
  if (
    subStatus === "VISIT_CLOSED" ||
    subStatus === "AWAITING_CUSTOMER_CONFIRMATION" ||
    subStatus === "WAITING_WORKER_CLOSE_VISIT" ||
    visitStatus === "PAID_VISIT_ENDED" ||
    visitStatus === "CLOSED" ||
    order.visit?.status === "CLOSED" ||
    order.visit?.status === "PAID_VISIT_ENDED" ||
    (order.execution?.finishedAt && execPayment?.status === "PAID")
  ) {
    return 12; // Tahap 13 (Index 12)
  }

  // Step 12: Payment Execution (Pelunasan Tagihan)
  // ONLY active after execution is finished AND payment is pending/overdue!
  if (
    subStatus === "WAITING_PAYMENT_EXECUTION" ||
    subStatus === "EXECUTION_PENDING" ||
    subStatus === "PAYMENT_OVERDUE" ||
    visitStatus === "WAITING_PAYMENT" ||
    (Boolean(order.execution?.finishedAt) && execPayment && execPayment.status !== "PAID")
  ) {
    return 11; // Tahap 12 (Index 11)
  }

  // Step 11: Execution Finished (Menunggu Konfirmasi QA / Pembayaran)
  if (
    subStatus === "WORKER_FINISHED" ||
    subStatus === "WORK_FINISHED" ||
    subStatus === "EXECUTION_FINISHED" ||
    Boolean(order.execution?.finishedAt)
  ) {
    return 10; // Tahap 11 (Index 10)
  }

  // Step 10: Execution In Progress
  if (
    subStatus === "EXECUTING" ||
    subStatus === "EXECUTION_IN_PROGRESS" ||
    subStatus === "IN_PERSON_CONSENT_RECORDED" ||
    subStatus === "PRICE_APPROVED" ||
    subStatus === "CONSENT_APPROVED" ||
    subStatus === "APPROVED_BY_CUSTOMER" ||
    consentType === "IN_PERSON_RECORDED" ||
    consentType === "REMOTE_APPROVED" ||
    Boolean(order.execution?.startedAt)
  ) {
    return 9; // Tahap 10 (Index 9)
  }

  // Step 9: Cost Approval
  if (
    subStatus === "WAITING_CUSTOMER_CONSENT" ||
    subStatus === "DIAGNOSIS_SUBMITTED" ||
    (diagStatus === "SUBMITTED" && consentType !== "REMOTE_APPROVED" && consentType !== "IN_PERSON_RECORDED")
  ) {
    return 8; // Tahap 9 (Index 8)
  }

  // Step 8: Diagnosis In Progress
  if (
    subStatus === "DIAGNOSING" ||
    subStatus === "DIAGNOSIS_IN_PROGRESS" ||
    visitStatus === "DIAGNOSING" ||
    order.visit?.status === "DIAGNOSING" ||
    (visitStatus === "ARRIVED" && (!diagStatus || diagStatus === "DRAFT"))
  ) {
    return 7; // Tahap 8 (Index 7)
  }

  // Step 7: Worker Arrived
  if (
    subStatus === "WORKER_ARRIVED" ||
    subStatus === "ARRIVED" ||
    visitStatus === "ARRIVED" ||
    order.visit?.status === "ARRIVED"
  ) {
    return 6; // Tahap 7 (Index 6)
  }

  // Step 6: Worker OTW
  if (
    subStatus === "WORKER_OTW" ||
    subStatus === "WORKER_ON_THE_WAY" ||
    subStatus === "OTW" ||
    visitStatus === "ON_THE_WAY" ||
    visitStatus === "OTW" ||
    order.visit?.status === "ON_THE_WAY" ||
    order.visit?.status === "OTW"
  ) {
    return 5; // Tahap 6 (Index 5)
  }

  // Step 5: Waiting Schedule (Worker has accepted assignment)
  if (
    subStatus === "WORKER_ACCEPTED" ||
    (order.assignment && order.assignment.status === "ACCEPTED")
  ) {
    return 4; // Tahap 5 (Index 4)
  }

  // Step 4: Worker Review (Dispatched to technician, awaiting worker response)
  if (
    subStatus === "ASSIGNED" ||
    subStatus === "ASSIGNED_PENDING" ||
    subStatus === "WAITING_WORKER_ACCEPTANCE" ||
    subStatus === "DISPATCHED_WAITING_ACCEPTANCE" ||
    (order.assignment && (order.assignment.status === "ASSIGNED" || (order.assignment.status as string) === "PENDING"))
  ) {
    return 3; // Tahap 4 (Index 3)
  }

  // Step 3: Worker Dispatch (Provider accepted order, now selecting technician)
  if (
    providerDecision === "ACCEPTED" ||
    subStatus === "PROVIDER_ACCEPTED" ||
    subStatus === "PAID_WAITING_DISPATCH"
  ) {
    return 2; // Tahap 3 (Index 2)
  }

  // Step 2: Provider Review (Incoming booking waiting for provider review/decision)
  if (
    providerDecision === "PENDING" ||
    subStatus === "WAITING_PROVIDER_ACCEPTANCE" ||
    subStatus === "UNASSIGNED" ||
    subStatus === "BOOKING_PAID" ||
    status === "BOOKING_PLACED"
  ) {
    return 1; // Tahap 2 (Index 1)
  }

  // Step 1: Initial Booking
  return 0; // Tahap 1 (Index 0)
}

export function ServiceOrderStageBanner({ order, role }: ServiceOrderStageBannerProps) {
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [isPopupOpen, setIsPopupOpen] = useState<boolean>(false);
  const [animatedProgress, setAnimatedProgress] = useState<number>(0);

  const prevExpandedRef = useRef<boolean>(false);

  const isRejectedByProvider =
    order.providerDecisionStatus === "REJECTED" ||
    order.subStatus === "CANCELLED_PROVIDER_REJECTED" ||
    (order.status === "CANCELLED" && order.cancellation?.cancelledByRole === "PROVIDER");

  const isCancelled =
    order.status === "CANCELLED" ||
    order.providerDecisionStatus === "REJECTED" ||
    order.subStatus === "CANCELLED_PROVIDER_REJECTED";

  const rejectionReason =
    order.cancellation?.reasonDetail ||
    order.providerRejectionReason ||
    (isRejectedByProvider
      ? "Pesanan ditolak oleh mitra penyedia jasa."
      : "Pesanan dibatalkan sesuai kebijakan operasional.");

  const isCompleted =
    order.status === "COMPLETED" ||
    order.subStatus === "COMPLETED_NORMAL" ||
    order.subStatus === "AUTO_COMPLETED_72H";

  const warrantyDays = order.serviceSnapshot?.warrantyDurationDays ?? 0;
  const hasWarranty = warrantyDays > 0;

  const currentStageIndex = resolveCurrentStageIndex(order);
  const currentStage = LIFECYCLE_STAGES[currentStageIndex] || LIFECYCLE_STAGES[0];

  const totalStages = LIFECYCLE_STAGES.length;
  // Progress between center of 1st node (index 0 = 0%) and center of 14th node (index 13 = 100%)
  const targetProgressPercent = totalStages > 1
    ? Math.min(100, (currentStageIndex / (totalStages - 1)) * 100)
    : 0;

  // Dynamic title & contextual description based on status, warranty, and role
  const stageTitle = (() => {
    if (isCompleted) {
      return hasWarranty
        ? `Pesanan Selesai & Garansi Resmi ${warrantyDays} Hari Aktif`
        : "Pesanan Selesai Tuntas";
    }
    if (currentStage.id === "VISIT_CLOSED") {
      if (
        order.subStatus === "VISIT_CLOSED" ||
        order.subStatus === "AWAITING_CUSTOMER_CONFIRMATION"
      ) {
        return "Kunjungan Ditutup — Menunggu Konfirmasi Pelanggan";
      }
      if (order.subStatus === "WAITING_WORKER_CLOSE_VISIT") {
        return "Pembayaran Lunas — Menunggu Penutupan Kunjungan";
      }
    }
    return currentStage.title;
  })();

  const resolvedDescription = (() => {
    if (isCompleted) {
      if (role === "CUSTOMER") {
        return hasWarranty
          ? `Pesanan telah Anda verifikasi selesai dan berfungsi dengan baik! Perlindungan garansi resmi ${warrantyDays} hari kini aktif di Pusat Garansi Servio, dan Anda dapat memberikan ulasan.`
          : "Pesanan telah Anda verifikasi selesai dan unit dipastikan bekerja dengan baik! Pembayaran diteruskan ke sistem escrow dan Anda dapat memberikan ulasan.";
      }
      if (role === "PROVIDER") {
        return hasWarranty
          ? `Pesanan selesai sukses (COMPLETED). Masa perlindungan garansi ${warrantyDays} hari aktif dan dana masuk penahanan escrow 120 jam.`
          : "Pesanan selesai sukses (COMPLETED). Dana masuk masa penahanan escrow 120 jam sebelum pencairan otomatis.";
      }
      return "Pekerjaan selesai sukses dan dikonfirmasi baik oleh pelanggan. Riwayat kinerja tercatat di rekapitulasi performa teknisi.";
    }
    if (
      currentStage.id === "VISIT_CLOSED" &&
      (order.subStatus === "VISIT_CLOSED" || order.subStatus === "AWAITING_CUSTOMER_CONFIRMATION")
    ) {
      if (role === "CUSTOMER") {
        return "Pembayaran pengerjaan telah lunas dan teknisi telah menutup kunjungan. Pastikan kembali hasil servis bekerja dengan baik, lalu tekan 'Pekerjaan Telah Selesai'.";
      }
      if (role === "PROVIDER") {
        return "Kunjungan lapangan telah ditutup teknisi. Menunggu pelanggan mengonfirmasi pekerjaan selesai dengan baik.";
      }
      return "Kunjungan lapangan telah resmi Anda tutup. Menunggu konfirmasi akhir dari pelanggan.";
    }
    if (
      currentStage.id === "VISIT_CLOSED" &&
      order.subStatus === "WAITING_WORKER_CLOSE_VISIT"
    ) {
      if (role === "CUSTOMER") {
        return "Pembayaran pengerjaan telah lunas terverifikasi di escrow. Menunggu teknisi menekan 'Akhiri Kunjungan' di lokasi.";
      }
      if (role === "PROVIDER") {
        return "Pembayaran pengerjaan telah lunas diverifikasi. Menunggu teknisi menutup kunjungan lapangan secara resmi.";
      }
      return "Pembayaran pengerjaan telah lunas diverifikasi! Segera rapikan peralatan kerja dan tekan 'Akhiri Kunjungan'.";
    }
    return role === "PROVIDER"
      ? currentStage.descriptionProvider
      : role === "WORKER"
      ? currentStage.descriptionWorker
      : currentStage.descriptionCustomer;
  })();

  // Check if today is scheduled date
  const todayStr = new Date().toISOString().split("T")[0];
  const isScheduledFuture =
    order.schedule?.date && order.schedule.date > todayStr && currentStageIndex <= 4;

  useEffect(() => {
    let t1: NodeJS.Timeout;
    if (isExpanded) {
      const isJustOpened = !prevExpandedRef.current;
      prevExpandedRef.current = true;
      if (isJustOpened) {
        setAnimatedProgress(0);
        t1 = setTimeout(() => {
          setAnimatedProgress(targetProgressPercent);
        }, 100);
      } else {
        setAnimatedProgress(targetProgressPercent);
      }
    } else {
      prevExpandedRef.current = false;
      setAnimatedProgress(0);
    }
    return () => {
      clearTimeout(t1);
    };
  }, [isExpanded, targetProgressPercent]);

  const renderVerticalStages = () => (
    <div className="space-y-2.5">
      {isCancelled && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs flex items-start gap-2.5">
          <XCircle size={18} weight="fill" className="text-rose-600 shrink-0 mt-0.5" />
          <span className="leading-snug">
            <strong className="font-bold">Pesanan Dihentikan:</strong>{" "}
            {isRejectedByProvider ? "Mitra menolak pesanan pada tahap ini." : "Pesanan dibatalkan pada tahap ini."} Alasan: &ldquo;{rejectionReason}&rdquo;. Dana survei Rp {(order.serviceSnapshot.diagnosisFee || 50000).toLocaleString("id-ID")} dikembalikan 100% ke saldo S-Pay.
          </span>
        </div>
      )}

      <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white overflow-hidden">
        {LIFECYCLE_STAGES.map((st, idx) => {
          const isFinalCompletedNode = isCompleted && idx === totalStages - 1;
          const isPassed = idx < currentStageIndex || isFinalCompletedNode;
          const isCurrent = idx === currentStageIndex && !isCompleted;
          const nodeLabel = st.id === "COMPLETED" && !hasWarranty ? "Selesai & Tuntas" : st.title;
          const nodeDesc =
            role === "PROVIDER"
              ? st.descriptionProvider
              : role === "WORKER"
              ? st.descriptionWorker
              : st.descriptionCustomer;

          return (
            <div
              key={st.id}
              className={`p-3 flex items-start gap-3 transition-colors ${
                isFinalCompletedNode
                  ? "bg-emerald-50/70"
                  : isCurrent
                  ? isCancelled
                    ? "bg-rose-50/75"
                    : "bg-sky-50/80"
                  : isPassed
                  ? "bg-white"
                  : "bg-slate-50/40 opacity-65"
              }`}
            >
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs shrink-0 mt-0.5 ${
                  isPassed
                    ? "bg-emerald-600 text-white"
                    : isCurrent
                    ? isCancelled
                      ? "bg-rose-600 text-white"
                      : "bg-primary text-white"
                    : "bg-slate-200 text-neutral-muted"
                }`}
              >
                {isPassed ? (
                  <CheckCircle size={15} weight="bold" />
                ) : isCurrent && isCancelled ? (
                  <XCircle size={15} weight="bold" />
                ) : (
                  <span className="font-mono text-[11px]">{st.stepNo}</span>
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span
                    className={`text-xs font-bold leading-snug ${
                      isFinalCompletedNode
                        ? "text-emerald-950"
                        : isCurrent
                        ? isCancelled
                          ? "text-rose-900"
                          : "text-primary"
                        : "text-slate-800"
                    }`}
                  >
                    {nodeLabel}
                  </span>
                  {isFinalCompletedNode ? (
                    <span className="text-[11px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full border border-emerald-200">
                      {hasWarranty ? "Garansi Aktif" : "Tuntas"}
                    </span>
                  ) : isPassed ? (
                    <span className="text-[11px] font-semibold bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full border border-emerald-200">
                      Tuntas
                    </span>
                  ) : isCurrent ? (
                    isCancelled ? (
                      <span className="text-[11px] font-bold bg-rose-100 text-rose-800 px-2 py-0.5 rounded-full border border-rose-200">
                        {isRejectedByProvider ? "Ditolak" : "Batal"}
                      </span>
                    ) : (
                      <span className="text-[11px] font-bold bg-white text-primary px-2 py-0.5 rounded-full border border-sky-200">
                        Aktif
                      </span>
                    )
                  ) : (
                    <span className="text-[11px] text-neutral-muted">Menunggu</span>
                  )}
                </div>
                {(isCurrent || isFinalCompletedNode) && (
                  <p className="text-[11px] text-slate-600 leading-relaxed">{nodeDesc}</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div
      className={`w-full rounded-2xl bg-white border shadow-servio-sm overflow-hidden transition-all duration-300 ${
        isCancelled
          ? "border-rose-200"
          : isCompleted
          ? "border-emerald-200/90"
          : "border-slate-200/90"
      }`}
    >
      {/* --------------------------------------------------------------------- */}
      {/* 1. TOP COMPACT SUMMARY BANNER (ALWAYS VISIBLE)                         */}
      {/* --------------------------------------------------------------------- */}
      <div
        className={`p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 border-b ${
          isCancelled
            ? "bg-gradient-to-r from-rose-50/90 via-red-50/40 to-white border-rose-200/80"
            : isCompleted
            ? "bg-gradient-to-r from-emerald-50/85 via-sky-50/40 to-white border-emerald-200/70"
            : "bg-gradient-to-r from-sky-50/70 via-sky-50/40 to-white border-slate-100"
        }`}
      >
        <div className="flex items-start gap-3.5 min-w-0 flex-1">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 shadow-servio-sm ${
              isCancelled
                ? "bg-rose-100 border border-rose-200 text-rose-600"
                : isCompleted
                ? "bg-emerald-100 border border-emerald-200 text-emerald-700"
                : "bg-primary/10 border border-primary/20 text-primary"
            }`}
          >
            {isCancelled ? (
              <XCircle size={22} weight="bold" />
            ) : isCompleted ? (
              hasWarranty ? (
                <ShieldCheck size={22} weight="fill" />
              ) : (
                <CheckCircle size={22} weight="fill" />
              )
            ) : (
              React.createElement(currentStage.icon, { size: 20, weight: "bold" })
            )}
          </div>
          <div className="space-y-1 min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              {isCancelled ? (
                <>
                  <span className="font-mono text-[11px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-rose-600 text-white shadow-servio-sm">
                    {isRejectedByProvider ? "Ditolak Mitra Toko" : "Pesanan Batal"} • Tahap {currentStage.stepNo} dari {totalStages}
                  </span>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
                    ✓ Refund 100% S-Pay (Rp {(order.serviceSnapshot.diagnosisFee || 50000).toLocaleString("id-ID")})
                  </span>
                </>
              ) : isCompleted ? (
                <>
                  <span className="font-mono text-[11px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-emerald-600 text-white shadow-servio-sm">
                    Tahap {currentStage.stepNo} dari {totalStages}
                  </span>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
                    ✓ Selesai Tuntas
                  </span>
                  {hasWarranty ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-sky-light text-primary border border-sky">
                      <ShieldCheck size={12} weight="fill" />
                      Garansi Resmi {warrantyDays} Hari Aktif
                    </span>
                  ) : (
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                      Tanpa Garansi Tambahan
                    </span>
                  )}
                </>
              ) : (
                <>
                  <span className="font-mono text-[11px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-primary text-white shadow-servio-sm">
                    Tahap {currentStage.stepNo} dari {totalStages}
                  </span>
                  {isScheduledFuture && (
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-sky-light text-primary border border-sky">
                      Terjadwal ({order.schedule.date})
                    </span>
                  )}
                </>
              )}
            </div>
            <h3
              className={`text-sm sm:text-base font-black font-display leading-tight truncate ${
                isCancelled
                  ? "text-rose-950"
                  : isCompleted
                  ? "text-emerald-950"
                  : "text-slate-900"
              }`}
            >
              {isCancelled
                ? isRejectedByProvider
                  ? `Pesanan Ditolak oleh Mitra Toko (${currentStage.title})`
                  : `Pesanan Telah Dibatalkan (${currentStage.title})`
                : stageTitle}
            </h3>
            <p className={`text-xs leading-relaxed max-w-3xl line-clamp-2 md:line-clamp-none ${isCancelled ? "text-rose-800 font-medium" : "text-slate-600"}`}>
              {isCancelled
                ? `Alasan: "${rejectionReason}". Alur pengerjaan resmi terhenti di Tahap ${currentStage.stepNo} (${currentStage.shortLabel}) dan dana survei telah dikembalikan utuh ke saldo S-Pay.`
                : resolvedDescription}
            </p>
          </div>
        </div>

        {/* Right Toggle Controls (Dropdown + Popup) */}
        <div className="flex items-center gap-2 self-stretch sm:self-end md:self-center shrink-0">
          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl text-xs font-bold border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition shadow-servio-sm cursor-pointer"
          >
            <span>{isExpanded ? "Tutup Tracking" : `Tracking (${currentStage.stepNo}/${totalStages})`}</span>
            {isExpanded ? <CaretUp size={14} weight="bold" /> : <CaretDown size={14} weight="bold" />}
          </button>
          <button
            type="button"
            onClick={() => setIsPopupOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl text-xs font-bold border border-sky-200 bg-sky-50 hover:bg-sky-100 text-primary transition cursor-pointer shrink-0"
          >
            <ListChecks size={15} weight="bold" />
            <span>Popup</span>
          </button>
        </div>
      </div>

      {/* --------------------------------------------------------------------- */}
      {/* 2. EXPANDABLE VERTICAL TRACKING DROPDOWN (NO HORIZONTAL SCROLL)       */}
      {/* --------------------------------------------------------------------- */}
      {isExpanded && (
        <div className="p-3.5 sm:p-5 bg-slate-50/70 space-y-3 animate-in fade-in duration-200">
          {/* Compact Progress Meter */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-800">
                {isCancelled
                  ? `Terhenti di Tahap ${currentStage.stepNo}: ${currentStage.shortLabel}`
                  : isCompleted
                  ? "Seluruh 14 Tahapan Jasa Tuntas"
                  : `Progres Pesanan Jasa (${currentStage.stepNo}/${totalStages} Tahap)`}
              </span>
              <span className="font-mono font-bold text-primary">
                {isCompleted ? "100%" : `${Math.round(targetProgressPercent)}%`}
              </span>
            </div>
            <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  isCancelled ? "bg-rose-600" : isCompleted ? "bg-emerald-600" : "bg-primary"
                }`}
                style={{ width: `${Math.max(6, animatedProgress || targetProgressPercent)}%` }}
              />
            </div>
          </div>

          {renderVerticalStages()}

          <div className="p-3 rounded-xl bg-white border border-slate-200/90 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <span className="font-medium text-slate-700">
              {isCancelled
                ? `Status: ${isRejectedByProvider ? "Ditolak Mitra" : "Dibatalkan"} (Tahap ${currentStage.stepNo})`
                : isCompleted
                ? `Status: ${stageTitle}`
                : `Tahap Aktif: ${stageTitle}`}
            </span>
            <button
              type="button"
              onClick={() => setIsPopupOpen(true)}
              className="text-xs font-bold text-primary hover:underline text-left sm:text-right cursor-pointer"
            >
              Buka dalam Popup Penuh &rarr;
            </button>
          </div>
        </div>
      )}

      {/* Popup Modal Tracking 14 Tahapan */}
      <Modal
        isOpen={isPopupOpen}
        onClose={() => setIsPopupOpen(false)}
        title="Tracking & Alur 14 Tahapan Jasa"
        description={`Status saat ini: Tahap ${currentStage.stepNo} dari ${totalStages} — ${currentStage.shortLabel}`}
        maxWidth="lg"
        footer={
          <button
            type="button"
            onClick={() => setIsPopupOpen(false)}
            className="px-4 py-2 min-h-[40px] rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-dark cursor-pointer"
          >
            Tutup Tracking
          </button>
        }
      >
        {renderVerticalStages()}
      </Modal>
    </div>
  );
}
