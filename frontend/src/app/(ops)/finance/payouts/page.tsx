"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { useAutoRefresh } from "@/hooks/useAutoRefresh";
import {
  CurrencyCircleDollar,
  Bank,
  CheckCircle,
  WarningCircle,
  Clock,
  ArrowRight,
  MagnifyingGlass,
  Check,
  X,
  LockKey,
  ShieldCheck,
  Storefront,
  BuildingOffice,
  FileText,
  ArrowsClockwise,
  Eye,
  PlayCircle,
} from "@phosphor-icons/react";
import { financeApi } from "@/lib/servioApi";
import { financeServiceApi, BankDestinationEntity } from "@/lib/financeServiceApi";
import { BackendWithdrawalRequest } from "@/types/finance";
import { Toast } from "@/components/feedback/Toast";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { EmptyState } from "@/components/feedback/EmptyState";

export default function VendorPayoutOperationsPage() {
  const [mainTab, setMainTab] = useState<"PAYOUTS" | "BANK_DESTINATIONS">("PAYOUTS");

  // Payouts state
  const [withdrawals, setWithdrawals] = useState<BackendWithdrawalRequest[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Filters for Payouts
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Bank Destinations state (Verification Queue)
  const [bankDestinations, setBankDestinations] = useState<BankDestinationEntity[]>([]);
  const [loadingBanks, setLoadingBanks] = useState(false);
  const [bankSearchQuery, setBankSearchQuery] = useState("");
  const [bankStatusFilter, setBankStatusFilter] = useState("ALL");
  const [bankOwnerFilter, setBankOwnerFilter] = useState("ALL");
  const [isVerifyingBankId, setIsVerifyingBankId] = useState<string | null>(null);
  const [rejectBankTarget, setRejectBankTarget] = useState<BankDestinationEntity | null>(null);
  const [rejectBankReason, setRejectBankReason] = useState("");

  // Detail Modal & Manual Admin Workflow State
  const [selectedWithdrawal, setSelectedWithdrawal] = useState<BackendWithdrawalRequest | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<Record<string, unknown> | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [actionTarget, setActionTarget] = useState<BackendWithdrawalRequest | null>(null);
  const [actionKind, setActionKind] = useState<"APPROVE" | "REJECT" | "START" | "COMPLETE" | "FAIL" | null>(null);
  const [actionReason, setActionReason] = useState("");
  const [transferRef, setTransferRef] = useState("");
  const [actualBankFee, setActualBankFee] = useState("");
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [isProcessingAction, setIsProcessingAction] = useState(false);

  const fetchWithdrawals = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      setError(null);
      const res = await financeApi.ops.withdrawals({
        status: statusFilter !== "ALL" ? statusFilter : undefined,
        page: currentPage,
        per_page: 15,
      });

      if (res && res.data) {
        setWithdrawals(res.data.data || []);
        setTotalCount(res.data.total || 0);
        setCurrentPage(res.data.current_page || 1);
        setLastPage(res.data.last_page || 1);
      }
    } catch (err: unknown) {
      if (!silent) {
        console.error("Gagal memuat daftar pencairan:", err);
        setError(err instanceof Error ? err.message : "Gagal memuat log pencairan dana.");
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [statusFilter, currentPage]);

  const fetchBankDestinations = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoadingBanks(true);
      const res = await financeServiceApi.ops.getBankDestinations({ per_page: 100 });
      if (res && res.data) {
        const list = Array.isArray((res.data as any).data)
          ? (res.data as any).data
          : Array.isArray(res.data)
          ? res.data
          : [];
        setBankDestinations(list);
      }
    } catch (err: unknown) {
      if (!silent) {
        console.error("Gagal memuat daftar rekening bank:", err);
      }
    } finally {
      if (!silent) setLoadingBanks(false);
    }
  }, []);

  useEffect(() => {
    void fetchWithdrawals(false);
    void fetchBankDestinations(false);
  }, [fetchWithdrawals, fetchBankDestinations]);

  const refreshPayoutsSilent = useCallback(() => {
    return Promise.allSettled([fetchWithdrawals(true), fetchBankDestinations(true)]);
  }, [fetchWithdrawals, fetchBankDestinations]);

  useAutoRefresh(refreshPayoutsSilent, {
    enabled: true,
    intervalMs: 12000,
    minGapMs: 2500,
    paused: Boolean(actionTarget) || Boolean(rejectBankTarget) || Boolean(isVerifyingBankId) || isProcessingAction,
  });

  const handleOpenDetail = async (withdrawal: BackendWithdrawalRequest) => {
    setSelectedWithdrawal(withdrawal);
    setSelectedDetail(null);
    setIsLoadingDetail(true);
    try {
      const res = await financeServiceApi.ops.getWithdrawalDetail(withdrawal.id);
      if (res?.data) {
        setSelectedDetail(res.data);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Gagal memuat rincian pengajuan.");
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const handleVerifyBankByOps = async (bankId: string) => {
    try {
      setIsVerifyingBankId(bankId);
      setError(null);
      const res = await financeServiceApi.ops.verifyBankDestination(bankId);
      if (res && res.data) {
        setToastMessage(`Rekening bank ${bankId} berhasil diverifikasi secara manual oleh Admin.`);
        await fetchBankDestinations();
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Gagal memverifikasi rekening bank.");
    } finally {
      setIsVerifyingBankId(null);
    }
  };

  const handleRejectBankByOps = async () => {
    if (!rejectBankTarget || rejectBankReason.trim().length < 3) {
      setError("Alasan penolakan rekening wajib diisi minimal 3 karakter.");
      return;
    }
    try {
      setIsVerifyingBankId(rejectBankTarget.id);
      setError(null);
      await financeServiceApi.ops.rejectBankDestination(rejectBankTarget.id, rejectBankReason.trim());
      setToastMessage(`Rekening bank ${rejectBankTarget.id} ditolak.`);
      setRejectBankTarget(null);
      setRejectBankReason("");
      await fetchBankDestinations();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Gagal menolak rekening bank.");
    } finally {
      setIsVerifyingBankId(null);
    }
  };

  const openActionModal = (
    withdrawal: BackendWithdrawalRequest,
    kind: "APPROVE" | "REJECT" | "START" | "COMPLETE" | "FAIL"
  ) => {
    setActionTarget(withdrawal);
    setActionKind(kind);
    setActionReason("");
    setTransferRef("");
    setActualBankFee("");
    setProofFile(null);
    setError(null);
  };

  const handleSubmitManualAction = async () => {
    if (!actionTarget || !actionKind) return;
    try {
      setIsProcessingAction(true);
      setError(null);

      if (actionKind === "APPROVE") {
        await financeServiceApi.ops.approveWithdrawal(actionTarget.id, actionReason.trim() || undefined);
        setToastMessage(`Pengajuan ${actionTarget.id} disetujui (saldo tetap dikunci sampai transfer dikonfirmasi).`);
      } else if (actionKind === "REJECT") {
        if (actionReason.trim().length < 3) {
          setError("Alasan penolakan wajib diisi minimal 3 karakter.");
          return;
        }
        await financeServiceApi.ops.rejectWithdrawal(actionTarget.id, actionReason.trim());
        setToastMessage(`Pengajuan ${actionTarget.id} ditolak dan saldo telah dikembalikan penuh.`);
      } else if (actionKind === "START") {
        await financeServiceApi.ops.startProcessingWithdrawal(actionTarget.id, actionReason.trim() || undefined);
        setToastMessage(`Pengajuan ${actionTarget.id} masuk tahap PROCESSING (transfer manual).`);
      } else if (actionKind === "COMPLETE") {
        if (transferRef.trim().length < 3) {
          setError("Referensi transfer bank wajib diisi minimal 3 karakter.");
          return;
        }
        const fd = new FormData();
        fd.append("bank_transfer_reference", transferRef.trim());
        if (actualBankFee.trim() !== "") {
          fd.append("actual_bank_fee_idr", String(Math.max(0, parseInt(actualBankFee, 10) || 0)));
        }
        if (actionReason.trim() !== "") {
          fd.append("notes", actionReason.trim());
        }
        if (proofFile) {
          fd.append("transfer_proof", proofFile);
        }
        await financeServiceApi.ops.completeWithdrawal(actionTarget.id, fd);
        setToastMessage(`Transfer manual ${actionTarget.id} berhasil dikonfirmasi!`);
      } else if (actionKind === "FAIL") {
        if (actionReason.trim().length < 3) {
          setError("Alasan kegagalan transfer wajib diisi minimal 3 karakter.");
          return;
        }
        await financeServiceApi.ops.failWithdrawal(actionTarget.id, actionReason.trim());
        setToastMessage(`Pengajuan ${actionTarget.id} ditandai gagal dan saldo telah dikembalikan penuh.`);
      }

      setActionTarget(null);
      setActionKind(null);
      await fetchWithdrawals();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Gagal memproses aksi pencairan.");
    } finally {
      setIsProcessingAction(false);
    }
  };

  const filteredWithdrawals = useMemo(() => {
    if (!searchQuery.trim()) return withdrawals;
    const q = searchQuery.toLowerCase();
    return withdrawals.filter(
      (w) =>
        w.id.toLowerCase().includes(q) ||
        (w.requested_by_user_id && w.requested_by_user_id.toLowerCase().includes(q)) ||
        (w.bank_destination?.bank_name && w.bank_destination.bank_name.toLowerCase().includes(q)) ||
        (w.bank_snapshot_masked?.bank_name && w.bank_snapshot_masked.bank_name.toLowerCase().includes(q)) ||
        (w.bank_snapshot_masked?.account_holder_name &&
          w.bank_snapshot_masked.account_holder_name.toLowerCase().includes(q))
    );
  }, [withdrawals, searchQuery]);

  const filteredBankDestinations = useMemo(() => {
    return bankDestinations.filter((b) => {
      if (bankStatusFilter !== "ALL") {
        const isVer = b.verification_status === "VERIFIED";
        if (bankStatusFilter === "VERIFIED" && !isVer) return false;
        if (bankStatusFilter === "PENDING" && isVer) return false;
      }
      if (bankOwnerFilter !== "ALL") {
        if (b.owner_type !== bankOwnerFilter) return false;
      }
      if (bankSearchQuery.trim()) {
        const q = bankSearchQuery.toLowerCase();
        const matchesBank = (b.bank_name || b.bank_code || "").toLowerCase().includes(q);
        const matchesHolder = (b.account_holder_name || b.account_holder_name_masked || "").toLowerCase().includes(q);
        const matchesNum = (b.account_number || b.account_last4 || "").toLowerCase().includes(q);
        const matchesOwner = (b.owner_external_id || b.owner_id || "").toLowerCase().includes(q);
        if (!matchesBank && !matchesHolder && !matchesNum && !matchesOwner) return false;
      }
      return true;
    });
  }, [bankDestinations, bankStatusFilter, bankOwnerFilter, bankSearchQuery]);

  const pendingBanksCount = useMemo(() => {
    return bankDestinations.filter((b) => b.verification_status !== "VERIFIED").length;
  }, [bankDestinations]);

  return (
    <div className="space-y-6 pb-16 font-body text-left">
      {/* Toast */}
      {toastMessage && (
        <Toast
          message={toastMessage}
          type="info"
          onClose={() => setToastMessage(null)}
        />
      )}

      {/* Header */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-6 sm:p-8 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
            S-Pay Payout & Settlement Queue
          </span>
          <h1 className="text-2xl sm:text-3xl font-black font-display text-slate-900 mt-1">
            Monitoring Pencairan Dana (Payout)
          </h1>
          <p className="text-xs text-slate-500 mt-1 max-w-xl">
            Audit permintaan penarikan saldo S-Pay Merchant dan Customer (min Rp 20.000), verifikasi rekening bank tujuan, dan status eksekusi transfer.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              if (mainTab === "PAYOUTS") fetchWithdrawals();
              else fetchBankDestinations();
            }}
            disabled={loading || loadingBanks}
            className="rounded-2xl border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-bold"
          >
            <ArrowsClockwise className={`w-4 h-4 mr-1.5 ${(loading || loadingBanks) ? "animate-spin text-[#0F4C81]" : "text-slate-500"}`} />
            Segarkan
          </Button>
        </div>
      </div>

      {/* 2 Main Operational Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200/80 pb-2">
        <button
          type="button"
          onClick={() => setMainTab("PAYOUTS")}
          className={`px-4 py-2.5 rounded-2xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${mainTab === "PAYOUTS"
            ? "bg-[#0F4C81] text-white shadow-xs font-extrabold"
            : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200/80"
            }`}
        >
          <FileText size={16} weight="bold" />
          <span>Antrean Pencairan Dana (Payouts)</span>
          <span className={`px-2 py-0.5 rounded-full text-[11px] font-black ${mainTab === "PAYOUTS" ? "bg-white/20 text-white" : "bg-slate-100 text-slate-700"}`}>
            {totalCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setMainTab("BANK_DESTINATIONS");
            fetchBankDestinations();
          }}
          className={`px-4 py-2.5 rounded-2xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${mainTab === "BANK_DESTINATIONS"
            ? "bg-[#0F4C81] text-white shadow-xs font-extrabold"
            : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200/80"
            }`}
        >
          <Bank size={16} weight="bold" />
          <span>Verifikasi Rekening Bank</span>
          {pendingBanksCount > 0 ? (
            <span className="px-2 py-0.5 rounded-full text-[11px] font-black bg-amber-500 text-white animate-pulse">
              {pendingBanksCount} Butuh Verifikasi
            </span>
          ) : (
            <span className={`px-2 py-0.5 rounded-full text-[11px] font-black ${mainTab === "BANK_DESTINATIONS" ? "bg-white/20 text-white" : "bg-slate-100 text-slate-700"}`}>
              {bankDestinations.length}
            </span>
          )}
        </button>
      </div>

      {/* =========================================================================
          TAB 1: PAYOUTS QUEUE
         ========================================================================= */}
      {mainTab === "PAYOUTS" && (
        <>
          {/* Filter and Search Bar */}
          <div className="p-4 rounded-xl bg-white border border-slate-200/80 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            <div className="flex-1 relative">
              <MagnifyingGlass className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-muted" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari ID Pencairan, User ID, Bank, atau Nama Penerima..."
                className="w-full pl-10 pr-4 py-2 text-base sm:text-sm rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20 font-mono"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="px-3 py-2 text-base sm:text-sm rounded-xl border border-slate-200 bg-white font-semibold text-slate-700 focus:outline-none"
              >
                <option value="ALL">Semua Status</option>
                <option value="PENDING">PENDING</option>
                <option value="PROCESSING">PROCESSING</option>
                <option value="SUCCEEDED">SUCCEEDED</option>
                <option value="FAILED">FAILED</option>
              </select>
            </div>
          </div>

          {/* Main Table */}
          <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden">
            {loading ? (
              <div className="p-16 flex flex-col items-center justify-center gap-3 text-neutral-muted">
                <ArrowsClockwise className="w-8 h-8 animate-spin text-[#0F4C81]" />
                <p className="text-xs font-medium text-slate-500">Memuat log permintaan pencairan...</p>
              </div>
            ) : filteredWithdrawals.length === 0 ? (
              <div className="p-16 text-center">
                <EmptyState
                  title="Tidak Ada Permintaan Pencairan"
                  description="Belum ada transaksi pencairan dana (payout) yang tercatat di database Finance Service."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                      <th className="py-3.5 px-5">ID & Pemohon</th>
                      <th className="py-3.5 px-4">Rekening Tujuan (Masked)</th>
                      <th className="py-3.5 px-4">Nominal Ditarik</th>
                      <th className="py-3.5 px-4">Biaya Bank</th>
                      <th className="py-3.5 px-4">Net Diterima</th>
                      <th className="py-3.5 px-4">Status & Waktu</th>
                      <th className="py-3.5 px-5 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filteredWithdrawals.map((withdrawal) => {
                      const bankName =
                        withdrawal.bank_destination?.bank_name ||
                        withdrawal.bank_snapshot_masked?.bank_name ||
                        "BANK TRANSFER";
                      const holderName =
                        withdrawal.bank_destination?.account_holder_name ||
                        withdrawal.bank_snapshot_masked?.account_holder_name ||
                        "-";
                      const accMasked =
                        withdrawal.bank_destination?.account_number_masked ||
                        withdrawal.bank_snapshot_masked?.account_number_masked ||
                        "****";

                      return (
                        <tr key={withdrawal.id} className="hover:bg-slate-50/60 transition-colors">
                          <td className="py-4 px-5">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono font-bold text-slate-900">{withdrawal.id}</span>
                              {(() => {
                                const roleType = (withdrawal as any).owner_role_type || withdrawal.spay_account?.owner_type;
                                const roleLabel =
                                  (withdrawal as any).owner_role_label ||
                                  (roleType === "PROVIDER"
                                    ? "Provider Jasa"
                                    : roleType === "MERCHANT"
                                      ? "Merchant"
                                      : roleType === "MERCHANT_ORGANIZATION"
                                        ? "Mitra Organisasi"
                                        : "Customer");
                                const badgeClass =
                                  roleType === "PROVIDER"
                                    ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                                    : roleType === "MERCHANT" || roleType === "MERCHANT_ORGANIZATION"
                                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                      : "bg-slate-50 text-slate-600 border border-slate-200";
                                return (
                                  <span className={`px-1.5 py-0.5 rounded text-[11px] font-bold ${badgeClass}`}>
                                    {roleLabel}
                                  </span>
                                );
                              })()}
                              {((withdrawal as any).is_mock || withdrawal.provider === "MOCK") && (
                                <span className="px-1.5 py-0.5 rounded text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                  Historis Simulasi
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] text-neutral-muted font-mono block">
                              {(withdrawal as any).owner_display_name
                                ? `${(withdrawal as any).owner_display_name} • `
                                : ""}
                              User: {withdrawal.requested_by_user_id}
                            </span>
                          </td>

                          <td className="py-4 px-4">
                            <div className="font-bold text-slate-800">{bankName}</div>
                            <div className="text-[11px] text-slate-600 mt-0.5">
                              {holderName} • <span className="font-mono text-[11px] text-slate-500">{accMasked}</span>
                            </div>
                          </td>

                          <td className="py-4 px-4 font-bold text-slate-900">
                            Rp {withdrawal.requested_amount_idr.toLocaleString("id-ID")}
                          </td>

                          <td className="py-4 px-4 text-slate-500 font-medium">
                            Rp {(withdrawal.transfer_fee_idr ?? 0).toLocaleString("id-ID")}
                          </td>

                          <td className="py-4 px-4">
                            <span className="font-black text-emerald-800">
                              Rp {withdrawal.net_to_bank_idr.toLocaleString("id-ID")}
                            </span>
                          </td>

                          <td className="py-4 px-4">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-black inline-block mb-1 ${withdrawal.status === "SUCCEEDED"
                                ? "bg-emerald-100 text-emerald-800"
                                : withdrawal.status === "PENDING"
                                  ? "bg-amber-100 text-amber-800"
                                  : withdrawal.status === "APPROVED"
                                    ? "bg-indigo-100 text-indigo-800"
                                    : withdrawal.status === "PROCESSING"
                                      ? "bg-sky-100 text-sky-800"
                                      : "bg-rose-100 text-rose-800"
                                }`}
                            >
                              {withdrawal.status}
                            </span>
                            <div className="text-[11px] text-neutral-muted">
                              {new Date(withdrawal.initiated_at).toLocaleString("id-ID")}
                            </div>
                          </td>

                          <td className="py-4 px-5 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1.5 flex-wrap">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => void handleOpenDetail(withdrawal)}
                                className="text-xs text-slate-700 hover:bg-slate-100 rounded-xl"
                              >
                                <Eye className="w-3.5 h-3.5 mr-1" />
                                Rincian
                              </Button>

                              {withdrawal.status === "PENDING" && (
                                <>
                                  <Button
                                    variant="primary"
                                    size="sm"
                                    onClick={() => openActionModal(withdrawal, "APPROVE")}
                                    className="text-xs bg-[#0F4C81] hover:bg-[#0c3c66] text-white rounded-xl"
                                  >
                                    Setujui
                                  </Button>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => openActionModal(withdrawal, "REJECT")}
                                    className="text-xs border-rose-300 text-rose-700 hover:bg-rose-50 rounded-xl"
                                  >
                                    Tolak
                                  </Button>
                                </>
                              )}

                              {withdrawal.status === "APPROVED" && (
                                <>
                                  <Button
                                    variant="primary"
                                    size="sm"
                                    onClick={() => openActionModal(withdrawal, "START")}
                                    className="text-xs bg-sky-700 hover:bg-sky-800 text-white rounded-xl"
                                  >
                                    Mulai Transfer
                                  </Button>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => openActionModal(withdrawal, "REJECT")}
                                    className="text-xs border-rose-300 text-rose-700 hover:bg-rose-50 rounded-xl"
                                  >
                                    Tolak
                                  </Button>
                                </>
                              )}

                              {withdrawal.status === "PROCESSING" && (
                                <>
                                  <Button
                                    variant="primary"
                                    size="sm"
                                    onClick={() => openActionModal(withdrawal, "COMPLETE")}
                                    className="text-xs bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl"
                                  >
                                    Konfirmasi Sukses
                                  </Button>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => openActionModal(withdrawal, "FAIL")}
                                    className="text-xs border-rose-300 text-rose-700 hover:bg-rose-50 rounded-xl"
                                  >
                                    Tandai Gagal
                                  </Button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination */}
            {lastPage > 1 && (
              <div className="p-4 border-t border-slate-200 bg-slate-50/50 flex items-center justify-between text-xs text-slate-600">
                <span>
                  Halaman <strong>{currentPage}</strong> dari <strong>{lastPage}</strong>
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={currentPage <= 1 || loading}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="text-xs rounded-xl"
                  >
                    Sebelumnya
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={currentPage >= lastPage || loading}
                    onClick={() => setCurrentPage((p) => Math.min(lastPage, p + 1))}
                    className="text-xs rounded-xl"
                  >
                    Berikutnya
                  </Button>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* =========================================================================
          TAB 2: VERIFIKASI REKENING BANK (FINANCE OPS AUDIT & APPROVAL)
         ========================================================================= */}
      {mainTab === "BANK_DESTINATIONS" && (
        <div className="space-y-4">
          {/* Operations Notice Banner */}
          <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200/80 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-[#0F4C81] shrink-0 mt-0.5" weight="fill" />
            <div className="text-xs text-sky-950">
              <strong className="font-bold text-[#0F4C81]">Audit & Otorisasi Rekening Bank Tujuan:</strong>
              <p className="text-sky-800 mt-0.5 leading-relaxed">
                Di bawah standar keamanan finansial perbankan, setiap rekening bank yang didaftarkan oleh Pelanggan maupun Toko Mitra memerlukan verifikasi operasional Finance sebelum dapat menerima pencairan dana saldo (payout). Verifikasi rekening dapat dilakukan langsung melalui antrean di bawah ini.
              </p>
            </div>
          </div>

          {/* Filter and Search Bar for Banks */}
          <div className="p-4 rounded-xl bg-white border border-slate-200/80 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            <div className="flex-1 relative">
              <MagnifyingGlass className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-muted" />
              <input
                type="text"
                value={bankSearchQuery}
                onChange={(e) => setBankSearchQuery(e.target.value)}
                placeholder="Cari Bank, Nama Pemilik, No. Rekening, atau ID Pemilik..."
                className="w-full pl-10 pr-4 py-2 text-base sm:text-sm rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20 font-mono"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={bankStatusFilter}
                onChange={(e) => setBankStatusFilter(e.target.value)}
                className="px-3 py-2 text-base sm:text-sm rounded-xl border border-slate-200 bg-white font-semibold text-slate-700 focus:outline-none"
              >
                <option value="ALL">Semua Status Verifikasi</option>
                <option value="PENDING">Menunggu Verifikasi (Pending)</option>
                <option value="VERIFIED">Sudah Terverifikasi (Verified)</option>
              </select>

              <select
                value={bankOwnerFilter}
                onChange={(e) => setBankOwnerFilter(e.target.value)}
                className="px-3 py-2 text-base sm:text-sm rounded-xl border border-slate-200 bg-white font-semibold text-slate-700 focus:outline-none"
              >
                <option value="ALL">Semua Tipe Pemilik</option>
                <option value="CUSTOMER">Pelanggan (Customer)</option>
                <option value="MERCHANT_ORGANIZATION">Mitra (Merchant / Provider Jasa)</option>
              </select>
            </div>
          </div>

          {/* Bank Table */}
          <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden">
            {loadingBanks ? (
              <div className="p-12 text-center text-neutral-muted text-xs flex flex-col items-center justify-center gap-2">
                <ArrowsClockwise className="w-6 h-6 animate-spin text-[#0F4C81]" />
                <span>Memuat data rekening bank terdaftar...</span>
              </div>
            ) : filteredBankDestinations.length === 0 ? (
              <div className="p-12 text-center text-neutral-muted text-xs">
                <Bank className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                <p className="font-semibold text-slate-600">Tidak ada rekening bank ditemukan</p>
                <p className="text-[11px] text-neutral-muted mt-1">Coba ubah kriteria pencarian atau status filter Anda.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/75 text-slate-500 font-bold tracking-wider uppercase text-[11px]">
                      <th className="py-3.5 px-5">Institusi Bank</th>
                      <th className="py-3.5 px-5">Nomor Rekening</th>
                      <th className="py-3.5 px-5">Nama Pemilik</th>
                      <th className="py-3.5 px-5">Tipe Pemilik</th>
                      <th className="py-3.5 px-5">Status Verifikasi</th>
                      <th className="py-3.5 px-5">Tgl Terdaftar</th>
                      <th className="py-3.5 px-5 text-right">Aksi Otorisasi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredBankDestinations.map((bankItem) => {
                      const isVerified = bankItem.verification_status === "VERIFIED";
                      const isVerifyingThis = isVerifyingBankId === bankItem.id;
                      const ownerRoleType =
                        bankItem.owner_role_type ||
                        (bankItem.owner_type === "CUSTOMER" ? "CUSTOMER" : bankItem.owner_type === "MERCHANT_ORGANIZATION" ? "PARTNER_ORG" : "");
                      const ownerTypeLabel =
                        bankItem.owner_role_label ||
                        (bankItem.owner_type === "CUSTOMER"
                          ? "Pelanggan"
                          : bankItem.owner_type === "MERCHANT_ORGANIZATION"
                            ? "Mitra Organisasi"
                            : bankItem.owner_type || "User");
                      const ownerBadgeClass =
                        ownerRoleType === "CUSTOMER"
                          ? "bg-sky-light text-primary"
                          : ownerRoleType === "PROVIDER"
                            ? "bg-indigo-100 text-indigo-800"
                            : ownerRoleType === "MERCHANT"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-blue-100 text-blue-800";

                      return (
                        <tr key={bankItem.id} className="hover:bg-slate-50/60 transition">
                          <td className="py-4 px-5">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center font-bold text-slate-700 text-[11px]">
                                {bankItem.bank_code || "BANK"}
                              </div>
                              <div>
                                <strong className="font-bold text-slate-900 block">
                                  {bankItem.bank_name || bankItem.bank_code}
                                </strong>
                                <span className="font-mono text-[11px] text-neutral-muted">ID: {bankItem.id}</span>
                              </div>
                            </div>
                          </td>

                          <td className="py-4 px-5 font-mono font-bold text-slate-800">
                            {bankItem.account_number || `•••• •••• ${bankItem.account_last4 || "----"}`}
                          </td>

                          <td className="py-4 px-5">
                            <span className="font-bold text-slate-800 block">
                              {bankItem.account_holder_name || bankItem.account_holder_name_masked || "-"}
                            </span>
                          </td>

                          <td className="py-4 px-5">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1 ${ownerBadgeClass}`}
                            >
                              {ownerRoleType === "CUSTOMER" ? (
                                <BuildingOffice className="w-3 h-3" />
                              ) : ownerRoleType === "PROVIDER" ? (
                                <BuildingOffice className="w-3 h-3" />
                              ) : (
                                <Storefront className="w-3 h-3" />
                              )}
                              {ownerTypeLabel}
                            </span>
                            {bankItem.owner_display_name && (
                              <div className="text-[11px] font-semibold text-slate-700 mt-0.5 truncate max-w-[180px]" title={bankItem.owner_display_name}>
                                {bankItem.owner_display_name}
                              </div>
                            )}
                            <div className="font-mono text-[11px] text-neutral-muted mt-0.5 truncate max-w-[140px]" title={bankItem.owner_external_id || bankItem.owner_id}>
                              {bankItem.owner_external_id || bankItem.owner_id}
                            </div>
                          </td>

                          <td className="py-4 px-5">
                            {isVerified ? (
                              <span className="px-2.5 py-1 rounded-full text-[11px] font-black inline-flex items-center gap-1 bg-emerald-100 text-emerald-800">
                                <CheckCircle className="w-3 h-3" weight="fill" />
                                Terverifikasi
                              </span>
                            ) : (
                              <span className="px-2.5 py-1 rounded-full text-[11px] font-black inline-flex items-center gap-1 bg-amber-100 text-amber-800">
                                <Clock className="w-3 h-3" weight="bold" />
                                Menunggu Verifikasi
                              </span>
                            )}
                          </td>

                          <td className="py-4 px-5 text-slate-500 text-[11px] whitespace-nowrap">
                            {bankItem.created_at ? new Date(bankItem.created_at).toLocaleDateString("id-ID", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            }) : "-"}
                          </td>

                          <td className="py-4 px-5 text-right whitespace-nowrap">
                            {isVerified ? (
                              <span className="text-[11px] font-semibold text-emerald-600 inline-flex items-center gap-1">
                                <Check className="w-3.5 h-3.5" weight="bold" />
                                Siap Payout
                              </span>
                            ) : (
                              <div className="flex items-center justify-end gap-1.5">
                                <Button
                                  variant="primary"
                                  size="sm"
                                  disabled={isVerifyingThis}
                                  onClick={() => handleVerifyBankByOps(bankItem.id)}
                                  className="text-xs bg-[#0F4C81] hover:bg-[#0c3c66] text-white rounded-xl shadow-xs font-bold"
                                >
                                  {isVerifyingThis ? (
                                    <>
                                      <ArrowsClockwise className="w-3.5 h-3.5 animate-spin mr-1" />
                                      Memverifikasi...
                                    </>
                                  ) : (
                                    <>
                                      <ShieldCheck className="w-3.5 h-3.5 mr-1" weight="fill" />
                                      Verifikasi
                                    </>
                                  )}
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  disabled={isVerifyingThis}
                                  onClick={() => {
                                    setRejectBankTarget(bankItem);
                                    setRejectBankReason("");
                                  }}
                                  className="text-xs border-rose-300 text-rose-700 hover:bg-rose-50 rounded-xl font-bold"
                                >
                                  Tolak
                                </Button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: Rincian Pencairan (Termasuk rekening terdekripsi khusus Admin Ops untuk transfer manual) */}
      <Modal
        isOpen={!!selectedWithdrawal}
        onClose={() => {
          setSelectedWithdrawal(null);
          setSelectedDetail(null);
        }}
        title="Rincian Pengajuan Pencairan (Manual Admin)"
        size="md"
      >
        {selectedWithdrawal && (
          <div className="space-y-4 text-left font-body text-xs">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
              <div className="flex justify-between">
                <span className="text-neutral-muted">Withdrawal ID:</span>
                <strong className="font-mono text-slate-900">{selectedWithdrawal.id}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-muted">Pemohon:</span>
                <strong className="font-mono text-slate-900">{selectedWithdrawal.requested_by_user_id}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-muted">Nominal Bruto:</span>
                <strong className="text-sm font-black text-slate-900">
                  Rp {selectedWithdrawal.requested_amount_idr.toLocaleString("id-ID")}
                </strong>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Biaya Administrasi (Dipotong):</span>
                <span>- Rp {(selectedWithdrawal.transfer_fee_idr ?? 0).toLocaleString("id-ID")}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-emerald-900">
                <span className="font-bold">Total Transfer Bersih:</span>
                <strong className="text-sm font-black text-emerald-800">
                  Rp {selectedWithdrawal.net_to_bank_idr.toLocaleString("id-ID")}
                </strong>
              </div>
            </div>

            {isLoadingDetail ? (
              <p className="text-slate-500">Memuat data rekening transfer...</p>
            ) : selectedDetail?.bank_account_number_for_transfer ? (
              <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-200 space-y-1">
                <div className="font-bold text-[#0F4C81]">Data Rekening Transfer Manual (Tercatat di Audit Log)</div>
                <div>No. Rekening: <strong className="font-mono">{String(selectedDetail.bank_account_number_for_transfer)}</strong></div>
                <div>Nama Pemilik: <strong>{String(selectedDetail.bank_holder_name_for_transfer || "-")}</strong></div>
              </div>
            ) : null}

            <div className="p-3.5 rounded-2xl bg-slate-50/50 border border-slate-200/60 space-y-1.5 text-[11px] text-slate-600">
              <div className="flex justify-between">
                <span>Status:</span>
                <span className="font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-800 text-[11px]">
                  {selectedWithdrawal.status}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Waktu Pengajuan:</span>
                <span className="font-mono">{new Date(selectedWithdrawal.initiated_at).toLocaleString("id-ID")}</span>
              </div>
              {Boolean(selectedDetail?.bank_transfer_reference) && (
                <div className="flex justify-between">
                  <span>Referensi Transfer Bank:</span>
                  <span className="font-mono font-bold text-slate-900">{String(selectedDetail?.bank_transfer_reference)}</span>
                </div>
              )}
              {Boolean(selectedDetail?.rejection_reason) && (
                <div className="text-rose-700 font-semibold">
                  Alasan Penolakan: {String(selectedDetail?.rejection_reason)}
                </div>
              )}
              {Boolean(selectedDetail?.failure_reason) && (
                <div className="text-rose-700 font-semibold">
                  Alasan Gagal: {String(selectedDetail?.failure_reason)}
                </div>
              )}
              {selectedWithdrawal.completed_at && (
                <div className="flex justify-between text-emerald-800 font-bold">
                  <span>Waktu Selesai:</span>
                  <span className="font-mono">{new Date(selectedWithdrawal.completed_at).toLocaleString("id-ID")}</span>
                </div>
              )}
            </div>

            <div className="flex justify-end pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSelectedWithdrawal(null);
                  setSelectedDetail(null);
                }}
                className="rounded-xl text-xs font-bold"
              >
                Tutup
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* MODAL: Aksi Transfer Manual Admin */}
      <Modal
        isOpen={!!actionTarget && !!actionKind}
        onClose={() => !isProcessingAction && (setActionTarget(null), setActionKind(null))}
        title={
          actionKind === "APPROVE"
            ? "Setujui Pengajuan Penarikan"
            : actionKind === "REJECT"
            ? "Tolak Pengajuan & Kembalikan Saldo"
            : actionKind === "START"
            ? "Mulai Proses Transfer Manual"
            : actionKind === "COMPLETE"
            ? "Konfirmasi Transfer Bank Berhasil"
            : "Tandai Transfer Bank Gagal"
        }
        size="md"
      >
        {actionTarget && actionKind && (
          <div className="space-y-4 text-left font-body text-xs">
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-neutral-muted">ID:</span>
                <span className="font-mono font-bold text-slate-900">{actionTarget.id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-muted">Nominal Bruto:</span>
                <span className="font-bold">Rp {actionTarget.requested_amount_idr.toLocaleString("id-ID")}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-muted">Biaya Admin:</span>
                <span>Rp {(actionTarget.transfer_fee_idr ?? 0).toLocaleString("id-ID")}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-1.5">
                <span className="font-bold">Net Ditransfer:</span>
                <span className="font-black text-emerald-800">Rp {actionTarget.net_to_bank_idr.toLocaleString("id-ID")}</span>
              </div>
            </div>

            {actionKind === "COMPLETE" && (
              <>
                <div>
                  <label className="block font-bold text-slate-800 mb-1">Referensi Transfer Bank (Wajib &amp; Unik)</label>
                  <input
                    type="text"
                    value={transferRef}
                    onChange={(e) => setTransferRef(e.target.value)}
                    placeholder="Contoh: TRF-BCA-20270101-0001"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-800 mb-1">Biaya Transfer Bank Aktual (Opsional, Rp)</label>
                  <input
                    type="number"
                    min={0}
                    value={actualBankFee}
                    onChange={(e) => setActualBankFee(e.target.value)}
                    placeholder="Contoh: 2500"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-800 mb-1">Unggah Bukti Transfer (JPG/PNG/PDF, Maks 5MB)</label>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                    className="w-full text-xs"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block font-bold text-slate-800 mb-1">
                {actionKind === "REJECT" || actionKind === "FAIL" ? "Alasan (Wajib)" : "Catatan Admin (Opsional)"}
              </label>
              <textarea
                rows={3}
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                placeholder={
                  actionKind === "REJECT"
                    ? "Tuliskan alasan penolakan pengajuan..."
                    : actionKind === "FAIL"
                    ? "Tuliskan hasil verifikasi kegagalan transfer dari bank..."
                    : "Catatan tambahan untuk audit log..."
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>

            {actionKind === "APPROVE" && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px]">
                Menyetujui pengajuan <strong>tidak</strong> menandai transfer berhasil. Saldo tetap terkunci hingga transfer manual dikonfirmasi.
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <Button
                variant="outline"
                size="sm"
                disabled={isProcessingAction}
                onClick={() => {
                  setActionTarget(null);
                  setActionKind(null);
                }}
                className="rounded-xl text-xs"
              >
                Batal
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={isProcessingAction}
                onClick={() => void handleSubmitManualAction()}
                className={`rounded-xl text-xs text-white font-bold ${
                  actionKind === "REJECT" || actionKind === "FAIL"
                    ? "bg-rose-600 hover:bg-rose-700"
                    : actionKind === "COMPLETE"
                    ? "bg-emerald-600 hover:bg-emerald-700"
                    : "bg-[#0F4C81] hover:bg-[#0c3c66]"
                }`}
              >
                {isProcessingAction ? "Memproses..." : "Simpan & Konfirmasi"}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* MODAL: Tolak Verifikasi Rekening */}
      <Modal
        isOpen={!!rejectBankTarget}
        onClose={() => !isVerifyingBankId && setRejectBankTarget(null)}
        title="Tolak Verifikasi Rekening Bank"
        size="sm"
      >
        <div className="space-y-3 text-xs">
          <p className="text-slate-600">
            Rekening <strong>{rejectBankTarget?.bank_code}</strong> akan ditandai <strong>REJECTED</strong> dan tidak bisa digunakan untuk penarikan.
          </p>
          <textarea
            rows={3}
            value={rejectBankReason}
            onChange={(e) => setRejectBankReason(e.target.value)}
            placeholder="Alasan penolakan rekening (mis. nama tidak sesuai)..."
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setRejectBankTarget(null)}>
              Batal
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => void handleRejectBankByOps()}
              className="bg-rose-600 hover:bg-rose-700 text-white"
            >
              Tolak Rekening
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
