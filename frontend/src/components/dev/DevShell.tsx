"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  TerminalWindow,
  Heartbeat,
  WarningCircle,
  PlugsConnected,
  GitBranch,
  ArrowsClockwise,
  SignOut,
  List,
  X,
  CaretDown,
  CaretRight,
  Sparkle,
} from "@phosphor-icons/react";
import {
  DevAutoRefreshProvider,
  RefreshIntervalMode,
  useDevAutoRefresh,
} from "./DevAutoRefreshContext";

const API_SERVICE_LINKS = [
  { id: "identity", label: "Identity" },
  { id: "category", label: "Kategori" },
  { id: "product", label: "Produk" },
  { id: "service", label: "Jasa" },
  { id: "order-barang", label: "Order Barang" },
  { id: "finance", label: "Keuangan" },
  { id: "order-jasa", label: "Order Jasa" },
  { id: "after-sales", label: "Purnajual" },
  { id: "chat", label: "Chat" },
  { id: "notification", label: "Notifikasi" },
];

function DevShellInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const {
    intervalMode,
    setIntervalMode,
    triggerRefresh,
    topSummary,
    isRefreshingSummary,
  } = useDevAutoRefresh();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [apiMenuOpen, setApiMenuOpen] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);

  const activeServiceParam = searchParams.get("service") || "";
  const isApiTesterRoute = pathname === "/dev/api-tester" || pathname.startsWith("/dev/api-tester/");

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/dev/auth/logout", { method: "POST" });
    } finally {
      router.push("/dev/login");
      router.refresh();
    }
  };

  const primaryItems = [
    {
      href: "/dev/dashboard",
      label: "Riwayat Error",
      icon: <WarningCircle size={18} weight={pathname === "/dev/dashboard" ? "fill" : "regular"} />,
      badge: topSummary.totalUnresolvedErrors,
    },
    {
      href: "/dev/health",
      label: "Status Layanan",
      icon: <Heartbeat size={18} weight={pathname === "/dev/health" ? "fill" : "regular"} />,
      badge: topSummary.downCount + topSummary.degradedCount,
    },
    {
      href: "/dev/tracer",
      label: "Pelacak",
      icon: <GitBranch size={18} weight={pathname === "/dev/tracer" ? "fill" : "regular"} />,
      badge: 0,
    },
    {
      href: "/dev/ai-agent",
      label: "AI Diagnosa",
      icon: <Sparkle size={18} weight={pathname === "/dev/ai-agent" ? "fill" : "regular"} />,
      badge: 0,
    },
  ];

  const renderSidebar = (isMobile: boolean = false) => (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 text-slate-800 select-none">
      {/* Minimal Brand Header */}
      <div className="h-14 px-4 border-b border-slate-100 flex items-center justify-between shrink-0">
        <Link
          href="/dev/dashboard"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2.5 min-w-0"
        >
          <div className="w-8 h-8 rounded-lg bg-[#1D4ED8] flex items-center justify-center text-white shrink-0">
            <TerminalWindow size={18} weight="bold" />
          </div>
          <div className="min-w-0 leading-tight">
            <div className="text-sm font-bold font-display text-slate-900 truncate">
              Servio Dev
            </div>
            <div className="text-[11px] text-slate-500 truncate">
              Panel Pemantauan
            </div>
          </div>
        </Link>
        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Tutup Menu"
            className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {/* Minimalist Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1 custom-scrollbar">
        {primaryItems.slice(0, 2).map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-sm transition-colors ${
                isActive
                  ? "bg-blue-50 text-[#1D4ED8] font-semibold"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-medium"
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className={isActive ? "text-[#1D4ED8]" : "text-slate-400"}>
                  {item.icon}
                </span>
                <span className="truncate">{item.label}</span>
              </div>
              {item.badge > 0 && (
                <span
                  className={`px-1.5 py-0.5 text-[11px] font-semibold rounded-full tabular-nums ${
                    isActive
                      ? "bg-[#1D4ED8] text-white"
                      : item.href === "/dev/health"
                        ? "bg-rose-100 text-rose-700"
                        : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {item.badge > 99 ? "99+" : item.badge}
                </span>
              )}
            </Link>
          );
        })}

        {/* Tes API with collapsible 10-service list */}
        <div className="pt-1">
          <div
            className={`flex items-center justify-between rounded-xl transition-colors ${
              isApiTesterRoute
                ? "bg-blue-50 text-[#1D4ED8] font-semibold"
                : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-medium"
            }`}
          >
            <Link
              href="/dev/api-tester"
              onClick={() => setMobileOpen(false)}
              className="flex-1 flex items-center gap-2.5 px-3 py-2.5 text-sm min-w-0"
            >
              <PlugsConnected
                size={18}
                weight={isApiTesterRoute ? "fill" : "regular"}
                className={isApiTesterRoute ? "text-[#1D4ED8]" : "text-slate-400"}
              />
              <span className="truncate">Tes API</span>
            </Link>
            <button
              type="button"
              onClick={() => setApiMenuOpen((v) => !v)}
              aria-label="Buka daftar layanan Tes API"
              className="p-2 mr-1 rounded-lg hover:bg-black/5 text-slate-400 cursor-pointer"
            >
              {apiMenuOpen ? <CaretDown size={14} /> : <CaretRight size={14} />}
            </button>
          </div>

          {apiMenuOpen && (
            <div className="mt-1 ml-4 pl-3 border-l border-slate-200 space-y-0.5">
              {API_SERVICE_LINKS.map((svc) => {
                const active = isApiTesterRoute && activeServiceParam === svc.id;
                return (
                  <Link
                    key={svc.id}
                    href={`/dev/api-tester?service=${svc.id}`}
                    onClick={() => setMobileOpen(false)}
                    className={`block px-2.5 py-1.5 rounded-lg text-xs transition-colors truncate ${
                      active
                        ? "bg-blue-50 text-[#1D4ED8] font-semibold"
                        : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                    }`}
                  >
                    {svc.label}
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        <div className="my-2 border-t border-slate-100" />

        {primaryItems.slice(2).map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-sm transition-colors ${
                isActive
                  ? "bg-blue-50 text-[#1D4ED8] font-semibold"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-medium"
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className={isActive ? "text-[#1D4ED8]" : "text-slate-400"}>
                  {item.icon}
                </span>
                <span className="truncate">{item.label}</span>
              </div>
            </Link>
          );
        })}
      </nav>

      {/* Clean Footer */}
      <div className="p-3 border-t border-slate-100 shrink-0">
        <div className="px-2.5 mb-2 text-xs text-slate-500 truncate">
          developer@servio.com
        </div>
        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-rose-50 hover:text-rose-700 border border-slate-200 hover:border-rose-200 transition-colors cursor-pointer disabled:opacity-60"
        >
          <SignOut size={15} />
          <span>{loggingOut ? "Keluar..." : "Keluar"}</span>
        </button>
      </div>
    </div>
  );

  const healthDotClass =
    topSummary.downCount > 0
      ? "bg-rose-500"
      : topSummary.degradedCount > 0
        ? "bg-amber-500"
        : "bg-emerald-500";

  return (
    <div className="h-screen max-h-screen overflow-hidden bg-slate-50 text-slate-900 flex">
      {/* Minimalist Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col shrink-0 w-60 h-full z-30">
        {renderSidebar(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[85vw] h-full shadow-xl">
            {renderSidebar(true)}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col h-full overflow-hidden">
        {/* Clean Minimal Header */}
        <header className="shrink-0 h-14 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-3 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka Menu"
              className="lg:hidden p-1.5 rounded-lg text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <List size={20} />
            </button>

            <Link
              href="/dev/health"
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 transition-colors"
            >
              <span className={`w-2 h-2 rounded-full ${healthDotClass}`} />
              <span className="tabular-nums">
                {topSummary.upCount}/{topSummary.totalServices} Layanan Aktif
              </span>
            </Link>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:flex items-center bg-slate-100 border border-slate-200 rounded-lg p-0.5 text-[11px] font-medium">
              {(["5s", "10s", "paused"] as RefreshIntervalMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setIntervalMode(mode)}
                  className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                    intervalMode === mode
                      ? "bg-white text-[#1D4ED8] font-semibold shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {mode === "paused" ? "Jeda" : `${mode}`}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={triggerRefresh}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 transition-colors cursor-pointer"
            >
              <ArrowsClockwise
                size={14}
                className={isRefreshingSummary ? "animate-spin text-[#1D4ED8]" : "text-[#1D4ED8]"}
              />
              <span className="hidden sm:inline">Muat Ulang</span>
            </button>
          </div>
        </header>

        <main className="flex-1 min-h-0 overflow-y-auto p-4 lg:p-6 custom-scrollbar">
          <div className="max-w-[1600px] w-full mx-auto">{children}</div>
        </main>
      </div>
    </div>
  );
}

export function DevShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname === "/dev/login") {
    return <>{children}</>;
  }

  return (
    <DevAutoRefreshProvider>
      <Suspense fallback={<div className="min-h-screen bg-slate-50" />}>
        <DevShellInner>{children}</DevShellInner>
      </Suspense>
    </DevAutoRefreshProvider>
  );
}
