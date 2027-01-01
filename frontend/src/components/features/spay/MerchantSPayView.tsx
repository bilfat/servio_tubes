"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Bank,
  ArrowLeft,
  ArrowsClockwise,
  ShieldCheck,
  CheckCircle,
  Plus,
  Info,
  WarningCircle,
  Clock,
  ArrowDownLeft,
  ArrowUpRight,
  Eye,
  EyeSlash,
  Lock,
  Receipt,
  X,
  CircleNotch,
  Storefront,
  Hourglass,
  CalendarCheck,
  CreditCard,
} from "@phosphor-icons/react";
import { formatRupiah, formatDateTimeIndo } from "@/features/order-barang/helpers";
import { useActiveRole } from "@/context/RoleContext";
import { DataTable, DataTableColumn } from "@/components/ui/DataTable";
import { Toast } from "@/components/feedback/Toast";
import { StatusBadge } from "@/components/data-display/StatusBadge";
import {
  formatBankVerificationMeta,
  formatHeldFundStatusMeta,
  formatMovementTypeLabel,
  formatWithdrawalStatusMeta,
} from "@/components/business/BusinessDomainLabels";
import {
  financeServiceApi,
  MerchantSPayAccount,
  HeldFundEntity,
  SPayMovementEntity,
  BankDestinationEntity,
  WithdrawalPolicyResponse,
  WithdrawalQuoteResponse,
  WithdrawalRequestEntity,
} from "@/lib/financeServiceApi";
import { WithdrawalPolicyNotice } from "./WithdrawalPolicyNotice";
import { WithdrawalOtpStep } from "./WithdrawalOtpStep";

