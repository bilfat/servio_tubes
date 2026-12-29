import React from "react";
import Link from "next/link";
import { LockKey, ArrowLeft } from "@phosphor-icons/react";

interface PermissionDeniedProps {
  requiredRole?: string;
  requiredPermission?: string;
  message?: string;
  action?: React.ReactNode;
}

export function PermissionDenied({
  requiredRole,
  requiredPermission,
  message = "Anda tidak memiliki hak akses yang memadai untuk membuka halaman atau fitur ini.",
  action,
}: PermissionDeniedProps) {
  return (
    <div className="bg-white rounded-2xl p-6 sm:p-8 text-center max-w-lg mx-auto flex flex-col items-center justify-center space-y-4 border border-amber-200 my-6">
      <div className="w-14 h-14 rounded-xl bg-amber-50 text-warning flex items-center justify-center border border-amber-200">
        <LockKey size={30} weight="duotone" />
      </div>

      <div className="space-y-1.5">
        <h2 className="type-h2 text-neutral-dark">
          Akses Ditolak (403 Forbidden)
        </h2>
        <p className="type-body text-neutral-slate max-w-md">
          {message}
        </p>

        {(requiredRole || requiredPermission) && (
          <div className="mt-3 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-neutral-slate text-left space-y-1 max-w-xs mx-auto">
            {requiredRole && (
              <p>
                <strong>Peran yang dibutuhkan:</strong> {requiredRole}
              </p>
            )}
            {requiredPermission && (
              <p>
                <strong>Wewenang:</strong> {requiredPermission}
              </p>
            )}
          </div>
        )}
      </div>

      <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
        {action}
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-lg bg-slate-100 text-neutral-dark text-[13px] font-semibold hover:bg-slate-200 transition-colors"
        >
          <ArrowLeft size={14} weight="bold" />
          Kembali ke Beranda
        </Link>
      </div>
    </div>
  );
}
