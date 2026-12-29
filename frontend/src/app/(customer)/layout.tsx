"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { useActiveRole } from "@/context/RoleContext";
import { Button } from "@/components/ui/Button";
import { Lock, SignIn, UserSwitch, House } from "@phosphor-icons/react";
import { getRoleDashboard, isOperationalRole } from "@/lib/roleNavigation";

export default function CustomerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isPublicGuest, activeRole, switchRole } = useActiveRole();
  const pathname = usePathname();
  const router = useRouter();
  const isDokuReturn =
    pathname === "/payments/doku-return" ||
    pathname?.startsWith("/payments/doku-return/");
  const isPublicAllowed =
    pathname === "/support" || pathname?.startsWith("/support") || isDokuReturn;

  const isOperational = isOperationalRole(activeRole) && !isPublicGuest && !isDokuReturn;

  React.useEffect(() => {
    if (isOperational) {
      const dest = getRoleDashboard(activeRole);
      router.replace(dest);
    }
  }, [isOperational, activeRole, router]);

  if (isDokuReturn) {
    return <>{children}</>;
  }

  if (isOperational) {
    const dashboardUrl = getRoleDashboard(activeRole);
    return (
      <AppShell>
        <div className="min-h-[70vh] flex items-center justify-center px-4 py-12">
          <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-servio-sm text-center">
            <div className="w-14 h-14 mx-auto mb-4 rounded-xl bg-sky-light text-primary flex items-center justify-center border border-sky-200">
              <Lock size={28} weight="duotone" />
            </div>

            <h2 className="type-h2 text-neutral-dark mb-2">
              Khusus Akun Pelanggan
            </h2>
            <p className="type-body text-neutral-slate mb-6">
              Anda sedang aktif dengan peran <strong className="text-neutral-dark">{activeRole?.replace(/_/g, " ")}</strong>. 
              Halaman ini diperuntukkan bagi pelanggan SERVIO. Mengalihkan ke dashboard kerja Anda...
            </p>

            <div className="flex flex-col gap-3">
              <Link href={dashboardUrl}>
                <Button variant="primary" className="w-full flex items-center justify-center gap-2">
                  <span>Buka Dashboard {activeRole?.replace(/_/g, " ")}</span>
                </Button>
              </Link>
              <Button
                variant="outline"
                className="w-full flex items-center justify-center gap-2"
                onClick={() => switchRole("CUSTOMER")}
              >
                <UserSwitch size={18} weight="bold" />
                <span>Beralih ke Akun Pelanggan</span>
              </Button>
            </div>
          </div>
        </div>
      </AppShell>
    );
  }

  if (isPublicGuest && !isPublicAllowed) {
    return (
      <AppShell>
        <div className="min-h-[70vh] flex items-center justify-center px-4 py-12">
          <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-servio-sm text-center">
            <div className="w-14 h-14 mx-auto mb-4 rounded-xl bg-amber-50 text-warning flex items-center justify-center border border-amber-200">
              <Lock size={28} weight="duotone" />
            </div>

            <h2 className="type-h2 text-neutral-dark mb-2">
              Akses Halaman Dibatasi
            </h2>
            <p className="type-body text-neutral-slate mb-6">
              Anda sedang menjelajah sebagai <strong className="text-neutral-dark">Tamu Publik (Guest)</strong>. 
              Halaman ini memerlukan akun SERVIO aktif untuk mengelola pesanan, aset, garansi, dan data pelanggan.
            </p>

            <div className="flex flex-col gap-3">
              <Link href={`/auth/login?returnUrl=${encodeURIComponent(pathname || "/orders")}`}>
                <Button variant="primary" className="w-full flex items-center justify-center gap-2">
                  <SignIn size={18} weight="bold" />
                  <span>Masuk ke Akun SERVIO</span>
                </Button>
              </Link>

              <Link href="/">
                <Button variant="ghost" className="w-full flex items-center justify-center gap-2 text-neutral-slate hover:text-neutral-dark">
                  <House size={18} />
                  <span>Kembali ke Beranda</span>
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </AppShell>
    );
  }

  return <AppShell>{children}</AppShell>;
}
