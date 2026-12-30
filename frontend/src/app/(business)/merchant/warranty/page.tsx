"use client";

import React, { useState, useEffect, useCallback, useMemo, Suspense } from "react";
import Link from "next/link";
import { useAutoRefresh } from "@/hooks/useAutoRefresh";
import { useSearchParams, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ShieldCheck,
  Package,
  ArrowsClockwise,
  ArrowSquareOut,
  Clock,
  WarningCircle,
  CheckCircle,
  MagnifyingGlass,
  X,
  Eye,
  Camera,
  Star,
  ChatCircleText,
  ChatCircleDots,
  Storefront,
  ChartBar,
  CalendarBlank,
  Play,
  FilePlus,
  Bank,
  SlidersHorizontal,
  Truck,
  MapPin,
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
import { AfterSalesCase, AfterSalesSolutionType } from "@/types/afterSales";
import { afterSalesApi, ReviewEntryDto, BusinessReviewSummary, OrderWarrantyEntitlement } from "@/lib/afterSalesApi";
import { DataTable, DataTableColumn } from "@/components/ui/DataTable";
import { MerchantWarrantyRefundsReturnsTabs } from "@/components/merchant/warranty/MerchantWarrantyRefundsReturnsTabs";
import { MerchantWarrantyActionModals } from "@/components/merchant/warranty/MerchantWarrantyActionModals";
import { MerchantWarrantyFulfillmentModals } from "@/components/merchant/warranty/MerchantWarrantyFulfillmentModals";

type MerchantTab = "summary" | "warranties" | "settings" | "refunds" | "returns" | "reviews";
type WarrantyStateFilter = UnifiedWarrantyFilter;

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

function MerchantAfterSalesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawTab = searchParams.get("tab") as string | null;
  const rawSearch = searchParams.get("search") || searchParams.get("order") || "";

  const resolveTab = (t: string | null): MerchantTab => {
    if (t === "warranties" || t === "orders") return "warranties";
    if (t === "settings") return "settings";
    if (t === "refund" || t === "refunds") return "refunds";
    if (t === "returns" || t === "claims") return "returns";
    return "summary";
  };

  const [activeTab, setActiveTab] = useState<MerchantTab>(resolveTab(rawTab));

  useEffect(() => {
    if (rawTab) {
      if (rawTab === "reviews") {
        router.replace("/merchant/reviews");
      } else {
        setActiveTab(resolveTab(rawTab));
      }
    }
  }, [rawTab, router]);

  const { user } = useActiveRole();
  const {
    cases,
    warrantyPresets,
    activeOrgId: contextOrgId,
    merchantApproveCase,
    merchantRejectCase,
    merchantProposeAlternative,
    merchantRequestEvidence,
    merchantStartResolution,
    merchantShipReplacement,
    merchantCompleteCase,
    merchantSaveReturnInstructions,
    merchantConfirmReturnReceived,
    merchantSubmitReturnInspection,
    getMainStatusDisplay,
  } = useAfterSales();

  const activeOrgId = user?.organizationId || contextOrgId || "";

  const merchantAllCases = cases.filter(
    (c) =>
      (c.caseType === "claim_product" || c.caseType === "return_product") &&
      (c.organizationId === activeOrgId || c.organizationType === "MERCHANT")
  );

  const isCaseRefund = (c: AfterSalesCase) => {
    if (c.approvedSolution) return c.approvedSolution === "REFUND";
    if (c.chosenSolution) return c.chosenSolution === "REFUND";
    if ((c as any).agreedSolution) return (c as any).agreedSolution === "REFUND";
    if ((c as any).agreed_solution) return (c as any).agreed_solution === "REFUND";
    return (
      c.customerRequestedSolution === "REFUND" ||
      (c as any).initial_solution === "REFUND" ||
      (c as any).initialSolution === "REFUND"
    );
  };

  const merchantRefunds = merchantAllCases.filter(isCaseRefund);
  const merchantReturns = merchantAllCases.filter((c) => !isCaseRefund(c));

  const activePresetsCount = warrantyPresets.filter(
    (p) =>
      (p.organizationId === activeOrgId || p.organizationType === "MERCHANT") &&
      p.isActive
  ).length;

  // Search and filter
  const [searchQuery, setSearchQuery] = useState(rawSearch);
  const [returnStatusFilter, setReturnStatusFilter] = useState("ALL");
  const [refundStatusFilter, setRefundStatusFilter] = useState("ALL");
  const [warrantyStateFilter, setWarrantyStateFilter] = useState<WarrantyStateFilter>("all");
  const [orderWarranties, setOrderWarranties] = useState<OrderWarrantyEntitlement[]>([]);
  const [isLoadingWarranties, setIsLoadingWarranties] = useState(false);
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
    loadOrderWarranties(false);
  }, [loadOrderWarranties]);

  // Reviews State (M08)
  const [reviews, setReviews] = useState<ReviewEntryDto[]>([]);
  const [reviewSummary, setReviewSummary] = useState<BusinessReviewSummary | null>(null);
  const [isLoadingReviews, setIsLoadingReviews] = useState(false);
  const [reviewFilter, setReviewFilter] = useState<"ALL" | "PRODUCT" | "MERCHANT" | "UNREPLIED">("ALL");
  const [viewingReview, setViewingReview] = useState<ReviewEntryDto | null>(null);
  const [replyingReview, setReplyingReview] = useState<ReviewEntryDto | null>(null);
  const [replyText, setReplyText] = useState("");
  const [isSubmittingReply, setIsSubmittingReply] = useState(false);

  const loadReviews = useCallback(async (silent: unknown = false) => {
    const isSilent = silent === true;
    if (!isSilent) setIsLoadingReviews(true);
    try {
      const res = await afterSalesApi.business.getReviews({ per_page: 50 });
      setReviews(Array.isArray(res.data) ? res.data : []);
      if (res.meta?.summary) {
        setReviewSummary(res.meta.summary);
      }
    } catch {
      // handled gracefully
    } finally {
      if (!isSilent) setIsLoadingReviews(false);
    }
  }, []);

  useEffect(() => {
    loadReviews(false);
  }, [loadReviews]);

  const refreshMerchantWarrantyExtras = useCallback(() => {
    return Promise.all([loadOrderWarranties(true), loadReviews(true)]);
  }, [loadOrderWarranties, loadReviews]);

  useAutoRefresh(refreshMerchantWarrantyExtras, {
    enabled: true,
    intervalMs: 12000,
    minGapMs: 2500,
    paused: Boolean(replyingReview),
  });

  // Approve Modal State & Return Instructions
  const [approvingCase, setApprovingCase] = useState<AfterSalesCase | null>(null);
  const [chosenApprovalSolution, setChosenApprovalSolution] = useState<AfterSalesSolutionType>("REPLACEMENT");
  const [approvalNote, setApprovalNote] = useState("");
  const [requiresPhysicalReturn, setRequiresPhysicalReturn] = useState(true);
  const [noReturnReason, setNoReturnReason] = useState("");
  const [returnAddress, setReturnAddress] = useState("Komp. Glodok Glodok Jaya Blok B-12, Mangga Besar, Jakarta Barat, DKI Jakarta 11180");
  const [recipientName, setRecipientName] = useState("Bagian Retur & Garansi Toko");
  const [recipientPhone, setRecipientPhone] = useState("0812-9876-5432");
  const [packagingInstructions, setPackagingInstructions] = useState("Kemas rapi menggunakan bubble wrap dan kardus asli beserta aksesoris.");
  const [returnShippingFeePayer, setReturnShippingFeePayer] = useState<"MERCHANT" | "CUSTOMER">("MERCHANT");

  // Receiving Package Modal State
  const [receivingCase, setReceivingCase] = useState<AfterSalesCase | null>(null);
  const [receiptStaffName, setReceiptStaffName] = useState("Staff Gudang / Logistik Toko");
  const [receiptQuantity, setReceiptQuantity] = useState(1);
  const [receiptPackageCondition, setReceiptPackageCondition] = useState("BAIK_TERSEGEL");
  const [receiptNotes, setReceiptNotes] = useState("");

  // Reject Modal State
  const [rejectingCase, setRejectingCase] = useState<AfterSalesCase | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");

  // Propose Alternative Modal State
  const [altCase, setAltCase] = useState<AfterSalesCase | null>(null);
  const [altSolution, setAltSolution] = useState<AfterSalesSolutionType>("REPLACEMENT");
  const [altNote, setAltNote] = useState("");

  // Request Evidence Modal State
  const [reqEvidenceCase, setReqEvidenceCase] = useState<AfterSalesCase | null>(null);
  const [reqEvidenceReason, setReqEvidenceReason] = useState("");

  // Complete Case Modal State
  const [completingCase, setCompletingCase] = useState<AfterSalesCase | null>(null);
  const [completionEvidenceRef, setCompletionEvidenceRef] = useState("");

  // Detailed Case View Modal State (M07)
  const [viewingDetailCase, setViewingDetailCase] = useState<AfterSalesCase | null>(null);

  // Return Physical Inspection Modal State
  const [inspectingCase, setInspectingCase] = useState<AfterSalesCase | null>(null);
  const [inspectPackageIntact, setInspectPackageIntact] = useState(true);
  const [inspectSealIntact, setInspectSealIntact] = useState(true);
  const [inspectSerialMatched, setInspectSerialMatched] = useState(true);
  const [inspectionNotes, setInspectionNotes] = useState("");
  const [inspectionResultPass, setInspectionResultPass] = useState(true);

  // Ship Replacement Modal State
  const [shippingReplacementCase, setShippingReplacementCase] = useState<AfterSalesCase | null>(null);
  const [shippingMethod, setShippingMethod] = useState<"GOSEND" | "KURIR_TOKO">("GOSEND");
  const [gojekTrackingUrl, setGojekTrackingUrl] = useState("https://gjk.id/track/srv-rep-live");
  const [driverName, setDriverName] = useState("Budi Santoso (Kurir Internal)");
  const [driverPhone, setDriverPhone] = useState("+62 812-3456-7890");
  const [shippingNotes, setShippingNotes] = useState("Unit baru pengganti resmi, segel utuh.");

  const handleShipReplacementSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shippingReplacementCase) return;
    try {
      const courierName = shippingMethod === "GOSEND" ? "GoSend Instant" : "Kurir Toko";
      const trackingUrl = shippingMethod === "GOSEND" ? gojekTrackingUrl.trim() : undefined;

      await merchantShipReplacement(shippingReplacementCase.id, {
        shipping_method: shippingMethod,
        courier_name: courierName,
        driver_name: driverName.trim(),
        driver_phone: driverPhone.trim(),
        tracking_number: driverPhone.trim(),
        tracking_url: trackingUrl,
        notes: shippingNotes.trim(),
      });

      setToastMsg(`Unit pengganti baru berhasil dikirim via ${courierName} (Ongkir Rp0).`);
      setShippingReplacementCase(null);
    } catch (err: any) {
      setToastMsg(`Gagal mengirimkan unit pengganti: ${err.message}`);
    }
  };

  const handleInspectionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inspectingCase) return;
    try {
      const outcome = inspectionResultPass ? "MATCHED" : "MISMATCH";
      const notesSummary = `[Fisik: ${inspectPackageIntact ? "Kemasan Utuh" : "Kemasan Rusak"}, Segel: ${inspectSealIntact ? "Segel Utuh" : "Segel Terbuka"}, SN: ${inspectSerialMatched ? "SN Cocok" : "SN Beda"}] ${inspectionNotes.trim()}`;
      await merchantSubmitReturnInspection(inspectingCase.id, {
        quantity_inspected: inspectingCase.affectedQuantity || 1,
        quantity_approved: inspectionResultPass ? (inspectingCase.affectedQuantity || 1) : 0,
        item_condition: inspectPackageIntact && inspectSealIntact ? "BAIK_DAN_UTUH" : "RUSAK_KEMASAN",
        is_sku_matched: inspectSerialMatched,
        is_issue_matched: inspectionResultPass,
        is_components_complete: inspectPackageIntact,
        inspection_outcome: outcome,
        inspection_notes: notesSummary,
      });
      setToastMsg(
        `Hasil inspeksi barang retur #${inspectingCase.caseNumber} berhasil disimpan (${outcome}).`
      );
      setInspectingCase(null);
      setInspectionNotes("");
    } catch (err: any) {
      setToastMsg(`Gagal simpan inspeksi: ${err.message}`);
    }
  };

  const handleReceiptSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!receivingCase) return;
    try {
      await merchantConfirmReturnReceived(receivingCase.id, {
        received_by: receiptStaffName || "Staff Gudang / Logistik Toko",
        quantity_received: receiptQuantity || receivingCase.affectedQuantity || 1,
        package_condition: receiptPackageCondition || "BAIK_TERSEGEL",
        receipt_notes: receiptNotes || "Paket retur fisik telah diterima di alamat resmi toko.",
      });
      setToastMsg(`Penerimaan barang retur #${receivingCase.caseNumber} berhasil dikonfirmasi.`);
      setReceivingCase(null);
    } catch (err: any) {
      setToastMsg(`Gagal konfirmasi terima: ${err.message}`);
    }
  };

  const handleApproveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approvingCase) return;
    try {
      await merchantApproveCase(approvingCase.id, chosenApprovalSolution, approvalNote);
      if (approvingCase.caseType === "return_product" || approvingCase.caseType === "claim_product") {
        await merchantSaveReturnInstructions(approvingCase.id, {
          requires_physical_return: requiresPhysicalReturn,
          no_return_reason: !requiresPhysicalReturn ? (noReturnReason || "Komponen/kerusakan dikonfirmasi tanpa pengiriman fisik.") : undefined,
          return_address: requiresPhysicalReturn ? (returnAddress || "Komp. Glodok Glodok Jaya Blok B-12, Mangga Besar, Jakarta Barat, DKI Jakarta 11180") : undefined,
          recipient_name: requiresPhysicalReturn ? (recipientName || "Bagian Retur & Garansi Toko") : undefined,
          recipient_phone: requiresPhysicalReturn ? (recipientPhone || "0812-9876-5432") : undefined,
          packaging_instructions: requiresPhysicalReturn ? (packagingInstructions || "Kemas rapi menggunakan bubble wrap dan kardus asli.") : undefined,
          shipping_fee_payer: requiresPhysicalReturn ? returnShippingFeePayer : "MERCHANT",
        });
      }
      setToastMsg(
        `Pengajuan #${approvingCase.caseNumber} berhasil disetujui (${chosenApprovalSolution})${requiresPhysicalReturn ? " dan instruksi retur fisik diterbitkan." : " tanpa pengiriman fisik."}`
      );
      setApprovingCase(null);
      setApprovalNote("");
    } catch (err: any) {
      setToastMsg(`Gagal menyetujui: ${err.message}`);
    }
  };

  const handleRejectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingCase || !rejectionReason.trim()) return;
    merchantRejectCase(rejectingCase.id, rejectionReason.trim());
    setToastMsg(`Pengajuan #${rejectingCase.caseNumber} telah ditolak dengan alasan tercatat.`);
    setRejectingCase(null);
    setRejectionReason("");
  };

  const handleAltSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!altCase || !altNote.trim()) return;
    merchantProposeAlternative(altCase.id, altSolution, altNote.trim());
    setToastMsg(`Solusi alternatif berhasil diajukan kepada Customer untuk kasus #${altCase.caseNumber}.`);
    setAltCase(null);
    setAltNote("");
  };

  const handleRequestEvidenceSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqEvidenceCase || !reqEvidenceReason.trim()) return;
    merchantRequestEvidence(reqEvidenceCase.id, reqEvidenceReason.trim());
    setToastMsg(`Permintaan bukti tambahan untuk kasus #${reqEvidenceCase.caseNumber} telah dikirim ke Customer.`);
    setReqEvidenceCase(null);
    setReqEvidenceReason("");
  };

  const handleStartResolution = (c: AfterSalesCase) => {
    merchantStartResolution(c.id);
    setToastMsg(`Eksekusi penyelesaian untuk kasus #${c.caseNumber} dimulai.`);
  };

  const handleCompleteCaseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!completingCase || !completionEvidenceRef.trim()) return;
    merchantCompleteCase(completingCase.id, completionEvidenceRef.trim());
    setToastMsg(`Kasus #${completingCase.caseNumber} telah ditandai selesai dengan referensi bukti penyelesaian.`);
    setCompletingCase(null);
    setCompletionEvidenceRef("");
  };

  const handleReplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyingReview || !replyText.trim()) return;
    setIsSubmittingReply(true);
    try {
      await afterSalesApi.business.replyReview(replyingReview.id, {
        text: replyText.trim(),
      });
      setToastMsg("Tanggapan resmi toko atas ulasan pelanggan berhasil disimpan.");
      setReplyingReview(null);
      setReplyText("");
      await loadReviews();
    } catch (err: unknown) {
      setToastMsg(err instanceof Error ? err.message : "Gagal menyimpan balasan ulasan.");
    } finally {
      setIsSubmittingReply(false);
    }
  };

  // Computed KPI for M08
  const productReviews = reviews.filter((r) => r.target_type === "PRODUCT" && r.status === "VISIBLE");
  const merchantReviews = reviews.filter((r) => r.target_type === "MERCHANT" && r.status === "VISIBLE");
  const avgProductRating =
    reviewSummary?.product_average_rating ??
    reviewSummary?.item_average_rating ??
    (productReviews.length > 0
      ? Number((productReviews.reduce((acc, r) => acc + r.rating, 0) / productReviews.length).toFixed(2))
      : 0);
  const totalProductRatings = reviewSummary?.item_total_ratings ?? productReviews.length;
  const avgMerchantRating =
    reviewSummary?.merchant_average_rating ??
    reviewSummary?.business_average_rating ??
    (merchantReviews.length > 0
      ? Number((merchantReviews.reduce((acc, r) => acc + r.rating, 0) / merchantReviews.length).toFixed(2))
      : 0);
  const totalMerchantRatings = reviewSummary?.business_total_ratings ?? merchantReviews.length;
  const totalAllReviews = reviewSummary?.total_reviews ?? reviews.length;
  const unrepliedCount =
    reviewSummary?.unreplied_count ?? reviews.filter((r) => !r.reply).length;

  const filteredReviews = reviews.filter((r) => {
    if (reviewFilter === "PRODUCT") return r.target_type === "PRODUCT";
    if (reviewFilter === "MERCHANT") return r.target_type === "MERCHANT";
    if (reviewFilter === "UNREPLIED") return !r.reply;
    return true;
  });

  const filterCaseList = (list: AfterSalesCase[], status: string) =>
    list.filter((c) => {
      const matchesStatus = status === "ALL" || c.mainStatus === status;
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        c.caseNumber.toLowerCase().includes(q) ||
        c.itemTitle.toLowerCase().includes(q) ||
        c.sourceOrderNumber.toLowerCase().includes(q) ||
        c.customerName.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });

  const filteredRefunds = filterCaseList(merchantRefunds, refundStatusFilter);
  const filteredReturns = filterCaseList(merchantReturns, returnStatusFilter);

  const findCaseForEntitlement = useCallback(
    (w: OrderWarrantyEntitlement): AfterSalesCase | undefined => {
      const targetOrderNo = (w.order_number || "").trim().toUpperCase();
      const targetOrderId = (w.order_id || w.source_order_id || "").trim();
      return merchantAllCases.find(
        (c) =>
          (targetOrderId && c.sourceOrderId === targetOrderId) ||
          (targetOrderNo && c.sourceOrderNumber.trim().toUpperCase() === targetOrderNo)
      );
    },
    [merchantAllCases]
  );

  const warrantyCounts = useMemo(
    () => computeWarrantyFilterCounts(orderWarranties, findCaseForEntitlement),
    [orderWarranties, findCaseForEntitlement]
  );

  const filteredWarranties = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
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

  const overdueCasesCount = [...merchantRefunds, ...merchantReturns].filter((c) => c.isNoResponse).length;
  const inResolutionCount = [...merchantRefunds, ...merchantReturns].filter(
    (c) => c.mainStatus === "IN_RESOLUTION"
  ).length;
  const activeRefundsCount = merchantRefunds.filter(
    (c) => c.mainStatus !== "COMPLETED" && c.mainStatus !== "REJECTED" && c.mainStatus !== "CANCELLED"
  ).length;
  const activeReturnsCount = merchantReturns.filter(
    (c) => c.mainStatus !== "COMPLETED" && c.mainStatus !== "REJECTED" && c.mainStatus !== "CANCELLED"
  ).length;

  const switchTab = (tab: MerchantTab) => {
    setActiveTab(tab);
    router.push(`/merchant/warranty?tab=${tab}`);
  };

  const renderCaseCard = (c: AfterSalesCase, isRefund: boolean) => {
    const statusBadge = getMainStatusDisplay(c.mainStatus);
    const isCompleted = c.mainStatus === "COMPLETED";
    const isRejected = c.mainStatus === "REJECTED";

    return (
      <div
        key={c.id}
        className="p-5 sm:p-6 rounded-xl bg-white border border-slate-200/90 shadow-xs space-y-4 hover:border-slate-300 transition"
      >
        {/* Top Header Card */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-100">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`font-mono font-bold text-xs ${
                  isRefund ? "text-rose-600" : "text-blue-600"
                }`}
              >
                #{c.caseNumber}
              </span>
              <span className="text-slate-300">•</span>
              <span className="text-xs text-slate-500 font-mono">Order #{c.sourceOrderNumber}</span>
              <span className="text-slate-300">•</span>
              <span className="text-xs font-semibold text-slate-700">
                Pembeli: {c.customerName}
              </span>
            </div>
            <h3 className="font-bold text-base text-slate-900 mt-1">{c.itemTitle}</h3>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {c.isNoResponse && (
              <span className="px-2.5 py-0.5 bg-amber-500 text-white rounded-full text-[11px] font-bold animate-pulse">
                TIDAK DITANGGAPI (+72h)
              </span>
            )}
            {c.specialCondition === "WAITING_CUSTOMER_APPROVAL" && (
              <span className="px-2.5 py-0.5 bg-sky-light text-primary rounded-full text-[11px] font-bold border border-sky">
                Menunggu Persetujuan Customer
              </span>
            )}
            {c.specialCondition === "WAITING_CUSTOMER_INFO" && (
              <span className="px-2.5 py-0.5 bg-amber-50 text-amber-800 rounded-full text-[11px] font-bold border border-amber-200">
                Menunggu Bukti Tambahan Customer
              </span>
            )}
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${statusBadge.color}`}
            >
              {statusBadge.label} ({c.mainStatus})
            </span>
          </div>
        </div>

        {/* SECTION 1: RINGKASAN ORDER ASLI & SLA */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs bg-slate-50/80 p-3.5 rounded-2xl border border-slate-100">
          <div className="space-y-1">
            <span className="text-neutral-muted block text-[11px] uppercase font-bold tracking-wider">
              Ringkasan Pesanan Barang Asal:
            </span>
            <p className="font-bold text-slate-800 text-xs">
              {c.itemTitle}
            </p>
            <p className="text-slate-600 text-[11px]">
              No. Order: <strong className="font-mono text-slate-700">#{c.sourceOrderNumber}</strong> • Pembeli: <strong className="text-slate-700">{c.customerName}</strong>
            </p>
            <p className="text-slate-600 text-[11px]">
              Total Dibeli: <strong className="text-slate-800">{c.orderedQuantity || 1} Unit</strong>
              {Boolean(c.itemPrice) && (
                <> • Nilai Satuan: <strong className="text-emerald-700">Rp {Number(c.itemPrice).toLocaleString("id-ID")}</strong></>
              )}
            </p>
          </div>

          <div className="space-y-1 md:text-right">
            <span className="text-neutral-muted block text-[11px] uppercase font-bold tracking-wider">
              Tenggat Respons Regulasi (SLA 72 Jam):
            </span>
            <p className="font-mono font-bold text-slate-800 text-xs">
              {new Date(c.slaDeadlineAt).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })} WIB
            </p>
            <p className="text-xs text-slate-600">
              Solusi Pembeli:{" "}
              <strong className={isRefund ? "text-rose-700 font-bold" : "text-blue-700 font-bold"}>
                {c.customerRequestedSolution || (isRefund ? "REFUND" : "REPLACEMENT")}
              </strong>
              {c.chosenSolution && (
                <span className="ml-1.5 text-emerald-700 font-bold">
                  • Disepakati: {c.chosenSolution}
                </span>
              )}
            </p>
          </div>
        </div>

        {/* SECTION 2: DATA FORM PENGAJUAN PEMBELI */}
        <div className="p-4 bg-slate-50/90 rounded-2xl border border-slate-200/80 text-xs space-y-2.5">
          <div className="flex items-center justify-between pb-1.5 border-b border-slate-200/60">
            <span className="font-bold text-slate-800 text-[11px] flex items-center gap-1.5">
              <FilePlus size={14} weight="bold" className={isRefund ? "text-rose-600" : "text-blue-600"} />
              Formulir Pengajuan Pembeli:
            </span>
            <span className="text-[11px] font-semibold text-slate-600">
              Unit Diklaim: <strong className="text-slate-900">{c.affectedQuantity || 1} Unit</strong> (dari {c.orderedQuantity || 1} unit dipesan)
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-neutral-muted text-[11px] uppercase font-semibold block">Kendala / Kerusakan:</span>
              <strong className="text-slate-800">{c.issueReason}</strong>
              <p className="text-slate-600 mt-1 italic bg-white p-2.5 rounded-xl border border-slate-200/60 text-[11px]">
                &ldquo;{c.issueDescription}&rdquo;
              </p>
            </div>

            <div className="space-y-1.5">
              <span className="text-neutral-muted text-[11px] uppercase font-semibold block">Bukti Foto / Media Pembeli:</span>
              {c.evidenceMedia && c.evidenceMedia.length > 0 ? (
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {c.evidenceMedia.map((url, idx) => (
                    <a key={idx} href={url} target="_blank" rel="noreferrer" className="block shrink-0">
                      <img
                        src={url}
                        alt={`Bukti ${idx + 1}`}
                        className="w-14 h-14 rounded-xl object-cover border border-slate-200 hover:scale-105 transition"
                      />
                    </a>
                  ))}
                </div>
              ) : (
                <p className="text-neutral-muted text-[11px] italic">Pembeli tidak melampirkan foto bukti tambahan.</p>
              )}

              {c.rejectionReason && (
                <div className="p-2 bg-rose-50 rounded-xl border border-rose-200 text-rose-800 text-[11px] mt-1">
                  <strong>Catatan Penolakan:</strong> {c.rejectionReason}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* SECTION 3: VISUAL TIMELINE RESOLUSI */}
        {isRefund ? (
          <div className="p-3 bg-rose-50/50 rounded-2xl border border-rose-200/80 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-bold text-rose-900">
              <span className="flex items-center gap-1.5">
                <Bank size={14} weight="bold" className="text-rose-600" />
                Alur Penyelesaian Refund Produk:
              </span>
              <span className="text-rose-700 font-mono">
                {isCompleted ? "Refund Selesai" : isRejected ? "Ditolak" : "Berjalan"}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-[11px] font-semibold">
              <div className="space-y-0.5">
                <div className="h-1.5 rounded-full bg-emerald-500" />
                <span className="text-emerald-800">1. Diajukan</span>
              </div>
              <div className="space-y-0.5">
                <div className={`h-1.5 rounded-full ${c.mainStatus !== "SUBMITTED" ? "bg-emerald-500" : "bg-slate-200"}`} />
                <span className={c.mainStatus !== "SUBMITTED" ? "text-emerald-800" : "text-neutral-muted"}>2. Persetujuan Toko</span>
              </div>
              <div className="space-y-0.5">
                <div className={`h-1.5 rounded-full ${c.mainStatus === "IN_RESOLUTION" ? "bg-rose-600 animate-pulse" : isCompleted ? "bg-emerald-500" : "bg-slate-200"}`} />
                <span className={c.mainStatus === "IN_RESOLUTION" ? "text-rose-700" : isCompleted ? "text-emerald-800" : "text-neutral-muted"}>3. Pencairan S-Pay</span>
              </div>
              <div className="space-y-0.5">
                <div className={`h-1.5 rounded-full ${isCompleted ? "bg-emerald-500" : isRejected ? "bg-rose-500" : "bg-slate-200"}`} />
                <span className={isCompleted ? "text-emerald-800" : isRejected ? "text-rose-700" : "text-neutral-muted"}>{isRejected ? "Ditolak" : "4. Selesai"}</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-3 bg-blue-50/60 rounded-2xl border border-blue-200 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-bold text-blue-900">
              <span className="flex items-center gap-1.5">
                <Package size={14} weight="bold" className="text-blue-600" />
                Alur Retur &amp; Penggantian Barang Fisik:
              </span>
              <span className="text-blue-700 font-mono">
                {isCompleted ? "Unit Pengganti Selesai" : isRejected ? "Ditolak" : c.replacementShipment?.shippingStatus === "SHIPPED" ? "Unit Sedang Dikirim" : "Berjalan"}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 text-center text-[11px] font-semibold">
              <div className="space-y-0.5">
                <div className="h-1.5 rounded-full bg-emerald-500" />
                <span className="text-emerald-800">1. Diajukan</span>
              </div>
              <div className="space-y-0.5">
                <div className={`h-1.5 rounded-full ${c.mainStatus !== "SUBMITTED" ? "bg-emerald-500" : "bg-slate-200"}`} />
                <span className={c.mainStatus !== "SUBMITTED" ? "text-emerald-800" : "text-neutral-muted"}>2. Alamat Terbit</span>
              </div>
              <div className="space-y-0.5">
                <div className={`h-1.5 rounded-full ${c.returnShipping?.trackingNumber ? "bg-emerald-500" : "bg-slate-200"}`} />
                <span className={c.returnShipping?.trackingNumber ? "text-emerald-800" : "text-neutral-muted"}>3. Pembeli Kirim</span>
              </div>
              <div className="space-y-0.5">
                <div className={`h-1.5 rounded-full ${c.returnShipping?.inspectedByMerchant ? "bg-emerald-500" : c.mainStatus === "AWAITING_RETURN" ? "bg-blue-600 animate-pulse" : "bg-slate-200"}`} />
                <span className={c.returnShipping?.inspectedByMerchant ? "text-emerald-800" : "text-neutral-muted"}>4. Toko QC</span>
              </div>
              <div className="space-y-0.5">
                <div className={`h-1.5 rounded-full ${isCompleted ? "bg-emerald-500" : c.replacementShipment?.shippingStatus === "SHIPPED" ? "bg-blue-600 animate-pulse" : c.mainStatus === "IN_RESOLUTION" ? "bg-amber-500" : "bg-slate-200"}`} />
                <span className={isCompleted || c.replacementShipment?.shippingStatus === "SHIPPED" ? "text-emerald-800" : c.mainStatus === "IN_RESOLUTION" ? "text-amber-800" : "text-neutral-muted"}>5. Kirim Unit Baru</span>
              </div>
              <div className="space-y-0.5">
                <div className={`h-1.5 rounded-full ${isCompleted ? "bg-emerald-500" : isRejected ? "bg-rose-500" : "bg-slate-200"}`} />
                <span className={isCompleted ? "text-emerald-800" : isRejected ? "text-rose-700" : "text-neutral-muted"}>{isRejected ? "Ditolak" : "6. Selesai"}</span>
              </div>
            </div>
          </div>
        )}

        {/* SECTION 4: INFORMASI LOGISTIK RETUR FISIK (Bila Retur Barang) */}
        {!isRefund && (
          <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 text-xs space-y-2">
            <span className="font-bold text-slate-800 text-[11px] flex items-center gap-1.5">
              <Truck size={14} weight="bold" className="text-blue-600" />
              Status Logistik &amp; Kurir Retur:
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-700 pt-0.5">
              <p>
                Resi Kirim Pembeli:{" "}
                <strong className="font-mono text-blue-700">
                  {c.returnShipping?.trackingNumber || "Belum diinput pembeli"}
                </strong>
              </p>
              <p>
                Penerimaan Toko:{" "}
                <strong>
                  {c.returnShipping?.receivedByMerchant ? "✓ Paket Fisik Diterima" : "Menunggu Pengiriman"}
                </strong>
              </p>
              <p>
                Hasil Pemeriksaan QC:{" "}
                <strong>
                  {c.returnShipping?.inspectedByMerchant ? "✓ Lolos Inspeksi QC" : "Belum Diinspeksi"}
                </strong>
              </p>
              <p>
                Status Unit Baru:{" "}
                <strong className={isCompleted ? "text-emerald-700 font-mono" : c.replacementShipment?.shippingStatus === "SHIPPED" ? "text-blue-700 font-mono" : "text-slate-600"}>
                  {c.replacementShipment?.shippingStatus === "SHIPPED"
                    ? `Sedang Dikirim (${c.replacementShipment.courierName || "GoSend"})`
                    : isCompleted
                    ? "Unit Pengganti Selesai"
                    : "Diproses setelah QC"}
                </strong>
              </p>
            </div>

            {c.replacementShipment && (
              <div className="pt-2 border-t border-slate-200/80 space-y-1.5 text-[11px]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-blue-900">Kurir Pengganti:</span>
                    <span className="px-2 py-0.5 bg-blue-100 text-blue-800 rounded-md font-semibold">
                      {c.replacementShipment.shippingMethod === "KURIR_TOKO" || c.replacementShipment.courierName === "Kurir Toko"
                        ? "Kurir Internal Toko"
                        : "GoSend Instant"}{" "}
                      (Ongkir Rp0)
                    </span>
                  </div>

                  {c.replacementShipment.trackingUrl && (c.replacementShipment.shippingMethod === "GOSEND" || c.replacementShipment.courierName?.toLowerCase().includes("gosend")) && (
                    <a
                      href={c.replacementShipment.trackingUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-800 font-bold rounded-lg transition"
                    >
                      <MapPin size={12} weight="bold" />
                      <span>Buka Live Tracking Gojek</span>
                    </a>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 text-slate-600 text-[11px]">
                  <span>
                    <strong>Pengirim:</strong> {c.replacementShipment.driverName || (c.replacementShipment.shippingMethod === "KURIR_TOKO" ? "Kurir Toko" : "Driver GoSend")}
                  </span>
                  {c.replacementShipment.driverPhone && (
                    <span>
                      <strong>Telp:</strong> <span className="font-mono">{c.replacementShipment.driverPhone}</span>
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* SECTION 5: FOOTER ACTION BUTTONS */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-slate-100">
          <div className="flex items-center gap-2">
            <Link
              href={`/chat?partner_id=${encodeURIComponent(c.customerId || "")}&partner_type=customer&partner_name=${encodeURIComponent(c.customerName || "Customer")}&ctx_type=warranty_barang&ctx_id=${encodeURIComponent(c.id)}&ctx_title=${encodeURIComponent(c.itemTitle)}&ctx_summary=${encodeURIComponent(`Kasus Purnajual #${c.caseNumber}`)}`}
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition flex items-center gap-1.5 cursor-pointer"
            >
              <ChatCircleDots size={14} weight="bold" className="text-blue-700" />
              <span>Chat Pembeli</span>
            </Link>
            <button
              type="button"
              onClick={() => setViewingDetailCase(c)}
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition flex items-center gap-1.5 cursor-pointer"
            >
              <Eye size={14} weight="bold" />
              <span>Detail Lengkap</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(c.mainStatus === "SUBMITTED" || c.mainStatus === "UNDER_REVIEW") && (
              <>
                {isRefund ? (
                  <button
                    type="button"
                    onClick={() => {
                      setApprovingCase(c);
                      setChosenApprovalSolution("REFUND");
                      setRequiresPhysicalReturn(false);
                      setNoReturnReason("Refund dana disetujui tanpa pengiriman fisik kembali.");
                    }}
                    className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition shadow-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Bank size={14} weight="bold" />
                    <span>Setujui Refund Dana</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setApprovingCase(c);
                      setChosenApprovalSolution("REPLACEMENT");
                      setRequiresPhysicalReturn(true);
                      setNoReturnReason("");
                    }}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition shadow-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowsClockwise size={14} weight="bold" />
                    <span>Setujui &amp; Buat Alamat Retur</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setAltCase(c);
                    setAltSolution(isRefund ? "REPLACEMENT" : "REFUND");
                  }}
                  className="px-3.5 py-2 bg-sky-light hover:bg-sky-light text-primary border border-sky text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  Tawarkan Alternatif
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setReqEvidenceCase(c);
                    setReqEvidenceReason("");
                  }}
                  className="px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  Minta Bukti Tambahan
                </button>

                <button
                  type="button"
                  onClick={() => setRejectingCase(c)}
                  className="px-4 py-2 bg-white hover:bg-rose-50 text-rose-700 border border-rose-300 text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  Tolak dengan Alasan
                </button>
              </>
            )}

            {c.mainStatus === "AWAITING_RETURN" && (
              <>
                {c.returnShipping?.trackingNumber && !c.returnShipping.receivedByMerchant && (
                  <button
                    type="button"
                    onClick={() => {
                      setReceivingCase(c);
                      setReceiptQuantity(c.affectedQuantity || 1);
                      setReceiptPackageCondition("BAIK_TERSEGEL");
                      setReceiptStaffName("Staff Gudang / Logistik Toko");
                      setReceiptNotes("");
                    }}
                    className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition shadow-xs cursor-pointer flex items-center gap-1.5"
                  >
                    <Package size={14} weight="bold" />
                    <span>Konfirmasi Paket Diterima</span>
                  </button>
                )}

                {c.returnShipping?.receivedByMerchant && !c.returnShipping.inspectedByMerchant && (
                  <button
                    type="button"
                    onClick={() => {
                      setInspectingCase(c);
                      setInspectPackageIntact(true);
                      setInspectSealIntact(true);
                      setInspectSerialMatched(true);
                      setInspectionResultPass(true);
                      setInspectionNotes("");
                    }}
                    className="px-3.5 py-2 bg-primary hover:bg-primary-dark text-white text-xs font-bold rounded-xl transition shadow-xs cursor-pointer flex items-center gap-1.5"
                  >
                    <CheckCircle size={14} weight="bold" />
                    <span>Pemeriksaan Fisik Retur (QC)</span>
                  </button>
                )}

                {!c.returnShipping?.trackingNumber && (
                  <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 px-3 py-1.5 rounded-xl border border-amber-200">
                    Menunggu Pembeli Mengirimkan Barang
                  </span>
                )}
              </>
            )}

            {c.mainStatus === "IN_RESOLUTION" && c.chosenSolution !== "REPAIR" && (
              <>
                {/* JIKA REPLACEMENT (GANTI UNIT BARU) */}
                {c.chosenSolution === "REPLACEMENT" && (!c.replacementShipment || c.replacementShipment.shippingStatus === "PREPARING") && (
                  <button
                    type="button"
                    onClick={() => {
                      setShippingReplacementCase(c);
                      setShippingMethod("GOSEND");
                      setGojekTrackingUrl("https://gjk.id/track/srv-rep-" + c.caseNumber.toLowerCase());
                      setDriverName("Pak Joko (Driver GoSend)");
                      setDriverPhone("0812-3456-7890");
                      setShippingNotes(`Penggantian unit baru resmi garansi untuk pesanan #${c.sourceOrderNumber}`);
                    }}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition shadow-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Truck size={14} weight="bold" />
                    <span>Kirim Unit Pengganti (Rp0)</span>
                  </button>
                )}

                {c.chosenSolution === "REPLACEMENT" && c.replacementShipment?.shippingStatus === "SHIPPED" && (
                  <>
                    <span className="px-3 py-1.5 bg-blue-50 text-blue-800 rounded-xl border border-blue-200 text-[11px] font-bold flex items-center gap-1.5">
                      <Truck size={14} className="text-blue-600" />
                      <span>Unit Sedang Dikirim ({c.replacementShipment.courierName})</span>
                    </span>

                    <button
                      type="button"
                      onClick={async () => {
                        await merchantCompleteCase(c.id, "MERCHANT_CONFIRMED_DELIVERED");
                        setToastMsg(`Penggantian unit baru untuk #${c.caseNumber} telah diselesaikan.`);
                      }}
                      className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition shadow-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle size={14} weight="bold" />
                      <span>Konfirmasi Unit Sampai</span>
                    </button>
                  </>
                )}

                {/* JIKA REFUND */}
                {c.chosenSolution === "REFUND" && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleStartResolution(c)}
                      className="px-3.5 py-2 bg-primary hover:bg-primary-dark text-white text-xs font-bold rounded-xl transition shadow-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Play size={13} weight="fill" />
                      <span>Proses Refund S-Pay</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setCompletingCase(c);
                        setCompletionEvidenceRef("");
                      }}
                      className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition shadow-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle size={14} weight="bold" />
                      <span>Selesaikan Refund</span>
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-white w-full pb-16 font-body space-y-3.5">
      {/* Toast Notification */}
      <AnimatePresence>
        {toastMsg && (
          <div className="fixed top-6 right-6 z-50">
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="p-3 bg-emerald-50 border border-emerald-300 rounded-xl text-emerald-800 text-xs font-semibold flex items-center gap-2.5 shadow-md"
            >
              <CheckCircle size={16} weight="fill" className="text-emerald-600" />
              <span>{toastMsg}</span>
              <button
                onClick={() => setToastMsg(null)}
                className="font-bold ml-2 text-emerald-900 cursor-pointer"
              >
                ✕
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Header */}
      <div className="w-full bg-white border-b border-slate-200/80 px-4 sm:px-6 pt-3 pb-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2">
          <div>
            <div className="flex items-center gap-2 mb-0.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-rose-600 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200">
                Dashboard Merchant • After-Sales
              </span>
              <span className="text-[11px] font-semibold text-slate-500">
                Toko: Jaya Pendingin Glodok
              </span>
            </div>
            <h1 className="text-lg sm:text-xl font-bold font-display text-slate-900 leading-tight">
              Layanan Purnajual, Garansi, Retur &amp; Ulasan Toko
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Pantau ringkasan purnajual, kelola opsi garansi produk, proses klaim &amp; retur pembeli, serta balas penilaian pelanggan.
            </p>
          </div>
        </div>

        {/* Unified Merchant Tabs: Antrean Kerja -> Arsip Garansi -> Pengaturan -> Ringkasan */}
        <div className="flex items-center gap-1 sm:gap-2 -mb-px overflow-x-auto">
          <button
            type="button"
            onClick={() => switchTab("returns")}
            className={`pb-2.5 px-3.5 text-xs font-bold transition flex items-center gap-1.5 border-b-2 cursor-pointer shrink-0 ${
              activeTab === "returns"
                ? "border-blue-600 text-blue-600 font-extrabold bg-blue-50/40 rounded-t-lg"
                : "border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50 rounded-t-lg"
            }`}
          >
            <ArrowsClockwise size={15} weight={activeTab === "returns" ? "fill" : "bold"} />
            <span>Retur Barang</span>
            {merchantReturns.length > 0 && (
              <span className="ml-1 px-1.5 py-0.2 rounded-full text-[11px] bg-blue-100 text-blue-700 font-bold">
                {merchantReturns.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => switchTab("refunds")}
            className={`pb-2.5 px-3.5 text-xs font-bold transition flex items-center gap-1.5 border-b-2 cursor-pointer shrink-0 ${
              activeTab === "refunds"
                ? "border-rose-600 text-rose-600 font-extrabold bg-rose-50/40 rounded-t-lg"
                : "border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50 rounded-t-lg"
            }`}
          >
            <Bank size={15} weight={activeTab === "refunds" ? "fill" : "bold"} />
            <span>Pengajuan Refund</span>
            {merchantRefunds.length > 0 && (
              <span className="ml-1 px-1.5 py-0.2 rounded-full text-[11px] bg-rose-100 text-rose-700 font-bold">
                {merchantRefunds.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => switchTab("warranties")}
            className={`pb-2.5 px-3.5 text-xs font-bold transition flex items-center gap-1.5 border-b-2 cursor-pointer shrink-0 ${
              activeTab === "warranties"
                ? "border-emerald-600 text-emerald-700 font-extrabold bg-emerald-50/40 rounded-t-lg"
                : "border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50 rounded-t-lg"
            }`}
          >
            <Package size={15} weight={activeTab === "warranties" ? "fill" : "bold"} />
            <span>Riwayat Garansi Order</span>
            {orderWarranties.length > 0 && (
              <span className="ml-1 px-1.5 py-0.2 rounded-full text-[11px] bg-emerald-100 text-emerald-700 font-bold">
                {orderWarranties.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => switchTab("settings")}
            className={`pb-2.5 px-3.5 text-xs font-bold transition flex items-center gap-1.5 border-b-2 cursor-pointer shrink-0 ${
              activeTab === "settings"
                ? "border-blue-600 text-blue-600 font-extrabold bg-blue-50/40 rounded-t-lg"
                : "border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50 rounded-t-lg"
            }`}
          >
            <ShieldCheck size={15} weight={activeTab === "settings" ? "fill" : "bold"} />
            <span>Paket Garansi Toko</span>
          </button>

          <button
            type="button"
            onClick={() => switchTab("summary")}
            className={`pb-2.5 px-3.5 text-xs font-bold transition flex items-center gap-1.5 border-b-2 cursor-pointer shrink-0 ${
              activeTab === "summary"
                ? "border-blue-600 text-blue-600 font-extrabold bg-blue-50/40 rounded-t-lg"
                : "border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50 rounded-t-lg"
            }`}
          >
            <ChartBar size={15} weight={activeTab === "summary" ? "fill" : "bold"} />
            <span>Ringkasan</span>
          </button>
        </div>
      </div>

      {/* Main Container */}
      <div className="w-full px-4 sm:px-6 py-3 space-y-3.5">
        {/* Live Service Indicator */}
        <div className="px-3.5 py-2 bg-emerald-50 border border-emerald-300 rounded-xl text-xs text-emerald-800 font-medium flex flex-wrap items-center justify-between gap-2 shadow-servio-sm">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <span className="font-bold">Pusat After-Sales Merchant Terintegrasi</span>
            <span className="text-emerald-600 text-[11px]">• Microservice After-Sales (Port 8008) • Auto-Sync Aktif</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-white text-emerald-800 border border-emerald-200 flex items-center gap-1 shadow-servio-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
              Real-Time Stream
            </span>
            <span className="text-[11px] font-mono text-emerald-700 bg-white px-2 py-0.5 rounded-md border border-emerald-200">
              SLA Respon: 72 Jam Kalender
            </span>
          </div>
        </div>

        {/* TAB 0: RINGKASAN */}
        {activeTab === "summary" && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3">
              <button
                type="button"
                onClick={() => switchTab("returns")}
                className="p-4 bg-white rounded-2xl border border-slate-200/80 text-left hover:border-blue-400 transition cursor-pointer shadow-xs"
              >
                <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-muted block">
                  Retur Barang Aktif
                </span>
                <p className="text-2xl font-extrabold text-blue-600 mt-1">{activeReturnsCount}</p>
                <span className="text-[11px] text-slate-500">Total {merchantReturns.length} retur</span>
              </button>

              <button
                type="button"
                onClick={() => switchTab("refunds")}
                className="p-4 bg-white rounded-2xl border border-slate-200/80 text-left hover:border-rose-400 transition cursor-pointer shadow-xs"
              >
                <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-muted block">
                  Refund Barang Aktif
                </span>
                <p className="text-2xl font-extrabold text-rose-600 mt-1">{activeRefundsCount}</p>
                <span className="text-[11px] text-slate-500">Total {merchantRefunds.length} refund</span>
              </button>

              <button
                type="button"
                onClick={() => switchTab("returns")}
                className="p-4 bg-white rounded-2xl border border-amber-200 text-left hover:border-amber-400 transition cursor-pointer shadow-xs"
              >
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700 block">
                  TIDAK DITANGGAPI
                </span>
                <p className="text-2xl font-extrabold text-amber-600 mt-1">{overdueCasesCount}</p>
                <span className="text-[11px] text-amber-700">Lewat SLA 72 jam</span>
              </button>

              <button
                type="button"
                onClick={() => switchTab("returns")}
                className="p-4 bg-white rounded-2xl border border-sky text-left hover:border-primary transition cursor-pointer shadow-xs"
              >
                <span className="text-[11px] font-bold uppercase tracking-wider text-primary block">
                  Dalam Penyelesaian
                </span>
                <p className="text-2xl font-extrabold text-primary mt-1">{inResolutionCount}</p>
                <span className="text-[11px] text-slate-500">Status IN_RESOLUTION</span>
              </button>

              <button
                type="button"
                onClick={() => switchTab("warranties")}
                className="p-4 bg-white rounded-2xl border border-emerald-200/80 text-left hover:border-emerald-400 transition cursor-pointer shadow-xs"
              >
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 block">
                  Garansi Pesanan Aktif
                </span>
                <p className="text-2xl font-extrabold text-emerald-600 mt-1">{warrantyCounts.active}</p>
                <span className="text-[11px] text-slate-500">Total {warrantyCounts.all} pesanan bergaransi</span>
              </button>

              <button
                type="button"
                onClick={() => switchTab("settings")}
                className="p-4 bg-white rounded-2xl border border-slate-200/80 text-left hover:border-emerald-400 transition cursor-pointer shadow-xs"
              >
                <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-muted block">
                  Opsi Garansi Aktif
                </span>
                <p className="text-2xl font-extrabold text-emerald-600 mt-1">{activePresetsCount}</p>
                <span className="text-[11px] text-slate-500">Template garansi toko</span>
              </button>

              <button
                type="button"
                onClick={() => router.push("/merchant/reviews")}
                className="p-4 bg-white rounded-2xl border border-slate-200/80 text-left hover:border-amber-400 transition cursor-pointer shadow-xs"
              >
                <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-muted block">
                  Ulasan Belum Dibalas
                </span>
                <p className="text-2xl font-extrabold text-amber-500 mt-1">{unrepliedCount}</p>
                <span className="text-[11px] text-slate-500">
                  Produk ★ {totalProductRatings > 0 ? Number(avgProductRating).toFixed(1) : "—"} • Toko ★{" "}
                  {totalMerchantRatings > 0 ? Number(avgMerchantRating).toFixed(1) : "—"}
                </span>
              </button>
            </div>

            {/* Quick Recent Cases */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold text-slate-900">
                  Pengajuan Retur &amp; Refund Terbaru yang Memerlukan Perhatian
                </h2>
                <button
                  type="button"
                  onClick={() => switchTab("returns")}
                  className="text-xs font-bold text-blue-600 hover:underline cursor-pointer"
                >
                  Kelola Semua Kasus →
                </button>
              </div>
              {[...merchantRefunds, ...merchantReturns].length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">
                  Belum ada pengajuan retur atau refund barang yang masuk.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {[...merchantRefunds, ...merchantReturns].slice(0, 5).map((c) => {
                    const statusBadge = getMainStatusDisplay(c.mainStatus);
                    const isRef = isCaseRefund(c);
                    return (
                      <div
                        key={c.id}
                        className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className={`font-mono font-bold ${isRef ? "text-rose-600" : "text-blue-600"}`}>
                              #{c.caseNumber}
                            </span>
                            <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${isRef ? "bg-rose-50 text-rose-700" : "bg-blue-50 text-blue-700"}`}>
                              {isRef ? "Refund" : "Retur Barang"}
                            </span>
                            <span className="text-slate-500">Order #{c.sourceOrderNumber}</span>
                          </div>
                          <p className="font-bold text-slate-900 mt-0.5">
                            {c.itemTitle} — <span className="font-normal text-slate-600">{c.customerName}</span>
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          {c.isNoResponse && (
                            <span className="px-2 py-0.5 bg-amber-500 text-white rounded-full text-[11px] font-bold">
                              TIDAK DITANGGAPI
                            </span>
                          )}
                          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${statusBadge.color}`}>
                            {statusBadge.label}
                          </span>
                          <button
                            type="button"
                            onClick={() => setViewingDetailCase(c)}
                            className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-bold text-[11px] cursor-pointer"
                          >
                            Detail
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 1: DAFTAR GARANSI PESANAN (TERHUBUNG DARI PESANAN SELESAI) */}
        {activeTab === "warranties" && (
          <div className="space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200">
              <div>
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <ShieldCheck size={18} className="text-emerald-600" />
                  <span>Riwayat Garansi Order Toko</span>
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Buku induk arsip semua pesanan bergaransi. Untuk memproses pengajuan aktif, buka tab <strong>Retur Barang</strong> atau <strong>Pengajuan Refund</strong>.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative">
                  <MagnifyingGlass size={15} className="absolute left-3 top-2.5 text-neutral-muted" />
                  <input
                    type="text"
                    placeholder="Cari order / produk / pembeli..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full sm:w-64 pl-8 pr-3 py-1.5 text-base sm:text-sm rounded-xl border border-slate-200"
                  />
                </div>
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Reset
                  </button>
                )}
                <button
                  type="button"
                  onClick={loadOrderWarranties}
                  disabled={isLoadingWarranties}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <ArrowsClockwise size={14} className={isLoadingWarranties ? "animate-spin text-emerald-600" : "text-emerald-600"} />
                  <span>Muat Ulang</span>
                </button>
              </div>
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

            <DataTable<OrderWarrantyEntitlement>
              data={filteredWarranties}
              rowKey={(w) => w.id}
              isLoading={isLoadingWarranties}
              emptyTitle="Belum Ada Garansi Pesanan Tercatat"
              emptyDescription="Garansi pesanan akan muncul secara otomatis setelah pesanan produk dengan template garansi selesai diterima pembeli."
              rowClassName={(w) => getWarrantyRowState(w, findCaseForEntitlement(w)).rowHighlightClass}
              columns={[
                {
                  key: "order",
                  header: "Pesanan & Pembeli",
                  render: (w) => {
                    const orderRef = w.order_number || w.order_id || w.source_order_id;
                    return (
                      <div className="min-w-[155px]">
                        <Link
                          href={`/merchant/orders?tab=SELESAI&search=${encodeURIComponent(orderRef)}`}
                          className="font-mono font-bold text-xs text-[#0F4C81] hover:underline inline-flex items-center gap-1"
                        >
                          <span>#{orderRef}</span>
                          <ArrowSquareOut size={11} weight="bold" />
                        </Link>
                        <p className="text-[11px] text-slate-600 mt-0.5">
                          {w.customer_name || "Pembeli Servio"}
                        </p>
                      </div>
                    );
                  },
                },
                {
                  key: "product_warranty",
                  header: "Produk & Jenis Garansi",
                  render: (w) => (
                    <div className="min-w-[200px] max-w-[280px]">
                      <p className="font-bold text-xs text-slate-900 line-clamp-1">
                        {w.item_title || "Produk Toko"}
                      </p>
                      <p className="text-[11px] text-slate-600 mt-0.5">
                        {w.snapshot_name || "Garansi Toko"} ·{" "}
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
                  align: "center",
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
                    const targetTab: MerchantTab =
                      linked && isCaseRefund(linked) ? "refunds" : "returns";

                    return (
                      <div className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
                        <Link
                          href={`/merchant/orders?tab=SELESAI&search=${encodeURIComponent(orderRef)}`}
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
                              switchTab(targetTab);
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
                              switchTab(targetTab);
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
              ] as DataTableColumn<OrderWarrantyEntitlement>[]}
            />
          </div>
        )}

        {/* TAB 2: PENGATURAN GARANSI TOKO (M01-M02) */}
        {activeTab === "settings" && (
          <WarrantyPresetManager
            organizationId={activeOrgId}
            organizationType="MERCHANT"
            title="Pengaturan Garansi Toko Merchant"
            subtitle="Pilihan garansi ini akan muncul di dropdown saat Anda menambahkan atau mengedit produk di katalog."
          />
        )}

        <MerchantWarrantyRefundsReturnsTabs
          activeTab={activeTab}
          merchantRefunds={merchantRefunds}
          merchantReturns={merchantReturns}
          filteredRefunds={filteredRefunds}
          filteredReturns={filteredReturns}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          returnStatusFilter={returnStatusFilter}
          setReturnStatusFilter={setReturnStatusFilter}
          refundStatusFilter={refundStatusFilter}
          setRefundStatusFilter={setRefundStatusFilter}
          setToastMsg={setToastMsg}
          merchantCompleteCase={merchantCompleteCase}
          setApprovingCase={setApprovingCase}
          setChosenApprovalSolution={setChosenApprovalSolution}
          setRequiresPhysicalReturn={setRequiresPhysicalReturn}
          setNoReturnReason={setNoReturnReason}
          setReceivingCase={setReceivingCase}
          setReceiptStaffName={setReceiptStaffName}
          setReceiptQuantity={setReceiptQuantity}
          setReceiptPackageCondition={setReceiptPackageCondition}
          setReceiptNotes={setReceiptNotes}
          setRejectingCase={setRejectingCase}
          setCompletingCase={setCompletingCase}
          setCompletionEvidenceRef={setCompletionEvidenceRef}
          setViewingDetailCase={setViewingDetailCase}
          setInspectingCase={setInspectingCase}
          setInspectPackageIntact={setInspectPackageIntact}
          setInspectSealIntact={setInspectSealIntact}
          setInspectSerialMatched={setInspectSerialMatched}
          setInspectionNotes={setInspectionNotes}
          setInspectionResultPass={setInspectionResultPass}
          setShippingReplacementCase={setShippingReplacementCase}
          setShippingMethod={setShippingMethod}
          setGojekTrackingUrl={setGojekTrackingUrl}
          setDriverName={setDriverName}
          setDriverPhone={setDriverPhone}
          setShippingNotes={setShippingNotes}
        />
        {/* TAB 4: RATING & ULASAN PRODUK & TOKO (M08) */}
        {activeTab === "reviews" && (
          <div className="space-y-4">
            {/* 4 KPI Cards (M08 Mandatory Amendment) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="p-4 bg-white rounded-2xl border border-slate-200/80 shadow-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-muted">
                    Rata-rata Kualitas Produk
                  </span>
                  <Package size={16} weight="duotone" className="text-blue-600" />
                </div>
                <div className="flex items-baseline gap-2">
                  {totalProductRatings > 0 && avgProductRating > 0 ? (
                    <>
                      <span className="text-2xl font-extrabold text-slate-900">
                        {avgProductRating.toFixed(1)}
                      </span>
                      <span className="text-xs font-bold text-amber-500 flex items-center gap-0.5">
                        <Star size={14} weight="fill" /> / 5.0
                      </span>
                    </>
                  ) : (
                    <span className="text-base font-bold text-neutral-slate">
                      Belum ada penilaian
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500">
                  Dari {totalProductRatings} penilaian produk
                </p>
              </div>

              <div className="p-4 bg-white rounded-2xl border border-slate-200/80 shadow-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-muted">
                    Rata-rata Penilaian Toko
                  </span>
                  <Storefront size={16} weight="duotone" className="text-emerald-600" />
                </div>
                <div className="flex items-baseline gap-2">
                  {totalMerchantRatings > 0 && avgMerchantRating > 0 ? (
                    <>
                      <span className="text-2xl font-extrabold text-slate-900">
                        {avgMerchantRating.toFixed(1)}
                      </span>
                      <span className="text-xs font-bold text-amber-500 flex items-center gap-0.5">
                        <Star size={14} weight="fill" /> / 5.0
                      </span>
                    </>
                  ) : (
                    <span className="text-base font-bold text-neutral-slate">
                      Belum ada penilaian
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500">
                  Dari {totalMerchantRatings} penilaian layanan toko
                </p>
              </div>

              <div className="p-4 bg-white rounded-2xl border border-slate-200/80 shadow-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-muted">
                    Total Seluruh Ulasan
                  </span>
                  <Star size={16} weight="fill" className="text-amber-500" />
                </div>
                <p className="text-2xl font-extrabold text-slate-900">{totalAllReviews}</p>
                <p className="text-[11px] text-slate-500">
                  Akumulasi seluruh entri ulasan produk &amp; toko
                </p>
              </div>

              <div className="p-4 bg-white rounded-2xl border border-amber-200 shadow-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                    Ulasan Belum Dibalas
                  </span>
                  <ChatCircleText size={16} weight="duotone" className="text-amber-600" />
                </div>
                <p className="text-2xl font-extrabold text-amber-600">{unrepliedCount}</p>
                <p className="text-[11px] text-slate-500">
                  Maksimal 1 balasan resmi per entri ulasan
                </p>
              </div>
            </div>

            {/* Filter & Refresh Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200/80">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: "ALL", label: "Semua Ulasan" },
                    { id: "PRODUCT", label: "Ulasan Produk" },
                    { id: "MERCHANT", label: "Ulasan Toko" },
                    { id: "UNREPLIED", label: `Belum Dibalas (${unrepliedCount})` },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setReviewFilter(f.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                      reviewFilter === f.id
                        ? "bg-blue-600 text-white shadow-xs"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={loadReviews}
                disabled={isLoadingReviews}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowsClockwise size={14} className={isLoadingReviews ? "animate-spin" : ""} />
                <span>Muat Ulang</span>
              </button>
            </div>

            {isLoadingReviews ? (
              <div className="p-8 text-center bg-white rounded-2xl border border-slate-200/80 text-xs text-slate-500">
                <Clock size={24} className="animate-spin text-blue-600 mx-auto mb-2" />
                <span>Memuat data penilaian produk dan toko...</span>
              </div>
            ) : filteredReviews.length === 0 ? (
              <div className="p-8 text-center bg-white rounded-2xl border border-slate-200/80 text-xs text-slate-500">
                Belum ada ulasan pelanggan yang sesuai dengan filter ini.
              </div>
            ) : (
              <div className="grid gap-3">
                {filteredReviews.map((r) => (
                  <div
                    key={r.id}
                    className="p-4 bg-white rounded-2xl border border-slate-200/80 space-y-3 shadow-xs hover:border-blue-200 transition"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[11px] font-bold uppercase ${
                              r.target_type === "PRODUCT"
                                ? "bg-blue-50 text-blue-700 border border-blue-200"
                                : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            }`}
                          >
                            {r.target_type === "PRODUCT" ? "Penilaian Produk" : "Penilaian Toko"}
                          </span>
                          <span className="text-xs font-bold text-slate-900">
                            {r.customer_display_name || "Pelanggan Servio"}
                          </span>
                          <span className="text-[11px] font-mono text-neutral-muted">
                            • Target: {r.target_id}
                          </span>
                          {r.source_order_id && (
                            <span className="text-[11px] font-mono text-slate-500">
                              • Order #{r.source_order_id}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 mt-1">
                          {r.ordered_at && (
                            <span className="flex items-center gap-1">
                              <CalendarBlank size={12} />
                              Tanggal Order: {new Date(r.ordered_at).toLocaleDateString("id-ID")}
                            </span>
                          )}
                          <span className="flex items-center gap-1">
                            <Clock size={12} />
                            Tanggal Ulasan:{" "}
                            {new Date(r.submitted_at || r.created_at || "").toLocaleDateString("id-ID")}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            size={14}
                            weight={s <= r.rating ? "fill" : "regular"}
                            className={s <= r.rating ? "text-amber-400" : "text-slate-300"}
                          />
                        ))}
                        <span className="text-xs font-bold text-slate-800 ml-1">{r.rating}.0</span>
                      </div>
                    </div>

                    {r.review_text ? (
                      <p className="text-xs text-slate-700 whitespace-pre-line leading-relaxed">
                        {r.review_text}
                      </p>
                    ) : (
                      <p className="text-xs text-neutral-muted italic">
                        Pelanggan memberikan rating bintang tanpa komentar tertulis.
                      </p>
                    )}

                    {r.media_refs && r.media_refs.length > 0 && (
                      <div className="flex gap-2">
                        {r.media_refs.map((m, mIdx) => (
                          <div
                            key={mIdx}
                            className="w-14 h-14 rounded-lg overflow-hidden border border-slate-200"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={m} alt={`Bukti ${mIdx + 1}`} className="w-full h-full object-cover" />
                          </div>
                        ))}
                      </div>
                    )}

                    {r.reply && (
                      <div className="p-3 bg-blue-50/70 rounded-xl border border-blue-200 text-xs space-y-1">
                        <div className="flex items-center justify-between text-blue-900 font-bold">
                          <span>Balasan Resmi Toko Anda:</span>
                          <span className="text-[11px] text-blue-600 font-normal">
                            {new Date(r.reply.updated_at || r.reply.created_at).toLocaleDateString("id-ID")}
                          </span>
                        </div>
                        <p className="text-slate-700">{r.reply.reply_text || r.reply.text}</p>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => setViewingReview(r)}
                        className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition flex items-center gap-1.5 cursor-pointer"
                      >
                        <Eye size={14} weight="bold" />
                        <span>Detail Ulasan</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReplyingReview(r);
                          setReplyText(r.reply?.reply_text || r.reply?.text || "");
                        }}
                        className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition flex items-center gap-1.5 cursor-pointer"
                      >
                        <ChatCircleText size={14} weight="bold" />
                        <span>{r.reply ? "Edit Balasan Resmi" : "Balas Ulasan"}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <MerchantWarrantyActionModals
        viewingReview={viewingReview}
        setViewingReview={setViewingReview}
        replyingReview={replyingReview}
        setReplyingReview={setReplyingReview}
        replyText={replyText}
        setReplyText={setReplyText}
        isSubmittingReply={isSubmittingReply}
        handleReplySubmit={handleReplySubmit}
        approvingCase={approvingCase}
        setApprovingCase={setApprovingCase}
        chosenApprovalSolution={chosenApprovalSolution}
        setChosenApprovalSolution={setChosenApprovalSolution}
        approvalNote={approvalNote}
        setApprovalNote={setApprovalNote}
        requiresPhysicalReturn={requiresPhysicalReturn}
        setRequiresPhysicalReturn={setRequiresPhysicalReturn}
        noReturnReason={noReturnReason}
        setNoReturnReason={setNoReturnReason}
        returnAddress={returnAddress}
        setReturnAddress={setReturnAddress}
        recipientName={recipientName}
        setRecipientName={setRecipientName}
        recipientPhone={recipientPhone}
        setRecipientPhone={setRecipientPhone}
        packagingInstructions={packagingInstructions}
        setPackagingInstructions={setPackagingInstructions}
        returnShippingFeePayer={returnShippingFeePayer}
        setReturnShippingFeePayer={setReturnShippingFeePayer}
        handleApproveSubmit={handleApproveSubmit}
        receivingCase={receivingCase}
        setReceivingCase={setReceivingCase}
        receiptStaffName={receiptStaffName}
        setReceiptStaffName={setReceiptStaffName}
        receiptQuantity={receiptQuantity}
        setReceiptQuantity={setReceiptQuantity}
        receiptPackageCondition={receiptPackageCondition}
        setReceiptPackageCondition={setReceiptPackageCondition}
        receiptNotes={receiptNotes}
        setReceiptNotes={setReceiptNotes}
        handleReceiptSubmit={handleReceiptSubmit}
        reqEvidenceCase={reqEvidenceCase}
        setReqEvidenceCase={setReqEvidenceCase}
        reqEvidenceReason={reqEvidenceReason}
        setReqEvidenceReason={setReqEvidenceReason}
        handleRequestEvidenceSubmit={handleRequestEvidenceSubmit}
        completingCase={completingCase}
        setCompletingCase={setCompletingCase}
        completionEvidenceRef={completionEvidenceRef}
        setCompletionEvidenceRef={setCompletionEvidenceRef}
        handleCompleteCaseSubmit={handleCompleteCaseSubmit}
        rejectingCase={rejectingCase}
        setRejectingCase={setRejectingCase}
        rejectionReason={rejectionReason}
        setRejectionReason={setRejectionReason}
        handleRejectSubmit={handleRejectSubmit}
        altCase={altCase}
        setAltCase={setAltCase}
        altSolution={altSolution}
        setAltSolution={setAltSolution}
        altNote={altNote}
        setAltNote={setAltNote}
        handleAltSubmit={handleAltSubmit}
      />

      <MerchantWarrantyFulfillmentModals
        viewingDetailCase={viewingDetailCase}
        setViewingDetailCase={setViewingDetailCase}
        inspectingCase={inspectingCase}
        setInspectingCase={setInspectingCase}
        inspectPackageIntact={inspectPackageIntact}
        setInspectPackageIntact={setInspectPackageIntact}
        inspectSealIntact={inspectSealIntact}
        setInspectSealIntact={setInspectSealIntact}
        inspectSerialMatched={inspectSerialMatched}
        setInspectSerialMatched={setInspectSerialMatched}
        inspectionNotes={inspectionNotes}
        setInspectionNotes={setInspectionNotes}
        inspectionResultPass={inspectionResultPass}
        setInspectionResultPass={setInspectionResultPass}
        handleInspectionSubmit={handleInspectionSubmit}
        shippingReplacementCase={shippingReplacementCase}
        setShippingReplacementCase={setShippingReplacementCase}
        shippingMethod={shippingMethod}
        setShippingMethod={setShippingMethod}
        gojekTrackingUrl={gojekTrackingUrl}
        setGojekTrackingUrl={setGojekTrackingUrl}
        driverName={driverName}
        setDriverName={setDriverName}
        driverPhone={driverPhone}
        setDriverPhone={setDriverPhone}
        shippingNotes={shippingNotes}
        setShippingNotes={setShippingNotes}
        handleShipReplacementSubmit={handleShipReplacementSubmit}
        setApprovingCase={setApprovingCase}
        setChosenApprovalSolution={setChosenApprovalSolution}
        setRejectingCase={setRejectingCase}
        setRejectionReason={setRejectionReason}
        setAltCase={setAltCase}
        setAltSolution={setAltSolution}
        setReqEvidenceCase={setReqEvidenceCase}
      />
    </div>
  );
}

export default function MerchantWarrantyPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-xs text-neutral-muted">Memuat dashboard after-sales...</div>}>
      <MerchantAfterSalesContent />
    </Suspense>
  );
}
