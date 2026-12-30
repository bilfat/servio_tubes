import React from "react";
import { UserRole } from "@/types/auth";
import {
  House,
  CalendarCheck,
  ClipboardText,
  Package,
  ShoppingCart,
  MapPin,
  ShieldCheck,
  ClockCounterClockwise,
  Wrench,
  Sparkle,
  Users,
  ChatCircleText,
  Bank,
  Storefront,
  Truck,
  ChartLineUp,
  SlidersHorizontal,
  FileText,
  Receipt,
  Scales,
  GearSix,
  CheckCircle,
  CurrencyCircleDollar,
  Question,
  Info,
  Car,
  Broom,
  HouseLine,
  TreeEvergreen,
  User,
  Handshake,
  PlusCircle,
  Lightning,
  Drop,
  Flame,
  Fan,
  PaintRoller,
  Scissors,
  Camera,
  Plug,
  DeviceMobile,
  FirstAid,
  Lock,
  Folder,
  TrendUp,
  Star,
  Stack,
} from "@phosphor-icons/react";
export const CATEGORY_ICON_MAP: Record<string, React.ComponentType<any>> = {
  Wrench,
  HouseLine,
  Broom,
  GearSix,
  TreeEvergreen,
  Car,
  Lightning,
  ShieldCheck,
  Drop,
  Flame,
  Fan,
  PaintRoller,
  Scissors,
  Truck,
  Camera,
  Plug,
  DeviceMobile,
  FirstAid,
  Package,
  Storefront,
  Lock,
  Sparkle,
  Folder,
};
export type IconComponent = React.ComponentType<{
  size?: number | string;
  weight?: "thin" | "light" | "regular" | "bold" | "fill" | "duotone";
  className?: string;
}>;
export interface NavChildItem {
  id: string;
  label: string;
  href: string;
  badge?: string;
  icon?: IconComponent;
}
export interface NavigationItem {
  id: string;
  label: string;
  href: string;
  icon: IconComponent;
  badge?: string;
  roles: UserRole[];
  children?: NavChildItem[];
}
export interface NavigationSection {
  id: string;
  title: string;
  items: NavigationItem[];
}
/**
 * 6 Fixed Service Domains for Public and Customer Dropdowns (Points to valid App Router routes)
 */
export const SIX_SERVICE_DOMAINS = [
  { id: "2e379ce0-0a88-4c9e-8085-1a37fb487b62", label: "Repair & Technical", href: "/categories/2e379ce0-0a88-4c9e-8085-1a37fb487b62", icon: Wrench },
  { id: "92438132-1530-4711-8bf2-4d1c631fabf0", label: "Home & Building", href: "/categories/92438132-1530-4711-8bf2-4d1c631fabf0", icon: HouseLine },
  { id: "4e7f1415-07ae-4c93-966c-b44172ba4d67", label: "Cleaning", href: "/categories/4e7f1415-07ae-4c93-966c-b44172ba4d67", icon: Broom },
  { id: "8c927438-8b79-41ff-a8f4-9e2288e8b5b8", label: "Maintenance", href: "/categories/8c927438-8b79-41ff-a8f4-9e2288e8b5b8", icon: GearSix },
  { id: "48cadd7a-6707-4139-b650-4cadc74ca76b", label: "Environment", href: "/categories/48cadd7a-6707-4139-b650-4cadc74ca76b", icon: TreeEvergreen },
  { id: "06e8f70c-6a07-417c-ba04-38cf26976aef", label: "Automotive", href: "/categories/06e8f70c-6a07-417c-ba04-38cf26976aef", icon: Car },
];
/**
 * Public Landing Navigation Elements (P0.3)
 */
export const PUBLIC_NAV_ITEMS = [
  {
    id: "public-home",
    label: "Beranda",
    href: "/",
  },
  {
    id: "public-services",
    label: "Jasa",
    href: "/services",
  },
  {
    id: "public-products",
    label: "Produk & Sparepart",
    href: "/products",
  },
  {
    id: "public-partners",
    label: "Gabung Mitra",
    href: "/registration",
  },
  {
    id: "public-help",
    label: "Cara Kerja & Bantuan",
    href: "/how-it-works",
    children: [
      { id: "help-how-it-works", label: "Cara Kerja & Keamanan Uang", href: "/how-it-works", icon: Info },
      { id: "help-faq", label: "FAQ & Garansi Digital", href: "/faq", icon: Question },
      { id: "help-contact", label: "Hubungi Kami 24/7", href: "/contact", icon: ChatCircleText },
      { id: "help-reg-status", label: "Cek Status Pendaftaran Mitra", href: "/registration/status", icon: ClipboardText },
    ],
  },
];
/**
 * Hierarchical Navigation Matrix by Role (P1.3 / ROOT-08 complete sections)
 */
