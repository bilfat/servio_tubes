"use client";

import React, { useState, useEffect, useMemo, Suspense } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import {
  ShieldCheck,
  Clock,
  ClockCounterClockwise,
  CheckCircle,
  ArrowsClockwise,
  MagnifyingGlass,
  Check,
  Sparkle,
} from "@phosphor-icons/react";
import { useAfterSales } from "@/features/afterSales/useAfterSales";
import { CustomerWarrantyEntitlement, AfterSalesCase } from "@/types/afterSales";
import { WarrantyClaimModal } from "@/components/features/afterSales/WarrantyClaimModal";
import {
  WarrantyActiveCard,
  WarrantyCaseCard,
  WarrantyExpiredCard,
} from "@/components/features/afterSales/CustomerWarrantyCards";
import { WarrantyCertificateModal } from "@/components/features/afterSales/WarrantyCertificateModal";
import { WarrantyCaseTimelineModal } from "@/components/features/afterSales/WarrantyCaseTimelineModal";
import type {
  MainTab,
  ItemTypeFilter,
} from "@/components/features/afterSales/WarrantyHelpers";

function CustomerWarrantiesAndSubmissionsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const rawTab = searchParams.get("tab");
  const initialTab: MainTab =
    rawTab === "submissions"
      ? "submissions"
      : rawTab === "history" || rawTab === "expired"
      ? "history"
      : "active";

  const [activeTab, setActiveTab] = useState<MainTab>(initialTab);
  const [warrantyFilter, setWarrantyFilter] = useState<ItemTypeFilter>("ALL");
  const [warrantySearch, setWarrantySearch] = useState("");
  const [submissionFilter, setSubmissionFilter] = useState<ItemTypeFilter>("ALL");
  const [submissionSearch, setSubmissionSearch] = useState("");
  const [historyTypeFilter, setHistoryTypeFilter] = useState<
    "ALL" | "CLAIMED" | "EXPIRED"
  >("ALL");

  const [claimModalWarranty, setClaimModalWarranty] =
    useState<CustomerWarrantyEntitlement | null>(null);
  const [viewingWarranty, setViewingWarranty] =
    useState<CustomerWarrantyEntitlement | null>(null);
  const [viewingCase, setViewingCase] = useState<AfterSalesCase | null>(null);
  const [isWarrantyDomainLocked, setIsWarrantyDomainLocked] = useState(false);

  const [additionalEvidenceText, setAdditionalEvidenceText] = useState("");
  const [isSubmittingEvidence, setIsSubmittingEvidence] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const {
    warranties,
    cases,
    isLoading: isLoadingAfterSales,
    error: afterSalesError,
    getCaseById,
    customerAcceptAlternativeProposal,
    customerRejectAlternativeProposal,
    customerReportIssue,
    customerAddEvidence,
    customerConfirmCompletion,
    refreshData,
  } = useAfterSales();

  useEffect(() => {
    const tabParam = searchParams.get("tab");
    const domainParam = searchParams.get("domain")?.toUpperCase();
    const lockedParam = searchParams.get("locked") === "1";
    if (domainParam === "SERVICE" || domainParam === "PRODUCT") {
      setWarrantyFilter(domainParam);
      setIsWarrantyDomainLocked(lockedParam);
    } else {
      setIsWarrantyDomainLocked(false);
    }
    if (
      tabParam === "active" ||
      tabParam === "submissions" ||
      tabParam === "history"
    ) {
      setActiveTab(tabParam);
    } else if (tabParam === "expired") {
      setActiveTab("history");
    }
    const cId = searchParams.get("caseId");
    if (cId) {
      const matched = getCaseById(cId);
      if (matched) {
        setViewingCase(matched);
      }
    }
  }, [searchParams, getCaseById]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const activeWarranties = useMemo(() => {
    return warranties.filter((w) => {
      const isEligible = w.isClaimEligible !== false;
      const hasRemaining =
        w.remainingQuantity === undefined || w.remainingQuantity > 0;
      const notConsumed = w.status === "ACTIVE";

      const hasCaseHistory = cases.some(
        (c) =>
          (c.warrantyId && c.warrantyId === w.id) ||
          (c.sourceOrderId && c.sourceOrderId === w.orderId) ||
          (c.sourceOrderNumber && c.sourceOrderNumber === w.orderNumber)
      );

      if (
        !w.isActive ||
        !isEligible ||
        !hasRemaining ||
        !notConsumed ||
        hasCaseHistory
      ) {
        return false;
      }
      if (warrantyFilter !== "ALL" && w.itemType !== warrantyFilter) {
        return false;
      }
      if (
        warrantySearch &&
        !w.itemTitle.toLowerCase().includes(warrantySearch.toLowerCase()) &&
        !w.organizationName.toLowerCase().includes(warrantySearch.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [warranties, cases, warrantyFilter, warrantySearch]);

  const expiredWarranties = useMemo(() => {
    return warranties.filter((w) => {
      const isConsumed = w.status === "CONSUMED";
      const isClaimActive =
        w.status === "CLAIM_LOCKED" ||
        w.activeCaseStatus === "SUBMITTED" ||
        w.activeCaseStatus === "UNDER_REVIEW" ||
        w.activeCaseStatus === "IN_RESOLUTION" ||
        w.activeCaseStatus === "AWAITING_RETURN";
      const isExpired =
        (!w.isActive ||
          w.status === "EXPIRED" ||
          (w.remainingDays !== undefined && w.remainingDays <= 0)) &&
        !isClaimActive;

      if (!isConsumed && !isExpired) return false;
      if (warrantyFilter !== "ALL" && w.itemType !== warrantyFilter)
        return false;
      if (
        warrantySearch &&
        !w.itemTitle.toLowerCase().includes(warrantySearch.toLowerCase()) &&
        !w.organizationName.toLowerCase().includes(warrantySearch.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [warranties, warrantyFilter, warrantySearch]);

  const inProgressCases = useMemo(
    () =>
      cases.filter(
        (c) =>
          c.mainStatus !== "COMPLETED" &&
          c.mainStatus !== "REJECTED" &&
          c.mainStatus !== "CANCELLED"
      ),
    [cases]
  );

  const resolvedCases = useMemo(
    () =>
      cases.filter(
        (c) =>
          c.mainStatus === "COMPLETED" ||
          c.mainStatus === "REJECTED" ||
          c.mainStatus === "CANCELLED"
      ),
    [cases]
  );

  const filteredSubmissions = useMemo(() => {
    return inProgressCases.filter((c) => {
      if (submissionFilter === "PRODUCT") {
        const isProd =
          c.caseType === "claim_product" ||
          c.caseType === "return_product" ||
          c.organizationType === "MERCHANT";
        if (!isProd) return false;
      }
      if (submissionFilter === "SERVICE") {
        const isServ =
          c.caseType === "claim_service" || c.organizationType === "PROVIDER";
        if (!isServ) return false;
      }
      if (
        submissionSearch &&
        !c.itemTitle.toLowerCase().includes(submissionSearch.toLowerCase()) &&
        !c.caseNumber.toLowerCase().includes(submissionSearch.toLowerCase()) &&
        !c.organizationName
          .toLowerCase()
          .includes(submissionSearch.toLowerCase()) &&
        !c.sourceOrderNumber
          ?.toLowerCase()
          .includes(submissionSearch.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [inProgressCases, submissionFilter, submissionSearch]);

  const filteredHistory = useMemo(() => {
    return resolvedCases.filter((c) => {
      if (submissionFilter === "PRODUCT") {
        const isProd =
          c.caseType === "claim_product" ||
          c.caseType === "return_product" ||
          c.organizationType === "MERCHANT";
        if (!isProd) return false;
      }
      if (submissionFilter === "SERVICE") {
        const isServ =
          c.caseType === "claim_service" || c.organizationType === "PROVIDER";
        if (!isServ) return false;
      }
      if (
        submissionSearch &&
        !c.itemTitle.toLowerCase().includes(submissionSearch.toLowerCase()) &&
        !c.caseNumber.toLowerCase().includes(submissionSearch.toLowerCase()) &&
        !c.organizationName
          .toLowerCase()
          .includes(submissionSearch.toLowerCase()) &&
        !c.sourceOrderNumber
          ?.toLowerCase()
          .includes(submissionSearch.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [resolvedCases, submissionFilter, submissionSearch]);

  const naturalExpiredWarranties = useMemo(() => {
    return expiredWarranties.filter((w) => {
      const isConsumed = w.status === "CONSUMED";
      const hasMatchedCase = cases.some(
        (c) =>
          c.sourceOrderId === w.orderId ||
          (c as any).source_order_id === w.orderId ||
          c.sourceOrderNumber === w.orderNumber ||
          c.warrantyId === w.id ||
          (c as any).entitlement_id === w.id ||
          (c as any).entitlementId === w.id
      );
      return !hasMatchedCase && !isConsumed;
    });
  }, [expiredWarranties, cases]);

  const filteredExpiredWarranties = useMemo(() => {
    return naturalExpiredWarranties.filter((w) => {
      if (submissionFilter === "PRODUCT" && w.itemType !== "PRODUCT")
        return false;
      if (submissionFilter === "SERVICE" && w.itemType !== "SERVICE")
        return false;
      if (
        submissionSearch &&
        !w.itemTitle.toLowerCase().includes(submissionSearch.toLowerCase()) &&
        !w.organizationName
          .toLowerCase()
          .includes(submissionSearch.toLowerCase()) &&
        !w.orderNumber?.toLowerCase().includes(submissionSearch.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [naturalExpiredWarranties, submissionFilter, submissionSearch]);

  const handleAcceptProposal = async (caseId: string) => {
    try {
      await customerAcceptAlternativeProposal(caseId);
      showToast(
        "Tawaran solusi alternatif berhasil disetujui. Mitra segera memproses tindakan."
      );
      await refreshData();
      if (viewingCase && viewingCase.id === caseId) {
        const updated = getCaseById(caseId);
        if (updated) setViewingCase(updated);
      }
    } catch (err: any) {
      showToast(err.message || "Gagal menyetujui tawaran.");
    }
  };

  const handleRejectProposal = async (caseId: string) => {
    try {
      await customerRejectAlternativeProposal(
        caseId,
        "Konsumen menolak tawaran alternatif, meminta solusi sesuai hak awal."
      );
      showToast(
        "Tawaran ditolak. Kasus tetap tercatat di tab Pengajuan untuk negosiasi lanjutan."
      );
      await refreshData();
      if (viewingCase && viewingCase.id === caseId) {
        const updated = getCaseById(caseId);
        if (updated) setViewingCase(updated);
      }
    } catch (err: any) {
      showToast(err.message || "Gagal menolak tawaran.");
    }
  };

  const handleReportIssue = async (caseId: string) => {
    try {
      await customerReportIssue(
        caseId,
        "Mitra tidak merespons pengajuan garansi dalam batas waktu 3x24 jam kalender."
      );
      showToast(
        "Laporan telah dikirimkan ke Tim Mediasi & Perlindungan Konsumen SERVIO."
      );
      await refreshData();
      if (viewingCase && viewingCase.id === caseId) {
        const updated = getCaseById(caseId);
        if (updated) setViewingCase(updated);
      }
    } catch (err: any) {
      showToast(err.message || "Gagal melaporkan kendala.");
    }
  };

  const handleAddEvidence = async (caseId: string) => {
    if (!additionalEvidenceText.trim()) {
      showToast("Mohon tuliskan keterangan atau tautan bukti tambahan.");
      return;
    }
    setIsSubmittingEvidence(true);
    try {
      await customerAddEvidence(
        caseId,
        additionalEvidenceText.trim(),
        "text/plain",
        1024
      );
      showToast(
        "Bukti tambahan berhasil dikirim ke mitra untuk melanjutkan peninjauan."
      );
      setAdditionalEvidenceText("");
      await refreshData();
      if (viewingCase && viewingCase.id === caseId) {
        const updated = getCaseById(caseId);
        if (updated) setViewingCase(updated);
      }
    } catch (err: any) {
      showToast(err.message || "Gagal mengirim bukti tambahan.");
    } finally {
      setIsSubmittingEvidence(false);
    }
  };

  const handleConfirmCompletion = async (caseId: string) => {
    try {
      await customerConfirmCompletion(caseId, "CUSTOMER_VERIFIED_COMPLETION");
      showToast(
        "Verifikasi selesai! Kasus klaim tuntas dan hak garansi selesai."
      );
      setViewingCase(null);
    } catch (err: any) {
      showToast(err?.message || "Gagal mengonfirmasi penyelesaian.");
    }
  };

  const pendingActionCount = cases.filter(
    (c) =>
      c.specialCondition === "WAITING_CUSTOMER_INFO" ||
      c.specialCondition === "WAITING_CUSTOMER_APPROVAL" ||
      c.isNoResponse
  ).length;

  return (
    <div className="min-h-[100dvh] bg-white pb-24 text-neutral-dark antialiased">
      {toastMessage && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-xl bg-neutral-dark text-white text-xs font-semibold shadow-servio-lg flex items-center gap-2.5 border border-slate-700">
          <Sparkle size={16} weight="fill" className="text-amber-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      <div className="bg-white border-b border-slate-200">
        <div className="w-full max-w-6xl mx-auto px-2.5 sm:px-6 lg:px-8 pt-3 sm:pt-4 pb-3">
          <div className="flex items-center justify-between gap-2 pb-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Link
                href="/profile"
                aria-label="Kembali ke Profil"
                className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 transition shrink-0 font-bold"
              >
                &larr;
              </Link>
              <h1 className="text-sm sm:text-base font-bold font-display text-neutral-dark truncate">
                {isWarrantyDomainLocked
                  ? warrantyFilter === "SERVICE"
                    ? "Garansi Jasa"
                    : "Garansi Barang"
                  : "Garansi"}
              </h1>
            </div>

            <button
              type="button"
              onClick={() => {
                if (activeWarranties.length > 0) {
                  setClaimModalWarranty(activeWarranties[0]);
                } else {
                  showToast(
                    "Pilih salah satu kartu pesanan aktif di bawah untuk mengajukan klaim."
                  );
                }
              }}
              className="min-h-[38px] px-3 py-1.5 bg-primary hover:bg-primary-dark text-white text-xs font-semibold rounded-xl transition-colors inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <ShieldCheck size={15} weight="bold" />
              <span>Klaim</span>
            </button>
          </div>

          <div className="flex items-center gap-2 border-b border-slate-200 -mb-3 pb-1 overflow-x-auto">
            <button
              type="button"
              onClick={() => {
                setActiveTab("active");
                router.push("/warranties?tab=active");
              }}
              className={`min-h-[44px] px-3.5 rounded-lg text-xs font-bold transition-colors inline-flex items-center gap-2 shrink-0 ${
                activeTab === "active"
                  ? "bg-sky-light text-primary"
                  : "text-neutral-slate hover:text-neutral-dark hover:bg-slate-50"
              }`}
            >
              <ShieldCheck size={16} weight="bold" />
              <span>Garansi Aktif</span>
              <span className="ml-0.5 px-2 py-0.5 rounded-full text-[11px] bg-white text-primary border border-sky font-bold tabular-nums">
                {activeWarranties.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab("submissions");
                router.push("/warranties?tab=submissions");
              }}
              className={`min-h-[44px] px-3.5 rounded-lg text-xs font-bold transition-colors inline-flex items-center gap-2 shrink-0 ${
                activeTab === "submissions"
                  ? "bg-sky-light text-primary"
                  : "text-neutral-slate hover:text-neutral-dark hover:bg-slate-50"
              }`}
            >
              <ArrowsClockwise size={16} weight="bold" />
              <span>Sedang Diajukan</span>
              <span
                className={`ml-0.5 px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                  inProgressCases.length > 0
                    ? "bg-rose-50 text-rose-700 border border-rose-200"
                    : "bg-slate-100 text-neutral-slate border border-slate-200"
                }`}
              >
                {inProgressCases.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab("history");
                router.push("/warranties?tab=history");
              }}
              className={`min-h-[44px] px-3.5 rounded-lg text-xs font-bold transition-colors inline-flex items-center gap-2 shrink-0 ${
                activeTab === "history"
                  ? "bg-sky-light text-primary"
                  : "text-neutral-slate hover:text-neutral-dark hover:bg-slate-50"
              }`}
            >
              <ClockCounterClockwise size={16} weight="bold" />
              <span>Riwayat Garansi</span>
              <span className="ml-0.5 px-2 py-0.5 rounded-full text-[11px] bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold tabular-nums">
                {resolvedCases.length + naturalExpiredWarranties.length}
              </span>
            </button>
          </div>
        </div>
      </div>

      <div className="w-full max-w-6xl mx-auto px-2.5 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6 pb-20">
        {afterSalesError && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-xs font-bold text-rose-800">
                Gagal Memuat Data Garansi
              </p>
              <p className="text-[11px] text-rose-700">{afterSalesError}</p>
            </div>
            <button
              type="button"
              onClick={() => refreshData()}
              disabled={isLoadingAfterSales}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold transition-colors shrink-0 cursor-pointer disabled:opacity-60"
            >
              <ArrowsClockwise size={14} weight="bold" className={isLoadingAfterSales ? "animate-spin" : ""} />
              <span>Muat Ulang</span>
            </button>
          </div>
        )}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-4">
          <button
            type="button"
            onClick={() => {
              setActiveTab("active");
              router.push("/warranties?tab=active");
            }}
            className="text-left bg-emerald-50/60 p-3 sm:p-4 rounded-xl border border-emerald-200 hover:border-emerald-300 transition-colors cursor-pointer"
          >
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 block">
              Garansi Aktif
            </span>
            <div className="flex items-baseline gap-1.5 sm:gap-2 mt-1">
              <span className="type-kpi text-emerald-700 tabular-nums">
                {activeWarranties.length}
              </span>
              <span className="text-[11px] text-emerald-800/80 font-medium truncate">
                Perlindungan
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab("submissions");
              router.push("/warranties?tab=submissions");
            }}
            className="text-left bg-sky-50/65 p-3 sm:p-4 rounded-xl border border-sky-200 hover:border-sky-300 transition-colors cursor-pointer"
          >
            <span className="text-[11px] font-bold uppercase tracking-wider text-primary block">
              Pengajuan Berjalan
            </span>
            <div className="flex items-baseline gap-1.5 sm:gap-2 mt-1">
              <span className="type-kpi text-primary tabular-nums">
                {inProgressCases.length}
              </span>
              <span className="text-[11px] text-slate-600 font-medium truncate">
                Diproses
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab("submissions");
              router.push("/warranties?tab=submissions");
            }}
            className="text-left bg-amber-50 p-3 sm:p-4 rounded-xl border border-amber-200 hover:border-amber-300 transition-colors cursor-pointer"
          >
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800 block">
              Butuh Respon Anda
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="type-kpi text-amber-800 tabular-nums">
                {pendingActionCount}
              </span>
              <span className="text-[11px] text-amber-900 font-medium">
                Menunggu Aksi
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab("history");
              router.push("/warranties?tab=history");
            }}
            className="text-left bg-white p-4 rounded-xl border border-slate-200 hover:border-emerald-300 transition-colors"
          >
            <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-muted block">
              Riwayat Garansi
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="type-kpi text-emerald-700 tabular-nums">
                {resolvedCases.length + naturalExpiredWarranties.length}
              </span>
              <span className="text-[11px] text-neutral-slate font-medium">
                Selesai &amp; Berakhir
              </span>
            </div>
          </button>
        </div>

        {activeTab === "active" && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200">
              {!isWarrantyDomainLocked && (
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
                  {(["ALL", "SERVICE", "PRODUCT"] as ItemTypeFilter[]).map(
                    (type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setWarrantyFilter(type)}
                        className={`min-h-[36px] px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                          warrantyFilter === type
                            ? "bg-white text-neutral-dark shadow-servio-sm"
                            : "text-neutral-slate hover:text-neutral-dark"
                        }`}
                      >
                        {type === "ALL"
                          ? "Semua"
                          : type === "SERVICE"
                          ? "Jasa Servis"
                          : "Produk & Barang"}
                      </button>
                    )
                  )}
                </div>
              )}

              <div className="relative">
                <MagnifyingGlass
                  size={16}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-muted"
                />
                <input
                  type="text"
                  placeholder="Cari item garansi atau mitra..."
                  value={warrantySearch}
                  onChange={(e) => setWarrantySearch(e.target.value)}
                  className="w-full sm:w-64 min-h-[44px] pl-9 pr-3 py-2 text-base sm:text-sm rounded-lg border border-slate-300 bg-white text-neutral-dark placeholder:text-neutral-muted focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                />
              </div>
            </div>

            {activeWarranties.length === 0 ? (
              <div className="p-8 sm:p-12 text-center bg-white rounded-2xl border border-slate-200 space-y-3">
                <ShieldCheck size={38} className="mx-auto text-neutral-muted" />
                <h2 className="type-h3 text-neutral-dark">
                  Belum Ada Garansi Aktif
                </h2>
                <p className="type-body text-neutral-slate max-w-md mx-auto">
                  Garansi otomatis terbit dan aktif saat pesanan barang atau jasa Anda berstatus selesai (COMPLETED).
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {activeWarranties.map((w) => (
                  <WarrantyActiveCard
                    key={w.id}
                    warranty={w}
                    onViewCertificate={setViewingWarranty}
                    onClaim={setClaimModalWarranty}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === "submissions" && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
                {(["ALL", "PRODUCT", "SERVICE"] as ItemTypeFilter[]).map(
                  (type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setSubmissionFilter(type)}
                      className={`min-h-[36px] px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                        submissionFilter === type
                          ? "bg-white text-neutral-dark shadow-servio-sm"
                          : "text-neutral-slate hover:text-neutral-dark"
                      }`}
                    >
                      {type === "ALL"
                        ? "Semua"
                        : type === "PRODUCT"
                        ? "Barang"
                        : "Jasa"}
                    </button>
                  )
                )}
              </div>

              <div className="relative">
                <MagnifyingGlass
                  size={16}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-muted"
                />
                <input
                  type="text"
                  placeholder="Cari nomor klaim, item, atau mitra..."
                  value={submissionSearch}
                  onChange={(e) => setSubmissionSearch(e.target.value)}
                  className="w-full sm:w-64 min-h-[44px] pl-9 pr-3 py-2 text-base sm:text-sm rounded-lg border border-slate-300 bg-white text-neutral-dark placeholder:text-neutral-muted focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                />
              </div>
            </div>

            {filteredSubmissions.length === 0 ? (
              <div className="p-8 sm:p-12 text-center bg-white rounded-2xl border border-slate-200 space-y-4">
                <div className="w-14 h-14 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto border border-emerald-200">
                  <CheckCircle size={32} weight="fill" />
                </div>
                <div className="space-y-1">
                  <h2 className="type-h3 text-neutral-dark">
                    Tidak Ada Pengajuan yang Sedang Berjalan
                  </h2>
                  <p className="type-body text-neutral-slate max-w-md mx-auto">
                    Semua pengajuan garansi Anda sebelumnya telah selesai diproses. Riwayat penyelesaian dapat Anda periksa di tab Riwayat Garansi.
                  </p>
                </div>
                <div className="flex items-center justify-center gap-2 pt-1 flex-wrap">
                  {(resolvedCases.length > 0 ||
                    naturalExpiredWarranties.length > 0) && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab("history");
                        router.push("/warranties?tab=history");
                      }}
                      className="min-h-[40px] px-4 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1.5 border border-emerald-200"
                    >
                      <ClockCounterClockwise size={15} weight="bold" />
                      <span>
                        Buka Riwayat Garansi (
                        {resolvedCases.length + naturalExpiredWarranties.length})
                      </span>
                    </button>
                  )}
                  {activeWarranties.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab("active");
                        router.push("/warranties?tab=active");
                      }}
                      className="min-h-[40px] px-4 py-2 bg-primary hover:bg-primary-dark text-white text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1.5"
                    >
                      <ShieldCheck size={15} weight="bold" />
                      <span>Lihat Garansi Aktif ({activeWarranties.length})</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredSubmissions.map((c) => (
                  <WarrantyCaseCard
                    key={c.id}
                    caseItem={c}
                    onAcceptProposal={handleAcceptProposal}
                    onRejectProposal={handleRejectProposal}
                    onReportIssue={handleReportIssue}
                    onConfirmCompletion={handleConfirmCompletion}
                    onViewDetail={setViewingCase}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === "history" && (
          <div className="space-y-5">
            <div className="flex flex-col gap-3 bg-white p-3.5 rounded-xl border border-slate-200">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
                  {(["ALL", "PRODUCT", "SERVICE"] as ItemTypeFilter[]).map(
                    (type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setSubmissionFilter(type)}
                        className={`min-h-[36px] px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                          submissionFilter === type
                            ? "bg-white text-neutral-dark shadow-servio-sm"
                            : "text-neutral-slate hover:text-neutral-dark"
                        }`}
                      >
                        {type === "ALL"
                          ? "Semua"
                          : type === "PRODUCT"
                          ? "Barang"
                          : "Jasa"}
                      </button>
                    )
                  )}
                </div>

                <div className="relative">
                  <MagnifyingGlass
                    size={16}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-muted"
                  />
                  <input
                    type="text"
                    placeholder="Cari nomor klaim, item, atau mitra..."
                    value={submissionSearch}
                    onChange={(e) => setSubmissionSearch(e.target.value)}
                    className="w-full sm:w-64 min-h-[44px] pl-9 pr-3 py-2 text-base sm:text-sm rounded-lg border border-slate-300 bg-white text-neutral-dark placeholder:text-neutral-muted focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-slate-100 overflow-x-auto text-xs">
                <button
                  type="button"
                  onClick={() => setHistoryTypeFilter("ALL")}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 shrink-0 ${
                    historyTypeFilter === "ALL"
                      ? "bg-neutral-dark text-white"
                      : "bg-slate-50 text-neutral-slate hover:bg-slate-100 border border-slate-200"
                  }`}
                >
                  <span>Semua Riwayat</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[11px] tabular-nums ${
                      historyTypeFilter === "ALL"
                        ? "bg-slate-700 text-white"
                        : "bg-slate-200 text-neutral-dark"
                    }`}
                  >
                    {filteredHistory.length + filteredExpiredWarranties.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setHistoryTypeFilter("CLAIMED")}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 shrink-0 ${
                    historyTypeFilter === "CLAIMED"
                      ? "bg-emerald-700 text-white"
                      : "bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200"
                  }`}
                >
                  <Check size={12} weight="bold" />
                  <span>Selesai Diklaim (Tuntas)</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[11px] tabular-nums ${
                      historyTypeFilter === "CLAIMED"
                        ? "bg-emerald-800 text-white"
                        : "bg-emerald-200 text-emerald-900"
                    }`}
                  >
                    {filteredHistory.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setHistoryTypeFilter("EXPIRED")}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 shrink-0 ${
                    historyTypeFilter === "EXPIRED"
                      ? "bg-neutral-slate text-white"
                      : "bg-slate-100 text-neutral-slate hover:bg-slate-200 border border-slate-200"
                  }`}
                >
                  <Clock size={12} weight="bold" />
                  <span>Kedaluwarsa Alami (Tanpa Klaim)</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[11px] tabular-nums ${
                      historyTypeFilter === "EXPIRED"
                        ? "bg-slate-700 text-white"
                        : "bg-slate-200 text-neutral-dark"
                    }`}
                  >
                    {filteredExpiredWarranties.length}
                  </span>
                </button>
              </div>
            </div>

            {filteredHistory.length === 0 &&
            filteredExpiredWarranties.length === 0 ? (
              <div className="p-8 sm:p-12 text-center bg-white rounded-2xl border border-slate-200 space-y-3">
                <ClockCounterClockwise
                  size={38}
                  className="mx-auto text-neutral-muted"
                />
                <h2 className="type-h3 text-neutral-dark">
                  Belum Ada Riwayat Garansi
                </h2>
                <p className="type-body text-neutral-slate max-w-md mx-auto">
                  Semua klaim yang telah selesai diproses maupun garansi yang telah berakhir masa aktifnya akan tersimpan rapi di sini.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {(historyTypeFilter === "ALL" ||
                  historyTypeFilter === "CLAIMED") &&
                  filteredHistory.map((c) => (
                    <WarrantyCaseCard
                      key={c.id}
                      caseItem={c}
                      onAcceptProposal={handleAcceptProposal}
                      onRejectProposal={handleRejectProposal}
                      onReportIssue={handleReportIssue}
                      onConfirmCompletion={handleConfirmCompletion}
                      onViewDetail={setViewingCase}
                    />
                  ))}
                {(historyTypeFilter === "ALL" ||
                  historyTypeFilter === "EXPIRED") &&
                  filteredExpiredWarranties.map((w) => (
                    <WarrantyExpiredCard
                      key={w.id}
                      warranty={w}
                      onViewCertificate={setViewingWarranty}
                    />
                  ))}
              </div>
            )}
          </div>
        )}
      </div>

      <WarrantyCertificateModal
        warranty={viewingWarranty}
        onClose={() => setViewingWarranty(null)}
        onClaimNow={(target) => {
          setViewingWarranty(null);
          setClaimModalWarranty(target);
        }}
      />

      <WarrantyCaseTimelineModal
        viewingCase={viewingCase}
        additionalEvidenceText={additionalEvidenceText}
        setAdditionalEvidenceText={setAdditionalEvidenceText}
        isSubmittingEvidence={isSubmittingEvidence}
        onAddEvidence={handleAddEvidence}
        onAcceptProposal={handleAcceptProposal}
        onRejectProposal={handleRejectProposal}
        onReportIssue={handleReportIssue}
        onConfirmCompletion={handleConfirmCompletion}
        onClose={() => setViewingCase(null)}
      />

      {claimModalWarranty && (
        <WarrantyClaimModal
          isOpen={!!claimModalWarranty}
          onClose={() => setClaimModalWarranty(null)}
          warranty={claimModalWarranty}
          onSuccess={(caseId) => {
            setActiveTab("submissions");
            showToast(
              "Pengajuan garansi berhasil dikirim! Kasus telah masuk ke tab Pengajuan."
            );
            const newCase = getCaseById(caseId);
            if (newCase) {
              setViewingCase(newCase);
            }
          }}
        />
      )}
    </div>
  );
}

export default function CustomerWarrantiesPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[100dvh] bg-white p-12 text-center text-sm text-neutral-slate">
          Memuat Garansi &amp; Perlindungan...
        </div>
      }
    >
      <CustomerWarrantiesAndSubmissionsContent />
    </Suspense>
  );
}
