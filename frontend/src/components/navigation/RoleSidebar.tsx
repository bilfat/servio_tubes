"use client";

import React, { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useActiveRole } from "@/context/RoleContext";
import {
  CANONICAL_NAVIGATION,
  CANONICAL_NAVIGATION_SECTIONS,
  NavigationItem,
} from "@/config/navigation";
import { UserRole } from "@/types/auth";
import { formatRoleLabel } from "@/components/business/BusinessDomainLabels";
import { X, SignOut, CaretLeft, CaretRight, CaretDown } from "@phosphor-icons/react";
import { useWorkerPhoto } from "@/features/worker/workerPhotoHelper";

interface RoleSidebarProps {
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  isOpenMobile?: boolean;
  onCloseMobile?: () => void;
}

function splitHref(href: string): { path: string; params: URLSearchParams } {
  const [path, query = ""] = href.split("?");
  return { path, params: new URLSearchParams(query) };
}

function matchesRouteAndQuery(
  href: string,
  pathname: string,
  currentSearch: URLSearchParams,
  hasSiblingsWithSamePath: boolean,
  isDefaultSibling: boolean
): boolean {
  const { path: targetPath, params: targetParams } = splitHref(href);
  const cleanTarget = targetPath
    .replace(/^\/business/, "")
    .replace(/^\/ops/, "")
    .replace(/^\/executive/, "");
  const cleanCurrent = (pathname || "")
    .replace(/^\/business/, "")
    .replace(/^\/ops/, "")
    .replace(/^\/executive/, "");

  // Match exact or nested detail routes (e.g. /provider/orders/[id], /merchant/products/new)
  const isPathMatch =
    cleanCurrent === cleanTarget ||
    (cleanTarget !== "/" &&
      cleanTarget !== "/merchant/dashboard" &&
      cleanTarget !== "/provider/dashboard" &&
      cleanCurrent.startsWith(cleanTarget + "/"));

  if (!isPathMatch) return false;

  const targetEntries = Array.from(targetParams.entries());
  if (targetEntries.length > 0) {
    return targetEntries.every(([k, v]) => currentSearch.get(k) === v);
  }

  // If this child has no query params, only match when no conflicting tab param is active
  if (hasSiblingsWithSamePath && isDefaultSibling) {
    const activeTab = currentSearch.get("tab");
    if (!activeTab) return true;
    // Let sibling links with ?tab=... own their tab values
    return false;
  }

  return true;
}

function isGroupOrDescendantActive(
  item: NavigationItem,
  pathname: string,
  currentSearch: URLSearchParams
): boolean {
  if (!item.children || item.children.length === 0) {
    return matchesRouteAndQuery(item.href, pathname, currentSearch, false, true);
  }
  const paths = item.children.map((c) => splitHref(c.href).path);
  return item.children.some((child, idx) => {
    const childPath = splitHref(child.href).path;
    const samePathCount = paths.filter((p) => p === childPath).length;
    return matchesRouteAndQuery(
      child.href,
      pathname,
      currentSearch,
      samePathCount > 1,
      idx === 0 || splitHref(child.href).params.toString() === ""
    );
  });
}

