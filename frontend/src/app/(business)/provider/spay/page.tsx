"use client";

import React, { Suspense } from "react";
import { ProviderSPayView } from "@/components/features/spay/ProviderSPayView";

export default function ProviderSPayPage() {
  return (
    <Suspense
      fallback={
        <div className="h-64 rounded-xl border border-slate-200 bg-white animate-pulse" />
      }
    >
      <div className="w-full">
        <ProviderSPayView />
      </div>
    </Suspense>
  );
}
