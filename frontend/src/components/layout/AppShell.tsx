"use client";

import React, { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import { useActiveRole } from "@/context/RoleContext";
import { Navbar } from "@/components/navigation/Navbar";
import { RoleSidebar } from "@/components/navigation/RoleSidebar";
import { BottomNav } from "@/components/navigation/BottomNav";
import { Footer } from "@/components/layout/Footer";

interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const { activeRole, isPublicGuest, user } = useActiveRole();
  const pathname = usePathname();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [providerClosedOverride, setProviderClosedOverride] = useState(false);

  // Close mobile sidebar drawer whenever route changes without triggering cascading effect render
  const [prevPathname, setPrevPathname] = useState(pathname);
  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    setMobileSidebarOpen(false);
  }

  const isAuthPage = pathname?.startsWith("/auth/") || pathname === "/login" || pathname === "/register";

  const isOperationalRoute = Boolean(
    pathname?.startsWith("/provider/") ||
    pathname === "/provider" ||
    pathname?.startsWith("/business/provider") ||
    pathname?.startsWith("/worker") ||
    pathname?.startsWith("/ceo") ||
    pathname?.startsWith("/executive") ||
    pathname?.startsWith("/ops") ||
    pathname?.startsWith("/admin") ||
    pathname?.startsWith("/staff") ||
    pathname?.startsWith("/merchant/") ||
    pathname === "/merchant" ||
    pathname?.startsWith("/supplier") ||
    pathname?.startsWith("/finance") ||
    pathname?.startsWith("/support")
  );

  const isProviderRoute = Boolean(
    pathname?.startsWith("/provider/") || pathname === "/provider" || pathname?.startsWith("/business/provider")
  );

  useEffect(() => {
    if (!isProviderRoute) {
      setProviderClosedOverride(false);
      return;
    }
    const stored = typeof window !== "undefined" ? localStorage.getItem("servio_provider_store_status") : null;
    const fromUser =
      (user.activeOrganization?.operational_status as string | undefined) ||
      ((user.businessProfile as { operationalStatus?: string } | undefined)?.operationalStatus);
    setProviderClosedOverride((stored || fromUser) === "TEMPORARY_CLOSED");
  }, [isProviderRoute, user.activeOrganization?.operational_status, user.businessProfile]);

  const isProviderClosed = isProviderRoute && providerClosedOverride;

  const isCustomer = !isOperationalRoute && !isPublicGuest && activeRole === "CUSTOMER" && !isAuthPage;
  const isWorker = (pathname?.startsWith("/worker") || (!isPublicGuest && activeRole === "WORKER_TECHNICIAN")) && !isAuthPage;
  // Dashboard sidebar only rendered on operational management routes
  const isDashboardRole = isOperationalRoute && !isAuthPage;

  const handleToggleSidebar = () => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setMobileSidebarOpen((prev) => !prev);
    } else {
      setSidebarCollapsed((prev) => !prev);
    }
  };

  const isChatRoute = Boolean(
    pathname === "/chat" ||
    pathname?.startsWith("/chat/") ||
    pathname === "/provider/chat" ||
    pathname?.startsWith("/provider/chat/") ||
    pathname === "/worker/chat" ||
    pathname?.startsWith("/worker/chat/") ||
    pathname === "/merchant/chat" ||
    pathname?.startsWith("/merchant/chat/")
  );

  // Transactional, catalog, storefront, and homepage pages that manage their own full-bleed canvas
  const isHomeRoute = pathname === "/";
  const isFullBleed =
    isHomeRoute ||
    pathname?.startsWith("/completion") ||
    pathname?.startsWith("/proof") ||
    pathname?.startsWith("/checkout") ||
    pathname?.startsWith("/payments") ||
    pathname?.startsWith("/returns/new") ||
    pathname?.startsWith("/products") ||
    pathname?.startsWith("/services") ||
    pathname?.startsWith("/merchants") ||
    pathname?.startsWith("/providers") ||
    pathname?.startsWith("/warranties") ||
    pathname?.startsWith("/orders") ||
    pathname?.startsWith("/profile") ||
    pathname?.startsWith("/categories") ||
    pathname?.startsWith("/faq") ||
    pathname?.startsWith("/contact") ||
    pathname?.startsWith("/how-it-works") ||
    pathname?.startsWith("/favorites") ||
    pathname?.startsWith("/recommendations") ||
    pathname?.startsWith("/history") ||
    pathname?.startsWith("/loyalty") ||
    pathname?.startsWith("/maintenance") ||
    pathname === "/cart" ||
    pathname?.startsWith("/cart") ||
    isChatRoute;

  const isAiDiscoveryPage = Boolean(
    pathname === "/smart-discovery" || pathname?.startsWith("/smart-discovery")
  );

  // Check if current route is a store detail page (provider/jasa or merchant/barang storefront)
  const isStoreDetailPage = Boolean(
    pathname?.startsWith("/providers/") ||
    pathname?.startsWith("/merchants/")
  );

  const isDetailRoute = Boolean(
    pathname?.startsWith("/products/") ||
    pathname?.startsWith("/services/") ||
    pathname?.startsWith("/orders/") ||
    pathname?.startsWith("/warranties/") ||
    pathname?.startsWith("/providers/") ||
    pathname?.startsWith("/merchants/") ||
    pathname?.startsWith("/bookings/") ||
    pathname?.startsWith("/payments/") ||
    pathname?.startsWith("/tracking/") ||
    pathname?.startsWith("/returns/") ||
    pathname?.startsWith("/complaints/") ||
    pathname?.startsWith("/reviews/") ||
    pathname?.startsWith("/proof/") ||
    pathname?.startsWith("/completion/") ||
    pathname?.startsWith("/quotations/") ||
    pathname?.startsWith("/checkout")
  );

  const hasBottomNav =
    !isPublicGuest &&
    (isCustomer || isWorker) &&
    !isDetailRoute &&
    !isAiDiscoveryPage &&
    !isChatRoute;

  const showFooter =
    !isOperationalRoute &&
    !isChatRoute &&
    !isAiDiscoveryPage &&
    !isStoreDetailPage &&
    !isProviderClosed &&
    !isAuthPage;

  const isBusinessWorkspace = Boolean(
    pathname?.startsWith("/merchant/") ||
    pathname === "/merchant" ||
    pathname?.startsWith("/business/merchant") ||
    pathname?.startsWith("/provider/") ||
    pathname === "/provider" ||
    pathname?.startsWith("/business/provider")
  );

  return (
    <div
      className={`${isBusinessWorkspace ? "bg-workspace" : "bg-white"} flex flex-col selection:bg-sky selection:text-primary ${
        isChatRoute || isAiDiscoveryPage
          ? "h-[100dvh] max-h-[100dvh] overflow-hidden"
          : "min-h-[100dvh]"
      } ${isProviderClosed ? "overflow-hidden" : ""}`}
    >
      {/* Top Navbar: Disembunyikan di halaman detail etalase toko & halaman diagnosa AI */}
      {!isStoreDetailPage && !isAiDiscoveryPage && (
        <Navbar
          onToggleSidebar={handleToggleSidebar}
          isMobileSidebarOpen={mobileSidebarOpen}
          hideSidebarToggle={isProviderClosed || !isDashboardRole}
        />
      )}

      {/* Main Layout Body */}
      <div className={`flex-1 flex w-full ${isChatRoute || isAiDiscoveryPage ? "min-h-0 overflow-hidden" : ""}`}>
        {/* Sidebar for Dashboard roles: Disembunyikan saat Toko Tutup */}
        {isDashboardRole && !isProviderClosed && (
          <RoleSidebar
            isCollapsed={sidebarCollapsed}
            onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
            isOpenMobile={mobileSidebarOpen}
            onCloseMobile={() => setMobileSidebarOpen(false)}
          />
        )}

        {/* Content Viewport */}
        <main
          className={`flex-1 flex flex-col min-w-0 transition-all ${
            isChatRoute || isAiDiscoveryPage
              ? "p-0 min-h-0 overflow-hidden"
              : isProviderClosed
              ? "p-0 overflow-hidden"
              : isFullBleed
              ? hasBottomNav
                ? "p-0 pb-16 md:pb-0"
                : "p-0"
              : isCustomer
              ? hasBottomNav
                ? "pb-20 md:pb-8"
                : "pb-6 md:pb-8"
              : isWorker
              ? hasBottomNav
                ? "pb-20 md:pb-12"
                : "pb-6 md:pb-12"
              : "pb-10"
          }`}
        >
          {isFullBleed || isProviderClosed || isAiDiscoveryPage ? (
            <div className={`flex-1 w-full ${isChatRoute || isAiDiscoveryPage || isProviderClosed ? "h-full min-h-0 flex flex-col overflow-hidden" : "overflow-x-clip"}`}>{children}</div>
          ) : isDashboardRole ? (
            <div className="flex-1 w-full px-4 py-4 sm:px-6 sm:py-5 lg:px-8 lg:py-6">
              {children}
            </div>
          ) : (
            <div className="flex-1 max-w-7xl w-full mx-auto px-3 py-4 sm:px-6 sm:py-5 lg:px-8 lg:py-6">
              {children}
            </div>
          )}
        </main>
      </div>

      {/* Footer Navigasi & Informasi Publik/Pelanggan */}
      {showFooter && (
        <div className={isCustomer ? "hidden md:block" : ""}>
          <Footer />
        </div>
      )}

      {/* Mobile Bottom Navigation for Customer & Worker */}
      <BottomNav />
    </div>
  );
}
