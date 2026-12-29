"use client";

import React, { createContext, useContext, useState, useMemo, useCallback } from "react";
import { usePathname } from "next/navigation";
import { useActiveRole } from "@/context/RoleContext";
import {
  SPayOwnerType,
  SPayAccountSummary,
  SPayTransaction,
  SPayWithdrawSimulationParams,
  SPayWithdrawResult,
} from "@/types/spay";
import { financeServiceApi } from "@/lib/financeServiceApi";
import { useAutoRefresh } from "@/hooks/useAutoRefresh";

export interface SPayContextValue {
  ownerType: SPayOwnerType;
  summary: SPayAccountSummary;
  isLoading: boolean;
  error: string | null;
  refreshSpay: () => Promise<void>;
  isBalanceVisible: boolean;
  toggleBalanceVisibility: () => void;
  isProcessingWithdraw: boolean;
  withdrawSimulation: (params: SPayWithdrawSimulationParams) => Promise<SPayWithdrawResult>;
  resetSimulationState: () => void;
  availableOrgs: { id: string; name: string }[];
  currentOrgId: string;
  switchOrganization: (orgId: string) => void;
}

const EMPTY_CUSTOMER_SPAY: SPayAccountSummary = {
  ownerType: "CUSTOMER",
  ownerName: "Pelanggan SERVIO",
  accountNumber: "",
  withdrawableBalance: 0,
  pendingRefundBalance: 0,
  destinationAccounts: [],
  transactions: [],
};

const EMPTY_MERCHANT_SPAY: SPayAccountSummary = {
  ownerType: "MERCHANT",
  ownerName: "Merchant SERVIO",
  organizationName: "Toko SERVIO",
  accountNumber: "",
  withdrawableBalance: 0,
  pendingSettlement: 0,
  reservedBalance: 0,
  destinationAccounts: [],
  transactions: [],
};

const EMPTY_PROVIDER_SPAY: SPayAccountSummary = {
  ownerType: "SERVICE_PROVIDER",
  ownerName: "Provider SERVIO",
  organizationName: "Mitra Jasa SERVIO",
  accountNumber: "",
  withdrawableBalance: 0,
  pendingSettlement: 0,
  reservedBalance: 0,
  destinationAccounts: [],
  transactions: [],
};

const SPayContext = createContext<SPayContextValue | undefined>(undefined);

