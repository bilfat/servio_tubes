"use client";

import React, { useState, useRef, useEffect, useCallback, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useActiveRole } from "@/context/RoleContext";
import { useCart } from "@/features/cart/useCart";
import { resolveLocationToCityCode } from "@/lib/servioApi";
import { useActiveLocation } from "@/context/LocationContext";
import { UserRole } from "@/types/auth";
import { getRoleDashboard, getRoleProfileUrl } from "@/lib/roleNavigation";
import { useWorkerPhoto } from "@/features/worker/workerPhotoHelper";
import {
  MagnifyingGlass,
  Bell,
  ShoppingCart,
  List,
  X,
  ChatCircleDots,
  ArrowRight,
  CaretDown,
  Question,
  Headset,
  Info,
  UserPlus,
  SignIn,
  User,
  Gear,
  SignOut,
  ShieldCheck,
  MapPin,
  FileText,
  Lock,
} from "@phosphor-icons/react";

interface NavbarProps {
  onToggleSidebar?: () => void;
  isMobileSidebarOpen?: boolean;
  cartCount?: number;
  hideSidebarToggle?: boolean;
}

interface NavbarNotificationItem {
  _id?: string;
  notificationId?: string;
  title?: string;
  body?: string;
  targetRoute?: string | null;
  isRead?: boolean;
  readAt?: string | null;
  createdAt?: string;
}

interface CartStorageGroup {
  items?: Array<{ quantity?: number }>;
}

function readLocalCartCount(): number {
  if (typeof window === "undefined") return 0;
  try {
    const raw = localStorage.getItem("servio_customer_cart_v1");
    if (!raw) return 0;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return 0;
    return parsed.reduce<number>(
      (sum, g) =>
        sum +
        ((g as CartStorageGroup).items?.reduce((s, it) => s + (it.quantity || 1), 0) || 0),
      0
    );
  } catch {
    return 0;
  }
}

const emptySubscribe = () => () => {};

let cachedNotifications: NavbarNotificationItem[] = [];
let cachedUnreadCount = 0;
let lastNotificationsFetchAt = 0;
let notificationsLoadedOnce = false;
let inFlightNotifPromise: Promise<void> | null = null;

