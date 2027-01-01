"use client";

import { openDokuCheckoutPopup } from "./dokuPopup";

/**
 * Provider-neutral Hosted Checkout launcher.
 * - For FluxPay URLs (`pay.fluxpay.id` / `sandbox.fluxpay.id`), opens cleanly in a new tab / same window fallback.
 * - For legacy DOKU URLs (`doku.com`), delegates to existing Jokul Checkout popup.
 */
export async function openHostedCheckout(
  checkoutUrl?: string | null,
  provider?: string | null
): Promise<"popup" | "tab" | "invalid"> {
  const url = (checkoutUrl || "").trim();
  if (!url || (!url.startsWith("https://") && !url.startsWith("http://"))) {
    return "invalid";
  }

  const normalizedProvider = (provider || "").toUpperCase();
  const isDokuUrl =
    normalizedProvider === "DOKU" || url.toLowerCase().includes("doku.com");

  if (isDokuUrl) {
    return openDokuCheckoutPopup(url);
  }

  // Hosted Checkout (FluxPay or other external redirect URL)
  const popup = window.open(url, "_blank", "noopener,noreferrer");
  if (popup) {
    return "tab";
  }
  window.location.href = url;
  return "tab";
}