export function SPayProvider({
  children,
  forcedOwnerType,
  forcedOrgId,
}: {
  children: React.ReactNode;
  forcedOwnerType?: SPayOwnerType;
  forcedOrgId?: string;
}) {
  const { activeRole, user, isLoadingAuth, isAuthenticated, isPublicGuest } = useActiveRole();
  const pathname = usePathname() || "";

  // Determine owner type based on explicit prop or active role context
  const resolvedOwnerType: SPayOwnerType = useMemo(() => {
    if (forcedOwnerType) return forcedOwnerType;
    if (activeRole === "MERCHANT") return "MERCHANT";
    if (activeRole === "SERVICE_PROVIDER" || (activeRole as string) === "PROVIDER") return "SERVICE_PROVIDER";
    return "CUSTOMER";
  }, [forcedOwnerType, activeRole]);

  // Determine organization context
  const defaultOrgId = useMemo(() => {
    if (forcedOrgId) return forcedOrgId;
    if (resolvedOwnerType === "MERCHANT") {
      return (user?.activeOrganization?.id as string) || (user?.organizationId as string) || "";
    }
    if (resolvedOwnerType === "SERVICE_PROVIDER") {
      return (
        (user?.activeOrganization?.id as string) ||
        (user?.organizationId as string) ||
        (user?.providerId as string) ||
        ""
      );
    }
    return "";
  }, [forcedOrgId, resolvedOwnerType, user]);

  const [currentOrgId, setCurrentOrgId] = useState<string>(defaultOrgId);

  // Sync default org if user context shifts
  React.useEffect(() => {
    if (defaultOrgId && currentOrgId !== defaultOrgId) {
      setCurrentOrgId(defaultOrgId);
    }
  }, [defaultOrgId]);

  // In-memory datasets mapped by role and org (never seed balances with fake mock money)
  const [customerData, setCustomerData] = useState<SPayAccountSummary>(EMPTY_CUSTOMER_SPAY);
  const [merchantDataMap, setMerchantDataMap] = useState<Record<string, SPayAccountSummary>>({});
  const [providerDataMap, setProviderDataMap] = useState<Record<string, SPayAccountSummary>>({});
  const [isLoadingSpay, setIsLoadingSpay] = useState<boolean>(false);
  const [spayError, setSpayError] = useState<string | null>(null);
  const hasLoadedCustomerSpayRef = React.useRef<boolean>(false);
  const lastCustomerSpaySyncRef = React.useRef<number>(0);

  const fetchSpayBalance = useCallback(async (force = false) => {
    const currentPath = pathname || (typeof window !== "undefined" ? window.location.pathname : "");
    const isNonSpayBackofficeRoute =
      currentPath.startsWith("/dev") ||
      currentPath.startsWith("/admin") ||
      currentPath.startsWith("/ceo") ||
      currentPath.startsWith("/finance") ||
      currentPath.startsWith("/worker") ||
      currentPath.startsWith("/auth") ||
      currentPath.startsWith("/login") ||
      currentPath.startsWith("/register");

    if (isNonSpayBackofficeRoute) {
      setIsLoadingSpay(false);
      return;
    }

    if (isLoadingAuth) {
      if (
        resolvedOwnerType === "CUSTOMER" &&
        (currentPath === "/" || currentPath.startsWith("/spay") || currentPath.startsWith("/checkout") || currentPath.startsWith("/payments") || currentPath.startsWith("/orders"))
      ) {
        setIsLoadingSpay(true);
      }
      return;
    }

    if (isPublicGuest || !isAuthenticated) {
      setCustomerData(EMPTY_CUSTOMER_SPAY);
      setSpayError(null);
      setIsLoadingSpay(false);
      hasLoadedCustomerSpayRef.current = false;
      lastCustomerSpaySyncRef.current = 0;
      return;
    }

    const isCustomerSpayRoute =
      currentPath === "/" ||
      currentPath.startsWith("/spay") ||
      currentPath.startsWith("/checkout") ||
      currentPath.startsWith("/payments") ||
      currentPath.startsWith("/orders");

    if (resolvedOwnerType === "CUSTOMER" && activeRole === "CUSTOMER" && !isCustomerSpayRoute) {
      setIsLoadingSpay(false);
      return;
    }

    const livePath = typeof window !== "undefined" ? window.location.pathname : currentPath;

    if (resolvedOwnerType === "MERCHANT" && activeRole === "MERCHANT" && !livePath.startsWith("/provider")) {
      const canonicalOrgId =
        currentOrgId && currentOrgId.includes("-") && currentOrgId.length > 20
          ? currentOrgId
          : "";

      if (!canonicalOrgId) return;

      setIsLoadingSpay(true);
      setSpayError(null);
      try {
        const res = await financeServiceApi.merchant.getSpay(canonicalOrgId);
        if (!res.data) return;
        const liveAcc = res.data;
        setMerchantDataMap((prev) => {
          const existing = prev[currentOrgId] || prev[canonicalOrgId] || EMPTY_MERCHANT_SPAY;
          if (
            existing.withdrawableBalance === (liveAcc.available_idr ?? 0) &&
            existing.pendingSettlement === (liveAcc.pending_held_idr ?? 0) &&
            existing.reservedBalance === (liveAcc.withdrawal_locked_idr ?? 0)
          ) {
            return prev;
          }
          const updated: SPayAccountSummary = {
            ...existing,
            organizationId: canonicalOrgId,
            withdrawableBalance: liveAcc.available_idr ?? 0,
            pendingSettlement: liveAcc.pending_held_idr ?? 0,
            reservedBalance: liveAcc.withdrawal_locked_idr ?? 0,
          };
          return {
            ...prev,
            [currentOrgId]: updated,
            [canonicalOrgId]: updated,
          };
        });
      } catch (err: any) {
        setSpayError(
          err?.status === 401
            ? "Sesi autentikasi tidak valid saat memuat saldo S-Pay (401)."
            : err?.message || "Gagal memuat saldo S-Pay."
        );
      } finally {
        setIsLoadingSpay(false);
      }
    } else if (
      (resolvedOwnerType === "SERVICE_PROVIDER" ||
        activeRole === "SERVICE_PROVIDER" ||
        (activeRole as string) === "PROVIDER") &&
      !livePath.startsWith("/merchant")
    ) {
      const canonicalOrgId =
        currentOrgId && currentOrgId.includes("-") && currentOrgId.length > 20
          ? currentOrgId
          : "";

      if (!canonicalOrgId) return;

      setIsLoadingSpay(true);
      setSpayError(null);
      try {
        const res = await financeServiceApi.merchant.getSpay(canonicalOrgId);
        if (!res.data) return;
        const liveAcc = res.data;
        setProviderDataMap((prev) => {
          const existing = prev[currentOrgId] || prev[canonicalOrgId] || EMPTY_PROVIDER_SPAY;
          if (
            existing.withdrawableBalance === (liveAcc.available_idr ?? 0) &&
            existing.pendingSettlement === (liveAcc.pending_held_idr ?? 0) &&
            existing.reservedBalance === (liveAcc.withdrawal_locked_idr ?? 0)
          ) {
            return prev;
          }
          const updated: SPayAccountSummary = {
            ...existing,
            organizationId: canonicalOrgId,
            withdrawableBalance: liveAcc.available_idr ?? 0,
            pendingSettlement: liveAcc.pending_held_idr ?? 0,
            reservedBalance: liveAcc.withdrawal_locked_idr ?? 0,
          };
          return {
            ...prev,
            [currentOrgId]: updated,
            [canonicalOrgId]: updated,
          };
        });
      } catch (err: any) {
        setSpayError(
          err?.status === 401
            ? "Sesi autentikasi tidak valid saat memuat saldo S-Pay (401)."
            : err?.message || "Gagal memuat saldo S-Pay."
        );
      } finally {
        setIsLoadingSpay(false);
      }
    } else if (
      resolvedOwnerType === "CUSTOMER" &&
      activeRole === "CUSTOMER" &&
      !livePath.startsWith("/provider") &&
      !livePath.startsWith("/merchant")
    ) {
      const isHighPrioritySpayRoute = livePath.startsWith("/spay") || livePath.startsWith("/checkout") || livePath.startsWith("/payments");
      const now = Date.now();
      if (
        !force &&
        hasLoadedCustomerSpayRef.current &&
        lastCustomerSpaySyncRef.current > 0 &&
        !isHighPrioritySpayRoute &&
        now - lastCustomerSpaySyncRef.current < 15_000
      ) {
        setIsLoadingSpay(false);
        return;
      }

      if (!hasLoadedCustomerSpayRef.current || force) {
        setIsLoadingSpay(true);
      }
      setSpayError(null);

      try {
        const res = await financeServiceApi.customer.getSpay();
        if (!res.data) {
          throw new Error("Respons saldo S-Pay kosong.");
        }
        const liveAcc = res.data;
        hasLoadedCustomerSpayRef.current = true;
        lastCustomerSpaySyncRef.current = Date.now();
        setCustomerData((prev) => {
          if (
            prev.withdrawableBalance === (liveAcc.available_idr ?? 0) &&
            prev.reservedBalance === (liveAcc.withdrawal_locked_idr ?? 0)
          ) {
            return prev;
          }
          return {
            ...prev,
            withdrawableBalance: liveAcc.available_idr ?? 0,
            reservedBalance: liveAcc.withdrawal_locked_idr ?? 0,
          };
        });
      } catch (err: any) {
        // Reset timestamp so navigation/retry immediately re-attempts instead of sticking in 15s cooldown
        lastCustomerSpaySyncRef.current = 0;
        if (err?.status === 401) {
          hasLoadedCustomerSpayRef.current = false;
          setCustomerData(EMPTY_CUSTOMER_SPAY);
          setSpayError("Sesi autentikasi gagal (401). Muat ulang atau login kembali.");
        } else {
          setSpayError(err?.message || "Gagal memuat saldo S-Pay.");
        }
      } finally {
        setIsLoadingSpay(false);
      }
    }
  }, [resolvedOwnerType, activeRole, currentOrgId, isLoadingAuth, isAuthenticated, isPublicGuest, pathname]);

  // Sync with authoritative backend Finance Service
  React.useEffect(() => {
    void fetchSpayBalance(false);
  }, [fetchSpayBalance]);

  const currentPathForSpay =
    pathname || (typeof window !== "undefined" ? window.location.pathname : "");
  const isPrioritySpayRoute =
    currentPathForSpay.includes("/spay") ||
    currentPathForSpay.includes("/dashboard") ||
    currentPathForSpay.includes("/settlement") ||
    currentPathForSpay.includes("/checkout") ||
    currentPathForSpay.includes("/payments") ||
    currentPathForSpay.includes("/orders");

  const refreshSpayAuto = useCallback(() => {
    return fetchSpayBalance(true);
  }, [fetchSpayBalance]);

  useAutoRefresh(refreshSpayAuto, {
    enabled: !isLoadingAuth && isAuthenticated && !isPublicGuest,
    intervalMs: isPrioritySpayRoute ? 10000 : 0,
    minGapMs: 2500,
    eventName: "servio:spay-sync",
    channelName: "servio:spay-channel",
    storageKey: "servio:spay-sync",
  });

  // Balance Visibility State
  const [isBalanceVisible, setIsBalanceVisible] = useState<boolean>(true);
  const toggleBalanceVisibility = useCallback(() => {
    setIsBalanceVisible((prev) => !prev);
  }, []);

  // Withdraw loading state
  const [isProcessingWithdraw, setIsProcessingWithdraw] = useState<boolean>(false);

  // Active summary resolved
  const summary: SPayAccountSummary = useMemo(() => {
    if (resolvedOwnerType === "MERCHANT") {
      return merchantDataMap[currentOrgId] || EMPTY_MERCHANT_SPAY;
    }
    if (resolvedOwnerType === "SERVICE_PROVIDER") {
      return providerDataMap[currentOrgId] || EMPTY_PROVIDER_SPAY;
    }
    return customerData;
  }, [resolvedOwnerType, currentOrgId, merchantDataMap, providerDataMap, customerData]);

  // Available organizations for demo switcher
  const availableOrgs = useMemo(() => {
    if (resolvedOwnerType === "MERCHANT") {
      return Object.entries(merchantDataMap).map(([id, data]) => ({
        id,
        name: data.organizationName || id,
      }));
    }
    if (resolvedOwnerType === "SERVICE_PROVIDER") {
      return Object.entries(providerDataMap).map(([id, data]) => ({
        id,
        name: data.organizationName || id,
      }));
    }
    return [];
  }, [resolvedOwnerType, merchantDataMap, providerDataMap]);

  // Organization switcher
  const switchOrganization = useCallback((orgId: string) => {
    setCurrentOrgId(orgId);
  }, []);

  // Withdrawal Simulation Engine
  const withdrawSimulation = useCallback(
    async (params: SPayWithdrawSimulationParams): Promise<SPayWithdrawResult> => {
      setIsProcessingWithdraw(true);

      // Simulation latency for realistic feel
      await new Promise((res) => setTimeout(res, 750));

      const { amount, destinationAccountId, simulationResult } = params;
      const targetBank = summary.destinationAccounts.find((b) => b.id === destinationAccountId) || summary.destinationAccounts[0];

      // Validation
      if (!amount || isNaN(amount) || amount <= 0) {
        setIsProcessingWithdraw(false);
        return {
          success: false,
          status: "FAILED",
          message: "Nominal penarikan harus lebih besar dari Rp 0.",
        };
      }

      if (amount > summary.withdrawableBalance) {
        setIsProcessingWithdraw(false);
        return {
          success: false,
          status: "FAILED",
          message: `Nominal Rp ${amount.toLocaleString("id-ID")} melebihi saldo yang dapat dicairkan (Rp ${summary.withdrawableBalance.toLocaleString("id-ID")}).`,
        };
      }

      const now = new Date();
      const dateFormatted = `${now.getDate()} ${now.toLocaleString("id-ID", { month: "short" })} ${now.getFullYear()}, ${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")} WIB`;
      const txRandomId = `tx-wd-${Date.now()}`;
      const refRandom = `SPY-WD-${Date.now().toString().slice(-8)}`;

      if (simulationResult === "FAIL") {
        // Failed simulation: Saldo is NOT deducted
        const failedTx: SPayTransaction = {
          id: txRandomId,
          referenceNo: refRandom,
          type: "WITHDRAWAL",
          direction: "OUT",
          amount,
          fee: 0,
          timestamp: dateFormatted,
          status: "FAILED",
          title: "Pencairan Dana (Simulasi Gagal)",
          description: `Simulasi penolakan kliring bank tujuan: ${targetBank?.bankName || "Bank Rekening"}`,
          channel: `${targetBank?.bankName || "Bank"} •••• ${targetBank?.accountNumber.slice(-4) || "8888"}`,
          notes: "Simulasi Gagal: Saldo Anda tidak berkurang.",
        };

        const updateFn = (prev: SPayAccountSummary) => ({
          ...prev,
          transactions: [failedTx, ...prev.transactions],
        });

        if (resolvedOwnerType === "CUSTOMER") {
          setCustomerData(updateFn);
        } else if (resolvedOwnerType === "MERCHANT") {
          setMerchantDataMap((prev) => ({
            ...prev,
            [currentOrgId]: updateFn(prev[currentOrgId] || summary),
          }));
        } else {
          setProviderDataMap((prev) => ({
            ...prev,
            [currentOrgId]: updateFn(prev[currentOrgId] || summary),
          }));
        }

        setIsProcessingWithdraw(false);
        return {
          success: false,
          status: "FAILED",
          transaction: failedTx,
          message: "Simulasi penarikan gagal: Penolakan jaringan bank. Saldo tetap utuh.",
        };
      }

      // Successful simulation: Saldo IS deducted from withdrawableBalance
      const successTx: SPayTransaction = {
        id: txRandomId,
        referenceNo: refRandom,
        type: "WITHDRAWAL",
        direction: "OUT",
        amount,
        fee: 0,
        timestamp: dateFormatted,
        status: "COMPLETED",
        title: "Pencairan Dana (Simulasi Berhasil)",
        description: `Pencairan ke ${targetBank?.bankName || "Bank Tujuan"} (${targetBank?.accountNumber || "Rekening"})`,
        channel: `${targetBank?.bankName || "Bank"} ${targetBank?.accountNumber || ""}`,
        notes: "Simulasi pencairan selesai. Tidak ada dana nyata yang ditransfer.",
      };

      const updateSuccessFn = (prev: SPayAccountSummary) => ({
        ...prev,
        withdrawableBalance: Math.max(0, prev.withdrawableBalance - amount),
        transactions: [successTx, ...prev.transactions],
      });

      if (resolvedOwnerType === "CUSTOMER") {
        setCustomerData(updateSuccessFn);
      } else if (resolvedOwnerType === "MERCHANT") {
        setMerchantDataMap((prev) => ({
          ...prev,
          [currentOrgId]: updateSuccessFn(prev[currentOrgId] || summary),
        }));
      } else {
        setProviderDataMap((prev) => ({
          ...prev,
          [currentOrgId]: updateSuccessFn(prev[currentOrgId] || summary),
        }));
      }

      setIsProcessingWithdraw(false);
      return {
        success: true,
        status: "COMPLETED",
        transaction: successTx,
        message: "Simulasi pencairan selesai. Tidak ada dana nyata yang ditransfer.",
      };
    },
    [summary, resolvedOwnerType, currentOrgId]
  );

  // Reset cached balances cleanly (never restore fake mock balances)
  const resetSimulationState = useCallback(() => {
    setCustomerData(EMPTY_CUSTOMER_SPAY);
    setMerchantDataMap({});
    setProviderDataMap({});
  }, []);

  const value: SPayContextValue = {
    ownerType: resolvedOwnerType,
    summary,
    isLoading: isLoadingSpay,
    error: spayError,
    refreshSpay: () => fetchSpayBalance(true),
    isBalanceVisible,
    toggleBalanceVisibility,
    isProcessingWithdraw,
    withdrawSimulation,
    resetSimulationState,
    availableOrgs,
    currentOrgId,
    switchOrganization,
  };

  return <SPayContext.Provider value={value}>{children}</SPayContext.Provider>;
}

export function useSPay() {
  const context = useContext(SPayContext);
  if (!context) {
    throw new Error("useSPay must be used within an SPayProvider");
  }
  return context;
}
