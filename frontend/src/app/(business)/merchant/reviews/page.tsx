"use client";

import React, { useState, useEffect, useCallback, useMemo, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useAutoRefresh } from "@/hooks/useAutoRefresh";
import { useActiveRole } from "@/context/RoleContext";
import {
  Star,
  ChatCircleText,
  Storefront,
  Package,
  CheckCircle,
  Clock,
  ArrowsClockwise,
  PaperPlaneRight,
  Eye,
} from "@phosphor-icons/react";
import {
  afterSalesApi,
  ReviewEntryDto,
  BusinessReviewSummary,
} from "@/lib/afterSalesApi";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable, DataTableColumn } from "@/components/ui/DataTable";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Toast } from "@/components/feedback/Toast";
import { MetricTile, OperationalTabs, SearchField } from "@/components/business/BusinessUi";
import { formatRatingText } from "@/components/business/BusinessDomainLabels";

type MerchantReviewFilter = "ALL" | "PRODUCT" | "MERCHANT" | "UNREPLIED";

function formatDateID(iso?: string | null): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getTargetBadge(entry: ReviewEntryDto): { label: string; className: string } {
  if (entry.target_type === "PRODUCT") {
    return { label: "Ulasan Produk", className: "bg-sky-light text-primary border-sky-200" };
  }
  return { label: "Pelayanan Toko", className: "bg-[#FEF3C7] text-[#92400E] border-amber-200" };
}

