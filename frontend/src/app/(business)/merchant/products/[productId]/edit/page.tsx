"use client";

import React from "react";
import { useParams } from "next/navigation";
import { MerchantProductFormPage } from "@/components/merchant/products/MerchantProductFormPage";

export default function EditMerchantProductPage() {
  const params = useParams();
  const productId = decodeURIComponent(String(params?.productId || ""));
  return <MerchantProductFormPage mode="edit" productId={productId} />;
}