export function MerchantSPayView() {
  const { user, isAuthenticated, isLoadingAuth } = useActiveRole();
  const merchantOrgId = user?.activeOrganization?.id || user?.organizationId || "";
  const merchantName =
    user?.activeOrganization?.name ||
    user?.organizationName ||
    user?.name ||
    "Toko Mitra SERVIO";

  const [account, setAccount] = useState<MerchantSPayAccount | null>(null);
  const [withdrawalPolicy, setWithdrawalPolicy] = useState<WithdrawalPolicyResponse | null>(null);
  const [heldFunds, setHeldFunds] = useState<HeldFundEntity[]>([]);
  const [movements, setMovements] = useState<SPayMovementEntity[]>([]);
  const [bankDestinations, setBankDestinations] = useState<BankDestinationEntity[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequestEntity[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isBalanceVisible, setIsBalanceVisible] = useState(true);
  const searchParams = useSearchParams();
  const rawTab = (searchParams.get("tab") || "").toUpperCase();
  const validTabs = ["HELD_FUNDS", "MOVEMENTS", "BANKS", "WITHDRAWALS"] as const;
  const resolveSpayTab = (t: string): "HELD_FUNDS" | "MOVEMENTS" | "BANKS" | "WITHDRAWALS" => {
    if (t === "WALLET" || t === "RINGKASAN" || t === "SUMMARY") return "HELD_FUNDS";
    if ((validTabs as readonly string[]).includes(t)) {
      return t as "HELD_FUNDS" | "MOVEMENTS" | "BANKS" | "WITHDRAWALS";
    }
    return "HELD_FUNDS";
  };
  const [activeTab, setActiveTab] = useState<"HELD_FUNDS" | "MOVEMENTS" | "BANKS" | "WITHDRAWALS">(
    resolveSpayTab(rawTab)
  );

  useEffect(() => {
    if (rawTab) {
      setActiveTab(resolveSpayTab(rawTab));
    }
  }, [rawTab]);

  // Add Bank Modal state
  const [isAddBankModalOpen, setIsAddBankModalOpen] = useState(false);
  const [bankName, setBankName] = useState("BCA");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountHolderName, setAccountHolderName] = useState(merchantName);
  const [isSubmittingBank, setIsSubmittingBank] = useState(false);

  // Withdraw Modal state
  const [isWithdrawModalOpen, setIsWithdrawModalOpen] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState<string>("20000");
  const [selectedBankId, setSelectedBankId] = useState<string>("");
  const [quote, setQuote] = useState<WithdrawalQuoteResponse | null>(null);
  const [isLoadingQuote, setIsLoadingQuote] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [isSubmittingWithdrawal, setIsSubmittingWithdrawal] = useState(false);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastType, setToastType] = useState<"success" | "warning">("success");

  // Load authoritative data from Finance Service
  const loadData = useCallback(async (isManual = false) => {
    if (isLoadingAuth || !isAuthenticated || !merchantOrgId) {
      setIsLoading(isLoadingAuth);
      return;
    }
    if (isManual) setIsRefreshing(true);
    try {
      const [accRes, heldRes, movRes, bankRes, withRes, policyRes] = await Promise.allSettled([
        financeServiceApi.merchant.getSpay(merchantOrgId),
        financeServiceApi.merchant.getHeldFunds(merchantOrgId),
        financeServiceApi.merchant.getSpayMovements(merchantOrgId),
        financeServiceApi.banking.getBankDestinations("MERCHANT_ORGANIZATION", merchantOrgId),
        financeServiceApi.banking.getWithdrawals({ per_page: 20 }),
        financeServiceApi.banking.getWithdrawalPolicy(),
      ]);

      if (policyRes.status === "fulfilled" && policyRes.value.data) {
        setWithdrawalPolicy(policyRes.value.data);
      }

      if (accRes.status === "fulfilled" && accRes.value.data) {
        setAccount(accRes.value.data as MerchantSPayAccount);
      }
      if (heldRes.status === "fulfilled" && heldRes.value.data) {
        const d = heldRes.value.data as any;
        setHeldFunds(Array.isArray(d?.data) ? d.data : Array.isArray(d) ? d : []);
      }
      if (movRes.status === "fulfilled" && movRes.value.data) {
        const d = movRes.value.data as any;
        setMovements(Array.isArray(d?.data) ? d.data : Array.isArray(d) ? d : []);
      }
      if (bankRes.status === "fulfilled" && bankRes.value.data) {
        const banks = Array.isArray(bankRes.value.data) ? bankRes.value.data : [];
        setBankDestinations(banks);
        if (banks.length > 0 && !selectedBankId) {
          setSelectedBankId(banks[0].id);
        }
      }
      if (withRes.status === "fulfilled" && withRes.value.data) {
        const d = withRes.value.data as any;
        setWithdrawals(Array.isArray(d?.data) ? d.data : Array.isArray(d) ? d : []);
      }
    } catch (e) {
      console.warn("Could not load Merchant Finance S-Pay data:", e);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [isLoadingAuth, isAuthenticated, merchantOrgId, selectedBankId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Request Quote when withdraw modal is open and amount changes
  useEffect(() => {
    if (!isWithdrawModalOpen || !selectedBankId) return;
    const minAmount = withdrawalPolicy?.min_withdrawal_idr ?? 20000;
    const maxAmount = withdrawalPolicy?.max_withdrawal_idr ?? 20000000;
    const num = parseInt(withdrawAmount, 10);
    if (isNaN(num) || num < minAmount) {
      setQuote(null);
      setQuoteError(`Saldo Anda belum memenuhi minimum penarikan Rp${minAmount.toLocaleString("id-ID")}.`);
      return;
    }
    if (num > maxAmount) {
      setQuote(null);
      setQuoteError(`Maksimum penarikan adalah Rp${maxAmount.toLocaleString("id-ID")} per pengajuan.`);
      return;
    }

    const available = account?.available_idr || 0;
    if (num > available) {
      setQuote(null);
      setQuoteError("Nominal melebihi saldo tersedia yang dapat dicairkan");
      return;
    }

    let active = true;
    setIsLoadingQuote(true);
    setQuoteError(null);

    financeServiceApi.banking
      .quoteWithdrawal({
        amount_idr: num,
        bank_destination_id: selectedBankId,
        owner_type: "MERCHANT_ORGANIZATION",
        owner_id: merchantOrgId,
      })
      .then((res) => {
        if (!active) return;
        if (res.data) {
          setQuote(res.data);
          setQuoteError(null);
        } else {
          setQuote(null);
          setQuoteError(res.message || "Gagal mendapatkan rincian biaya penarikan");
        }
      })
      .catch((err) => {
        if (!active) return;
        setQuote(null);
        setQuoteError(err instanceof Error ? err.message : "Gagal menghubungi server finance");
      })
      .finally(() => {
        if (active) setIsLoadingQuote(false);
      });

    return () => {
      active = false;
    };
  }, [isWithdrawModalOpen, withdrawAmount, selectedBankId, account?.available_idr, merchantOrgId]);

  // Handle Add Bank Destination
  const handleAddBank = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountNumber || !accountHolderName) return;

    try {
      setIsSubmittingBank(true);
      const res = await financeServiceApi.banking.addBankDestination({
        bank_name: bankName,
        account_number: accountNumber,
        account_holder_name: accountHolderName,
        owner_type: "MERCHANT_ORGANIZATION",
        owner_id: merchantOrgId,
      });

      if (res.data) {
        setToastMessage("Rekening bank organisasi berhasil ditambahkan. Menunggu verifikasi tim Finance.");
        setToastType("success");
        setIsAddBankModalOpen(false);
        setAccountNumber("");
        loadData();
      } else {
        setToastMessage(res.message || "Gagal menambahkan rekening bank");
        setToastType("warning");
      }
    } catch (err: unknown) {
      setToastMessage(err instanceof Error ? err.message : "Terjadi kesalahan sistem");
      setToastType("warning");
    } finally {
      setIsSubmittingBank(false);
    }
  };

  // Handle Submit Withdrawal to Bank (requires verified OTP step_up_reference)
  const handleSubmitWithdrawal = async (stepUpReference: string) => {
    if (!quote || !selectedBankId || isSubmittingWithdrawal) return;

    try {
      setIsSubmittingWithdrawal(true);
      const res = await financeServiceApi.banking.requestWithdrawal({
        quote_id: quote.quote_id,
        bank_destination_id: selectedBankId,
        step_up_reference: stepUpReference,
        bank_details_confirmed: true,
      });

      if (res && res.data) {
        setToastMessage("Pengajuan pencairan diterima dan saldo dikunci. Tim admin akan memproses transfer manual.");
        setToastType("success");
        setIsWithdrawModalOpen(false);
        setWithdrawAmount("20000");
        setQuote(null);
        await loadData(true);
      } else {
        setToastMessage(res?.message || "Gagal mengajukan penarikan dana");
        setToastType("warning");
      }
    } catch (err: unknown) {
      setToastMessage(err instanceof Error ? err.message : "Terjadi kesalahan saat memproses penarikan");
      setToastType("warning");
    } finally {
      setIsSubmittingWithdrawal(false);
    }
  };

  const availableBalance = account?.available_idr || 0;
  const heldBalance = account?.pending_held_idr || 0;
  const lockedBalance = account?.withdrawal_locked_idr || 0;
  const activeHeldCount = heldFunds.filter((hf) => hf.status === "HELD").length;
  const canWithdraw = availableBalance >= 20000;

  return (
    <div className="w-full space-y-5 pb-20 font-body">
      {/* 1. Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h1 className="type-h1 text-neutral-dark">Keuangan</h1>
          <p className="text-sm text-neutral-slate mt-0.5">
            Kelola dana hasil penjualan, dana tertahan, dompet S-Pay, rekening bank, dan pencairan untuk {merchantName}.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => loadData(true)}
            disabled={isRefreshing || isLoading}
            className="min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-neutral-dark text-xs font-semibold transition inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <ArrowsClockwise size={14} className={isRefreshing ? "animate-spin" : ""} />
            <span>Segarkan</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (!canWithdraw) {
                setToastType("warning");
                setToastMessage(`Saldo siap dicairkan (${formatRupiah(availableBalance)}) belum mencapai batas minimum pencairan Rp 20.000.`);
                return;
              }
              setIsWithdrawModalOpen(true);
            }}
            className={`min-h-[40px] px-4 py-2 rounded-lg text-white text-xs font-semibold transition inline-flex items-center gap-1.5 cursor-pointer ${
              canWithdraw
                ? "bg-primary hover:bg-primary-dark"
                : "bg-slate-400 hover:bg-slate-500"
            }`}
            title={canWithdraw ? "Cairkan saldo ke rekening bank terdaftar" : "Minimal saldo siap dicairkan Rp 20.000"}
          >
            <Bank size={15} weight="bold" />
            <span>Cairkan Dana</span>
          </button>
        </div>
      </div>

      {/* 2. Info Penahanan */}
      <div className="p-3.5 rounded-xl bg-sky-light/50 border border-sky-200 text-neutral-dark text-xs flex items-start gap-2.5">
        <ShieldCheck size={18} weight="fill" className="text-primary shrink-0 mt-0.5" />
        <p className="leading-relaxed text-neutral-slate">
          Dana hasil penjualan ditahan sementara selama <strong>120 jam sejak pesanan selesai</strong> sebelum otomatis masuk ke <strong>Saldo Dompet S-Pay</strong> dan dapat dicairkan ke rekening bank terdaftar (minimal Rp 20.000).
        </p>
      </div>

      {/* 3. Flat V2 Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-primary/30 p-5 flex flex-col justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-primary flex items-center gap-1.5">
                <CheckCircle size={15} weight="fill" />
                <span>Dana Siap Dicairkan (S-Pay)</span>
              </span>
              <button
                type="button"
                onClick={() => setIsBalanceVisible(!isBalanceVisible)}
                aria-label={isBalanceVisible ? "Sembunyikan nominal saldo" : "Tampilkan nominal saldo"}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-neutral-slate transition cursor-pointer"
              >
                {isBalanceVisible ? <EyeSlash size={15} /> : <Eye size={15} />}
              </button>
            </div>
            <div className="type-kpi text-primary tabular-nums">
              {isLoading ? "Memuat..." : isBalanceVisible ? formatRupiah(availableBalance) : "••••••••"}
            </div>
          </div>
          <div className="pt-2.5 border-t border-slate-100 text-xs text-neutral-slate flex items-center justify-between">
            <span>Saldo dompet tersedia</span>
            <span className="font-semibold text-neutral-dark">Min. Rp 20.000</span>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-amber-800 flex items-center gap-1.5">
                <Hourglass size={15} weight="bold" />
                <span>Dana Tertahan</span>
              </span>
              <StatusBadge status="warning" label="Belum dapat dicairkan" size="sm" />
            </div>
            <div className="type-kpi text-neutral-dark tabular-nums">
              {isLoading ? "Memuat..." : isBalanceVisible ? formatRupiah(heldBalance) : "••••••••"}
            </div>
          </div>
          <div className="pt-2.5 border-t border-slate-100 text-xs text-neutral-slate flex items-center justify-between">
            <span>Masih dalam masa tahan</span>
            <span className="text-amber-800 font-semibold tabular-nums">{activeHeldCount} pesanan</span>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-neutral-slate flex items-center gap-1.5">
                <Clock size={15} weight="bold" />
                <span>Dalam Pencairan</span>
              </span>
              <StatusBadge status="info" label="Proses bank" size="sm" />
            </div>
            <div className="type-kpi text-neutral-dark tabular-nums">
              {isLoading ? "Memuat..." : isBalanceVisible ? formatRupiah(lockedBalance) : "••••••••"}
            </div>
          </div>
          <div className="pt-2.5 border-t border-slate-100 text-xs text-neutral-slate flex items-center justify-between">
            <span>Riwayat pengajuan pencairan</span>
            <span className="font-semibold text-neutral-dark tabular-nums">{withdrawals.length} pengajuan</span>
          </div>
        </div>
      </div>

      {/* 4. Tab Navigation */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 p-2.5 bg-slate-50">
          <button
            type="button"
            onClick={() => setActiveTab("HELD_FUNDS")}
            className={`px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer ${
              activeTab === "HELD_FUNDS"
                ? "bg-primary text-white"
                : "bg-white text-neutral-slate border border-slate-200 hover:text-neutral-dark hover:bg-slate-50"
            }`}
          >
            <Hourglass size={14} weight="bold" />
            <span>Dana Tertahan</span>
            <span className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold ${activeTab === "HELD_FUNDS" ? "bg-white/20 text-white" : "bg-slate-100 text-neutral-dark"}`}>
              {activeHeldCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("MOVEMENTS")}
            className={`px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer ${
              activeTab === "MOVEMENTS"
                ? "bg-primary text-white"
                : "bg-white text-neutral-slate border border-slate-200 hover:text-neutral-dark hover:bg-slate-50"
            }`}
          >
            <Receipt size={14} weight="bold" />
            <span>Riwayat Mutasi Saldo</span>
            <span className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold ${activeTab === "MOVEMENTS" ? "bg-white/20 text-white" : "bg-slate-100 text-neutral-dark"}`}>
              {movements.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("BANKS")}
            className={`px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer ${
              activeTab === "BANKS"
                ? "bg-primary text-white"
                : "bg-white text-neutral-slate border border-slate-200 hover:text-neutral-dark hover:bg-slate-50"
            }`}
          >
            <Bank size={14} weight="bold" />
            <span>Rekening Bank Organisasi</span>
            <span className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold ${activeTab === "BANKS" ? "bg-white/20 text-white" : "bg-slate-100 text-neutral-dark"}`}>
              {bankDestinations.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("WITHDRAWALS")}
            className={`px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer ${
              activeTab === "WITHDRAWALS"
                ? "bg-primary text-white"
                : "bg-white text-neutral-slate border border-slate-200 hover:text-neutral-dark hover:bg-slate-50"
            }`}
          >
            <CreditCard size={14} weight="bold" />
            <span>Riwayat Pencairan</span>
            <span className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold ${activeTab === "WITHDRAWALS" ? "bg-white/20 text-white" : "bg-slate-100 text-neutral-dark"}`}>
              {withdrawals.length}
            </span>
          </button>
        </div>

        {/* Tab Content */}
        <div className="p-4 sm:p-5">
          {/* TAB 1: DANA DITAHAN (HELD FUNDS) */}
          {activeTab === "HELD_FUNDS" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <div>
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                    Daftar Penahanan Uang Penjualan (120 Jam)
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Dana hasil pesanan yang telah selesai ditahan sementara selama 120 jam sebelum saldo dapat dicairkan ke rekening bank.
                  </p>
                </div>
              </div>

              <DataTable<HeldFundEntity>
                data={heldFunds}
                rowKey={(hf) => hf.id}
                emptyTitle="Belum Ada Dana Tertahan"
                emptyDescription="Semua dana pesanan sudah dilepaskan atau belum ada transaksi masuk."
                columns={[
                  {
                    key: "order",
                    header: "ID Pesanan Toko",
                    render: (hf) => {
                      const orderId = hf.merchant_order_id || hf.allocation?.merchant_order_id || hf.id || "";
                      return (
                        <span className="font-mono font-bold text-slate-900 text-xs">
                          #{orderId ? orderId.slice(0, 12) : "-"}
                        </span>
                      );
                    },
                  },
                  {
                    key: "completed",
                    header: "Waktu Selesai",
                    render: (hf) => {
                      const completedAt = hf.order_completed_at || (hf as any).completed_at || hf.created_at;
                      return <span className="text-xs text-slate-600">{completedAt ? formatDateTimeIndo(completedAt) : "-"}</span>;
                    },
                  },
                  {
                    key: "release",
                    header: "Estimasi Pelepasan",
                    render: (hf) => (
                      <span className="text-xs text-slate-600 font-mono">
                        {hf.eligible_release_at ? formatDateTimeIndo(hf.eligible_release_at) : "-"}
                      </span>
                    ),
                  },
                  {
                    key: "gross",
                    header: "Nilai Barang",
                    align: "right",
                    render: (hf) => {
                      const gross = hf.allocation?.merchant_gross_subtotal_idr ?? (hf.allocation as any)?.product_subtotal_idr ?? (hf as any).gross_held_idr ?? hf.merchant_entitlement_idr ?? 0;
                      return <span className="font-mono text-xs text-slate-700">{formatRupiah(gross)}</span>;
                    },
                  },
                  {
                    key: "fee",
                    header: "Biaya Platform",
                    align: "right",
                    render: (hf) => {
                      const commission = hf.allocation?.merchant_commission_fee_idr ?? (hf.allocation as any)?.merchant_commission_idr ?? 0;
                      return <span className="font-mono text-xs text-rose-600">-{formatRupiah(commission)}</span>;
                    },
                  },
                  {
                    key: "net",
                    header: "Hak Bersih Toko",
                    align: "right",
                    render: (hf) => <span className="font-mono font-bold text-xs text-emerald-700">{formatRupiah(hf.merchant_entitlement_idr || 0)}</span>,
                  },
                  {
                    key: "status",
                    header: "Status",
                    align: "center",
                    render: (hf) => {
                      const meta = formatHeldFundStatusMeta(hf.status);
                      return <StatusBadge status={meta.tone} label={meta.label} size="sm" />;
                    },
                  },
                ] as DataTableColumn<HeldFundEntity>[]}
              />
            </div>
          )}

          {/* TAB 2: RIWAYAT MUTASI (MOVEMENTS) */}
          {activeTab === "MOVEMENTS" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  Riwayat Mutasi Finansial S-Pay Toko
                </h3>
              </div>

              <DataTable<SPayMovementEntity>
                data={movements}
                rowKey={(mov) => mov.id}
                emptyTitle="Belum Ada Mutasi Keuangan"
                emptyDescription="Aktivitas penyelesaian dana penjualan dan penarikan akan dicatat di sini."
                columns={[
                  {
                    key: "desc",
                    header: "Keterangan Mutasi",
                    render: (mov) => (
                      <div>
                        <p className="font-semibold text-xs text-neutral-dark">
                          {formatMovementTypeLabel(mov.movement_type, mov.description)}
                        </p>
                        <p className="text-[11px] text-neutral-muted tabular-nums">
                          Ref: {mov.reference_id || (mov.id ? mov.id.slice(0, 14) : "-")}
                        </p>
                      </div>
                    ),
                  },
                  {
                    key: "time",
                    header: "Waktu",
                    render: (mov) => <span className="text-xs text-slate-600">{formatDateTimeIndo(mov.created_at)}</span>,
                  },
                  {
                    key: "amount",
                    header: "Nominal",
                    align: "right",
                    render: (mov) => {
                      const dir = String((mov as any).direction ?? "").toUpperCase();
                      const isCredit = dir === "IN" || dir === "CREDIT";
                      const isLock = dir === "LOCK";
                      return (
                        <span className={`font-mono font-bold text-xs ${isCredit ? "text-emerald-700" : isLock ? "text-amber-700" : "text-rose-700"}`}>
                          {isCredit ? "+" : "-"} {formatRupiah(mov.amount_idr)}
                        </span>
                      );
                    },
                  },
                  {
                    key: "balance",
                    header: "Saldo Akhir",
                    align: "right",
                    render: (mov) => (
                      <span className="font-mono text-xs text-slate-700">
                        {formatRupiah((mov as any).available_after_idr ?? mov.balance_after_idr ?? 0)}
                      </span>
                    ),
                  },
                ] as DataTableColumn<SPayMovementEntity>[]}
              />
            </div>
          )}

          {/* TAB 3: REKENING BANK ORGANISASI */}
          {activeTab === "BANKS" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <div>
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                    Rekening Bank Organisasi Toko
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Hanya rekening yang telah diverifikasi oleh tim keuangan yang dapat digunakan untuk pencairan saldo.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAddBankModalOpen(true)}
                  className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-servio-sm cursor-pointer"
                >
                  <Plus size={13} weight="bold" />
                  <span>Tambah Rekening Toko</span>
                </button>
              </div>

              {bankDestinations.length === 0 ? (
                <div className="py-8 text-center space-y-2">
                  <Bank size={32} className="mx-auto text-slate-300" />
                  <p className="text-xs font-bold text-slate-700">Belum ada rekening bank toko terdaftar</p>
                  <p className="text-[11px] text-neutral-muted max-w-sm mx-auto">
                    Daftarkan rekening bank resmi organisasi toko Anda untuk menerima hasil pencairan penjualan.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {bankDestinations.map((bank) => {
                    const vMeta = formatBankVerificationMeta(bank.verification_status);
                    return (
                      <div
                        key={bank.id}
                        className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-neutral-dark flex items-center gap-1.5">
                            <Bank size={15} className="text-neutral-slate" />
                            <span>{bank.bank_name}</span>
                          </span>
                          <StatusBadge status={vMeta.tone} label={vMeta.label} size="sm" />
                        </div>
                        <div>
                          <p className="font-mono text-slate-600 text-xs tracking-wider">
                            {bank.masked_account_number || bank.account_number}
                          </p>
                          <p className="text-[11px] font-semibold text-slate-800 mt-0.5">
                            a.n. {bank.account_holder_name}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: RIWAYAT PENCAIRAN (WITHDRAWALS) */}
          {activeTab === "WITHDRAWALS" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  Riwayat Pengajuan Pencairan Dana Toko
                </h3>
              </div>

              <DataTable<WithdrawalRequestEntity>
                data={withdrawals}
                rowKey={(w, idx) => w.withdrawal_id || w.id || String(idx)}
                emptyTitle="Belum Ada Pengajuan Penarikan Saldo"
                emptyDescription="Pengajuan penarikan dana yang Anda buat akan tampil di sini."
                columns={[
                  {
                    key: "id",
                    header: "Nomor Penarikan",
                    render: (w) => (
                      <span className="font-mono font-bold text-xs text-slate-900">
                        #{w.withdrawal_id ? w.withdrawal_id.slice(0, 14) : w.id ? w.id.slice(0, 12) : "WTD"}
                      </span>
                    ),
                  },
                  {
                    key: "date",
                    header: "Tanggal Pengajuan",
                    render: (w) => <span className="text-xs text-slate-600">{formatDateTimeIndo(w.created_at || new Date().toISOString())}</span>,
                  },
                  {
                    key: "gross",
                    header: "Nominal Penarikan",
                    align: "right",
                    render: (w) => <span className="font-mono font-bold text-xs text-slate-900">{formatRupiah(w.requested_amount_idr)}</span>,
                  },
                  {
                    key: "fee",
                    header: "Biaya Transfer",
                    align: "right",
                    render: (w) => <span className="font-mono text-xs text-slate-500">{formatRupiah(w.transfer_fee_idr)}</span>,
                  },
                  {
                    key: "net",
                    header: "Diterima Bersih",
                    align: "right",
                    render: (w) => (
                      <span className="font-mono font-bold text-xs text-emerald-700">
                        {formatRupiah(w.net_to_bank_idr ?? w.requested_amount_idr - w.transfer_fee_idr)}
                      </span>
                    ),
                  },
                  {
                    key: "status",
                    header: "Status",
                    align: "center",
                    render: (w) => {
                      const meta = formatWithdrawalStatusMeta(w.status);
                      return <StatusBadge status={meta.tone} label={meta.label} size="sm" />;
                    },
                  },
                ] as DataTableColumn<WithdrawalRequestEntity>[]}
              />
            </div>
          )}
        </div>
      </div>

      {/* 5. ADD BANK MODAL */}
      {isAddBankModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-slate-100">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Bank size={20} className="text-emerald-600" weight="bold" />
                <h3 className="font-bold text-slate-900 text-sm">
                  Tambah Rekening Bank Organisasi Toko
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsAddBankModalOpen(false)}
                className="p-1 rounded-lg text-neutral-muted hover:text-slate-600"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleAddBank} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Nama Bank:</label>
                <select
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 bg-white text-base sm:text-sm font-semibold"
                >
                  <option value="BCA">Bank BCA</option>
                  <option value="MANDIRI">Bank Mandiri</option>
                  <option value="BRI">Bank BRI</option>
                  <option value="BNI">Bank BNI</option>
                  <option value="CIMB">Bank CIMB Niaga</option>
                  <option value="PERMATA">Bank Permata</option>
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Nomor Rekening:</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: 1234567890"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 text-base sm:text-sm font-mono font-bold"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Nama Pemilik Rekening (Sesuai Buku Tabungan):</label>
                <input
                  type="text"
                  required
                  placeholder="Nama resmi organisasi / pemilik"
                  value={accountHolderName}
                  onChange={(e) => setAccountHolderName(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 text-base sm:text-sm font-bold"
                />
              </div>

              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] space-y-1">
                <p className="font-bold">Verifikasi Finance Ops:</p>
                <p className="leading-snug">
                  Rekening baru akan berstatus <strong>Menunggu Verifikasi</strong> sampai ditinjau oleh tim Finance Ops SERVIO demi keamanan transaksi.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddBankModalOpen(false)}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50 transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingBank}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition flex items-center gap-1.5"
                >
                  {isSubmittingBank ? (
                    <CircleNotch size={14} className="animate-spin" />
                  ) : (
                    <CheckCircle size={14} weight="bold" />
                  )}
                  <span>Simpan Rekening</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. WITHDRAWAL MODAL WITH FAIL-CLOSED SECURITY GUARD */}
      {isWithdrawModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-slate-100">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Bank size={20} className="text-emerald-600" weight="bold" />
                <h3 className="font-bold text-slate-900 text-sm">
                  Cairkan Saldo Penjualan Toko ke Rekening Bank
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsWithdrawModalOpen(false)}
                className="p-1 rounded-lg text-neutral-muted hover:text-slate-600"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex justify-between items-center">
                <span className="text-emerald-800 font-semibold">Saldo Tersedia Saat Ini:</span>
                <span className="font-mono font-extrabold text-emerald-900 text-sm">
                  {formatRupiah(availableBalance)}
                </span>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Pilih Rekening Tujuan (Terverifikasi):
                </label>
                {bankDestinations.filter((b) => b.verification_status === "VERIFIED").length === 0 ? (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px]">
                    Belum ada rekening organisasi berstatus <strong>TERVERIFIKASI</strong>. Silakan tambahkan rekening dan tunggu verifikasi Finance Ops sebelum melakukan pencairan.
                  </div>
                ) : (
                  <select
                    value={selectedBankId}
                    onChange={(e) => setSelectedBankId(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-slate-200 bg-white font-bold"
                  >
                    {bankDestinations
                      .filter((b) => b.verification_status === "VERIFIED")
                      .map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.bank_name} • {b.masked_account_number || b.account_number} ({b.account_holder_name})
                        </option>
                      ))}
                  </select>
                )}
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Nominal Pencairan (Minimal Rp 20.000):
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-neutral-muted">
                    Rp
                  </span>
                  <input
                    type="number"
                    min={withdrawalPolicy?.min_withdrawal_idr ?? 20000}
                    max={Math.min(availableBalance, withdrawalPolicy?.max_withdrawal_idr ?? 20000000)}
                    step={1000}
                    value={withdrawAmount}
                    onChange={(e) => setWithdrawAmount(e.target.value)}
                    className="w-full pl-10 pr-3 py-2 rounded-xl border border-slate-200 text-base sm:text-sm font-mono font-bold"
                  />
                </div>
              </div>

              {/* Real Quote Breakdown */}
              {isLoadingQuote ? (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-center text-slate-500 flex items-center justify-center gap-2">
                  <CircleNotch size={14} className="animate-spin" />
                  <span>Menghitung estimasi biaya transfer bank...</span>
                </div>
              ) : quote ? (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 font-mono text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Nominal Penarikan:</span>
                    <span className="font-bold text-slate-900">{formatRupiah(quote.requested_amount_idr ?? quote.amount_idr ?? 0)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Biaya Administrasi{quote.tier_label ? ` (${quote.tier_label})` : ""}:</span>
                    <span className="font-bold text-rose-600">-{formatRupiah(quote.transfer_fee_idr)}</span>
                  </div>
                  <div className="flex justify-between text-emerald-800 font-extrabold pt-1.5 border-t border-slate-200">
                    <span>Total Diterima di Rekening:</span>
                    <span>{formatRupiah(quote.net_to_bank_idr ?? quote.net_disbursement_idr ?? 0)}</span>
                  </div>
                </div>
              ) : quoteError ? (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-semibold">
                  {quoteError}
                </div>
              ) : null}

              <WithdrawalPolicyNotice policy={withdrawalPolicy} />

              {quote && !isLoadingQuote && (
                <WithdrawalOtpStep
                  quoteId={quote.quote_id}
                  disabled={isSubmittingWithdrawal}
                  onVerified={(ref) => void handleSubmitWithdrawal(ref)}
                  onCancel={() => setQuote(null)}
                />
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsWithdrawModalOpen(false)}
                  disabled={isSubmittingWithdrawal}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50 transition cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {toastMessage && (
        <Toast
          message={toastMessage}
          type={toastType}
          onClose={() => setToastMessage(null)}
        />
      )}
    </div>
  );
}