export function Navbar({ onToggleSidebar, isMobileSidebarOpen, cartCount, hideSidebarToggle }: NavbarProps) {
  const { activeRole: rawActiveRole, user, isPublicGuest: rawIsPublicGuest, setIsPublicGuest, logout } = useActiveRole();
  const { location: activeLocation, openLocationModal } = useActiveLocation();
  const { totalItemCount } = useCart();
  const [optimisticCartCount, setOptimisticCartCount] = useState<number | null>(null);
  const pendingCountRef = useRef<number | null>(null);
  const isFlightActiveRef = useRef<boolean>(false);
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);

  // Sync optimistic count when backend totalItemCount arrives, unless flight animation is currently active
  useEffect(() => {
    if (typeof totalItemCount === "number" && !isFlightActiveRef.current) {
      queueMicrotask(() => {
        if (!isFlightActiveRef.current) {
          setOptimisticCartCount(totalItemCount);
        }
      });
    }
  }, [totalItemCount]);

  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<"help" | "register" | "profile" | "notifications" | null>(null);

  const pathname = usePathname() || "/";
  const router = useRouter();
  const [cartBouncing, setCartBouncing] = useState(false);
  const [prevNavPath, setPrevNavPath] = useState(pathname);
  if (prevNavPath !== pathname) {
    setPrevNavPath(pathname);
    if (mobileDrawerOpen) setMobileDrawerOpen(false);
    if (activeDropdown !== null) setActiveDropdown(null);
  }

  // Re-verify cart badge count immediately on route change without requiring page reload
  useEffect(() => {
    if (typeof window !== "undefined" && !isFlightActiveRef.current) {
      const count = readLocalCartCount();
      queueMicrotask(() => {
        if (!isFlightActiveRef.current) {
          setOptimisticCartCount(count);
        }
      });
    }
  }, [pathname]);

  useEffect(() => {
    const handleFlightStart = () => {
      isFlightActiveRef.current = true;
    };

    const handleOptimistic = (e: Event) => {
      const ce = e as CustomEvent<{ newTotalCount?: number; pending?: boolean }>;
      if (typeof ce.detail?.newTotalCount === "number") {
        if (ce.detail.pending || isFlightActiveRef.current) {
          // Keep current badge number untouched while item is flying
          pendingCountRef.current = ce.detail.newTotalCount;
        } else {
          setOptimisticCartCount(ce.detail.newTotalCount);
        }
      }
    };

    const handleCartLanded = () => {
      isFlightActiveRef.current = false;
      // Increment indicator at the exact moment the item lands and icon scales up
      if (typeof pendingCountRef.current === "number") {
        setOptimisticCartCount(pendingCountRef.current);
        pendingCountRef.current = null;
      }
      setCartBouncing(true);
      setTimeout(() => setCartBouncing(false), 800);
    };

    const handleCartUpdated = (e: Event) => {
      const ce = e as CustomEvent<{ totalCount?: number; count?: number }>;
      if (typeof ce?.detail?.totalCount === "number") {
        setOptimisticCartCount(ce.detail.totalCount);
      } else if (typeof ce?.detail?.count === "number") {
        setOptimisticCartCount(ce.detail.count);
      } else if (typeof window !== "undefined") {
        setOptimisticCartCount(readLocalCartCount());
      }
    };

    window.addEventListener("servio:cart-flight-start", handleFlightStart);
    window.addEventListener("servio:cart-optimistic-add", handleOptimistic);
    window.addEventListener("servio:cart-item-landed", handleCartLanded);
    window.addEventListener("servio:cart-updated", handleCartUpdated);
    window.addEventListener("storage", handleCartUpdated);

    return () => {
      window.removeEventListener("servio:cart-flight-start", handleFlightStart);
      window.removeEventListener("servio:cart-optimistic-add", handleOptimistic);
      window.removeEventListener("servio:cart-item-landed", handleCartLanded);
      window.removeEventListener("servio:cart-updated", handleCartUpdated);
      window.removeEventListener("storage", handleCartUpdated);
    };
  }, []);

  const effectiveCartCount =
    cartCount !== undefined
      ? cartCount
      : optimisticCartCount !== null
        ? optimisticCartCount
        : totalItemCount;

  function resolveRouteRole(path?: string): UserRole | null {
    if (!path) return null;
    if (path.startsWith("/provider/") || path === "/provider" || path.startsWith("/business/provider")) return "SERVICE_PROVIDER";
    if (path.startsWith("/worker/") || path === "/worker" || path.startsWith("/business/worker")) return "WORKER_TECHNICIAN";
    if (path.startsWith("/ceo/") || path === "/ceo" || path.startsWith("/executive/") || path === "/executive" || path.startsWith("/ops/executive")) return "CEO_PRODUCT_OWNER";
    if (path.startsWith("/ops/") || path === "/ops" || path.startsWith("/admin/") || path === "/admin") return "ADMIN_OPERATIONS";
    if (path.startsWith("/merchant/") || path === "/merchant" || path.startsWith("/business/merchant")) return "MERCHANT";
    if (path.startsWith("/supplier/") || path === "/supplier" || path.startsWith("/business/supplier")) return "SUPPLIER";
    if (path.startsWith("/support/dashboard") || path.startsWith("/support/cases") || path.startsWith("/support/chat") || path.startsWith("/support/disputes")) return "CUSTOMER_SUPPORT";
    if (path.startsWith("/finance/") || path === "/finance") return "FINANCE_PAYMENT_OPS";
    return null;
  }

  const isOperationalRoute = Boolean(
    pathname?.startsWith("/provider/") ||
    pathname === "/provider" ||
    pathname?.startsWith("/worker/") ||
    pathname === "/worker" ||
    pathname?.startsWith("/ceo/") ||
    pathname === "/ceo" ||
    pathname?.startsWith("/executive/") ||
    pathname === "/executive" ||
    pathname?.startsWith("/ops/") ||
    pathname === "/ops" ||
    pathname?.startsWith("/admin/") ||
    pathname === "/admin" ||
    pathname?.startsWith("/staff/") ||
    pathname === "/staff" ||
    pathname?.startsWith("/merchant/") ||
    pathname === "/merchant" ||
    pathname?.startsWith("/supplier/") ||
    pathname === "/supplier" ||
    pathname?.startsWith("/finance/") ||
    pathname === "/finance" ||
    pathname?.startsWith("/support/dashboard") ||
    pathname?.startsWith("/support/cases") ||
    pathname?.startsWith("/support/chat") ||
    pathname?.startsWith("/support/disputes")
  );

  const routeRole = resolveRouteRole(pathname);
  const activeRole = isOperationalRoute && rawActiveRole === "CUSTOMER"
    ? (routeRole || rawActiveRole)
    : rawActiveRole;

  // On operational dashboard routes, never treat as public guest
  const isPublicGuest = !mounted ? true : (isOperationalRoute ? false : rawIsPublicGuest);
  const isCustomer = mounted && activeRole === "CUSTOMER" && !isPublicGuest;
  const isDashboardRole = isOperationalRoute;

  const liveWorkerPhoto = useWorkerPhoto();
  const isWorker = activeRole === "WORKER_TECHNICIAN";
  const userPhoto = (isWorker ? liveWorkerPhoto : null) || user.avatar || user.personalProfile?.avatar || (user.avatarUrl && user.avatarUrl !== "/brand/logo.png" ? user.avatarUrl : null);

  const [liveNotifications, setLiveNotifications] = useState<NavbarNotificationItem[]>(() => cachedNotifications);
  const [unreadNotifCount, setUnreadNotifCount] = useState<number>(() => cachedUnreadCount);
  const currentUserId = user?.id;

  const fetchLiveNotifications = useCallback((force = false) => {
    if (!isPublicGuest && currentUserId && currentUserId !== "guest") {
      const now = Date.now();
      if (!force && now - lastNotificationsFetchAt < 30_000 && notificationsLoadedOnce) {
        queueMicrotask(() => {
          setLiveNotifications(cachedNotifications);
          setUnreadNotifCount(cachedUnreadCount);
        });
        return;
      }
      if (inFlightNotifPromise) {
        inFlightNotifPromise.then(() => {
          setLiveNotifications(cachedNotifications);
          setUnreadNotifCount(cachedUnreadCount);
        }).catch(() => {});
        return;
      }
      inFlightNotifPromise = import("@/lib/servioApi")
        .then(({ notificationsApi }) => notificationsApi.getNotifications({ limit: 5 }))
        .then((res) => {
          if (res && res.data) {
            const items = res.data as NavbarNotificationItem[];
            const meta = (res as { meta?: { unreadCount?: number } }).meta;
            const count = meta?.unreadCount ?? items.filter((n) => !n.readAt).length;
            cachedNotifications = items;
            cachedUnreadCount = count;
            lastNotificationsFetchAt = Date.now();
            notificationsLoadedOnce = true;
            setLiveNotifications(items);
            setUnreadNotifCount(count);
          }
        })
        .catch(() => {})
        .finally(() => {
          inFlightNotifPromise = null;
        });
    }
  }, [isPublicGuest, currentUserId]);

  useEffect(() => {
    fetchLiveNotifications(false);
  }, [fetchLiveNotifications]);

  // Penentu status aktif navigasi publik
  const isHomeActive = pathname === "/";
  const isServicesActive =
    pathname.startsWith("/services") ||
    pathname.startsWith("/categories") ||
    pathname.startsWith("/providers");
  const isProductsActive =
    pathname.startsWith("/products") || pathname.startsWith("/merchants");
  const isPartnersActive = pathname === "/registration";
  const isSupportActive =
    pathname.startsWith("/how-it-works") ||
    pathname.startsWith("/faq") ||
    pathname.startsWith("/contact") ||
    pathname.startsWith("/registration/status");
  const isOrdersActive =
    pathname.startsWith("/orders") ||
    pathname.startsWith("/bookings") ||
    pathname.startsWith("/warranties");

  // Penentu status aktif sub-item Bantuan
  const isHelpItemActive = (href: string) => {
    if (href === "/how-it-works") return pathname.startsWith("/how-it-works");
    if (href === "/faq") return pathname.startsWith("/faq");
    if (href === "/contact") return pathname.startsWith("/contact");
    if (href === "/registration/status") return pathname.startsWith("/registration/status");
    return false;
  };

  const navRef = useRef<HTMLElement>(null);

  // Close dropdown and mobile drawer on outside click or Escape
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        setActiveDropdown(null);
        setMobileDrawerOpen(false);
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setActiveDropdown(null);
        setMobileDrawerOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const toggleDropdown = (name: "help" | "register" | "profile" | "notifications") => {
    setActiveDropdown((prev) => (prev === name ? null : name));
  };

  return (
    <nav
      ref={navRef}
      aria-label="Navigasi Utama SERVIO"
      className="sticky top-0 z-40 bg-white border-b border-slate-200 transition-shadow shadow-servio-sm"
    >
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-3 sm:gap-4">
          {/* LEFT: Logo & Role Toggle */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* Dashboard Sidebar Toggle */}
            {isDashboardRole && !hideSidebarToggle && onToggleSidebar && (
              <button
                type="button"
                onClick={onToggleSidebar}
                className="p-2.5 rounded-lg text-neutral-slate hover:text-neutral-dark hover:bg-slate-100 transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center"
                title="Buka/Tutup Menu Workspace"
                aria-label={isMobileSidebarOpen ? "Tutup navigasi panel samping" : "Buka navigasi panel samping"}
                aria-expanded={isMobileSidebarOpen}
              >
                {isMobileSidebarOpen ? (
                  <X size={22} weight="bold" className="md:hidden text-neutral-dark" />
                ) : (
                  <List size={22} weight="bold" className="md:hidden text-neutral-dark" />
                )}
                <List size={22} weight="bold" className="hidden md:block" />
              </button>
            )}

            {/* Brand Logo */}
            <Link
              href={isCustomer || isPublicGuest ? "/" : getRoleDashboard(activeRole)}
              prefetch={false}
              className="flex items-center gap-2 shrink-0 group rounded-lg py-0.5 px-1"
              title={isCustomer || isPublicGuest ? "SERVIO - Beranda" : `Dashboard ${activeRole?.replace(/_/g, " ")}`}
            >
              <div className="relative h-8 sm:h-9 flex items-center shrink-0">
                <Image
                  src="/brand/logo.png"
                  alt="SERVIO Logo"
                  width={44}
                  height={33}
                  className="h-8 sm:h-9 w-auto object-contain shrink-0"
                  priority
                />
              </div>
              <span className="font-brand-latin text-2xl leading-none font-bold text-slate-900 group-hover:text-primary transition-colors select-none tracking-tight pt-0.5">
                Servio
              </span>
            </Link>

            {/* Smart Discovery AI Chip (Customer view) */}
            {isCustomer && (
              <Link
                href="/smart-discovery"
                prefetch={false}
                className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-sky-light hover:bg-sky text-primary border border-sky-200 text-xs font-semibold transition-colors min-h-[36px] group"
              >
                <span className="w-5 h-5 rounded-full bg-primary/10 flex items-center justify-center text-primary group-hover:bg-primary group-hover:text-white transition-colors">
                  <ChatCircleDots size={14} weight="duotone" />
                </span>
                <span>Diagnosa AI</span>
              </Link>
            )}
          </div>

          {/* CENTER: Navigation Links (Public), Search (Customer), or Workspace Title (Dashboard) */}
          {isPublicGuest ? (
            /* --- PUBLIC NAV LINKS --- */
            <div className="hidden lg:flex items-center gap-1">
              <Link
                href="/"
                prefetch={false}
                className={`px-3.5 py-2 rounded-lg text-[13px] whitespace-nowrap transition-colors min-h-[40px] flex items-center ${isHomeActive
                  ? "bg-primary text-white font-semibold"
                  : "font-semibold text-neutral-slate hover:text-neutral-dark hover:bg-slate-100"
                  }`}
              >
                <span>Beranda</span>
              </Link>

              <Link
                href={`/services?city=${resolveLocationToCityCode(activeLocation.city)}`}
                prefetch={false}
                title={`Lihat Katalog Layanan Area ${activeLocation.city || "Jakarta"}`}
                className={`px-3.5 py-2 rounded-lg text-[13px] whitespace-nowrap transition-colors min-h-[40px] flex items-center gap-1.5 ${isServicesActive
                  ? "bg-primary text-white font-semibold"
                  : "font-semibold text-neutral-slate hover:text-neutral-dark hover:bg-slate-100"
                  }`}
              >
                <span>Jasa</span>
                {activeLocation.isGps && (
                  <span
                    className="w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white shrink-0"
                    title="GPS Beranda Terhubung"
                  />
                )}
              </Link>

              <Link
                href="/products"
                prefetch={false}
                className={`px-3.5 py-2 rounded-lg text-[13px] whitespace-nowrap transition-colors min-h-[40px] flex items-center ${isProductsActive
                  ? "bg-primary text-white font-semibold"
                  : "font-semibold text-neutral-slate hover:text-neutral-dark hover:bg-slate-100"
                  }`}
              >
                <span>Produk &amp; Sparepart</span>
              </Link>

              <Link
                href="/registration"
                prefetch={false}
                className={`px-3.5 py-2 rounded-lg text-[13px] whitespace-nowrap transition-colors min-h-[40px] flex items-center ${isPartnersActive
                  ? "bg-primary text-white font-semibold"
                  : "font-semibold text-neutral-slate hover:text-neutral-dark hover:bg-slate-100"
                  }`}
              >
                <span>Gabung Mitra</span>
              </Link>

              {/* Cara Kerja & Bantuan */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => toggleDropdown("help")}
                  aria-expanded={activeDropdown === "help"}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[13px] whitespace-nowrap transition-colors min-h-[40px] cursor-pointer ${isSupportActive
                    ? "bg-primary text-white font-semibold"
                    : activeDropdown === "help"
                      ? "bg-sky text-primary font-semibold"
                      : "font-semibold text-neutral-slate hover:text-neutral-dark hover:bg-slate-100"
                    }`}
                >
                  <span>Cara Kerja &amp; Bantuan</span>
                  <CaretDown
                    size={14}
                    weight="bold"
                    className={`transition-transform duration-200 ${activeDropdown === "help" ? "rotate-180" : ""
                      } ${isSupportActive ? "text-white" : "text-neutral-slate"}`}
                  />
                </button>

                {activeDropdown === "help" && (
                  <div className="absolute top-full right-0 mt-2 w-72 rounded-xl bg-white border border-slate-200 shadow-servio-md p-2 space-y-1 z-50">
                    <div className="flex items-center justify-between px-3 py-1">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-muted">
                        Panduan &amp; Dukungan
                      </span>
                      {isSupportActive && (
                        <span className="text-[11px] font-semibold text-primary bg-sky px-2 py-0.5 rounded-full">
                          Aktif
                        </span>
                      )}
                    </div>
                    {[
                      {
                        href: "/how-it-works",
                        label: "Cara Kerja & Keamanan Uang",
                        desc: "Alur order, Escrow, BAST & garansi",
                        icon: Info,
                        color: "text-primary",
                      },
                      {
                        href: "/faq",
                        label: "FAQ & Garansi Digital",
                        desc: "Jawaban cepat kebijakan & klaim",
                        icon: Question,
                        color: "text-secondary",
                      },
                      {
                        href: "/contact",
                        label: "Hubungi Kami 24/7",
                        desc: "Layanan bantuan & saluran kontak",
                        icon: Headset,
                        color: "text-primary",
                      },
                      {
                        href: "/registration/status",
                        label: "Cek Status Pendaftaran Mitra",
                        desc: "Pantau aplikasi & revisi berkas",
                        icon: FileText,
                        color: "text-success",
                      },
                    ].map((item) => {
                      const Icon = item.icon;
                      const isActive = isHelpItemActive(item.href);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          prefetch={false}
                          onClick={() => setActiveDropdown(null)}
                          className={`flex items-center justify-between p-2.5 rounded-lg text-xs transition-colors ${isActive
                            ? "bg-sky font-semibold text-primary border border-sky-200"
                            : "hover:bg-slate-50 text-neutral-dark font-medium"
                            }`}
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <Icon
                              size={18}
                              className={`${isActive ? "text-primary" : item.color} shrink-0 mt-0.5`}
                              weight="duotone"
                            />
                            <div className="min-w-0">
                              <p className="font-semibold text-xs leading-tight">{item.label}</p>
                              <p className="text-[11px] text-neutral-slate truncate mt-0.5">{item.desc}</p>
                            </div>
                          </div>
                          {isActive && (
                            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-primary text-white shrink-0">
                              Aktif
                            </span>
                          )}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : isCustomer ? (
            /* --- CUSTOMER CENTER --- */
            <div className="hidden md:flex items-center mx-4">
              <div className="flex items-center gap-1">
                <Link
                  href="/"
                  prefetch={false}
                  className={`px-3 py-2 rounded-lg text-[13px] transition-colors ${isHomeActive
                    ? "font-semibold text-primary bg-sky/70"
                    : "font-medium text-neutral-slate hover:text-neutral-dark hover:bg-slate-100"
                    }`}
                >
                  <span>Home</span>
                </Link>
                <Link
                  href={`/services?city=${resolveLocationToCityCode(activeLocation.city)}`}
                  prefetch={false}
                  className={`px-3 py-2 rounded-lg text-[13px] transition-colors flex items-center gap-1.5 ${isServicesActive
                    ? "font-semibold text-primary bg-sky/70"
                    : "font-medium text-neutral-slate hover:text-neutral-dark hover:bg-slate-100"
                    }`}
                  title={`Katalog Layanan Area ${activeLocation.city}`}
                >
                  <span>Jasa</span>
                  {activeLocation.isGps && (
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 shrink-0" title="GPS Beranda Terhubung" />
                  )}
                </Link>
                <Link
                  href="/products"
                  prefetch={false}
                  className={`px-3 py-2 rounded-lg text-[13px] transition-colors ${isProductsActive
                    ? "font-semibold text-primary bg-sky/70"
                    : "font-medium text-neutral-slate hover:text-neutral-dark hover:bg-slate-100"
                    }`}
                >
                  <span>Produk</span>
                </Link>
                <Link
                  href="/chat"
                  prefetch={false}
                  className={`px-3 py-2 rounded-lg text-[13px] transition-colors flex items-center gap-1.5 ${pathname?.startsWith("/chat")
                    ? "font-semibold text-primary bg-sky/70"
                    : "font-medium text-neutral-slate hover:text-neutral-dark hover:bg-slate-100"
                    }`}
                >
                  <span>Chat</span>
                </Link>
                <Link
                  href="/orders"
                  prefetch={false}
                  className={`px-3 py-2 rounded-lg text-[13px] transition-colors ${isOrdersActive && !pathname.startsWith("/warranties")
                    ? "font-semibold text-primary bg-sky/70"
                    : "font-medium text-neutral-slate hover:text-neutral-dark hover:bg-slate-100"
                    }`}
                >
                  <span>Pesanan</span>
                </Link>
                <Link
                  href="/warranties"
                  prefetch={false}
                  className={`px-3 py-2 rounded-lg text-[13px] transition-colors ${pathname.startsWith("/warranties")
                    ? "font-semibold text-primary bg-sky/70"
                    : "font-medium text-neutral-slate hover:text-neutral-dark hover:bg-slate-100"
                    }`}
                >
                  <span>Garansi &amp; Perlindungan</span>
                </Link>
              </div>
            </div>
          ) : (
            /* --- DASHBOARD CENTER --- */
            <div className="hidden md:flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-primary px-3 py-1 rounded-full bg-sky border border-sky-200">
                {user.organizationName || activeRole.replace(/_/g, " ")}
              </span>
            </div>
          )}

          {/* RIGHT: CTAs & User Actions */}
          <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
            {isPublicGuest && (
              <Link
                href="/search"
                aria-label="Cari Produk & Jasa"
                title="Cari Produk & Jasa"
                className="lg:hidden p-2 rounded-lg text-neutral-slate hover:text-primary hover:bg-slate-100 transition-colors min-w-[40px] min-h-[44px] flex items-center justify-center"
              >
                <MagnifyingGlass size={20} weight="bold" />
              </Link>
            )}
            {isPublicGuest ? (
              /* --- PUBLIC GUEST ACTIONS --- */
              <div className="hidden sm:flex items-center gap-1.5 lg:gap-2">
                {/* Chip Lokasi Kota / GPS Ringkas */}
                <button
                  type="button"
                  onClick={openLocationModal}
                  title="Ubah Kota atau Aktifkan GPS"
                  className="hidden xl:flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-neutral-dark transition-colors max-w-[168px] min-h-[40px] cursor-pointer"
                >
                  <MapPin
                    size={15}
                    weight="fill"
                    className={activeLocation.isGps ? "text-success shrink-0" : "text-primary shrink-0"}
                  />
                  <span className="truncate">{activeLocation.city || activeLocation.displayName}</span>
                  {activeLocation.isGps && (
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 shrink-0" />
                  )}
                </button>

                {/* Ikon Cari Cepat */}
                <Link
                  href="/search"
                  title="Cari Layanan & Suku Cadang"
                  aria-label="Cari Layanan dan Suku Cadang"
                  className="hidden lg:flex p-2 rounded-lg text-neutral-slate hover:text-primary hover:bg-slate-100 transition-colors min-w-[40px] min-h-[40px] items-center justify-center"
                >
                  <MagnifyingGlass size={18} weight="bold" />
                </Link>

                <Link
                  href="/auth/login"
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-[13px] font-semibold text-neutral-dark hover:bg-slate-100 transition-colors min-h-[44px]"
                >
                  <SignIn size={16} weight="bold" />
                  <span>Masuk</span>
                </Link>

                {/* Daftar Dropdown */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => toggleDropdown("register")}
                    aria-expanded={activeDropdown === "register"}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-white text-[13px] font-semibold hover:bg-primary-dark transition-colors min-h-[44px] cursor-pointer"
                  >
                    <UserPlus size={16} weight="bold" />
                    <span>Daftar</span>
                    <CaretDown size={12} weight="bold" />
                  </button>

                  {activeDropdown === "register" && (
                    <div className="absolute top-full right-0 mt-2 w-64 rounded-xl bg-white border border-slate-200 shadow-servio-md p-2 space-y-1 z-50">
                      <Link
                        href="/auth/register?type=customer"
                        onClick={() => setActiveDropdown(null)}
                        className="block p-2.5 rounded-lg hover:bg-sky/50 transition-colors"
                      >
                        <p className="text-xs font-bold text-neutral-dark">Sebagai Pelanggan</p>
                        <p className="text-xs text-neutral-slate">
                          Pesan jasa, Diagnosa AI &amp; beli suku cadang
                        </p>
                      </Link>
                      <Link
                        href="/registration"
                        onClick={() => setActiveDropdown(null)}
                        className="block p-2.5 rounded-lg hover:bg-sky/50 transition-colors border-t border-slate-100"
                      >
                        <p className="text-xs font-bold text-primary inline-flex items-center gap-1">
                          <span>Pelajari &amp; Daftar Jadi Mitra</span>
                          <ArrowRight size={12} weight="bold" />
                        </p>
                        <p className="text-xs text-neutral-slate">
                          Provider Jasa, Merchant Toko &amp; Supplier B2B
                        </p>
                      </Link>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* --- LOGGED-IN ACTIONS (Customer or Operations) --- */
              <>
                {/* Mobile Search Shortcut (Customer <md) */}
                {isCustomer && (
                  <Link
                    href="/search"
                    prefetch={false}
                    className="md:hidden p-2 rounded-lg text-neutral-slate hover:text-primary hover:bg-sky/50 transition-colors min-w-[40px] min-h-[44px] flex items-center justify-center"
                    title="Cari Layanan & Produk"
                    aria-label="Cari Layanan dan Produk"
                  >
                    <MagnifyingGlass size={20} weight="bold" />
                  </Link>
                )}

                {/* Cart Icon (Customer) */}
                {isCustomer && (
                  <Link
                    id="navbar-cart-button"
                    href="/cart"
                    prefetch={false}
                    className={`relative p-2 rounded-lg transition-transform duration-200 min-w-[40px] sm:min-w-[44px] min-h-[44px] flex items-center justify-center ${cartBouncing
                      ? "text-primary bg-sky scale-110 ring-2 ring-primary/30"
                      : "text-neutral-slate hover:text-primary hover:bg-sky/60"
                      }`}
                    title="Keranjang Belanja"
                    aria-label="Keranjang Belanja"
                  >
                    <ShoppingCart
                      size={21}
                      weight="duotone"
                      className="transition-transform duration-200"
                    />
                    {effectiveCartCount > 0 && (
                      <span
                        id="navbar-cart-badge"
                        className={`absolute top-1 right-0.5 sm:right-1 min-w-[18px] h-[18px] px-1 rounded-full text-white text-[11px] font-bold flex items-center justify-center transition-transform duration-200 ${cartBouncing
                          ? "bg-success scale-110 ring-2 ring-white"
                          : "bg-secondary"
                          }`}
                      >
                        {effectiveCartCount}
                      </span>
                    )}
                  </Link>
                )}

                {/* Mobile Chat Shortcut (Customer <md) */}
                {isCustomer && (
                  <Link
                    href="/chat"
                    prefetch={false}
                    className={`md:hidden p-2 rounded-lg transition-colors min-w-[40px] min-h-[44px] flex items-center justify-center ${pathname.startsWith("/chat")
                      ? "text-primary bg-sky/70"
                      : "text-neutral-slate hover:text-primary hover:bg-sky/50"
                      }`}
                    title="Chat & Pesan"
                    aria-label="Chat dan Pesan"
                  >
                    <ChatCircleDots size={21} weight="duotone" />
                  </Link>
                )}

                {/* Notifications Bell & Dropdown */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      const willOpen = activeDropdown !== "notifications";
                      toggleDropdown("notifications");
                      if (willOpen) {
                        fetchLiveNotifications(true);
                      }
                    }}
                    aria-expanded={activeDropdown === "notifications"}
                    className="relative p-2 rounded-xl text-neutral-slate hover:text-primary hover:bg-sky/50 transition-colors min-w-[40px] sm:min-w-[44px] min-h-[44px] flex items-center justify-center"
                    title="Notifikasi Operasional"
                    aria-label="Lihat Notifikasi"
                  >
                    <Bell size={21} weight="duotone" />
                    {unreadNotifCount > 0 && (
                      <span className="absolute top-1.5 right-1 min-w-[18px] h-[18px] text-[11px] font-bold text-white bg-rose-500 rounded-full flex items-center justify-center ring-2 ring-white px-1">
                        {unreadNotifCount > 9 ? "9+" : unreadNotifCount}
                      </span>
                    )}
                  </button>

                  {activeDropdown === "notifications" && (
                      <div className="fixed left-3 right-3 top-[68px] sm:absolute sm:top-full sm:left-auto sm:right-0 sm:mt-2 sm:w-80 rounded-2xl bg-white border border-slate-200 shadow-servio-lg p-3 space-y-2 z-50 animate-in fade-in zoom-in-95 duration-150">
                        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                          <p className="text-xs font-bold text-neutral-dark">Pemberitahuan Operasional</p>
                          {unreadNotifCount > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                import("@/lib/servioApi").then(({ notificationsApi }) => {
                                  notificationsApi.markAllAsRead().then(() => {
                                    fetchLiveNotifications(true);
                                  });
                                });
                              }}
                              className="text-[11px] font-semibold text-primary hover:underline"
                            >
                              Tandai Semua Dibaca
                            </button>
                          )}
                        </div>

                      <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                        {liveNotifications.length > 0 ? (
                          liveNotifications.map((n) => {
                            const id = n.notificationId || n._id || "";
                            const isUnread = !n.readAt && !n.isRead;
                            return (
                              <button
                                key={id || `${n.title}-${n.createdAt}`}
                                type="button"
                                onClick={() => {
                                  if (id && isUnread) {
                                    import("@/lib/servioApi").then(({ notificationsApi }) => {
                                      notificationsApi
                                        .markAsRead(id)
                                        .then(() => fetchLiveNotifications(true))
                                        .catch(() => {});
                                    });
                                  }
                                  if (n.targetRoute) {
                                    setActiveDropdown(null);
                                    router.push(n.targetRoute);
                                  }
                                }}
                                className={`w-full p-2.5 rounded-xl border transition text-left cursor-pointer ${
                                  isUnread
                                    ? "bg-sky-50/50 border-sky-100 hover:bg-sky-50"
                                    : "bg-white border-slate-100 hover:bg-slate-50"
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[11px] font-bold text-primary truncate">{n.title}</span>
                                  <span className="text-[11px] text-neutral-muted shrink-0">
                                    {n.createdAt ? new Date(n.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : ""}
                                  </span>
                                </div>
                                <p className="text-xs text-slate-600 mt-1 line-clamp-2">{n.body}</p>
                              </button>
                            );
                          })
                        ) : (
                          <div className="p-3 text-center text-xs text-slate-500">
                            Belum ada notifikasi baru.
                          </div>
                        )}
                      </div>
                    </div>
                  )}
              </div>

            {/* Profile Pill with Dropdown */}
            <div className={`relative ${isCustomer ? "hidden sm:block" : ""}`}>
              <button
                type="button"
                onClick={() => toggleDropdown("profile")}
                aria-expanded={activeDropdown === "profile"}
                className="flex items-center gap-2 pl-2 border-l border-slate-200 min-h-[44px] text-left group focus:outline-none"
              >
                <div className="w-8 h-8 rounded-full bg-primary text-white font-bold flex items-center justify-center text-xs shadow-sm ring-2 ring-transparent group-hover:ring-primary/20 transition-all overflow-hidden shrink-0">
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
                <div className="hidden sm:block">
                  <p className="text-xs font-semibold text-neutral-dark font-display max-w-[120px] truncate leading-tight">
                    {user.name}
                  </p>
                  <p className="text-[11px] text-neutral-slate capitalize leading-tight">
                    {activeRole.toLowerCase().replace(/_/g, " ")}
                  </p>
                </div>
              </button>

              {activeDropdown === "profile" && (
                <div className="absolute top-full right-0 mt-2 w-56 rounded-2xl bg-white border border-slate-200 shadow-servio-lg p-2 space-y-1 z-50 animate-in fade-in zoom-in-95 duration-150">
                  <div className="px-3 py-2 border-b border-slate-100 flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-full bg-primary text-white font-bold flex items-center justify-center text-xs shadow-sm overflow-hidden shrink-0">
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
                      <p className="text-xs font-bold text-neutral-dark truncate">{user.name}</p>
                      <p className="text-[11px] text-neutral-muted truncate">{user.email}</p>
                    </div>
                  </div>
                  <Link
                    href={getRoleProfileUrl(activeRole)}
                    onClick={() => setActiveDropdown(null)}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-slate-100 transition-colors text-xs text-neutral-dark"
                  >
                    <User size={16} className="text-neutral-slate" />
                    <span>Profil Akun</span>
                  </Link>
                  {activeRole === "CUSTOMER" && (
                    <Link
                      href="/warranties"
                      onClick={() => setActiveDropdown(null)}
                      className="flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-slate-100 transition-colors text-xs text-neutral-dark"
                    >
                      <ShieldCheck size={16} className="text-neutral-slate" />
                      <span>Garansi &amp; Perlindungan</span>
                    </Link>
                  )}
                  <Link
                    href={activeRole === "CUSTOMER" ? "/security" : getRoleProfileUrl(activeRole)}
                    onClick={() => setActiveDropdown(null)}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-slate-100 transition-colors text-xs text-neutral-dark"
                  >
                    <Gear size={16} className="text-neutral-slate" />
                    <span>{activeRole === "CUSTOMER" ? "Keamanan & Pengaturan" : "Pengaturan Akun"}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={async () => {
                      setActiveDropdown(null);
                      await logout();
                      setIsPublicGuest(true);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-rose-50 text-rose-600 transition-colors text-xs font-medium"
                  >
                    <SignOut size={16} />
                    <span>Keluar / Logout</span>
                  </button>
                </div>
              )}
            </div>
          </>
            )}

          {/* Mobile Menu Hamburger (for Public <1024px or Customer <768px) */}
          {(isPublicGuest || isCustomer) && (
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(!mobileDrawerOpen)}
              className={`${isPublicGuest ? "lg:hidden" : "md:hidden"
                } p-2.5 rounded-xl text-neutral-slate hover:text-neutral-dark hover:bg-slate-100 transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center`}
              aria-label={mobileDrawerOpen ? "Tutup Menu" : "Buka Menu"}
              aria-expanded={mobileDrawerOpen}
            >
              {mobileDrawerOpen ? <X size={22} weight="bold" /> : <List size={22} weight="bold" />}
            </button>
          )}
        </div>
      </div>
    </div>

      {/* MOBILE RESPONSIVE DRAWER */}
      {mobileDrawerOpen && (
      <div
        className={`${isPublicGuest ? "lg:hidden" : "md:hidden"
          } max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain border-t border-slate-200 bg-white px-4 pt-3 pb-6 space-y-4 shadow-servio-md animate-in slide-in-from-top-4 duration-200`}
      >
        {isPublicGuest ? (
          <div className="space-y-3">
            {/* Lokasi & Cari Cepat */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileDrawerOpen(false);
                  openLocationModal();
                }}
                className="flex items-center justify-between px-3 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs text-neutral-dark font-medium"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <MapPin
                    size={15}
                    weight="fill"
                    className={activeLocation.isGps ? "text-emerald-600 shrink-0" : "text-primary shrink-0"}
                  />
                  <span className="truncate">
                    Lokasi: {activeLocation.city || activeLocation.displayName}
                  </span>
                </div>
                <span className="text-[11px] font-bold text-primary underline shrink-0 ml-2">
                  Ubah
                </span>
              </button>

              <Link
                href="/search"
                onClick={() => setMobileDrawerOpen(false)}
                className="flex items-center gap-2 px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs text-neutral-slate font-medium"
              >
                <MagnifyingGlass size={15} weight="bold" className="text-primary shrink-0" />
                <span>Cari layanan atau suku cadang...</span>
              </Link>
            </div>

            {/* 5 Navigasi Utama Guest */}
            <div className="space-y-1">
              <Link
                href="/"
                onClick={() => setMobileDrawerOpen(false)}
                className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs transition-colors ${isHomeActive
                  ? "bg-primary text-white font-bold shadow-xs"
                  : "text-neutral-dark font-semibold hover:bg-slate-100"
                  }`}
              >
                <span>Beranda</span>
                {isHomeActive && (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white text-primary">
                    Aktif
                  </span>
                )}
              </Link>

              <Link
                href={`/services?city=${resolveLocationToCityCode(activeLocation.city)}`}
                onClick={() => setMobileDrawerOpen(false)}
                className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs transition-colors ${isServicesActive
                  ? "bg-primary text-white font-bold shadow-xs"
                  : "text-neutral-dark font-semibold hover:bg-slate-100"
                  }`}
              >
                <span>Jasa</span>
                {isServicesActive && (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white text-primary">
                    Aktif
                  </span>
                )}
              </Link>

              <Link
                href="/products"
                onClick={() => setMobileDrawerOpen(false)}
                className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs transition-colors ${isProductsActive
                  ? "bg-primary text-white font-bold shadow-xs"
                  : "text-neutral-dark font-semibold hover:bg-slate-100"
                  }`}
              >
                <span>Produk &amp; Sparepart</span>
                {isProductsActive && (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white text-primary">
                    Aktif
                  </span>
                )}
              </Link>

              <Link
                href="/registration"
                onClick={() => setMobileDrawerOpen(false)}
                className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs transition-colors ${isPartnersActive
                  ? "bg-primary text-white font-bold shadow-xs"
                  : "text-neutral-dark font-semibold hover:bg-slate-100"
                  }`}
              >
                <div>
                  <p>Gabung Mitra</p>
                  <p className={`text-[11px] font-normal ${isPartnersActive ? "text-sky-100" : "text-neutral-slate"}`}>
                    Penjelasan Provider Jasa, Merchant &amp; Supplier B2B
                  </p>
                </div>
                {isPartnersActive && (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white text-primary shrink-0">
                    Aktif
                  </span>
                )}
              </Link>
            </div>

            {/* Cara Kerja & Bantuan */}
            <div className="space-y-1 pt-2 border-t border-slate-100">
              <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-muted px-3 block">
                Cara Kerja &amp; Bantuan
              </span>
              {[
                { href: "/how-it-works", label: "Cara Kerja & Keamanan Uang" },
                { href: "/faq", label: "FAQ & Garansi Digital" },
                { href: "/contact", label: "Hubungi Kami 24/7" },
                { href: "/registration/status", label: "Cek Status Pendaftaran Mitra" },
              ].map((item) => {
                const active = isHelpItemActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileDrawerOpen(false)}
                    className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs transition-colors ${active
                      ? "bg-primary text-white font-bold shadow-xs"
                      : "font-semibold text-neutral-dark hover:bg-slate-100"
                      }`}
                  >
                    <span>{item.label}</span>
                    {active && (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white text-primary">
                        Aktif
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>

            {/* Kartu Diagnosa AI (Wajib Login Pelanggan untuk Chat Penuh) */}
            <Link
              href="/smart-discovery"
              onClick={() => setMobileDrawerOpen(false)}
              className="flex items-center justify-between p-2.5 rounded-xl bg-white border border-sky-200 text-neutral-dark shadow-servio-sm hover:border-primary/40 transition-all"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-sky text-primary flex items-center justify-center shrink-0">
                  <ChatCircleDots size={18} weight="duotone" />
                </div>
                <div>
                  <p className="text-xs font-bold text-neutral-dark flex items-center gap-1.5">
                    <span>Diagnosa AI Penuh</span>
                    <Lock size={11} weight="fill" className="text-secondary" />
                  </p>
                  <p className="text-[11px] text-neutral-slate">
                    Khusus Pelanggan login (simulasi gratis di Beranda)
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-bold text-primary bg-sky/70 px-2 py-0.5 rounded-full border border-sky-200 shrink-0 inline-flex items-center gap-1">
                <span>Masuk</span>
                <ArrowRight size={10} weight="bold" />
              </span>
            </Link>

            <div className="border-t border-slate-100 pt-3 flex flex-col gap-2">
              <Link
                href="/auth/login"
                onClick={() => setMobileDrawerOpen(false)}
                className="w-full py-2.5 rounded-xl border border-slate-300 text-neutral-dark text-xs font-bold text-center hover:bg-slate-100"
              >
                Masuk Akun
              </Link>
              <Link
                href="/auth/register?type=customer"
                onClick={() => setMobileDrawerOpen(false)}
                className="w-full py-2.5 rounded-xl bg-primary text-white text-xs font-bold text-center shadow-servio-sm hover:bg-primary-dark"
              >
                Daftar Pelanggan Gratis
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            {/* Profil & Lokasi Ringkas Customer Mobile */}
            <div className="grid grid-cols-1 gap-2 pb-1 border-b border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setMobileDrawerOpen(false);
                  openLocationModal();
                }}
                className="flex items-center justify-between px-3 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs text-neutral-dark font-medium"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <MapPin
                    size={15}
                    weight="fill"
                    className={activeLocation.isGps ? "text-emerald-600 shrink-0" : "text-primary shrink-0"}
                  />
                  <span className="truncate">
                    Lokasi: {activeLocation.city || activeLocation.displayName}
                  </span>
                </div>
                <span className="text-[11px] font-bold text-primary underline shrink-0 ml-2">
                  Ubah
                </span>
              </button>

              <Link
                href="/search"
                prefetch={false}
                onClick={() => setMobileDrawerOpen(false)}
                className="flex items-center gap-2 px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs text-neutral-slate font-medium"
              >
                <MagnifyingGlass size={15} weight="bold" className="text-primary shrink-0" />
                <span>Cari produk atau jasa...</span>
              </Link>
            </div>

            {/* Diagnosa AI highlight card for Mobile Customer */}
            <Link
              href="/smart-discovery"
              prefetch={false}
              onClick={() => setMobileDrawerOpen(false)}
              className="flex items-center justify-between p-2.5 rounded-xl bg-sky-light border border-sky-200 text-neutral-dark hover:border-primary/40 transition-all"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-white text-primary flex items-center justify-center shrink-0">
                  <ChatCircleDots size={17} weight="duotone" className="text-primary" />
                </div>
                <div>
                  <p className="text-xs font-bold text-neutral-dark">Diagnosa AI</p>
                  <p className="text-[11px] text-neutral-slate">Cari solusi kerusakan &amp; teknisi otomatis</p>
                </div>
              </div>
              <span className="text-[11px] font-bold text-primary bg-white px-2 py-0.5 rounded-full border border-sky-200 inline-flex items-center gap-1 shrink-0">
                <span>Mulai</span>
                <ArrowRight size={10} weight="bold" />
              </span>
            </Link>

            <Link
              href="/"
              prefetch={false}
              onClick={() => setMobileDrawerOpen(false)}
              className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs transition-colors ${isHomeActive
                ? "font-bold text-primary bg-sky/50"
                : "font-semibold text-neutral-dark hover:bg-slate-100"
                }`}
            >
              <span>Beranda</span>
              {isHomeActive && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-primary text-white">
                  Aktif
                </span>
              )}
            </Link>
            <Link
              href="/products"
              prefetch={false}
              onClick={() => setMobileDrawerOpen(false)}
              className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs transition-colors ${isProductsActive
                ? "font-bold text-primary bg-sky/50"
                : "font-semibold text-neutral-dark hover:bg-slate-100"
                }`}
            >
              <span>Katalog Produk &amp; Sparepart</span>
              {isProductsActive && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-primary text-white">
                  Aktif
                </span>
              )}
            </Link>
            <Link
              href={`/services?city=${resolveLocationToCityCode(activeLocation.city)}`}
              prefetch={false}
              onClick={() => setMobileDrawerOpen(false)}
              className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs transition-colors ${isServicesActive
                ? "font-bold text-primary bg-sky/50"
                : "font-semibold text-neutral-dark hover:bg-slate-100"
                }`}
            >
              <span>Katalog Jasa &amp; Teknisi</span>
              {isServicesActive && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-primary text-white">
                  Aktif
                </span>
              )}
            </Link>
            <Link
              href="/cart"
              prefetch={false}
              onClick={() => setMobileDrawerOpen(false)}
              className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs transition-colors ${pathname.startsWith("/cart")
                ? "font-bold text-primary bg-sky/50"
                : "font-semibold text-neutral-dark hover:bg-slate-100"
                }`}
            >
              <span>Keranjang Belanja</span>
              {effectiveCartCount > 0 && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-secondary text-white">
                  {effectiveCartCount}
                </span>
              )}
            </Link>
            <Link
              href="/chat"
              prefetch={false}
              onClick={() => setMobileDrawerOpen(false)}
              className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs transition-colors ${pathname.startsWith("/chat")
                ? "font-semibold text-primary bg-sky/70"
                : "font-semibold text-neutral-dark hover:bg-slate-100"
                }`}
            >
              <span>Chat &amp; Pesan</span>
              {pathname.startsWith("/chat") && (
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-primary text-white">
                  Aktif
                </span>
              )}
            </Link>
            <Link
              href="/orders"
              prefetch={false}
              onClick={() => setMobileDrawerOpen(false)}
              className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs transition-colors ${isOrdersActive && !pathname.startsWith("/warranties")
                ? "font-bold text-primary bg-sky/50"
                : "font-semibold text-neutral-dark hover:bg-slate-100"
                }`}
            >
              <span>Riwayat Pesanan Saya</span>
              {isOrdersActive && !pathname.startsWith("/warranties") && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-primary text-white">
                  Aktif
                </span>
              )}
            </Link>
            <Link
              href="/warranties"
              prefetch={false}
              onClick={() => setMobileDrawerOpen(false)}
              className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs transition-colors ${pathname.startsWith("/warranties")
                ? "font-bold text-primary bg-sky/50"
                : "font-semibold text-neutral-dark hover:bg-slate-100"
                }`}
            >
              <span>Garansi &amp; Perlindungan</span>
              {pathname.startsWith("/warranties") && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-primary text-white">
                  Aktif
                </span>
              )}
            </Link>
            <Link
              href="/profile"
              prefetch={false}
              onClick={() => setMobileDrawerOpen(false)}
              className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs transition-colors ${pathname.startsWith("/profile")
                ? "font-bold text-primary bg-sky/50"
                : "font-semibold text-neutral-dark hover:bg-slate-100"
                }`}
            >
              <span>Akun &amp; Profil Saya ({user.name})</span>
              {pathname.startsWith("/profile") && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-primary text-white">
                  Aktif
                </span>
              )}
            </Link>
            <div className="pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={async () => {
                  setMobileDrawerOpen(false);
                  await logout();
                  setIsPublicGuest(true);
                }}
                className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold"
              >
                <SignOut size={16} />
                <span>Keluar Akun</span>
              </button>
            </div>
          </div>
        )}
      </div>
    )
  }
    </nav>
  );
}
