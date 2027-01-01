"use client";

import React from "react";
import { Info } from "@phosphor-icons/react";
import type { WithdrawalPolicyResponse } from "@/lib/financeServiceApi";

function formatRp(amount: number): string {
  return `Rp${Math.max(0, Math.round(amount)).toLocaleString("id-ID")}`;
}

export function WithdrawalPolicyNotice({
  policy,
  className = "",
}: {
  policy: WithdrawalPolicyResponse | null;
  className?: string;
}) {
  if (!policy) return null;

  return (
    <div
      className={`rounded-xl border border-sky-200 bg-sky-50/70 p-3.5 text-xs text-slate-700 space-y-2 ${className}`}
    >
      <div className="flex items-center gap-1.5 font-bold text-[#0F4C81]">
        <Info size={15} weight="fill" className="shrink-0" />
        <span>Ketentuan Penarikan &amp; Biaya Administrasi</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
        <div>
          Minimum penarikan:{" "}
          <strong className="font-mono text-slate-900">
            {formatRp(policy.min_withdrawal_idr)}
          </strong>
        </div>
        <div>
          Maksimum penarikan:{" "}
          <strong className="font-mono text-slate-900">
            {formatRp(policy.max_withdrawal_idr)}
          </strong>
        </div>
      </div>
      <div className="space-y-1 pt-1 border-t border-sky-200/70 text-[11px]">
        {policy.tiers.map((tier) => (
          <div key={tier.code} className="flex items-center justify-between gap-2">
            <span>{tier.label}</span>
            <strong className="font-mono text-slate-900">
              Biaya admin {formatRp(tier.fee_idr)}
            </strong>
          </div>
        ))}
      </div>
      <p className="text-[11px] text-slate-600 leading-relaxed">
        Biaya administrasi dipotong dari nominal penarikan yang Anda ajukan.
        Setiap pengajuan diverifikasi dan ditransfer manual oleh tim admin.
      </p>
    </div>
  );
}
