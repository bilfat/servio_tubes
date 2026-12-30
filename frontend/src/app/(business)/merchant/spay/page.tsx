"use client";

import React, { Suspense } from "react";
import { MerchantSPayView } from "@/components/features/spay/MerchantSPayView";

export default function MerchantSPayPage() {
  return (
    <Suspense
      fallback={
        <div className="h-64 rounded-xl border border-slate-200 bg-white animate-pulse" />
      }
    >
      <div className="w-full">
        <MerchantSPayView />
      </div>
    </Suspense>
  );
}
