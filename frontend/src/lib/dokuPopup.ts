"use client";

declare global {
  interface Window {
    loadJokulCheckout?: (paymentUrl: string) => void;
  }
}

const DOKU_SANDBOX_SCRIPT =
  "https://sandbox.doku.com/jokul-checkout-js/v1/jokul-checkout-1.0.0.js";
const DOKU_PRODUCTION_SCRIPT =
  "https://jokul.doku.com/jokul-checkout-js/v1/jokul-checkout-1.0.0.js";

const scriptLoadPromises: Record<string, Promise<boolean>> = {};

function getDokuSdkUrl(paymentUrl: string): string {
  try {
    const host = new URL(paymentUrl).hostname.toLowerCase();
    if (host.includes("sandbox") || host.includes("staging")) {
      return DOKU_SANDBOX_SCRIPT;
    }
  } catch {
    // Fallback to production URL detection check
    if (paymentUrl.toLowerCase().includes("sandbox")) {
      return DOKU_SANDBOX_SCRIPT;
    }
  }
  return DOKU_PRODUCTION_SCRIPT;
}

function loadScript(src: string): Promise<boolean> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return Promise.resolve(false);
  }
  if (typeof window.loadJokulCheckout === "function") {
    return Promise.resolve(true);
  }
  if (src in scriptLoadPromises) {
    return scriptLoadPromises[src];
  }

  const existing = document.querySelector<HTMLScriptElement>(
    `script[src="${src}"]`
  );
  if (existing) {
    const promise = new Promise<boolean>((resolve) => {
      if (typeof window.loadJokulCheckout === "function") {
        resolve(true);
        return;
      }
      existing.addEventListener("load", () =>
        resolve(typeof window.loadJokulCheckout === "function")
      );
      existing.addEventListener("error", () => resolve(false));
      setTimeout(() => resolve(typeof window.loadJokulCheckout === "function"), 5000);
    });
    scriptLoadPromises[src] = promise;
    return promise;
  }

  const promise = new Promise<boolean>((resolve) => {
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.onload = () => resolve(typeof window.loadJokulCheckout === "function");
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });

  scriptLoadPromises[src] = promise;
  return promise;
}

/**
 * Opens DOKU Hosted Checkout as an overlay pop-up using DOKU Jokul Checkout JS.
 * Falls back cleanly to a new browser popup/tab if the SDK cannot load.
 */
export async function openDokuCheckoutPopup(
  paymentUrl?: string | null
): Promise<"popup" | "tab" | "invalid"> {
  const url = (paymentUrl || "").trim();
  if (!url || (!url.startsWith("https://") && !url.startsWith("http://"))) {
    return "invalid";
  }

  const sdkUrl = getDokuSdkUrl(url);
  const loaded = await loadScript(sdkUrl);

  if (loaded && typeof window.loadJokulCheckout === "function") {
    try {
      window.loadJokulCheckout(url);
      return "popup";
    } catch {
      // Fallback below
    }
  }

  // Clean fallback: centered popup window or new tab
  const popup = window.open(
    url,
    "servio_doku_checkout",
    "width=520,height=740,scrollbars=yes,resizable=yes"
  );
  if (popup) {
    return "tab";
  }
  window.location.href = url;
  return "tab";
}
