"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import type { RegistrationFamily, BusinessType } from "@/components/features/auth/RegisterTypes";
import {
  RegisterFamilySelector,
  BusinessTypeSelector,
} from "@/components/features/auth/RegisterSelectors";
import { CustomerRegisterFlow } from "@/components/features/auth/CustomerRegisterFlow";
import { BusinessRegisterFlow } from "@/components/features/auth/BusinessRegisterFlow";

function RegisterContent() {
  const searchParams = useSearchParams();
  const initialType = searchParams.get("type");

  const [family, setFamily] = useState<RegistrationFamily>("SELECT");
  const [businessType, setBusinessType] = useState<BusinessType>("SERVICE_PROVIDER");

  useEffect(() => {
    if (initialType === "customer") {
      setFamily("CUSTOMER");
    } else if (initialType === "business") {
      setFamily("BUSINESS_SELECT");
    } else if (initialType === "provider") {
      setBusinessType("SERVICE_PROVIDER");
      setFamily("BUSINESS_FLOW");
    } else if (initialType === "merchant") {
      setBusinessType("MERCHANT");
      setFamily("BUSINESS_FLOW");
    } else if (initialType === "supplier") {
      setBusinessType("SUPPLIER");
      setFamily("BUSINESS_FLOW");
    }
  }, [initialType]);

  // Pulihkan sesi OTP jika halaman ter-refresh (1 jam)
  useEffect(() => {
    try {
      const storedCust = sessionStorage.getItem("servio_pending_verification");
      if (storedCust) {
        const parsed = JSON.parse(storedCust);
        if (Date.now() - (parsed.timestamp || 0) < 60 * 60 * 1000 && parsed.email) {
          setFamily("CUSTOMER");
          return;
        }
      }
      const storedBiz = sessionStorage.getItem("servio_pending_biz_verification");
      if (storedBiz) {
        const parsedBiz = JSON.parse(storedBiz);
        if (Date.now() - (parsedBiz.timestamp || 0) < 60 * 60 * 1000 && parsedBiz.bizAccount?.email) {
          if (parsedBiz.businessType) setBusinessType(parsedBiz.businessType);
          setFamily("BUSINESS_FLOW");
        }
      }
    } catch {
      // Ignore storage read error
    }
  }, []);

  const handleSelectBusinessType = (type: BusinessType) => {
    setBusinessType(type);
    setFamily("BUSINESS_FLOW");
  };

  return (
    <div className="min-h-[100dvh] bg-white py-8 sm:py-10 px-4 sm:px-6">
      <div className="max-w-2xl mx-auto">
        {family === "SELECT" && (
          <RegisterFamilySelector
            onSelectCustomer={() => setFamily("CUSTOMER")}
            onSelectBusiness={() => setFamily("BUSINESS_SELECT")}
          />
        )}

        {family === "BUSINESS_SELECT" && (
          <BusinessTypeSelector
            onBack={() => setFamily("SELECT")}
            onSelectType={handleSelectBusinessType}
          />
        )}

        {family === "CUSTOMER" && (
          <CustomerRegisterFlow onBackToSelect={() => setFamily("SELECT")} />
        )}

        {family === "BUSINESS_FLOW" && (
          <BusinessRegisterFlow
            initialBusinessType={businessType}
            onChangeType={() => setFamily("BUSINESS_SELECT")}
          />
        )}
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[100dvh] bg-white flex items-center justify-center text-sm text-neutral-slate">
          Memuat formulir pendaftaran...
        </div>
      }
    >
      <RegisterContent />
    </Suspense>
  );
}
