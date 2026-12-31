"use client";

import React, { useState, useEffect, useCallback, useMemo, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useAutoRefresh } from "@/hooks/useAutoRefresh";
import { useActiveRole } from "@/context/RoleContext";
import {
  Star,
  ChatCircleText,
  Wrench,
  ArrowsClockwise,
  PaperPlaneRight,
  Eye,
  UserCheck,
  Storefront,
  CheckCircle,
  Clock,
} from "@phosphor-icons/react";
import {
  afterSalesApi,
  ReviewEntry,
  BusinessReviewSummary,
} from "@/lib/afterSalesApi";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable, DataTableColumn } from "@/components/ui/DataTable";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Toast } from "@/components/feedback/Toast";
import { MetricTile, OperationalTabs, SearchField } from "@/components/business/BusinessUi";
import { formatRatingText } from "@/components/business/BusinessDomainLabels";

type ReviewFilterTab = "ALL" | "SERVICE" | "PROVIDER" | "WORKER" | "UNREPLIED";

function formatDateId(iso?: string | null): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getTargetBadge(entry: ReviewEntry): { label: string; className: string } {
  switch (entry.target_type) {
    case "SERVICE":
      return { label: "Layanan Jasa", className: "bg-sky-light text-primary border-sky-200" };
    case "PROVIDER":
      return { label: "Pelayanan Bengkel", className: "bg-[#FEF3C7] text-[#92400E] border-amber-200" };
    case "WORKER":
      return { label: "Kinerja Teknisi", className: "bg-[#D1FAE5] text-[#047857] border-emerald-200" };
    default:
      return { label: "Ulasan", className: "bg-slate-100 text-neutral-slate border-slate-200" };
  }
}

