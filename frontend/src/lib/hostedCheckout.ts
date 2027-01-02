"use client";

import { openDokuCheckoutPopup } from "./dokuPopup";

/**
 * Provider-neutral Hosted Checkout launcher.
 * - On mobile browsers (iOS Safari / Android Chrome): navigates same-tab (`window.location.href`)
 *   so mobile popup blockers never silently block redirects triggered after async API calls.
 * - On desktop: opens in a new tab (with same-tab fallback if blocked).
 * - For legacy DOKU URLs (`doku.com`), delegates to existing Jokul Checkout popup.
 */
function isMobileBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
}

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

  if (isMobileBrowser()) {
    window.location.href = url;
    return "tab";
  }

  // Hosted Checkout on desktop (FluxPay or other external redirect URL)
  const popup = window.open(url, "_blank", "noopener,noreferrer");
  if (popup) {
    return "tab";
  }
  window.location.href = url;
  return "tab";
}
