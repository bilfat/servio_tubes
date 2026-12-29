"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useActiveRole } from "@/context/RoleContext";
import {
  House,
  Package,
  Sparkle,
  Wrench,
  User,
  BookOpen,
} from "@phosphor-icons/react";
import { useCart } from "@/features/cart/useCart";

interface BottomNavProps {
  orderBadgeCount?: number;
  cartBadgeCount?: number;
}

export function BottomNav({ orderBadgeCount, cartBadgeCount }: BottomNavProps) {
  const { activeRole, isPublicGuest } = useActiveRole();
  useCart();
  const pathname = usePathname();
  void cartBadgeCount;

  // Hide BottomNav on public guest, non-customer/worker roles, full-screen chat/AI, and ALL detail/transactional sub-routes
  const isDetailOrFullScreen = Boolean(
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
    pathname?.startsWith("/checkout") ||
    pathname === "/cart" ||
    pathname?.startsWith("/cart/") ||
    pathname?.startsWith("/smart-discovery") ||
    pathname === "/chat" ||
    pathname?.startsWith("/chat/") ||
    pathname === "/worker/chat" ||
    pathname?.startsWith("/worker/chat/")
  );

  if (
    isPublicGuest ||
    (activeRole !== "CUSTOMER" && activeRole !== "WORKER_TECHNICIAN") ||
    isDetailOrFullScreen
  ) {
    return null;
  }

  const customerItems = [
    { label: "Beranda", href: "/", icon: House },
    { label: "Barang", href: "/products", icon: Package },
    { label: "Diagnosa", href: "/smart-discovery", icon: Sparkle },
    { label: "Jasa", href: "/services", icon: Wrench },
    {
      label: "Saya",
      href: "/profile",
      icon: User,
      badge: orderBadgeCount && orderBadgeCount > 0 ? String(orderBadgeCount) : undefined,
    },
  ];

  const workerItems = [
    { label: "Dashboard", href: "/worker/dashboard", icon: House },
    {
      label: "Pekerjaan",
      href: "/worker/jobs",
      icon: Wrench,
      badge: orderBadgeCount && orderBadgeCount > 0 ? String(orderBadgeCount) : undefined,
    },
    { label: "Panduan SOP", href: "/worker/guide", icon: BookOpen },
    { label: "Profil", href: "/worker/profile", icon: User },
  ];

  const items = activeRole === "CUSTOMER" ? customerItems : workerItems;

  const isItemActive = (href: string) => {
    if (href === "/") {
      return pathname === "/";
    }
    if (href === "/profile") {
      return (
        pathname.startsWith("/profile") ||
        pathname === "/orders" ||
        pathname === "/warranties" ||
        pathname.startsWith("/bookings")
      );
    }
    if (href === "/products") {
      return pathname === "/products" || pathname.startsWith("/products?");
    }
    if (href === "/services") {
      return pathname === "/services" || pathname.startsWith("/services?");
    }
    if (href === "/smart-discovery") {
      return pathname.startsWith("/smart-discovery");
    }
    if (href === "/worker/dashboard") {
      return pathname === "/worker/dashboard";
    }
    if (href === "/worker/jobs") {
      return pathname.startsWith("/worker/jobs");
    }
    if (href === "/worker/guide") {
      return pathname.startsWith("/worker/guide");
    }
    if (href === "/worker/profile") {
      return pathname.startsWith("/worker/profile");
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <nav
      aria-label="Navigasi Bawah Seluler"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-200 shadow-servio-sm pb-safe"
    >
      <div className="flex items-center justify-around h-16 px-1">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = isItemActive(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={false}
              className={`relative flex flex-col items-center justify-center min-w-[56px] min-h-[44px] px-1.5 py-1 rounded-lg transition-colors ${
                isActive
                  ? "text-primary font-semibold"
                  : "text-neutral-slate hover:text-neutral-dark font-medium"
              }`}
            >
              <div className="relative">
                <Icon
                  size={21}
                  weight={isActive ? "fill" : "regular"}
                  className={isActive ? "text-primary" : "text-neutral-slate"}
                />
                {item.badge && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-secondary text-white text-[11px] font-bold flex items-center justify-center ring-2 ring-white">
                    {item.badge}
                  </span>
                )}
              </div>
              <span className="text-[11px] mt-0.5 tracking-tight font-body">
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