function SidebarTreeNav({
  items,
  pathname,
  isCollapsed,
  isMobile,
  onNavigate,
}: {
  items: NavigationItem[];
  pathname: string;
  isCollapsed?: boolean;
  isMobile?: boolean;
  onNavigate?: () => void;
}) {
  const searchParams = useSearchParams();
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const toggleGroup = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <nav aria-label={isMobile ? "Navigasi Utama Mobile" : "Navigasi Utama"} className="space-y-1">
      {items.map((item) => {
        const Icon = item.icon;
        const hasChildren = Boolean(item.children && item.children.length > 0);
        const childPaths = hasChildren
          ? (item.children || []).map((c) => splitHref(c.href).path)
          : [];

        const activeChildId = hasChildren
          ? (item.children || []).find((child, idx) => {
              const childPath = splitHref(child.href).path;
              const samePathCount = childPaths.filter((p) => p === childPath).length;
              return matchesRouteAndQuery(
                child.href,
                pathname,
                searchParams,
                samePathCount > 1,
                idx === 0 || splitHref(child.href).params.toString() === ""
              );
            })?.id ??
            (matchesRouteAndQuery(item.href, pathname, searchParams, false, true)
              ? item.children?.[0]?.id
              : undefined)
          : undefined;

        const isParentActive =
          Boolean(activeChildId) ||
          isGroupOrDescendantActive(item, pathname, searchParams);

        // Auto-expand the active group, allow manual toggle on inactive groups
        const isOpen =
          !isCollapsed &&
          hasChildren &&
          (expandedIds[item.id] !== undefined ? expandedIds[item.id] : isParentActive);

        if (!hasChildren) {
          return (
            <Link
              key={item.id}
              href={item.href}
              prefetch={false}
              onClick={onNavigate}
              aria-current={isParentActive ? "page" : undefined}
              title={item.label}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] min-h-[44px] md:min-h-[40px] transition-colors font-body ${
                isParentActive
                  ? "bg-primary text-white font-semibold"
                  : "text-neutral-slate hover:bg-slate-100 hover:text-neutral-dark font-medium"
              }`}
            >
              <Icon
                size={19}
                weight={isParentActive ? "fill" : "regular"}
                className={isParentActive ? "text-white shrink-0" : "text-neutral-slate shrink-0"}
                aria-hidden="true"
              />
              {!isCollapsed && <span className="truncate flex-1">{item.label}</span>}
            </Link>
          );
        }

        return (
          <div key={item.id} className="space-y-0.5">
            <div
              className={`flex items-center rounded-lg transition-colors ${
                isParentActive && (!isOpen || isCollapsed)
                  ? "bg-primary text-white"
                  : isParentActive
                  ? "bg-sky-light text-primary"
                  : "text-neutral-slate hover:bg-slate-100 hover:text-neutral-dark"
              }`}
            >
              <Link
                href={item.href}
                prefetch={false}
                onClick={onNavigate}
                title={item.label}
                aria-current={isParentActive && isCollapsed ? "page" : undefined}
                className={`flex-1 flex items-center gap-3 px-3 py-2.5 min-h-[44px] md:min-h-[40px] text-[13px] min-w-0 font-body ${
                  isParentActive ? "font-semibold" : "font-medium"
                }`}
              >
                <Icon
                  size={19}
                  weight={isParentActive ? "fill" : "regular"}
                  className="shrink-0"
                  aria-hidden="true"
                />
                {!isCollapsed && <span className="truncate flex-1">{item.label}</span>}
              </Link>

              {!isCollapsed && (
                <button
                  type="button"
                  onClick={() => toggleGroup(item.id)}
                  aria-expanded={isOpen}
                  aria-label={`${isOpen ? "Tutup" : "Buka"} submenu ${item.label}`}
                  className={`min-w-[36px] min-h-[44px] md:min-h-[40px] flex items-center justify-center rounded-r-lg transition-colors cursor-pointer ${
                    isParentActive
                      ? "hover:bg-sky/70 text-primary"
                      : "hover:bg-slate-200/70 text-neutral-muted"
                  }`}
                >
                  <CaretDown
                    size={14}
                    weight="bold"
                    className={`transition-transform duration-150 ${isOpen ? "rotate-180" : ""}`}
                    aria-hidden="true"
                  />
                </button>
              )}
            </div>

            {isOpen && (
              <ul className="ml-5 pl-3 border-l border-slate-200 space-y-0.5 py-0.5">
                {(item.children || []).map((child) => {
                  const childActive = child.id === activeChildId;
                  return (
                    <li key={child.id}>
                      <Link
                        href={child.href}
                        prefetch={false}
                        onClick={onNavigate}
                        aria-current={childActive ? "page" : undefined}
                        className={`flex items-center px-2.5 py-2 rounded-lg text-[13px] min-h-[40px] md:min-h-[36px] transition-colors font-body ${
                          childActive
                            ? "bg-primary text-white font-semibold"
                            : "text-neutral-slate hover:bg-slate-100 hover:text-neutral-dark font-medium"
                        }`}
                      >
                        <span className="truncate">{child.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}
    </nav>
  );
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
  const pathname = usePathname() || "";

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
    if (path.startsWith("/finance")) return "ADMIN_OPERATIONS";
    return null;
  }

  const routeRole = resolveRouteRole(pathname);
  const effectiveRole: UserRole =
    activeRole !== "CUSTOMER" ? activeRole : routeRole || activeRole;

  if (effectiveRole === "CUSTOMER") {
    return null;
  }

  const isHierarchicalBusinessRole =
    effectiveRole === "MERCHANT" || effectiveRole === "SERVICE_PROVIDER";

  const sections = CANONICAL_NAVIGATION_SECTIONS[effectiveRole];
  const flatItems = CANONICAL_NAVIGATION[effectiveRole] || [];
  const treeItems: NavigationItem[] = isHierarchicalBusinessRole
    ? (sections || []).flatMap((sec) => sec.items)
    : [];

  const orgDisplay =
    user.activeOrganization?.name ||
    user.organizationName ||
    formatRoleLabel(effectiveRole);

  const isItemActiveFlat = (href: string) => {
    if (pathname === href) return true;
    const cleanHref = href
      .replace(/^\/business/, "")
      .replace(/^\/ops/, "")
      .replace(/^\/executive/, "");
    const cleanPath = pathname
      .replace(/^\/business/, "")
      .replace(/^\/ops/, "")
      .replace(/^\/executive/, "");
    return cleanPath === cleanHref;
  };

  return (
    <>
      {/* 1. DESKTOP STICKY ASIDE SIDEBAR */}
      <aside
        className={`hidden md:flex flex-col self-start sticky top-16 h-[calc(100dvh-4rem)] border-r border-slate-200 bg-white transition-all duration-200 z-30 shrink-0 select-none overflow-hidden ${
          isCollapsed ? "w-16" : "w-60"
        }`}
      >
        {/* Workspace Context Header (no duplicated brand logo; Navbar owns it) */}
        <div className="px-3.5 py-3 border-b border-slate-200 flex items-center justify-between shrink-0 gap-2 min-h-[60px]">
          {!isCollapsed && (
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-neutral-muted leading-tight">
                {effectiveRole === "MERCHANT"
                  ? "Workspace Toko"
                  : effectiveRole === "SERVICE_PROVIDER"
                  ? "Workspace Bengkel"
                  : formatRoleLabel(effectiveRole)}
              </p>
              <p
                className="text-sm font-semibold text-neutral-dark font-body truncate leading-snug"
                suppressHydrationWarning
                title={orgDisplay}
              >
                {orgDisplay}
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-expanded={!isCollapsed}
            aria-label={isCollapsed ? "Perluas sidebar" : "Perkecil sidebar"}
            className="min-w-[36px] min-h-[36px] p-2 rounded-lg text-neutral-slate hover:text-neutral-dark hover:bg-slate-100 transition-colors ml-auto flex items-center justify-center shrink-0 cursor-pointer"
            title={isCollapsed ? "Perluas Sidebar" : "Perkecil Sidebar"}
          >
            {isCollapsed ? (
              <CaretRight size={16} weight="bold" aria-hidden="true" />
            ) : (
              <CaretLeft size={16} weight="bold" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Navigation Items */}
        <div className="flex-1 overflow-y-auto py-3 px-2.5 space-y-3 custom-scrollbar">
          {isHierarchicalBusinessRole ? (
            <Suspense fallback={<div className="space-y-2 p-1" />}>
              <SidebarTreeNav
                items={treeItems}
                pathname={pathname}
                isCollapsed={isCollapsed}
              />
            </Suspense>
          ) : sections ? (
            sections.map((section) => (
              <div key={section.id} className="space-y-1">
                {!isCollapsed && (
                  <p className="px-3 pt-2 pb-1 text-xs font-semibold text-neutral-muted">
                    {section.title}
                  </p>
                )}
                {isCollapsed && <div className="border-t border-slate-100 my-1" />}
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const active = isItemActiveFlat(item.href);

                  return (
                    <Link
                      key={item.id}
                      href={item.href}
                      prefetch={false}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] min-h-[40px] transition-colors font-body ${
                        active
                          ? "bg-primary text-white font-semibold"
                          : "text-neutral-slate hover:bg-slate-100 hover:text-neutral-dark font-medium"
                      }`}
                      title={item.label}
                    >
                      <Icon
                        size={19}
                        weight={active ? "fill" : "duotone"}
                        className={active ? "text-white shrink-0" : "text-neutral-slate shrink-0"}
                      />
                      {!isCollapsed && (
                        <span className="truncate flex-1">{item.label}</span>
                      )}
                      {!isCollapsed && item.badge && (
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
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
            ))
          ) : (
            <div className="space-y-1">
              {flatItems.map((item) => {
                const Icon = item.icon;
                const active = isItemActiveFlat(item.href);
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    prefetch={false}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] min-h-[40px] transition-colors font-body ${
                      active
                        ? "bg-primary text-white font-semibold"
                        : "text-neutral-slate hover:bg-slate-100 hover:text-neutral-dark font-medium"
                    }`}
                    title={item.label}
                  >
                    <Icon
                      size={19}
                      weight={active ? "fill" : "duotone"}
                      className={active ? "text-white shrink-0" : "text-neutral-slate shrink-0"}
                    />
                    {!isCollapsed && <span className="truncate flex-1">{item.label}</span>}
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {/* Sidebar Footer */}
        <div className="p-3 border-t border-slate-200 text-xs text-neutral-muted shrink-0">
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
                className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 hover:border-rose-300 bg-white hover:bg-rose-50 text-neutral-slate hover:text-secondary-dark transition font-semibold text-xs min-h-[40px] cursor-pointer"
                title="Keluar"
              >
                <SignOut size={15} aria-hidden="true" />
                <span>Keluar</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <div className="w-8 h-8 mx-auto rounded-full bg-primary text-white flex items-center justify-center font-semibold text-xs overflow-hidden shrink-0">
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
                className="p-2 rounded-lg border border-slate-200 hover:border-rose-300 bg-white hover:bg-rose-50 text-neutral-slate hover:text-secondary-dark transition min-w-[36px] min-h-[36px] flex items-center justify-center cursor-pointer"
                title="Keluar"
              >
                <SignOut size={15} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* 2. MOBILE RESPONSIVE DRAWER & BACKDROP */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="fixed inset-0 bg-neutral-dark/50 transition-opacity animate-in fade-in duration-200"
            onClick={onCloseMobile}
            aria-hidden="true"
          />

          <aside
            className="fixed inset-y-0 left-0 w-72 max-w-[85vw] bg-white flex flex-col shadow-servio-lg z-10 animate-in slide-in-from-left duration-200 border-r border-slate-200 select-none pb-safe"
            aria-label="Navigasi Workspace Mobile"
          >
            <div className="p-4 border-b border-slate-200 flex items-center justify-between shrink-0 bg-white gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-neutral-muted">
                  {effectiveRole === "MERCHANT"
                    ? "Workspace Toko"
                    : effectiveRole === "SERVICE_PROVIDER"
                    ? "Workspace Bengkel"
                    : formatRoleLabel(effectiveRole)}
                </p>
                <p
                  className="text-sm font-semibold text-neutral-dark font-body truncate"
                  suppressHydrationWarning
                >
                  {orgDisplay}
                </p>
              </div>
              <button
                type="button"
                onClick={onCloseMobile}
                className="p-2 rounded-lg text-neutral-slate hover:text-neutral-dark hover:bg-slate-100 transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer"
                aria-label="Tutup navigasi"
              >
                <X size={20} weight="bold" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-3 px-3 space-y-3">
              {isHierarchicalBusinessRole ? (
                <Suspense fallback={<div className="space-y-2 p-1" />}>
                  <SidebarTreeNav
                    items={treeItems}
                    pathname={pathname}
                    isMobile
                    onNavigate={onCloseMobile}
                  />
                </Suspense>
              ) : sections ? (
                sections.map((section) => (
                  <div key={section.id} className="space-y-1">
                    <p className="px-3 pt-1 pb-1 text-xs font-semibold text-neutral-muted">
                      {section.title}
                    </p>
                    {section.items.map((item) => {
                      const Icon = item.icon;
                      const active = isItemActiveFlat(item.href);

                      return (
                        <Link
                          key={item.id}
                          href={item.href}
                          prefetch={false}
                          onClick={onCloseMobile}
                          aria-current={active ? "page" : undefined}
                          className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] min-h-[44px] transition-colors font-body ${
                            active
                              ? "bg-primary text-white font-semibold"
                              : "text-neutral-slate hover:bg-slate-100 hover:text-neutral-dark font-medium"
                          }`}
                        >
                          <Icon
                            size={19}
                            weight={active ? "fill" : "duotone"}
                            className={active ? "text-white shrink-0" : "text-neutral-slate shrink-0"}
                          />
                          <span className="truncate flex-1">{item.label}</span>
                          {item.badge && (
                            <span
                              className={`text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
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
                ))
              ) : (
                <div className="space-y-1">
                  {flatItems.map((item) => {
                    const Icon = item.icon;
                    const active = isItemActiveFlat(item.href);
                    return (
                      <Link
                        key={item.id}
                        href={item.href}
                        prefetch={false}
                        onClick={onCloseMobile}
                        aria-current={active ? "page" : undefined}
                        className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] min-h-[44px] transition-colors font-body ${
                          active
                            ? "bg-primary text-white font-semibold"
                            : "text-neutral-slate hover:bg-slate-100 hover:text-neutral-dark font-medium"
                        }`}
                      >
                        <Icon
                          size={19}
                          weight={active ? "fill" : "duotone"}
                          className={active ? "text-white shrink-0" : "text-neutral-slate shrink-0"}
                        />
                        <span className="truncate flex-1">{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="p-3.5 border-t border-slate-200 bg-white shrink-0 flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <div className="w-9 h-9 rounded-full bg-primary text-white font-semibold flex items-center justify-center text-xs shrink-0 overflow-hidden">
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
                    className="text-xs text-neutral-slate leading-tight truncate"
                    suppressHydrationWarning
                  >
                    {formatRoleLabel(effectiveRole)}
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
                className="min-w-[44px] min-h-[44px] p-2 rounded-lg border border-slate-200 hover:border-rose-300 bg-white hover:bg-rose-50 text-neutral-slate hover:text-secondary-dark transition shrink-0 flex items-center justify-center cursor-pointer"
                title="Keluar"
              >
                <SignOut size={18} aria-hidden="true" />
              </button>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
