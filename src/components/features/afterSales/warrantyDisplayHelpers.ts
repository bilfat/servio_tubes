import { OrderWarrantyEntitlement } from "@/lib/afterSalesApi";
import { AfterSalesCase } from "@/types/afterSales";

export type UnifiedWarrantyFilter =
  | "all"
  | "active"
  | "claiming"
  | "claimed_done"
  | "expired";

export type WarrantyRowKind =
  | "ACTIVE"
  | "CLAIM_ACTIVE"
  | "CLAIM_CLOSED"
  | "EXPIRED";

export interface WarrantyRowState {
  kind: WarrantyRowKind;
  caseNo: string | null;
  caseStatus: string | null;
  isClosedCase: boolean;
  isDateExpired: boolean;
  hasClaim: boolean;
  validitySubLabel: string;
  validityTextClass: string;
  badgeLabel: string;
  badgeClass: string;
  rowHighlightClass: string;
  actionMode: "NONE" | "OPEN_ACTIVE" | "VIEW_RESULT";
}

const CLOSED_CASE_STATUSES = new Set(["COMPLETED", "REJECTED", "CANCELLED"]);

export function getWarrantyRowState(
  entitlement: OrderWarrantyEntitlement,
  linkedCase?: AfterSalesCase
): WarrantyRowState {
  const caseNo = linkedCase?.caseNumber || entitlement.latest_case?.case_number || null;
  const caseStatus =
    linkedCase?.mainStatus || entitlement.latest_case?.main_status || null;
  const isClosedCase = Boolean(caseStatus && CLOSED_CASE_STATUSES.has(caseStatus));
  const hasClaim = Boolean(
    caseNo ||
      entitlement.has_active_case ||
      (entitlement.claimed_quantity ?? 0) > 0
  );

  const expiresMs = entitlement.expires_at
    ? new Date(entitlement.expires_at).getTime()
    : Number.NaN;
  const isDateExpired = Number.isFinite(expiresMs)
    ? expiresMs < Date.now()
    : !(entitlement.is_active ?? entitlement.status === "ACTIVE");
  const isActiveEntitlement = Boolean(
    entitlement.is_active ?? entitlement.status === "ACTIVE"
  );
  const remainingDays = Math.max(0, entitlement.remaining_days ?? 0);

  if (hasClaim && !isClosedCase) {
    return {
      kind: "CLAIM_ACTIVE",
      caseNo,
      caseStatus,
      isClosedCase: false,
      isDateExpired,
      hasClaim: true,
      validitySubLabel: isDateExpired
        ? "Sedang Diproses · Masa Lewat"
        : `Sedang Diproses · Sisa ${remainingDays} Hari`,
      validityTextClass: "text-amber-700",
      badgeLabel: caseNo ? `Sedang Diklaim · #${caseNo}` : "Sedang Diklaim",
      badgeClass: "bg-amber-100 text-amber-900 border-amber-300",
      rowHighlightClass: "bg-amber-50/55",
      actionMode: "OPEN_ACTIVE",
    };
  }

  if (hasClaim && isClosedCase) {
    const closedLabel =
      caseStatus === "REJECTED"
        ? "Ditolak"
        : caseStatus === "CANCELLED"
        ? "Dibatalkan"
        : "Selesai";
    return {
      kind: "CLAIM_CLOSED",
      caseNo,
      caseStatus,
      isClosedCase: true,
      isDateExpired,
      hasClaim: true,
      validitySubLabel: isDateExpired
        ? "Masa Garansi Berakhir (Sudah Diklaim)"
        : `Hak Klaim Terpakai · s.d. ${remainingDays} Hari`,
      validityTextClass: "text-slate-600",
      badgeLabel: caseNo
        ? `Klaim ${closedLabel} · #${caseNo}`
        : `Klaim ${closedLabel}`,
      badgeClass: "bg-slate-100 text-slate-700 border-slate-300",
      rowHighlightClass: "",
      actionMode: "VIEW_RESULT",
    };
  }

  if (isActiveEntitlement && !isDateExpired) {
    return {
      kind: "ACTIVE",
      caseNo: null,
      caseStatus: null,
      isClosedCase: false,
      isDateExpired: false,
      hasClaim: false,
      validitySubLabel: `Sisa ${remainingDays} Hari`,
      validityTextClass: "text-emerald-700",
      badgeLabel: "Garansi Aktif",
      badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
      rowHighlightClass: "bg-emerald-50/25",
      actionMode: "NONE",
    };
  }

  return {
    kind: "EXPIRED",
    caseNo: null,
    caseStatus: null,
    isClosedCase: false,
    isDateExpired: true,
    hasClaim: false,
    validitySubLabel: "Masa Garansi Habis",
    validityTextClass: "text-slate-500",
    badgeLabel: "Kedaluwarsa",
    badgeClass: "bg-slate-100 text-slate-600 border-slate-200",
    rowHighlightClass: "",
    actionMode: "NONE",
  };
}

export function matchesWarrantyFilter(
  state: WarrantyRowState,
  filter: UnifiedWarrantyFilter
): boolean {
  if (filter === "all") return true;
  if (filter === "active") return state.kind === "ACTIVE";
  if (filter === "claiming") return state.kind === "CLAIM_ACTIVE";
  if (filter === "claimed_done") return state.kind === "CLAIM_CLOSED";
  return state.kind === "EXPIRED";
}

export function computeWarrantyFilterCounts(
  entitlements: OrderWarrantyEntitlement[],
  findCase: (w: OrderWarrantyEntitlement) => AfterSalesCase | undefined
) {
  let active = 0;
  let claiming = 0;
  let claimedDone = 0;
  let expired = 0;

  entitlements.forEach((w) => {
    const state = getWarrantyRowState(w, findCase(w));
    if (state.kind === "ACTIVE") active += 1;
    else if (state.kind === "CLAIM_ACTIVE") claiming += 1;
    else if (state.kind === "CLAIM_CLOSED") claimedDone += 1;
    else expired += 1;
  });

  return {
    all: entitlements.length,
    active,
    claiming,
    claimedDone,
    expired,
  };
}
