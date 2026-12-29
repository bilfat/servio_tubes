"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Star,
  ArrowClockwise,
  Trash,
  UserCheck,
  CalendarBlank,
} from "@phosphor-icons/react";
import { EmptyState } from "@/components/feedback/EmptyState";
import { Toast } from "@/components/feedback/Toast";

interface FavoriteItem {
  id: string;
  serviceId: string;
  serviceTitle: string;
  providerId: string;
  providerName: string;
  technicianName: string;
  rating: number;
  lastBookedDate: string;
  lastPrice: number;
  defaultMode: string;
}

const INITIAL_FAVORITES: FavoriteItem[] = [
  {
    id: "fav-1",
    serviceId: "srv-ac-cuci-standar",
    serviceTitle: "Cuci & Perawatan AC Split 0.5 - 1 PK",
    providerId: "prov-bintang-teknik",
    providerName: "Bintang Teknik Mandiri",
    technicianName: "Budi Santoso",
    rating: 4.9,
    lastBookedDate: "12 Juni 2026",
    lastPrice: 75000,
    defaultMode: "Home Service",
  },
  {
    id: "fav-2",
    serviceId: "srv-ganti-oli-tuneup",
    serviceTitle: "Home Service Ganti Oli & Tune Up Mobil",
    providerId: "prov-autopro",
    providerName: "AutoPro Mobile Workshop",
    technicianName: "Ahmad Fauzi",
    rating: 5.0,
    lastBookedDate: "15 September 2026",
    lastPrice: 605000,
    defaultMode: "Home Service",
  },
];

export default function FavoritesQuickRebookPage() {
  const [favorites, setFavorites] = useState<FavoriteItem[]>(INITIAL_FAVORITES);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const handleRemoveFavorite = (id: string) => {
    setFavorites((prev) => prev.filter((f) => f.id !== id));
    setToastMessage("Layanan berhasil dihapus dari daftar favorit.");
  };

  return (
    <div className="min-h-[100dvh] bg-white pb-24">
      {/* Header */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-3 sm:px-6 py-5 sm:py-8">
          <h1 className="type-h1 text-slate-900">
            Teknisi Favorit &amp; Pesan Ulang Cepat
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Panggil kembali teknisi andalan yang sudah terbukti memuaskan dengan konfigurasi pesanan sebelumnya.
          </p>
        </div>
      </div>

      {/* Favorites List */}
      <div className="max-w-5xl mx-auto px-3 sm:px-6 py-5 sm:py-8">
        {favorites.length === 0 ? (
          <EmptyState
            title="Belum Ada Teknisi Favorit"
            description="Tandai layanan atau teknisi terbaik sebagai favorit setelah pengerjaan selesai untuk pesan ulang instan."
            action={
              <Link
                href="/services"
                className="px-4 py-2 bg-[#0F4C81] text-white text-xs font-bold rounded-xl"
              >
                Cari Layanan Servio
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-5">
            {favorites.map((fav) => (
              <motion.div
                key={fav.id}
                layout
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white rounded-xl border border-slate-200/80 p-3 sm:p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between min-w-0"
              >
                <div>
                  <div className="flex items-center justify-between gap-1.5 mb-2 sm:mb-3">
                    <span className="text-[11px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-lg truncate">
                      {fav.defaultMode}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveFavorite(fav.id)}
                      className="text-neutral-muted hover:text-rose-500 transition p-1 rounded-lg focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:outline-none shrink-0"
                      title="Hapus dari Favorit"
                      aria-label="Hapus dari Favorit"
                    >
                      <Trash size={15} />
                    </button>
                  </div>

                  <h3 className="text-xs sm:text-base font-bold text-slate-900 leading-snug line-clamp-2">
                    {fav.serviceTitle}
                  </h3>
                  <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 truncate">{fav.providerName}</p>

                  <div className="mt-2.5 sm:mt-4 p-2 sm:p-3.5 bg-slate-50 rounded-xl sm:rounded-2xl border border-slate-200/60 space-y-1.5 sm:space-y-2 text-[11px] sm:text-xs">
                    <div className="flex items-center justify-between gap-1 text-slate-700">
                      <span className="hidden sm:flex items-center gap-1.5 text-slate-500">
                        <UserCheck size={15} className="text-emerald-600" />
                        Teknisi:
                      </span>
                      <span className="font-bold text-slate-900 truncate">{fav.technicianName}</span>
                    </div>

                    <div className="hidden sm:flex items-center justify-between text-slate-700">
                      <span className="flex items-center gap-1.5 text-slate-500">
                        <CalendarBlank size={15} />
                        Pernah Dipesan:
                      </span>
                      <span className="font-medium text-slate-600">{fav.lastBookedDate}</span>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 text-slate-700">
                      <span className="text-slate-500">Estimasi:</span>
                      <span className="font-bold text-primary sm:text-slate-900 tabular-nums">
                        Rp {fav.lastPrice.toLocaleString("id-ID")}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-3 sm:mt-5 pt-2.5 sm:pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-1 text-[11px] sm:text-xs text-amber-600 font-bold">
                    <Star size={14} weight="fill" />
                    <span>{fav.rating}</span>
                  </div>

                  <Link
                    href={`/bookings/new?serviceId=${fav.serviceId}&providerId=${fav.providerId}&technician=${encodeURIComponent(
                      fav.technicianName
                    )}`}
                    className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 sm:px-4 sm:py-2.5 rounded-xl bg-[#0F4C81] text-white text-[11px] sm:text-xs font-bold hover:bg-[#0c3c66] transition shadow-sm shadow-sky-900/10"
                  >
                    <ArrowClockwise size={14} weight="bold" className="shrink-0" />
                    <span>Pesan Ulang</span>
                  </Link>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {toastMessage && (
        <Toast
          message={toastMessage}
          type="success"
          onClose={() => setToastMessage(null)}
        />
      )}
    </div>
  );
}