function MerchantReviewsContent() {
  const { user, isAuthenticated, isLoadingAuth } = useActiveRole();
  const activeOrgId = user?.activeOrganization?.id || user?.organizationId || "";
  const searchParams = useSearchParams();
  const deepLinkReviewId = searchParams.get("reviewId");

  const [reviews, setReviews] = useState<ReviewEntryDto[]>([]);
  const [reviewSummary, setReviewSummary] = useState<BusinessReviewSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [reviewFilter, setReviewFilter] = useState<MerchantReviewFilter>("ALL");
  const [starFilter, setStarFilter] = useState<number | "ALL">("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const [selectedReview, setSelectedReview] = useState<ReviewEntryDto | null>(null);
  const [replyText, setReplyText] = useState("");
  const [replyError, setReplyError] = useState<string | null>(null);
  const [isSubmittingReply, setIsSubmittingReply] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);

  const loadData = useCallback(
    async (silent: unknown = false) => {
      const isSilent = silent === true;
      if (isLoadingAuth) return;
      if (!isAuthenticated) {
        setLoading(false);
        setErrorMessage("Sesi masuk tidak ditemukan. Silakan masuk kembali untuk melihat ulasan.");
        return;
      }
      if (!activeOrgId) {
        setLoading(false);
        setErrorMessage("Identitas toko aktif belum ditemukan. Muat ulang halaman atau masuk kembali.");
        return;
      }

      if (!isSilent) setLoading(true);
      setErrorMessage(null);
      try {
        const revRes = await afterSalesApi.business.getReviews({ per_page: 100 });
        if (revRes && revRes.success === false) {
          throw new Error(revRes.message || "Data ulasan toko belum berhasil dimuat dari server.");
        }
        const fetchedReviews = Array.isArray(revRes?.data) ? revRes.data : [];
        setReviews(fetchedReviews);
        if (revRes?.meta?.summary) {
          setReviewSummary(revRes.meta.summary);
        }
      } catch (err: unknown) {
        if (!isSilent) {
          setErrorMessage(
            err instanceof Error ? err.message : "Data ulasan belum berhasil dimuat. Coba lagi."
          );
        }
      } finally {
        if (!isSilent) setLoading(false);
      }
    },
    [isLoadingAuth, isAuthenticated, activeOrgId]
  );

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

  const refreshReviewsSilent = useCallback(() => loadData(true), [loadData]);
  useAutoRefresh(refreshReviewsSilent, {
    enabled: !isLoadingAuth && isAuthenticated && Boolean(activeOrgId),
    intervalMs: 15000,
    minGapMs: 3000,
    paused: Boolean(replyText.trim()),
  });

  useEffect(() => {
    if (deepLinkReviewId && reviews.length > 0) {
      const target = reviews.find((r) => String(r.id) === String(deepLinkReviewId));
      if (target) {
        setSelectedReview(target);
        setReplyText(target.reply?.reply_text || target.reply?.text || "");
        setReplyError(null);
      }
    }
  }, [deepLinkReviewId, reviews]);

  const handleOpenModal = (rev: ReviewEntryDto) => {
    setSelectedReview(rev);
    setReplyText(rev.reply?.reply_text || rev.reply?.text || "");
    setReplyError(null);
  };

  const handleReplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReview || !replyText.trim() || isSubmittingReply) return;
    setIsSubmittingReply(true);
    setReplyError(null);
    try {
      const res = await afterSalesApi.business.replyReview(selectedReview.id, {
        text: replyText.trim(),
      });
      if (res && res.success === false) {
        throw new Error(res.message || "Balasan belum berhasil disimpan.");
      }
      setToast({ msg: "Balasan resmi toko berhasil disimpan.", type: "success" });
      setSelectedReview(null);
      setReplyText("");
      await loadData(false);
    } catch (err: unknown) {
      setReplyError(
        err instanceof Error ? err.message : "Balasan belum berhasil disimpan. Coba lagi."
      );
    } finally {
      setIsSubmittingReply(false);
    }
  };

  const productReviews = useMemo(
    () => reviews.filter((r) => r.target_type === "PRODUCT" && r.status !== "HIDDEN"),
    [reviews]
  );
  const merchantReviews = useMemo(
    () => reviews.filter((r) => r.target_type === "MERCHANT" && r.status !== "HIDDEN"),
    [reviews]
  );

  const productAvg =
    reviewSummary?.product_average_rating ??
    reviewSummary?.item_average_rating ??
    (productReviews.length > 0
      ? productReviews.reduce((acc, r) => acc + Number(r.rating || 0), 0) / productReviews.length
      : 0);
  const productTotal =
    reviewSummary?.product_total_ratings ??
    reviewSummary?.item_total_ratings ??
    productReviews.length;

  const storeAvg =
    reviewSummary?.merchant_average_rating ??
    reviewSummary?.business_average_rating ??
    (merchantReviews.length > 0
      ? merchantReviews.reduce((acc, r) => acc + Number(r.rating || 0), 0) / merchantReviews.length
      : 0);
  const storeTotal =
    reviewSummary?.merchant_total_ratings ??
    reviewSummary?.business_total_ratings ??
    merchantReviews.length;

  const totalEntries = reviewSummary?.total_reviews ?? reviews.length;
  const unrepliedCount =
    reviewSummary?.unreplied_count ?? reviews.filter((r) => !r.reply).length;

  const filteredReviews = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return reviews.filter((r) => {
      if (reviewFilter === "PRODUCT" && r.target_type !== "PRODUCT") return false;
      if (reviewFilter === "MERCHANT" && r.target_type !== "MERCHANT") return false;
      if (reviewFilter === "UNREPLIED" && r.reply) return false;
      if (starFilter !== "ALL" && Math.round(Number(r.rating)) !== starFilter) return false;
      if (!q) return true;
      return (
        (r.source_order_id || r.submission?.source_order_id || "").toLowerCase().includes(q) ||
        (r.customer_display_name || r.submission?.customer_display_name || "").toLowerCase().includes(q) ||
        (r.text || r.review_text || r.comment || "").toLowerCase().includes(q)
      );
    });
  }, [reviews, reviewFilter, starFilter, searchQuery]);

  const columns: DataTableColumn<ReviewEntryDto>[] = [
    {
      key: "customer",
      header: "Pembeli & Tanggal",
      render: (r) => (
        <div>
          <p className="font-semibold text-neutral-dark">
            {r.customer_display_name || r.submission?.customer_display_name || "Pembeli"}
          </p>
          <p className="text-xs text-neutral-muted">{formatDateID(r.submitted_at)}</p>
        </div>
      ),
    },
    {
      key: "target",
      header: "Kategori Penilaian",
      render: (r) => {
        const badge = getTargetBadge(r);
        return (
          <span className={`inline-block px-2.5 py-0.5 rounded-full border text-xs font-semibold ${badge.className}`}>
            {badge.label}
          </span>
        );
      },
    },
    {
      key: "rating",
      header: "Bintang",
      render: (r) => (
        <div className="inline-flex items-center gap-1 font-semibold text-neutral-dark tabular-nums">
          <Star size={14} weight="fill" className="text-amber-400" aria-hidden="true" />
          <span>{r.rating} / 5</span>
        </div>
      ),
    },
    {
      key: "comment",
      header: "Isi Ulasan",
      render: (r) => (
        <p className="text-neutral-slate line-clamp-2 max-w-xs">
          {r.review_text || r.text || r.comment || "Pembeli tidak menuliskan ulasan teks."}
        </p>
      ),
    },
    {
      key: "reply",
      header: "Status Balasan",
      render: (r) =>
        r.reply ? (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#D1FAE5] text-[#047857] text-xs font-semibold">
            <CheckCircle size={12} weight="fill" aria-hidden="true" />
            <span>Sudah Dibalas</span>
          </span>
        ) : (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] text-xs font-semibold">
            Belum Dibalas
          </span>
        ),
    },
    {
      key: "action",
      header: "Tindakan",
      align: "right",
      render: (r) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleOpenModal(r);
          }}
          className="min-h-[34px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-neutral-dark text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Eye size={13} weight="bold" aria-hidden="true" />
          <span>{r.reply ? "Lihat" : "Balas"}</span>
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-5 pb-16 font-body">
      <PageHeader
        title="Rating & Ulasan"
        description="Pantau penilaian pembeli untuk produk dan pelayanan toko, serta kirim balasan resmi."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadData(false)}
            disabled={loading || isLoadingAuth}
            leftIcon={<ArrowsClockwise size={15} className={loading ? "animate-spin" : ""} />}
          >
            Segarkan
          </Button>
        }
      />

      {/* 4 Compact Rating KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <MetricTile
          label="Rating Produk"
          value={loading && !reviewSummary ? null : formatRatingText(productAvg, productTotal)}
          helper={`${productTotal} penilaian`}
          isLoading={loading && !reviewSummary}
          isError={Boolean(errorMessage && !reviewSummary)}
          icon={<Package size={19} weight="duotone" />}
          iconTone="sky"
        />
        <MetricTile
          label="Rating Toko"
          value={loading && !reviewSummary ? null : formatRatingText(storeAvg, storeTotal)}
          helper={`${storeTotal} penilaian`}
          isLoading={loading && !reviewSummary}
          isError={Boolean(errorMessage && !reviewSummary)}
          icon={<Storefront size={19} weight="duotone" />}
          iconTone="amber"
        />
        <MetricTile
          label="Total Ulasan"
          value={loading && !reviewSummary ? null : totalEntries}
          helper={`Produk (${productTotal}) & Toko (${storeTotal})`}
          isLoading={loading && !reviewSummary}
          isError={Boolean(errorMessage && !reviewSummary)}
          icon={<ChatCircleText size={19} weight="duotone" />}
          iconTone="emerald"
        />
        <MetricTile
          label="Belum Dibalas"
          value={loading && !reviewSummary ? null : unrepliedCount}
          helper={unrepliedCount > 0 ? "Menunggu balasan toko" : "Semua sudah dibalas"}
          isLoading={loading && !reviewSummary}
          isError={Boolean(errorMessage && !reviewSummary)}
          tone={unrepliedCount > 0 ? "warning" : "default"}
          icon={<Clock size={19} weight="duotone" />}
          iconTone={unrepliedCount > 0 ? "amber" : "slate"}
        />
      </div>

      {/* Category Filter Tabs */}
      <OperationalTabs<MerchantReviewFilter>
        ariaLabel="Filter kategori ulasan toko"
        activeTab={reviewFilter}
        onChange={setReviewFilter}
        tabs={[
          { id: "ALL", label: "Semua Ulasan" },
          { id: "PRODUCT", label: "Produk" },
          { id: "MERCHANT", label: "Pelayanan Toko" },
          {
            id: "UNREPLIED",
            label: "Belum Dibalas",
            count: unrepliedCount,
            alert: unrepliedCount > 0,
          },
        ]}
      />

      {/* Search & Star Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
        <SearchField
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder="Cari nama pembeli, nomor pesanan, atau komentar..."
        />
        <select
          value={starFilter}
          aria-label="Filter bintang"
          onChange={(e) =>
            setStarFilter(e.target.value === "ALL" ? "ALL" : Number(e.target.value))
          }
          className="min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white text-base sm:text-sm font-medium text-neutral-dark cursor-pointer focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
        >
          <option value="ALL">Semua Bintang</option>
          {[5, 4, 3, 2, 1].map((s) => (
            <option key={s} value={s}>
              {s} Bintang
            </option>
          ))}
        </select>
        {(searchQuery || starFilter !== "ALL") && (
          <Button
            variant="outline"
            size="md"
            onClick={() => {
              setSearchQuery("");
              setStarFilter("ALL");
            }}
          >
            Reset Filter
          </Button>
        )}
      </div>

      <DataTable
        columns={columns}
        data={filteredReviews}
        rowKey={(r) => r.id}
        isLoading={isLoadingAuth || (loading && reviews.length === 0)}
        error={errorMessage}
        onRetry={() => void loadData(false)}
        onRowClick={handleOpenModal}
        emptyTitle="Belum ada ulasan pembeli"
        emptyDescription="Ulasan muncul setelah pembeli mengirim penilaian pada pesanan barang yang sudah berstatus Selesai."
      />

      {/* Reply Modal */}
      <Modal
        isOpen={Boolean(selectedReview)}
        onClose={() => {
          setSelectedReview(null);
          setReplyError(null);
        }}
        size="lg"
        title="Rincian & Tanggapan Ulasan"
        description={
          selectedReview
            ? `${selectedReview.customer_display_name || "Pembeli"} · ${formatDateID(selectedReview.submitted_at)}`
            : ""
        }
      >
        {selectedReview && (
          <div className="space-y-4 text-sm">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className={`px-2.5 py-0.5 rounded-full border text-xs font-semibold ${getTargetBadge(selectedReview).className}`}>
                  {getTargetBadge(selectedReview).label}
                </span>
                <div className="inline-flex items-center gap-1 font-semibold text-neutral-dark tabular-nums">
                  <Star size={14} weight="fill" className="text-amber-400" aria-hidden="true" />
                  <span>{selectedReview.rating} / 5</span>
                </div>
              </div>
              <p className="text-neutral-slate leading-relaxed pt-1">
                {selectedReview.review_text || selectedReview.text || selectedReview.comment || "Pembeli hanya memberikan penilaian bintang."}
              </p>
            </div>

            {replyError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
                {replyError}
              </div>
            )}

            <form onSubmit={handleReplySubmit} className="space-y-3">
              <label className="text-sm font-semibold text-neutral-dark block">
                {selectedReview.reply ? "Perbarui Tanggapan Toko" : "Tulis Tanggapan Toko"}
              </label>
              <textarea
                rows={4}
                required
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Tulis ucapan terima kasih atau penjelasan tindak lanjut dengan sopan..."
                className="text-base sm:text-sm w-full p-3 rounded-lg border border-slate-300 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
              <div className="flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setSelectedReview(null);
                    setReplyError(null);
                  }}
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  isLoading={isSubmittingReply}
                  disabled={!replyText.trim()}
                  leftIcon={<PaperPlaneRight size={15} weight="bold" />}
                >
                  Kirim Balasan
                </Button>
              </div>
            </form>
          </div>
        )}
      </Modal>

      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}

export default function MerchantReviewsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-44 rounded bg-slate-100 animate-pulse" />
          <div className="h-48 rounded-xl border border-slate-200 bg-white animate-pulse" />
        </div>
      }
    >
      <MerchantReviewsContent />
    </Suspense>
  );
}
