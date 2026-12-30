"use client";

import React from "react";
import { useParams } from "next/navigation";
import { ProviderServiceFormPage } from "@/components/provider/services/ProviderServiceFormPage";

export default function EditProviderServicePage() {
  const params = useParams();
  const serviceId = decodeURIComponent(String(params?.serviceId || ""));
  return <ProviderServiceFormPage mode="edit" serviceId={serviceId} />;
}
