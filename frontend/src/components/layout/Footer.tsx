"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ShieldCheck,
  CheckCircle,
  Clock,
  Headset,
  Phone,
  EnvelopeSimple,
  MapPin,
  LockKey,
  ArrowUp,
  ArrowRight,
  ChatCircleDots,
  Wrench,
  Package,
  Storefront,
} from "@phosphor-icons/react";

export function Footer() {
  const scrollToTop = () => {
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <footer
      aria-label="Informasi dan Navigasi Footer SERVIO"
      className="bg-gradient-to-b from-[#0F4C81] via-[#0D4373] to-[#0A3358] text-slate-200 border-t border-sky-800/40 transition-colors pb-6 md:pb-10 pt-6 md:pt-12 mt-auto w-full selection:bg-secondary selection:text-white"
    >
      <div className="w-full px-4 sm:px-8 lg:px-14 xl:px-16 2xl:px-20">
        {/* TOP TRUST & INTEGRITY STRIP (compact 2x2 on mobile, 4-col detailed on md+) */}
        <div className="pb-5 mb-5 md:pb-10 md:mb-10 border-b border-white/15">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
            <div className="flex items-center sm:items-start gap-2.5 sm:gap-3.5">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-sky-300 shrink-0 shadow-xs">
                <ShieldCheck size={18} weight="bold" />
              </div>
              <div>
                <p className="text-xs sm:text-sm font-semibold text-white font-heading leading-tight">
                  100% Proteksi Escrow
                </p>
                <p className="hidden sm:block text-xs text-sky-100/80 mt-0.5 leading-relaxed">
                  Dana aman di rekening penampung sampai pekerjaan tuntas dan Anda setujui.
                </p>
              </div>
            </div>

            <div className="flex items-center sm:items-start gap-2.5 sm:gap-3.5">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-sky-300 shrink-0 shadow-xs">
                <CheckCircle size={18} weight="bold" />
              </div>
              <div>
                <p className="text-xs sm:text-sm font-semibold text-white font-heading leading-tight">
                  Teknisi Teruji KYC
                </p>
                <p className="hidden sm:block text-xs text-sky-100/80 mt-0.5 leading-relaxed">
                  Verifikasi identitas resmi, uji sertifikasi teknis, dan kepatuhan SOP ketat.
                </p>
              </div>
            </div>

            <div className="flex items-center sm:items-start gap-2.5 sm:gap-3.5">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-sky-300 shrink-0 shadow-xs">
                <Clock size={18} weight="bold" />
              </div>
              <div>
                <p className="text-xs sm:text-sm font-semibold text-white font-heading leading-tight">
                  Garansi 30-90 Hari
                </p>
                <p className="hidden sm:block text-xs text-sky-100/80 mt-0.5 leading-relaxed">
                  Jaminan purna jual transparan dengan klaim digital langsung dari aplikasi.
                </p>
              </div>
            </div>

            <div className="flex items-center sm:items-start gap-2.5 sm:gap-3.5">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-sky-300 shrink-0 shadow-xs">
                <Headset size={18} weight="bold" />
              </div>
              <div>
                <p className="text-xs sm:text-sm font-semibold text-white font-heading leading-tight">
                  Bantuan 24/7 Siaga
                </p>
                <p className="hidden sm:block text-xs text-sky-100/80 mt-0.5 leading-relaxed">
                  Customer care responsif via WhatsApp dan hotline untuk konsultasi perbaikan.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* MAIN NAVIGATION & BRAND GRID */}
        <div className="grid grid-cols-2 lg:grid-cols-12 gap-x-4 gap-y-5 lg:gap-8 pb-6 md:pb-12 border-b border-white/15">
          {/* Brand & Corporate Overview (col-span-2 lg:col-span-4) */}
          <div className="col-span-2 lg:col-span-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-3">
                <Link
                  href="/"
                  className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-white hover:bg-sky-50 text-slate-900 shadow-servio-sm border border-white/60 transition-colors group w-fit"
                  title="SERVIO - Beranda Utama"
                >
                  <div className="relative h-6 sm:h-8 flex items-center shrink-0">
                    <Image
                      src="/brand/logo.png"
                      alt="Logo SERVIO"
                      width={44}
                      height={32}
                      className="h-6 sm:h-8 w-auto object-contain shrink-0"
                    />
                  </div>
                  <span className="font-brand-latin text-xl sm:text-2xl leading-none font-bold text-slate-900 group-hover:text-primary transition-colors select-none tracking-tight pt-0.5">
                    Servio
                  </span>
                </Link>
                <span className="sm:hidden text-[11px] font-semibold text-sky-200">
                  Hotline: <strong className="text-white">1500-789</strong>
                </span>
              </div>

              <p className="hidden sm:block text-xs font-semibold uppercase tracking-wider text-rose-300 mt-2 font-heading">
                More Than Service, A Better Everyday
              </p>

              <p className="text-[11px] sm:text-xs text-sky-100/80 mt-2 sm:mt-3 leading-relaxed max-w-sm">
                Ekosistem perbaikan, pemeliharaan fasilitas, dan suku cadang resmi terlengkap di Indonesia.
              </p>

              {/* Regulatory Notice */}
              <div className="hidden sm:flex mt-4 items-center gap-2 text-xs text-sky-100/80">
                <LockKey size={14} weight="bold" className="text-sky-300/80 shrink-0" />
                <span>Terdaftar resmi PT Servio Teknologi Indonesia &middot; KBLI 2026</span>
              </div>
            </div>

            {/* Official Contact Points */}
            <div className="hidden sm:block mt-6 pt-5 border-t border-white/10 space-y-2.5">
              <div className="flex items-center gap-2.5 text-xs text-sky-100/90">
                <Phone size={15} weight="bold" className="text-sky-300 shrink-0" />
                <span>Hotline Resmi: <strong className="text-white">1500-789</strong> (Bebas Pulsa)</span>
              </div>
              <div className="flex items-center gap-2.5 text-xs text-sky-100/90">
                <EnvelopeSimple size={15} weight="bold" className="text-sky-300 shrink-0" />
                <a
                  href="mailto:support@servio.id"
                  className="hover:text-white transition-colors underline-offset-2 hover:underline"
                >
                  support@servio.id
                </a>
              </div>
              <div className="flex items-start gap-2.5 text-xs text-sky-100/90">
                <MapPin size={15} weight="bold" className="text-sky-300 shrink-0 mt-0.5" />
                <span>Jakarta Selatan, DKI Jakarta, Indonesia</span>
              </div>
            </div>
          </div>

          {/* Column 1: Layanan Jasa */}
          <div className="col-span-1 lg:col-span-2">
            <h2 className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-sky-200 font-heading mb-2 sm:mb-3.5 flex items-center gap-1.5">
              <Wrench size={13} weight="bold" className="text-sky-300" />
              <span>Layanan Jasa</span>
            </h2>
            <ul className="space-y-1 sm:space-y-2 text-[11px] sm:text-xs">
              <li>
                <Link href="/services?domain=repair-technical" className="text-sky-100/80 hover:text-white transition-colors block py-0.5">
                  Repair &amp; Technical
                </Link>
              </li>
              <li>
                <Link href="/services?domain=home-building" className="text-sky-100/80 hover:text-white transition-colors block py-0.5">
                  Home &amp; Building
                </Link>
              </li>
              <li>
                <Link href="/services?domain=cleaning" className="text-sky-100/80 hover:text-white transition-colors block py-0.5">
                  Cleaning &amp; Sanitasi
                </Link>
              </li>
              <li className="hidden sm:block">
                <Link href="/services?domain=maintenance" className="text-sky-100/80 hover:text-white transition-colors block py-0.5">
                  Maintenance Berkala
                </Link>
              </li>
              <li className="hidden sm:block">
                <Link href="/services?domain=environment" className="text-sky-100/80 hover:text-white transition-colors block py-0.5">
                  Lingkungan &amp; Hama
                </Link>
              </li>
              <li className="hidden sm:block">
                <Link href="/services?domain=automotive" className="text-sky-100/80 hover:text-white transition-colors block py-0.5">
                  Otomotif &amp; Mobilitas
                </Link>
              </li>
              <li className="pt-0.5">
                <Link href="/services" className="font-semibold text-sky-300 hover:text-white transition-colors inline-flex items-center gap-1">
                  <span>Semua 40+ Jasa</span>
                  <ArrowRight size={11} weight="bold" />
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 2: Produk & Mitra */}
          <div className="col-span-1 lg:col-span-2">
            <h2 className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-sky-200 font-heading mb-2 sm:mb-3.5 flex items-center gap-1.5">
              <Package size={13} weight="bold" className="text-sky-300" />
              <span>Produk &amp; Mitra</span>
            </h2>
            <ul className="space-y-1 sm:space-y-2 text-[11px] sm:text-xs">
              <li>
                <Link href="/products" className="text-sky-100/80 hover:text-white transition-colors block py-0.5">
                  Katalog Suku Cadang
                </Link>
              </li>
              <li>
                <Link href="/registration" className="text-sky-100/80 hover:text-white transition-colors block py-0.5">
                  Daftar Jadi Mitra
                </Link>
              </li>
              <li className="hidden sm:block">
                <Link href="/registration" className="text-sky-100/80 hover:text-white transition-colors block py-0.5">
                  Merchant Toko Resmi
                </Link>
              </li>
              <li className="hidden sm:block">
                <Link href="/registration" className="text-sky-100/80 hover:text-white transition-colors block py-0.5">
                  Kerja Sama B2B Supplier
                </Link>
              </li>
              <li className="pt-0.5">
                <Link href="/registration/status" className="font-semibold text-sky-300 hover:text-white transition-colors inline-flex items-center gap-1">
                  <span>Cek Status Mitra</span>
                  <ArrowRight size={11} weight="bold" />
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Fitur Pintar */}
          <div className="col-span-1 lg:col-span-2">
            <h2 className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-sky-200 font-heading mb-2 sm:mb-3.5 flex items-center gap-1.5">
              <ChatCircleDots size={13} weight="duotone" className="text-sky-300" />
              <span>Fitur Pintar</span>
            </h2>
            <ul className="space-y-1 sm:space-y-2 text-[11px] sm:text-xs">
              <li>
                <Link href="/how-it-works" className="text-sky-100/80 hover:text-white transition-colors block py-0.5">
                  Cara Kerja &amp; Escrow
                </Link>
              </li>
              <li>
                <Link href="/smart-discovery" className="text-sky-100/80 hover:text-white transition-colors block py-0.5">
                  Diagnosa AI
                </Link>
              </li>
              <li>
                <Link href="/warranties" className="text-sky-100/80 hover:text-white transition-colors block py-0.5">
                  Cek Garansi Digital
                </Link>
              </li>
              <li className="hidden sm:block">
                <Link href="/how-it-works" className="text-sky-100/80 hover:text-white transition-colors block py-0.5">
                  Standar SOP &amp; Keamanan
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 4: Bantuan & Legalitas */}
          <div className="col-span-1 lg:col-span-2">
            <h2 className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-sky-200 font-heading mb-2 sm:mb-3.5 flex items-center gap-1.5">
              <Storefront size={13} weight="bold" className="text-sky-300" />
              <span>Bantuan &amp; Legal</span>
            </h2>
            <ul className="space-y-1 sm:space-y-2 text-[11px] sm:text-xs">
              <li>
                <Link href="/faq" className="text-sky-100/80 hover:text-white transition-colors block py-0.5">
                  Pusat Bantuan &amp; FAQ
                </Link>
              </li>
              <li>
                <Link href="/contact" className="text-sky-100/80 hover:text-white transition-colors block py-0.5">
                  Hubungi Dukungan 24/7
                </Link>
              </li>
              <li>
                <Link href="/faq#terms" className="text-sky-100/80 hover:text-white transition-colors block py-0.5">
                  Syarat &amp; Ketentuan
                </Link>
              </li>
              <li className="hidden sm:block">
                <Link href="/faq#privacy" className="text-sky-100/80 hover:text-white transition-colors block py-0.5">
                  Kebijakan Privasi Data
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* BOTTOM UTILITY & COPYRIGHT BAR */}
        <div className="pt-4 md:pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] sm:text-xs text-sky-200/80">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-4 gap-y-1 text-center sm:text-left">
            <span>&copy; {new Date().getFullYear()} PT Servio Teknologi Indonesia.</span>
            <div className="flex items-center gap-2.5 text-[11px] text-sky-100/75">
              <Link href="/faq#terms" className="hover:text-white transition-colors">
                Ketentuan
              </Link>
              <span>&middot;</span>
              <Link href="/faq#privacy" className="hover:text-white transition-colors">
                Privasi
              </Link>
            </div>
          </div>

          <button
            type="button"
            onClick={scrollToTop}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/20 bg-white/10 hover:bg-white/20 text-white transition-all text-[11px] sm:text-xs font-medium focus:outline-none focus:ring-2 focus:ring-white/30 cursor-pointer"
            title="Kembali ke atas halaman"
          >
            <span>Kembali ke Atas</span>
            <ArrowUp size={12} weight="bold" />
          </button>
        </div>
      </div>
    </footer>
  );
}