function ProviderReviewsContent() {
  const { user, isAuthenticated, isLoadingAuth } = useActiveRole();
  const activeOrgId = user?.activeOrganization?.id || user?.organizationId || "";
  const searchParams = useSearchParams();
  const deepLinkReviewId = searchParams.get("reviewId");

  const [reviews, setReviews] = useState<ReviewEntry[]>([]);
  const [summary, setSummary] = useState<BusinessReviewSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalItems, setTotalItems] = useState(0);
  const [lastPage, setLastPage] = useState(1);

  const [activeFilter, setActiveFilter] = useState<ReviewFilterTab>("ALL");
  const [starFilter, setStarFilter] = useState<number | "ALL">("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const [selectedReview, setSelectedReview] = useState<ReviewEntry | null>(null);
  const [replyText, setReplyText] = useState("");
  const [replyError, setReplyError] = useState<string | null>(null);
  const [isSubmittingReply, setIsSubmittingReply] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);

  const loadReviews = useCallback(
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
        setErrorMessage("Identitas bengkel aktif belum ditemukan. Muat ulang halaman atau masuk kembali.");
        return;
      }

      if (!isSilent) setLoading(true);
      setErrorMessage(null);
      try {
        const targetTypeParam =
          activeFilter === "SERVICE" || activeFilter === "PROVIDER" || activeFilter === "WORKER"
            ? activeFilter
            : undefined;
        const unrepliedParam = activeFilter === "UNREPLIED";

        const res = await afterSalesApi.business.getReviews({
          page,
          per_page: pageSize,
          target_type: targetTypeParam,
          unreplied_only: unrepliedParam,
        });

        if (res && res.success === false) {
          throw new Error(res.message || "Data ulasan belum berhasil dimuat dari server.");
        }

        const list = Array.isArray(res?.data) ? res.data : [];
        setReviews(list);
        if (res?.meta?.summary) {
          setSummary(res.meta.summary);
        }
        if (res?.meta?.pagination) {
          setTotalItems(res.meta.pagination.total ?? list.length);
          setLastPage(res.meta.pagination.last_page ?? 1);
        } else {
          setTotalItems(list.length);
          setLastPage(1);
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
    [isLoadingAuth, isAuthenticated, activeOrgId, page, pageSize, activeFilter]
  );

  useEffect(() => {
    void loadReviews(false);
  }, [loadReviews]);

  const refreshProviderReviewsSilent = useCallback(
    () => loadReviews(true),
    [loadReviews]
  );
  useAutoRefresh(refreshProviderReviewsSilent, {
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

  const filteredReviews = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return reviews.filter((r) => {
      if (starFilter !== "ALL" && Math.round(r.rating) !== starFilter) return false;
      if (!q) return true;
      return (
        (r.customer_display_name || "").toLowerCase().includes(q) ||
        (r.review_text || r.text || "").toLowerCase().includes(q) ||
        (r.worker_name || r.target_name || "").toLowerCase().includes(q) ||
        (r.source_order_id || "").toLowerCase().includes(q)
      );
    });
  }, [reviews, starFilter, searchQuery]);

  const handleOpenDrawer = (rev: ReviewEntry) => {
    setSelectedReview(rev);
    setReplyText(rev.reply?.reply_text || rev.reply?.text || "");
    setReplyError(null);
  };

  const handleSubmitReply = async (e: React.FormEvent) => {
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
      setToast({ msg: "Balasan resmi bengkel berhasil disimpan.", type: "success" });
      setSelectedReview(null);
      setReplyText("");
      await loadReviews(false);
    } catch (err: unknown) {
      setReplyError(
        err instanceof Error ? err.message : "Balasan belum berhasil disimpan. Coba lagi."
      );
    } finally {
      setIsSubmittingReply(false);
    }
  };

  const columns: DataTableColumn<ReviewEntry>[] = [
    {
      key: "customer",
      header: "Pelanggan & Tanggal",
      render: (r) => (
        <div>
          <p className="font-semibold text-neutral-dark">{r.customer_display_name || "Pelanggan"}</p>
          <p className="text-xs text-neutral-muted">{formatDateId(r.submitted_at)}</p>
        </div>
      ),
    },
    {
      key: "target",
      header: "Kategori Penilaian",
      render: (r) => {
        const badge = getTargetBadge(r);
        return (
          <div className="space-y-1">
            <span className={`inline-block px-2.5 py-0.5 rounded-full border text-xs font-semibold ${badge.className}`}>
              {badge.label}
            </span>
            {r.target_type === "WORKER" && (r.worker_name || r.target_name) && (
              <p className="text-xs font-medium text-neutral-dark">{r.worker_name || r.target_name}</p>
            )}
          </div>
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
          {r.review_text || r.text || "Pelanggan tidak menuliskan ulasan teks."}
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
            handleOpenDrawer(r);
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
        description="Pantau penilaian pelanggan untuk layanan, pelayanan bengkel, serta kinerja teknisi."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadReviews(false)}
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
          label="Rating Layanan"
          value={
            loading && !summary
              ? null
              : formatRatingText(summary?.service_average_rating, summary?.service_total_ratings)
          }
          helper={`${summary?.service_total_ratings ?? 0} penilaian`}
          isLoading={loading && !summary}
          isError={Boolean(errorMessage && !summary)}
          icon={<Wrench size={19} weight="duotone" />}
          iconTone="sky"
        />
        <MetricTile
          label="Rating Bengkel"
          value={
            loading && !summary
              ? null
              : formatRatingText(summary?.provider_average_rating, summary?.provider_total_ratings)
          }
          helper={`${summary?.provider_total_ratings ?? 0} penilaian`}
          isLoading={loading && !summary}
          isError={Boolean(errorMessage && !summary)}
          icon={<Storefront size={19} weight="duotone" />}
          iconTone="amber"
        />
        <MetricTile
          label="Rating Teknisi"
          value={
            loading && !summary
              ? null
              : formatRatingText(summary?.worker_average_rating, summary?.worker_total_ratings)
          }
          helper={`${summary?.worker_total_ratings ?? 0} penilaian`}
          isLoading={loading && !summary}
          isError={Boolean(errorMessage && !summary)}
          icon={<UserCheck size={19} weight="duotone" />}
          iconTone="emerald"
        />
        <MetricTile
          label="Belum Dibalas"
          value={loading && !summary ? null : summary?.unreplied_count ?? 0}
          helper={`Total ${summary?.total_reviews ?? totalItems} ulasan`}
          isLoading={loading && !summary}
          isError={Boolean(errorMessage && !summary)}
          tone={(summary?.unreplied_count ?? 0) > 0 ? "warning" : "default"}
          icon={<Clock size={19} weight="duotone" />}
          iconTone={(summary?.unreplied_count ?? 0) > 0 ? "amber" : "slate"}
        />
      </div>

      {/* Category Filter Tabs */}
      <OperationalTabs<ReviewFilterTab>
        ariaLabel="Filter kategori ulasan"
        activeTab={activeFilter}
        onChange={(next) => {
          setActiveFilter(next);
          setPage(1);
        }}
        tabs={[
          { id: "ALL", label: "Semua Ulasan" },
          { id: "SERVICE", label: "Layanan Jasa" },
          { id: "PROVIDER", label: "Pelayanan Bengkel" },
          { id: "WORKER", label: "Kinerja Teknisi" },
          {
            id: "UNREPLIED",
            label: "Belum Dibalas",
            count: summary?.unreplied_count ?? 0,
            alert: (summary?.unreplied_count ?? 0) > 0,
          },
        ]}
      />

      {/* Search & Star Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
        <SearchField
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder="Cari nama pelanggan, teknisi, atau komentar..."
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
        onRetry={() => void loadReviews(false)}
        onRowClick={handleOpenDrawer}
        serverPagination={{
          page,
          pageSize,
          total: totalItems,
          lastPage,
          onPageChange: (p) => setPage(p),
          onPageSizeChange: (sz) => {
            setPageSize(sz);
            setPage(1);
          },
        }}
        emptyTitle="Belum ada ulasan pelanggan"
        emptyDescription="Ulasan muncul setelah pelanggan mengirim penilaian pada pesanan jasa yang sudah berstatus Selesai."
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
            ? `${selectedReview.customer_display_name || "Pelanggan"} · ${formatDateId(selectedReview.submitted_at)}`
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
              {(selectedReview.worker_name || selectedReview.target_name) && (
                <p className="text-xs font-semibold text-neutral-dark">
                  Teknisi: {selectedReview.worker_name || selectedReview.target_name}
                </p>
              )}
              <p className="text-neutral-slate leading-relaxed pt-1">
                {selectedReview.review_text || selectedReview.text || "Pelanggan hanya memberikan penilaian bintang."}
              </p>
            </div>

            {replyError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
                {replyError}
              </div>
            )}

            <form onSubmit={handleSubmitReply} className="space-y-3">
              <label className="text-sm font-semibold text-neutral-dark block">
                {selectedReview.reply ? "Perbarui Tanggapan Bengkel" : "Tulis Tanggapan Bengkel"}
              </label>
              <textarea
                rows={4}
                required
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Tulis ucapan terima kasih atau tindak lanjut dengan sopan..."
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

export default function ProviderReviewsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-44 rounded bg-slate-100 animate-pulse" />
          <div className="h-48 rounded-xl border border-slate-200 bg-white animate-pulse" />
        </div>
      }
    >
      <ProviderReviewsContent />
    </Suspense>
  );
}