export const CANONICAL_NAVIGATION_SECTIONS: Partial<Record<UserRole, NavigationSection[]>> = {
  CUSTOMER: [
    {
      id: "cust-main",
      title: "Menu Utama",
      items: [
        { id: "cust-home", label: "Beranda", href: "/", icon: House, roles: ["CUSTOMER"] },
        { id: "cust-services", label: "Jasa", href: "/services", icon: Wrench, roles: ["CUSTOMER"] },
        { id: "cust-products", label: "Produk", href: "/products", icon: Package, roles: ["CUSTOMER"] },
        { id: "cust-chat", label: "Chat & Pesan", href: "/chat", icon: ChatCircleText, roles: ["CUSTOMER"], badge: "2" },
        { id: "cust-orders", label: "Pesanan Saya", href: "/orders", icon: ClipboardText, roles: ["CUSTOMER"] },
        { id: "cust-warranties", label: "Garansi & Pengajuan", href: "/warranties", icon: ShieldCheck, roles: ["CUSTOMER"] },
        { id: "cust-cart", label: "Keranjang Belanja", href: "/cart", icon: ShoppingCart, roles: ["CUSTOMER"] },
      ],
    },
    {
      id: "cust-account",
      title: "Akun & Layanan",
      items: [
        { id: "cust-profile", label: "Profil Akun", href: "/profile", icon: User, roles: ["CUSTOMER"] },
        { id: "cust-spay", label: "Saldo S-Pay", href: "/spay", icon: Bank, roles: ["CUSTOMER"] },
      ],
    },
  ],
  SERVICE_PROVIDER: [
    {
      id: "prov-summary",
      title: "Ringkasan",
      items: [
        {
          id: "prov-summary-root",
          label: "Ringkasan",
          href: "/provider/dashboard",
          icon: ChartLineUp,
          roles: ["SERVICE_PROVIDER"],
          children: [
            { id: "prov-dash", label: "Dasbor", href: "/provider/dashboard" },
            { id: "prov-analytics", label: "Analitik", href: "/provider/analytics" },
          ],
        },
      ],
    },
    {
      id: "prov-jobs",
      title: "Pekerjaan",
      items: [
        {
          id: "prov-jobs-root",
          label: "Pekerjaan",
          href: "/provider/orders",
          icon: ClipboardText,
          roles: ["SERVICE_PROVIDER"],
          children: [
            { id: "prov-ord", label: "Pesanan Jasa", href: "/provider/orders" },
            { id: "prov-schedule", label: "Jadwal Pekerjaan", href: "/provider/schedule" },
          ],
        },
      ],
    },
    {
      id: "prov-services",
      title: "Layanan",
      items: [
        {
          id: "prov-services-root",
          label: "Layanan",
          href: "/provider/services",
          icon: Wrench,
          roles: ["SERVICE_PROVIDER"],
          children: [
            { id: "prov-serv-catalog", label: "Katalog Layanan", href: "/provider/services" },
            { id: "prov-serv-perf", label: "Performa Layanan", href: "/provider/services?tab=performa" },
            { id: "prov-serv-tax", label: "Pengajuan Kategori", href: "/provider/services?tab=usulan" },
          ],
        },
      ],
    },
    {
      id: "prov-workers",
      title: "Teknisi",
      items: [
        {
          id: "prov-workers-root",
          label: "Teknisi",
          href: "/provider/workers",
          icon: Users,
          roles: ["SERVICE_PROVIDER"],
          children: [
            { id: "prov-work-list", label: "Daftar Teknisi", href: "/provider/workers" },
            { id: "prov-work-att", label: "Kehadiran", href: "/provider/workers?tab=ATTENDANCE" },
            { id: "prov-work-loc", label: "Lokasi Teknisi", href: "/provider/workers?tab=RADAR" },
            { id: "prov-work-recap", label: "Rekap Pekerjaan", href: "/provider/workers?tab=RECAP" },
          ],
        },
      ],
    },
    {
      id: "prov-messages",
      title: "Pesan",
      items: [
        { id: "prov-chat", label: "Pesan", href: "/provider/chat", icon: ChatCircleText, roles: ["SERVICE_PROVIDER"] },
      ],
    },
    {
      id: "prov-aftersales",
      title: "Purnajual & Ulasan",
      items: [
        {
          id: "prov-aftersales-root",
          label: "Purnajual & Ulasan",
          href: "/provider/warranty",
          icon: ShieldCheck,
          roles: ["SERVICE_PROVIDER"],
          children: [
            { id: "prov-claims", label: "Klaim & Refund", href: "/provider/warranty?tab=klaim" },
            { id: "prov-warranty-pkg", label: "Garansi", href: "/provider/warranty?tab=warranties" },
            { id: "prov-reviews", label: "Ulasan", href: "/provider/reviews" },
          ],
        },
      ],
    },
    {
      id: "prov-finance",
      title: "Keuangan",
      items: [
        {
          id: "prov-finance-root",
          label: "Keuangan",
          href: "/provider/spay",
          icon: Bank,
          roles: ["SERVICE_PROVIDER"],
          children: [
            { id: "prov-spay-summary", label: "Ringkasan S-Pay", href: "/provider/spay" },
            { id: "prov-spay-held", label: "Dana Tertahan", href: "/provider/spay?tab=HELD_FUNDS" },
            { id: "prov-spay-mov", label: "Mutasi Saldo", href: "/provider/spay?tab=MOVEMENTS" },
            { id: "prov-spay-with", label: "Pencairan", href: "/provider/spay?tab=WITHDRAWALS" },
            { id: "prov-spay-bank", label: "Rekening Bank", href: "/provider/spay?tab=BANKS" },
          ],
        },
      ],
    },
    {
      id: "prov-settings",
      title: "Pengaturan",
      items: [
        {
          id: "prov-settings-root",
          label: "Pengaturan",
          href: "/provider/profile",
          icon: SlidersHorizontal,
          roles: ["SERVICE_PROVIDER"],
          children: [
            { id: "prov-prof-id", label: "Profil Bengkel", href: "/provider/profile?tab=identitas" },
            { id: "prov-prof-area", label: "Alamat & Area Layanan", href: "/provider/profile?tab=area" },
            { id: "prov-prof-hours", label: "Jam Operasional & Booking", href: "/provider/profile?tab=jadwal" },
            { id: "prov-prof-policy", label: "Kebijakan Operasional", href: "/provider/profile?tab=kebijakan" },
            { id: "prov-prof-docs", label: "Legalitas", href: "/provider/profile?tab=dokumen" },
          ],
        },
      ],
    },
  ],
  WORKER_TECHNICIAN: [
    {
      id: "work-dash-section",
      title: "Dashboard",
      items: [
        { id: "work-dashboard", label: "Dashboard", href: "/worker/dashboard", icon: House, roles: ["WORKER_TECHNICIAN"] },
      ],
    },
    {
      id: "work-jobs-section",
      title: "Pekerjaan",
      items: [
        { id: "work-my-jobs", label: "Pekerjaan Saya", href: "/worker/jobs", icon: Wrench, roles: ["WORKER_TECHNICIAN"] },
        { id: "work-chat", label: "Chat Pelanggan", href: "/worker/chat", icon: ChatCircleText, roles: ["WORKER_TECHNICIAN"] },
      ],
    },
    {
      id: "work-support-section",
      title: "Bantuan",
      items: [
        { id: "work-guide", label: "Bantuan & SOP", href: "/worker/guide", icon: Question, roles: ["WORKER_TECHNICIAN"] },
      ],
    },
    {
      id: "work-profile-section",
      title: "Profil",
      items: [
        { id: "work-profile", label: "Profil & Portofolio", href: "/worker/profile", icon: User, roles: ["WORKER_TECHNICIAN"] },
      ],
    },
  ],
  CUSTOMER_SUPPORT: [
    {
      id: "cs-tickets",
      title: "Tiket & Antrean",
      items: [
        { id: "cs-dashboard", label: "Dashboard CS", href: "/support/dashboard", icon: ChartLineUp, roles: ["CUSTOMER_SUPPORT"] },
        { id: "cs-onboarding", label: "My Onboarding", href: "/staff/onboarding", icon: CheckCircle, roles: ["CUSTOMER_SUPPORT"] },
        { id: "cs-queue", label: "Antrean Tiket", href: "/support/queue", icon: ClipboardText, badge: "5", roles: ["CUSTOMER_SUPPORT"] },
        { id: "cs-cases", label: "Eskalasi Kasus", href: "/support/cases", icon: ClipboardText, roles: ["CUSTOMER_SUPPORT"] },
        { id: "cs-chat", label: "Chat Bantuan", href: "/support/chat", icon: ChatCircleText, roles: ["CUSTOMER_SUPPORT"] },
      ],
    },
    {
      id: "cs-resolution",
      title: "Resolusi & Mediasi",
      items: [
        { id: "cs-disputes", label: "Mediasi Sengketa", href: "/support/disputes", icon: Scales, roles: ["CUSTOMER_SUPPORT"] },
      ],
    },
  ],
  MERCHANT: [
    {
      id: "merch-summary",
      title: "Ringkasan",
      items: [
        {
          id: "merch-summary-root",
          label: "Ringkasan",
          href: "/merchant/dashboard",
          icon: ChartLineUp,
          roles: ["MERCHANT"],
          children: [
            { id: "merch-dash", label: "Dasbor", href: "/merchant/dashboard" },
            { id: "merch-reports", label: "Laporan Penjualan", href: "/merchant/reports" },
          ],
        },
      ],
    },
    {
      id: "merch-orders",
      title: "Pesanan",
      items: [
        { id: "merch-ord", label: "Pesanan", href: "/merchant/orders", icon: ClipboardText, roles: ["MERCHANT"] },
      ],
    },
    {
      id: "merch-products",
      title: "Produk",
      items: [
        {
          id: "merch-products-root",
          label: "Produk",
          href: "/merchant/products",
          icon: Package,
          roles: ["MERCHANT"],
          children: [
            { id: "merch-prod-catalog", label: "Katalog Produk", href: "/merchant/products" },
            { id: "merch-stocks", label: "Stok", href: "/merchant/stocks" },
            { id: "merch-tax-req", label: "Pengajuan Kategori", href: "/merchant/taxonomy-request" },
          ],
        },
      ],
    },
    {
      id: "merch-messages",
      title: "Pesan",
      items: [
        { id: "merch-chat", label: "Pesan", href: "/merchant/chat", icon: ChatCircleText, roles: ["MERCHANT"] },
      ],
    },
    {
      id: "merch-aftersales",
      title: "Purnajual & Ulasan",
      items: [
        {
          id: "merch-aftersales-root",
          label: "Purnajual & Ulasan",
          href: "/merchant/warranty",
          icon: ShieldCheck,
          roles: ["MERCHANT"],
          children: [
            { id: "merch-returns", label: "Retur & Refund", href: "/merchant/warranty?tab=returns" },
            { id: "merch-warranties", label: "Garansi", href: "/merchant/warranty?tab=warranties" },
            { id: "merch-reviews", label: "Ulasan", href: "/merchant/reviews" },
          ],
        },
      ],
    },
    {
      id: "merch-finance",
      title: "Keuangan",
      items: [
        {
          id: "merch-finance-root",
          label: "Keuangan",
          href: "/merchant/spay",
          icon: Bank,
          roles: ["MERCHANT"],
          children: [
            { id: "merch-spay-summary", label: "Ringkasan S-Pay", href: "/merchant/spay" },
            { id: "merch-spay-held", label: "Dana Tertahan", href: "/merchant/spay?tab=HELD_FUNDS" },
            { id: "merch-spay-mov", label: "Mutasi Saldo", href: "/merchant/spay?tab=MOVEMENTS" },
            { id: "merch-spay-with", label: "Pencairan", href: "/merchant/spay?tab=WITHDRAWALS" },
            { id: "merch-spay-bank", label: "Rekening Bank", href: "/merchant/spay?tab=BANKS" },
          ],
        },
      ],
    },
    {
      id: "merch-settings",
      title: "Pengaturan",
      items: [
        {
          id: "merch-settings-root",
          label: "Pengaturan",
          href: "/merchant/profile",
          icon: SlidersHorizontal,
          roles: ["MERCHANT"],
          children: [
            { id: "merch-prof-store", label: "Profil Toko", href: "/merchant/profile?tab=store" },
            { id: "merch-prof-addr", label: "Alamat & Kontak", href: "/merchant/profile?tab=address" },
            { id: "merch-prof-hours", label: "Jam Operasional", href: "/merchant/profile?tab=operations" },
            { id: "merch-shipping-settings", label: "Pengiriman", href: "/merchant/shipping-settings" },
            { id: "merch-prof-docs", label: "Legalitas", href: "/merchant/profile?tab=documents" },
          ],
        },
      ],
    },
  ],
  SUPPLIER: [
    {
      id: "supp-catalog",
      title: "Katalog & Inventori",
      items: [
        { id: "supp-dashboard", label: "Dashboard Suplai", href: "/supplier/dashboard", icon: ChartLineUp, roles: ["SUPPLIER"] },
        { id: "supp-products", label: "Katalog Grosir", href: "/supplier/products", icon: Package, roles: ["SUPPLIER"] },
        { id: "supp-inventory", label: "Inventaris B2B", href: "/supplier/inventory", icon: Storefront, roles: ["SUPPLIER"] },
      ],
    },
    {
      id: "supp-distribution",
      title: "Distribusi & Logistik",
      items: [
        { id: "supp-orders", label: "Pesanan B2B", href: "/supplier/orders", icon: ClipboardText, roles: ["SUPPLIER"] },
        { id: "supp-fulfillment", label: "Fulfillment Kargo", href: "/supplier/fulfillment", icon: Package, roles: ["SUPPLIER"] },
        { id: "supp-shipping", label: "Pengiriman B2B", href: "/supplier/shipping", icon: Truck, roles: ["SUPPLIER"] },
        { id: "supp-returns", label: "Retur B2B", href: "/supplier/returns", icon: ClockCounterClockwise, roles: ["SUPPLIER"] },
      ],
    },
    {
      id: "supp-settings",
      title: "Pengaturan",
      items: [
        { id: "supp-prof", label: "Profil Distributor", href: "/supplier/profile", icon: GearSix, roles: ["SUPPLIER"] },
      ],
    },
  ],
  ADMIN_OPERATIONS: [
    {
      id: "adm-main",
      title: "Utama",
      items: [
        { id: "adm-dashboard", label: "Dashboard", href: "/admin/dashboard", icon: ChartLineUp, roles: ["ADMIN_OPERATIONS"] },
        { id: "adm-onboarding", label: "My Onboarding", href: "/staff/onboarding", icon: CheckCircle, roles: ["ADMIN_OPERATIONS"] },
        { id: "adm-reg-apps", label: "Pendaftaran Mitra", href: "/admin/registration-applications", icon: FileText, roles: ["ADMIN_OPERATIONS"] },
        { id: "adm-orders", label: "Order Global", href: "/admin/orders", icon: ClipboardText, roles: ["ADMIN_OPERATIONS"] },
        { id: "adm-after-sales", label: "Purnajual", href: "/admin/after-sales", icon: ShieldCheck, roles: ["ADMIN_OPERATIONS"] },
      ],
    },
    {
      id: "adm-catalog",
      title: "Katalog",
      items: [
        { id: "adm-taxonomy", label: "Kategori", href: "/admin/taxonomy", icon: SlidersHorizontal, roles: ["ADMIN_OPERATIONS"] },
        { id: "adm-products", label: "Produk", href: "/admin/products", icon: Package, roles: ["ADMIN_OPERATIONS"] },
        { id: "adm-services", label: "Jasa", href: "/admin/services", icon: Wrench, roles: ["ADMIN_OPERATIONS"] },
      ],
    },
    {
      id: "adm-finance",
      title: "Keuangan",
      items: [
        { id: "adm-payments", label: "Pembayaran", href: "/finance/payments", icon: Bank, roles: ["ADMIN_OPERATIONS"] },
        { id: "adm-refunds", label: "Refund", href: "/finance/refunds", icon: Receipt, roles: ["ADMIN_OPERATIONS"] },
        { id: "adm-payouts", label: "Pencairan Mitra", href: "/finance/payouts", icon: FileText, roles: ["ADMIN_OPERATIONS"] },
        { id: "adm-reconciliation", label: "Rekonsiliasi", href: "/finance/reconciliation", icon: Scales, roles: ["ADMIN_OPERATIONS"] },
      ],
    },
  ],
  CEO_PRODUCT_OWNER: [
    {
      id: "ceo-governance",
      title: "Tata Kelola Eksekutif",
      items: [
        { id: "ceo-dash", label: "Dashboard", href: "/ceo/dashboard", icon: ChartLineUp, roles: ["CEO_PRODUCT_OWNER"] },
        { id: "ceo-revenue", label: "Pendapatan SERVIO", href: "/ceo/revenue", icon: TrendUp, roles: ["CEO_PRODUCT_OWNER"] },
        { id: "ceo-gov-center", label: "Kebijakan Platform", href: "/ceo/governance/policies", icon: ShieldCheck, roles: ["CEO_PRODUCT_OWNER"] },
        { id: "ceo-onboarding", label: "Monitoring Mitra", href: "/ceo/business-onboarding", icon: FileText, roles: ["CEO_PRODUCT_OWNER"] },
        { id: "ceo-team", label: "Tim & Akses Internal", href: "/ceo/internal-team", icon: Users, roles: ["CEO_PRODUCT_OWNER"] },
        { id: "ceo-tax", label: "Kategori dan Sub Kategori", href: "/ceo/taxonomy", icon: SlidersHorizontal, roles: ["CEO_PRODUCT_OWNER"] },
        { id: "ceo-affiliate", label: "Affiliate", href: "/ceo/affiliate", icon: Sparkle, roles: ["CEO_PRODUCT_OWNER"] },
      ],
    },
    {
      id: "ceo-policy-group",
      title: "Policy & AI",
      items: [
        { id: "ceo-pol", label: "Kebijakan Logistik", href: "/ceo/policy", icon: ShieldCheck, roles: ["CEO_PRODUCT_OWNER"] },
        { id: "ceo-ai-mon", label: "Monitoring Safe AI", href: "/ceo/ai", icon: Sparkle, roles: ["CEO_PRODUCT_OWNER"] },
      ],
    },
    {
      id: "ceo-maintenance-group",
      title: "Sistem & Database",
      items: [
        { id: "ceo-clean-data", label: "Bersihkan Data", href: "/ceo/clean-data", icon: Broom, roles: ["CEO_PRODUCT_OWNER"] },
      ],
    },
  ],
};
/**
 * Flat items for standard top navigation or simple sidebar
 */
