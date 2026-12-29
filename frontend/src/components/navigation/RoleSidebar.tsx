"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useActiveRole } from "@/context/RoleContext";
import { CANONICAL_NAVIGATION, CANONICAL_NAVIGATION_SECTIONS } from "@/config/navigation";
import { UserRole } from "@/types/auth";
import { X, SignOut, CaretLeft, CaretRight } from "@phosphor-icons/react";
import { useWorkerPhoto } from "@/features/worker/workerPhotoHelper";

interface RoleSidebarProps {
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  isOpenMobile?: boolean;
  onCloseMobile?: () => void;
}

export function RoleSidebar({
  isCollapsed,
  onToggleCollapse,
  isOpenMobile,
  onCloseMobile,
}: RoleSidebarProps) {
  const { activeRole, user, logout } = useActiveRole();
  const liveWorkerPhoto = useWorkerPhoto(user?.id);
  const isWorkerRole = activeRole === "WORKER_TECHNICIAN";
  const userPhoto =
    (isWorkerRole ? liveWorkerPhoto : null) ||
    user.avatar ||
    user.personalProfile?.avatar ||
    (user.avatarUrl && user.avatarUrl !== "/brand/logo.png" ? user.avatarUrl : null);
  const pathname = usePathname();

  const resolveItemBadge = (item: { id: string; badge?: string }) => {
    return item.badge;
  };

  // Close mobile drawer when Escape key is pressed
  useEffect(() => {
    if (!isOpenMobile) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onCloseMobile?.();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpenMobile, onCloseMobile]);

  // Lock body scroll when mobile drawer is open to prevent background bleed
  useEffect(() => {
    if (isOpenMobile) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpenMobile]);

  function resolveRouteRole(path?: string): UserRole | null {
    if (!path) return null;
    if (path.startsWith("/provider") || path.startsWith("/business/provider")) return "SERVICE_PROVIDER";
    if (path.startsWith("/worker") || path.startsWith("/business/worker")) return "WORKER_TECHNICIAN";
    if (path.startsWith("/ceo") || path.startsWith("/executive") || path.startsWith("/ops/executive")) return "CEO_PRODUCT_OWNER";
    if (path.startsWith("/ops") || path.startsWith("/admin") || path.startsWith("/staff")) return "ADMIN_OPERATIONS";
    if (path.startsWith("/merchant/") || path === "/merchant" || path.startsWith("/business/merchant")) return "MERCHANT";
    if (path.startsWith("/supplier") || path.startsWith("/business/supplier")) return "SUPPLIER";
    if (path.startsWith("/support")) return "CUSTOMER_SUPPORT";
    if (path.startsWith("/finance")) return "FINANCE_PAYMENT_OPS";
    return null;
  }

  const routeRole = resolveRouteRole(pathname);
  const effectiveRole: UserRole = activeRole !== "CUSTOMER" ? activeRole : (routeRole || activeRole);

  // For customer role without operational route, sidebar is not used
  if (effectiveRole === "CUSTOMER") {
    return null;
  }

  const sections = CANONICAL_NAVIGATION_SECTIONS[effectiveRole];
  const flatItems = CANONICAL_NAVIGATION[effectiveRole] || [];

  const isItemActive = (href: string) => {
    if (pathname === href) return true;
    const cleanHref = href.replace(/^\/business/, "").replace(/^\/ops/, "").replace(/^\/executive/, "");
    const cleanPath = (pathname || "").replace(/^\/business/, "").replace(/^\/ops/, "").replace(/^\/executive/, "");
    return cleanPath === cleanHref;
  };

  return (
    <>
      {/* ========================================================================= */}
      {/* 1. DESKTOP STICKY ASIDE SIDEBAR (Hidden on Mobile < md)                    */}
      {/* ========================================================================= */}
      <aside
        className={`hidden md:flex flex-col self-start sticky top-16 h-[calc(100dvh-4rem)] border-r border-slate-200 bg-white transition-all duration-200 z-30 shrink-0 select-none overflow-hidden ${
          isCollapsed ? "w-20" : "w-64"
        }`}
      >
        {/* Sidebar Header / Role Context Info */}
        <div className="p-4 border-b border-slate-100 flex items-center justify-between shrink-0 gap-2">
          {!isCollapsed ? (
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 mb-1.5">
                <Image
                  src="/brand/logo.png"
                  alt="SERVIO Logo"
                  width={28}
                  height={21}
                  className="h-5 w-auto object-contain shrink-0"
                />
                <span className="font-brand-latin text-2xl font-bold text-slate-900 leading-none select-none tracking-tight pt-0.5">
                  Servio
                </span>
              </div>
              <p className="text-[11px] uppercase font-semibold text-neutral-muted tracking-wider">
                Workspace
              </p>
              <p
                className="text-sm font-bold text-neutral-dark font-display truncate"
                suppressHydrationWarning
              >
                {user.organizationName || effectiveRole.replace(/_/g, " ")}
              </p>
            </div>
          ) : (
            <div className="mx-auto flex flex-col items-center">
              <Image
                src="/brand/logo.png"
                alt="SERVIO Logo"
                width={28}
                height={21}
                className="h-6 w-auto object-contain"
              />
            </div>
          )}
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-expanded={!isCollapsed}
            aria-label={isCollapsed ? "Perluas sidebar" : "Perkecil sidebar"}
            className="min-w-[36px] min-h-[36px] p-2 rounded-lg text-neutral-slate hover:text-neutral-dark hover:bg-slate-100 transition-colors ml-auto flex items-center justify-center shrink-0"
            title={isCollapsed ? "Perluas Sidebar" : "Perkecil Sidebar"}
          >
            {isCollapsed ? <CaretRight size={16} weight="bold" /> : <CaretLeft size={16} weight="bold" />}
          </button>
        </div>

        {/* Nav Items List */}
        <div className="flex-1 overflow-y-auto py-3 px-2.5 space-y-3 custom-scrollbar">
          {sections ? (
            sections.map((section) => (
              <div key={section.id} className="space-y-1">
                {!isCollapsed && (
                  <p className="px-3 pt-2 pb-1 text-[11px] font-semibold text-neutral-muted uppercase tracking-wider">
                    {section.title}
                  </p>
                )}
                {isCollapsed && <div className="border-t border-slate-100 my-1" />}
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const active = isItemActive(item.href);

                  return (
                    <Link
                      key={item.id}
                      href={item.href}
                      prefetch={false}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] min-h-[40px] transition-colors ${
                        active
                          ? "bg-primary text-white font-semibold"
                          : "text-neutral-slate hover:bg-slate-100 hover:text-neutral-dark font-medium"
                      }`}
                      title={item.label}
                    >
                      <Icon
                        size={20}
                        weight={active ? "fill" : "duotone"}
                        className={active ? "text-white shrink-0" : "text-neutral-slate shrink-0"}
                      />
                      {!isCollapsed && (
                        <span className="truncate flex-1 font-body">{item.label}</span>
                      )}
                      {!isCollapsed && resolveItemBadge(item) && (
                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                            active
                              ? "bg-white/20 text-white"
                              : "bg-rose-50 text-secondary-dark border border-rose-200"
                          }`}
                        >
                          {resolveItemBadge(item)}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            ))
          ) : (
            <div className="space-y-1">
              {flatItems.map((item) => {
                const Icon = item.icon;
                const active = isItemActive(item.href);

                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    prefetch={false}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] min-h-[40px] transition-colors ${
                      active
                        ? "bg-primary text-white font-semibold"
                        : "text-neutral-slate hover:bg-slate-100 hover:text-neutral-dark font-medium"
                    }`}
                    title={item.label}
                  >
                    <Icon
                      size={20}
                      weight={active ? "fill" : "duotone"}
                      className={active ? "text-white shrink-0" : "text-neutral-slate shrink-0"}
                    />
                    {!isCollapsed && (
                      <span className="truncate flex-1 font-body">{item.label}</span>
                    )}
                    {!isCollapsed && item.badge && (
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                          active
                            ? "bg-white/20 text-white"
                            : "bg-rose-50 text-secondary-dark border border-rose-200"
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {/* Sidebar Footer */}
        <div className="p-3 border-t border-slate-100 text-xs text-neutral-muted shrink-0">
          {!isCollapsed ? (
            <div className="space-y-2">
              <div className="space-y-0.5">
                <p className="font-semibold text-neutral-dark truncate" suppressHydrationWarning>
                  {user.name}
                </p>
                <p className="text-xs truncate text-neutral-slate" suppressHydrationWarning>
                  {user.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => logout()}
                aria-label="Keluar dari akun"
                className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 hover:border-rose-300 bg-white hover:bg-rose-50 text-neutral-slate hover:text-secondary-dark transition font-semibold text-xs min-h-[40px]"
                title="Keluar / Logout"
              >
                <SignOut size={15} />
                <span>Keluar / Logout</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <div className="w-8 h-8 mx-auto rounded-full bg-primary text-white flex items-center justify-center font-bold text-xs overflow-hidden shrink-0">
                {userPhoto ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={userPhoto}
                    alt={user.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  user.name.charAt(0)
                )}
              </div>
              <button
                type="button"
                onClick={() => logout()}
                aria-label="Keluar dari akun"
                className="p-2 rounded-lg border border-slate-200 hover:border-rose-300 bg-white hover:bg-rose-50 text-neutral-slate hover:text-secondary-dark transition min-w-[36px] min-h-[36px] flex items-center justify-center"
                title="Keluar / Logout"
              >
                <SignOut size={15} />
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* ========================================================================= */}
      {/* 2. MOBILE RESPONSIVE DRAWER & BACKDROP (Rendered when isOpenMobile = true) */}
      {/* ========================================================================= */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-50 md:hidden">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-neutral-dark/50 transition-opacity animate-in fade-in duration-200"
            onClick={onCloseMobile}
            aria-hidden="true"
          />

          {/* Drawer Panel */}
          <aside
            className="fixed inset-y-0 left-0 w-72 max-w-[85vw] bg-white flex flex-col shadow-servio-lg z-10 animate-in slide-in-from-left duration-200 border-r border-slate-200 select-none pb-safe"
            aria-label="Navigasi Workspace Mobile"
          >
            {/* Header with Workspace Info & Close Button */}
            <div className="p-4 border-b border-slate-100 flex items-center justify-between shrink-0 bg-white">
              <div className="min-w-0 flex-1 mr-2">
                <div className="flex items-center gap-2 mb-1.5">
                  <Image
                    src="/brand/logo.png"
                    alt="SERVIO Logo"
                    width={28}
                    height={21}
                    className="h-5 w-auto object-contain shrink-0"
                  />
                  <span className="font-brand-latin text-2xl font-bold text-slate-900 leading-none select-none tracking-tight pt-0.5">
                    Servio
                  </span>
                </div>
                <p className="text-[11px] uppercase font-semibold text-neutral-muted tracking-wider">
                  Workspace
                </p>
                <p
                  className="text-sm font-bold text-neutral-dark font-display truncate"
                  suppressHydrationWarning
                >
                  {user.organizationName || effectiveRole.replace(/_/g, " ")}
                </p>
              </div>
              <button
                type="button"
                onClick={onCloseMobile}
                className="p-2 rounded-lg text-neutral-slate hover:text-neutral-dark hover:bg-slate-100 transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center"
                aria-label="Tutup navigasi"
              >
                <X size={20} weight="bold" />
              </button>
            </div>

            {/* Nav Items List */}
            <div className="flex-1 overflow-y-auto py-3 px-3 space-y-4">
              {sections ? (
                sections.map((section) => (
                  <div key={section.id} className="space-y-1">
                    <p className="px-3 pt-1 pb-1 text-[11px] font-semibold text-neutral-muted uppercase tracking-wider">
                      {section.title}
                    </p>
                    {section.items.map((item) => {
                      const Icon = item.icon;
                      const active = isItemActive(item.href);

                      return (
                        <Link
                          key={item.id}
                          href={item.href}
                          prefetch={true}
                          onClick={onCloseMobile}
                          className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] min-h-[44px] transition-colors ${
                            active
                              ? "bg-primary text-white font-semibold"
                              : "text-neutral-slate hover:bg-slate-100 hover:text-neutral-dark font-medium"
                          }`}
                        >
                          <Icon
                            size={20}
                            weight={active ? "fill" : "duotone"}
                            className={active ? "text-white shrink-0" : "text-neutral-slate shrink-0"}
                          />
                          <span className="truncate flex-1 font-body">{item.label}</span>
                          {resolveItemBadge(item) && (
                            <span
                              className={`text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                                active
                                  ? "bg-white/20 text-white"
                                  : "bg-rose-50 text-secondary-dark border border-rose-200"
                              }`}
                            >
                              {resolveItemBadge(item)}
                            </span>
                          )}
                        </Link>
                      );
                    })}
                  </div>
                ))
              ) : (
                <div className="space-y-1">
                  {flatItems.map((item) => {
                    const Icon = item.icon;
                    const active = isItemActive(item.href);

                    return (
                      <Link
                        key={item.id}
                        href={item.href}
                        prefetch={true}
                        onClick={onCloseMobile}
                        className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] min-h-[44px] transition-colors ${
                          active
                            ? "bg-primary text-white font-semibold"
                            : "text-neutral-slate hover:bg-slate-100 hover:text-neutral-dark font-medium"
                        }`}
                      >
                        <Icon
                          size={20}
                          weight={active ? "fill" : "duotone"}
                          className={active ? "text-white shrink-0" : "text-neutral-slate shrink-0"}
                        />
                        <span className="truncate flex-1 font-body">{item.label}</span>
                        {item.badge && (
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                              active
                                ? "bg-white/20 text-white"
                                : "bg-rose-50 text-secondary-dark border border-rose-200"
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Drawer Footer */}
            <div className="p-3.5 border-t border-slate-100 bg-white shrink-0 flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <div className="w-9 h-9 rounded-full bg-primary text-white font-bold flex items-center justify-center text-xs shrink-0 overflow-hidden">
                  {userPhoto ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={userPhoto}
                      alt={user.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    user.name.charAt(0)
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p
                    className="font-semibold text-xs text-neutral-dark truncate leading-tight"
                    suppressHydrationWarning
                  >
                    {user.name}
                  </p>
                  <p
                    className="text-xs text-neutral-slate capitalize leading-tight truncate"
                    suppressHydrationWarning
                  >
                    {effectiveRole.toLowerCase().replace(/_/g, " ")}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onCloseMobile?.();
                  logout();
                }}
                aria-label="Keluar dari akun"
                className="min-w-[44px] min-h-[44px] p-2 rounded-lg border border-slate-200 hover:border-rose-300 bg-white hover:bg-rose-50 text-neutral-slate hover:text-secondary-dark transition shrink-0 flex items-center justify-center"
                title="Keluar / Logout"
              >
                <SignOut size={18} />
              </button>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
