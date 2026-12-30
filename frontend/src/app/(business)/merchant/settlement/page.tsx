"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight } from "@phosphor-icons/react";

/**
 * Legacy route compatibility: /merchant/settlement previously rendered local mock settlement cycles.
 * Consolidated to canonical Finance & S-Pay ledger (/merchant/spay?tab=WITHDRAWALS).
 */
export default function MerchantSettlementRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/merchant/spay?tab=WITHDRAWALS");
  }, [router]);

  return (
    <div className="max-w-lg py-12 space-y-3 font-body">
      <h1 className="type-h2 text-neutral-dark">Mengalihkan ke Keuangan &amp; Pencairan</h1>
      <p className="text-sm text-neutral-slate leading-relaxed">
        Riwayat pencairan, dana tertahan, mutasi saldo, dan rekening bank toko kini terpusat di menu Keuangan S-Pay menggunakan data aktual dari layanan Keuangan.
      </p>
      <Link
        href="/merchant/spay?tab=WITHDRAWALS"
        className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-lg bg-primary hover:bg-primary-dark text-white text-sm font-semibold"
      >
        <span>Buka Keuangan &amp; Pencairan</span>
        <ArrowRight size={15} weight="bold" aria-hidden="true" />
      </Link>
    </div>
  );
}