export const CANONICAL_NAVIGATION: Record<UserRole, NavigationItem[]> = {
  CUSTOMER: [
    {
      id: "home",
      label: "Beranda",
      href: "/",
      icon: House,
      roles: ["CUSTOMER"],
    },
    {
      id: "services-menu",
      label: "Jasa",
      href: "/services",
      icon: Wrench,
      roles: ["CUSTOMER"],
      children: [
        { id: "all-services", label: "Semua Jasa", href: "/services" },
        { id: "cat-services", label: "Kategori Layanan", href: "/categories" },
        { id: "smart-services", label: "Smart Discovery AI", href: "/smart-discovery" },
      ],
    },
    {
      id: "products-menu",
      label: "Produk",
      href: "/products",
      icon: Package,
      roles: ["CUSTOMER"],
      children: [
        { id: "all-products", label: "Semua Produk", href: "/products" },
        { id: "asset-products", label: "Sparepart Aset Saya", href: "/products" },
      ],
    },
    {
      id: "orders-menu",
      label: "Pesanan",
      href: "/orders",
      icon: ClipboardText,
      badge: "2",
      roles: ["CUSTOMER"],
      children: [
        { id: "service-orders", label: "Pesanan Jasa", href: "/orders" },
        { id: "booking-list", label: "Reservasi Masuk", href: "/bookings" },
        { id: "returns-list", label: "Retur Barang", href: "/returns" },
      ],
    },
    {
      id: "history-menu",
      label: "Riwayat & Perawatan",
      href: "/history",
      icon: ClockCounterClockwise,
      roles: ["CUSTOMER"],
      children: [
        { id: "service-history", label: "Riwayat Servis", href: "/history" },
        { id: "maintenance-sched", label: "Jadwal Servis", href: "/maintenance" },
      ],
    },
    {
      id: "warranties-menu",
      label: "Garansi & Perlindungan",
      href: "/warranties",
      icon: ShieldCheck,
      roles: ["CUSTOMER"],
      children: [
        { id: "warranties-activate", label: "Perlu Diaktifkan", href: "/warranties?subTab=PERLU_DIAKTIFKAN" },
        { id: "warranties-active", label: "Garansi Aktif", href: "/warranties?subTab=GARANSI_AKTIF" },
        { id: "warranties-claims", label: "Klaim Garansi", href: "/warranties?subTab=KLAIM_GARANSI" },
        { id: "warranties-history", label: "Riwayat Perlindungan", href: "/warranties?subTab=RIWAYAT_PERLINDUNGAN" },
      ],
    },
    {
      id: "cart",
      label: "Keranjang",
      href: "/cart",
      icon: ShoppingCart,
      roles: ["CUSTOMER"],
    },
  ],
  SERVICE_PROVIDER: [
    { id: "prov-dashboard", label: "Ringkasan", href: "/provider/dashboard", icon: ChartLineUp, roles: ["SERVICE_PROVIDER"] },
    { id: "prov-orders", label: "Pekerjaan", href: "/provider/orders", icon: ClipboardText, roles: ["SERVICE_PROVIDER"] },
    { id: "prov-services", label: "Layanan", href: "/provider/services", icon: Wrench, roles: ["SERVICE_PROVIDER"] },
    { id: "prov-workers", label: "Teknisi", href: "/provider/workers", icon: Users, roles: ["SERVICE_PROVIDER"] },
    { id: "prov-chat", label: "Pesan", href: "/provider/chat", icon: ChatCircleText, roles: ["SERVICE_PROVIDER"] },
    { id: "prov-warranty", label: "Purnajual & Ulasan", href: "/provider/warranty", icon: ShieldCheck, roles: ["SERVICE_PROVIDER"] },
    { id: "prov-spay", label: "Keuangan", href: "/provider/spay", icon: Bank, roles: ["SERVICE_PROVIDER"] },
    { id: "prov-profile", label: "Pengaturan", href: "/provider/profile", icon: SlidersHorizontal, roles: ["SERVICE_PROVIDER"] },
  ],
  WORKER_TECHNICIAN: [
    { id: "work-dashboard", label: "Dashboard", href: "/worker/dashboard", icon: House, roles: ["WORKER_TECHNICIAN"] },
    { id: "work-jobs", label: "Pekerjaan Saya", href: "/worker/jobs", icon: Wrench, roles: ["WORKER_TECHNICIAN"] },
    { id: "work-chat", label: "Chat Pelanggan", href: "/worker/chat", icon: ChatCircleText, roles: ["WORKER_TECHNICIAN"] },
    { id: "work-guide", label: "Bantuan & SOP", href: "/worker/guide", icon: Question, roles: ["WORKER_TECHNICIAN"] },
    { id: "work-profile", label: "Profil", href: "/worker/profile", icon: User, roles: ["WORKER_TECHNICIAN"] },
  ],
  CUSTOMER_SUPPORT: [
    { id: "cs-dashboard", label: "Dashboard CS", href: "/support/dashboard", icon: ChartLineUp, roles: ["CUSTOMER_SUPPORT"] },
    { id: "cs-onboarding", label: "My Onboarding", href: "/staff/onboarding", icon: CheckCircle, roles: ["CUSTOMER_SUPPORT"] },
    { id: "cs-queue", label: "Antrean Tiket", href: "/support/queue", icon: ClipboardText, badge: "5", roles: ["CUSTOMER_SUPPORT"] },
    { id: "cs-cases", label: "Eskalasi Kasus", href: "/support/cases", icon: ClipboardText, roles: ["CUSTOMER_SUPPORT"] },
    { id: "cs-disputes", label: "Mediasi Sengketa", href: "/support/disputes", icon: Scales, roles: ["CUSTOMER_SUPPORT"] },
    { id: "cs-chat", label: "Chat Bantuan", href: "/support/chat", icon: ChatCircleText, roles: ["CUSTOMER_SUPPORT"] },
  ],
  MERCHANT: [
    { id: "merch-dashboard", label: "Ringkasan", href: "/merchant/dashboard", icon: ChartLineUp, roles: ["MERCHANT"] },
    { id: "merch-orders", label: "Pesanan", href: "/merchant/orders", icon: ClipboardText, roles: ["MERCHANT"] },
    { id: "merch-products", label: "Produk", href: "/merchant/products", icon: Package, roles: ["MERCHANT"] },
    { id: "merch-chat", label: "Pesan", href: "/merchant/chat", icon: ChatCircleText, roles: ["MERCHANT"] },
    { id: "merch-warranty", label: "Purnajual & Ulasan", href: "/merchant/warranty", icon: ShieldCheck, roles: ["MERCHANT"] },
    { id: "merch-spay", label: "Keuangan", href: "/merchant/spay", icon: Bank, roles: ["MERCHANT"] },
    { id: "merch-profile", label: "Pengaturan", href: "/merchant/profile", icon: SlidersHorizontal, roles: ["MERCHANT"] },
  ],
  SUPPLIER: [
    { id: "supp-dashboard", label: "Dashboard Suplai", href: "/supplier/dashboard", icon: ChartLineUp, roles: ["SUPPLIER"] },
    { id: "supp-products", label: "Katalog Grosir", href: "/supplier/products", icon: Package, roles: ["SUPPLIER"] },
    { id: "supp-orders", label: "Pesanan B2B", href: "/supplier/orders", icon: ClipboardText, roles: ["SUPPLIER"] },
    { id: "supp-inventory", label: "Inventaris B2B", href: "/supplier/inventory", icon: Storefront, roles: ["SUPPLIER"] },
    { id: "supp-fulfillment", label: "Fulfillment Kargo", href: "/supplier/fulfillment", icon: Package, roles: ["SUPPLIER"] },
    { id: "supp-shipping", label: "Pengiriman B2B", href: "/supplier/shipping", icon: Truck, roles: ["SUPPLIER"] },
    { id: "supp-returns", label: "Retur B2B", href: "/supplier/returns", icon: ClockCounterClockwise, roles: ["SUPPLIER"] },
  ],
  ADMIN_OPERATIONS: [
    { id: "adm-dashboard", label: "Dashboard", href: "/admin/dashboard", icon: ChartLineUp, roles: ["ADMIN_OPERATIONS"] },
    { id: "adm-onboarding", label: "My Onboarding", href: "/staff/onboarding", icon: CheckCircle, roles: ["ADMIN_OPERATIONS"] },
    { id: "adm-reg-apps", label: "Pendaftaran Mitra", href: "/admin/registration-applications", icon: FileText, roles: ["ADMIN_OPERATIONS"] },
    { id: "adm-orders", label: "Order Global", href: "/admin/orders", icon: ClipboardText, roles: ["ADMIN_OPERATIONS"] },
    { id: "adm-after-sales", label: "Purnajual", href: "/admin/after-sales", icon: ShieldCheck, roles: ["ADMIN_OPERATIONS"] },
    { id: "adm-taxonomy", label: "Kategori", href: "/admin/taxonomy", icon: SlidersHorizontal, roles: ["ADMIN_OPERATIONS"] },
    { id: "adm-products", label: "Produk", href: "/admin/products", icon: Package, roles: ["ADMIN_OPERATIONS"] },
    { id: "adm-services", label: "Jasa", href: "/admin/services", icon: Wrench, roles: ["ADMIN_OPERATIONS"] },
    { id: "adm-payments", label: "Pembayaran", href: "/finance/payments", icon: Bank, roles: ["ADMIN_OPERATIONS"] },
    { id: "adm-refunds", label: "Refund", href: "/finance/refunds", icon: Receipt, roles: ["ADMIN_OPERATIONS"] },
    { id: "adm-payouts", label: "Pencairan Mitra", href: "/finance/payouts", icon: FileText, roles: ["ADMIN_OPERATIONS"] },
    { id: "adm-reconciliation", label: "Rekonsiliasi", href: "/finance/reconciliation", icon: Scales, roles: ["ADMIN_OPERATIONS"] },
  ],
  CEO_PRODUCT_OWNER: [
    { id: "ceo-dashboard", label: "Dashboard", href: "/ceo/dashboard", icon: ChartLineUp, roles: ["CEO_PRODUCT_OWNER"] },
    { id: "ceo-revenue", label: "Pendapatan SERVIO", href: "/ceo/revenue", icon: TrendUp, roles: ["CEO_PRODUCT_OWNER"] },
    { id: "ceo-gov-center", label: "Tata Kelola Kebijakan", href: "/ceo/governance/policies", icon: ShieldCheck, roles: ["CEO_PRODUCT_OWNER"] },
    { id: "ceo-onboarding", label: "Monitoring Mitra", href: "/ceo/business-onboarding", icon: FileText, roles: ["CEO_PRODUCT_OWNER"] },
    { id: "ceo-team", label: "Tim & Akses Internal", href: "/ceo/internal-team", icon: Users, roles: ["CEO_PRODUCT_OWNER"] },
    { id: "ceo-taxonomy", label: "Kategori dan Sub Kategori", href: "/ceo/taxonomy", icon: SlidersHorizontal, roles: ["CEO_PRODUCT_OWNER"] },
    { id: "ceo-affiliate", label: "Affiliate", href: "/ceo/affiliate", icon: Sparkle, roles: ["CEO_PRODUCT_OWNER"] },
    { id: "ceo-policy", label: "Kebijakan Logistik", href: "/ceo/policy", icon: ShieldCheck, roles: ["CEO_PRODUCT_OWNER"] },
    { id: "ceo-ai", label: "Monitoring Safe AI", href: "/ceo/ai", icon: Sparkle, roles: ["CEO_PRODUCT_OWNER"] },
    { id: "ceo-clean-data", label: "Bersihkan Data", href: "/ceo/clean-data", icon: Broom, roles: ["CEO_PRODUCT_OWNER"] },
  ],
};