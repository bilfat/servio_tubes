"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  MagnifyingGlass,
  PaperPlaneRight,
  ShieldCheck,
  Check,
  Checks,
  Image as ImageIcon,
  Clock,
  Package,
  Wrench,
  Receipt,
  ArrowLeft,
  X,
  Camera,
  Phone,
  DotsThreeVertical,
  Storefront,
  Buildings,
  User,
  Users,
  CheckCircle,
  Paperclip,
  Sparkle,
  ChatCircleDots,
  ArrowSquareOut,
  SpinnerGap,
  WarningCircle,
  ArrowClockwise,
  ArrowBendUpLeft,
  PencilSimple,
} from "@phosphor-icons/react";
import { useActiveRole } from "@/context/RoleContext";
import {
  getReverbClient,
  isReverbConnected,
  onReverbConnectionChange,
} from "@/lib/chat/reverbClient";
import { compressImage, playChatChime } from "@/lib/chat/chatMediaUtils";
import { useAutoRefresh } from "@/hooks/useAutoRefresh";
import { CameraCaptureModal } from "./CameraCaptureModal";
import { ChatBubbleWrapper, ReplySnapshotView } from "./ChatBubbleWrapper";

export interface ContextData {
  type: "catalog" | "order" | "warranty";
  subType?:
    | "catalog_barang"
    | "catalog_jasa"
    | "order_barang"
    | "order_jasa"
    | "warranty_barang"
    | "warranty_jasa";
  id: string;
  title: string;
  subtitle?: string;
  price?: number;
  statusBadge?: string;
  thumbnail?: string;
  summary?: string;
  actionUrl?: string;
}

export function resolveContextDetails(meta: Record<string, any>) {
  const rawSub = String(meta.sub_type || meta.ctx_type || "").toLowerCase();
  const rawType = String(meta.type || "").toLowerCase();
  const rawTitle = String(meta.title || "");
  const orderId = meta.order_id || (rawType === "order" ? meta.id : undefined);
  const catalogId = meta.catalog_id || (rawType === "catalog" ? meta.id : undefined);
  const warrantyId = meta.warranty_id || (rawType === "warranty" ? meta.id : undefined);

  let category:
    | "catalog_barang"
    | "catalog_jasa"
    | "order_barang"
    | "order_jasa"
    | "warranty_barang"
    | "warranty_jasa" = "catalog_barang";

  if (rawSub === "catalog_barang") {
    category = "catalog_barang";
  } else if (rawSub === "catalog_jasa") {
    category = "catalog_jasa";
  } else if (rawSub === "order_barang") {
    category = "order_barang";
  } else if (rawSub === "order_jasa") {
    category = "order_jasa";
  } else if (rawSub === "warranty_barang") {
    category = "warranty_barang";
  } else if (rawSub === "warranty_jasa") {
    category = "warranty_jasa";
  } else if (orderId) {
    if (
      orderId.startsWith("SO-") ||
      orderId.startsWith("ORD-JASA") ||
      rawTitle.toLowerCase().includes("servis") ||
      rawTitle.toLowerCase().includes("cuci")
    ) {
      category = "order_jasa";
    } else {
      category = "order_barang";
    }
  } else if (warrantyId) {
    if (
      rawTitle.toLowerCase().includes("servis") ||
      rawTitle.toLowerCase().includes("jasa") ||
      rawTitle.toLowerCase().includes("dingin")
    ) {
      category = "warranty_jasa";
    } else {
      category = "warranty_barang";
    }
  } else if (catalogId) {
    if (
      catalogId.startsWith("srv") ||
      rawTitle.toLowerCase().includes("servis") ||
      rawTitle.toLowerCase().includes("cuci") ||
      rawTitle.toLowerCase().includes("perbaikan")
    ) {
      category = "catalog_jasa";
    } else {
      category = "catalog_barang";
    }
  } else if (
    rawTitle.toLowerCase().includes("cuci") ||
    rawTitle.toLowerCase().includes("servis") ||
    rawTitle.toLowerCase().includes("perbaikan")
  ) {
    category = "catalog_jasa";
  }

  // 1. Action URL Resolver
  let actionUrl = meta.action_url || meta.actionUrl || meta.ctx_url;
  const targetId = meta.id || orderId || catalogId || warrantyId;

  if (!actionUrl) {
    if (category === "catalog_barang") {
      actionUrl = targetId ? `/products/${targetId}` : "/products";
    } else if (category === "catalog_jasa") {
      actionUrl = targetId ? `/services/${targetId}` : "/services";
    } else if (category === "order_barang") {
      actionUrl = targetId ? `/orders/products/${targetId}` : "/orders";
    } else if (category === "order_jasa") {
      actionUrl = targetId ? `/orders/${targetId}` : "/orders";
    } else if (category === "warranty_barang") {
      actionUrl = "/warranties";
    } else if (category === "warranty_jasa") {
      actionUrl = "/warranties?tab=submissions";
    }
  }

  // 2. Thumbnail Fallback Resolver
  let thumbnail = meta.thumbnail || meta.thumb || meta.ctx_thumb;
  if (!thumbnail || thumbnail === "undefined" || thumbnail === "null") {
    if (category === "catalog_barang" || category === "order_barang") {
      thumbnail = "https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=400&auto=format&fit=crop&q=80";
    } else if (category === "catalog_jasa" || category === "order_jasa") {
      thumbnail = "https://images.unsplash.com/photo-1621905251189-08b45d6a269e?w=400&auto=format&fit=crop&q=80";
    } else if (category === "warranty_jasa") {
      thumbnail = "https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=400&auto=format&fit=crop&q=80";
    } else {
      thumbnail = "https://images.unsplash.com/photo-1504384308090-c894fdcc538d?w=400&auto=format&fit=crop&q=80";
    }
  }

  // 3. Category Specific Badge, Theme & Texts
  let badgeLabel = "Katalog Produk";
  let ctaText = "Lihat Detail Produk";
  let defaultSummary = "Stok Tersedia • Garansi Resmi Platform";
  let icon = <Package size={13} weight="bold" />;
  let iconLarge = <Package size={28} weight="duotone" />;
  let iconBg = "bg-blue-500/10 text-blue-600";
  let text = "text-blue-500";

  if (category === "catalog_barang") {
    badgeLabel = "Katalog Suku Cadang";
    ctaText = "Buka Halaman Produk";
    defaultSummary = "Produk Resmi • Siap Kirim Hari Ini";
    icon = <Package size={13} weight="bold" />;
    iconLarge = <Package size={28} weight="duotone" />;
    iconBg = "bg-blue-500/10 text-blue-600";
    text = "text-blue-500";
  } else if (category === "catalog_jasa") {
    badgeLabel = "Layanan Servis";
    ctaText = "Buka Halaman Layanan";
    defaultSummary = "Mitra Resmi • Garansi Pengerjaan 30 Hari";
    icon = <Wrench size={13} weight="bold" />;
    iconLarge = <Wrench size={28} weight="duotone" />;
    iconBg = "bg-emerald-500/10 text-emerald-600";
    text = "text-emerald-500";
  } else if (category === "order_barang") {
    badgeLabel = `Pesanan #${orderId || "Barang"}`;
    ctaText = "Lihat Detail Pesanan";
    defaultSummary = "Ringkasan: Pengiriman Kurir Toko • Pembayaran Terverifikasi";
    icon = <Receipt size={13} weight="bold" />;
    iconLarge = <Receipt size={28} weight="duotone" />;
    iconBg = "bg-sky-500/10 text-sky-600";
    text = "text-sky-500";
  } else if (category === "order_jasa") {
    badgeLabel = `Pesanan #${orderId || "Jasa"}`;
    ctaText = "Lihat Detail Pesanan";
    defaultSummary = "Ringkasan: Kunjungan Teknisi Lapangan • Garansi Dingin";
    icon = <Clock size={13} weight="bold" />;
    iconLarge = <Clock size={28} weight="duotone" />;
    iconBg = "bg-amber-500/10 text-amber-600";
    text = "text-amber-500";
  } else if (category === "warranty_barang") {
    badgeLabel = "Garansi Toko Resmi";
    ctaText = "Lihat Kartu Garansi";
    defaultSummary = "Ringkasan: Garansi Suku Cadang Asli • Perlindungan 100%";
    icon = <ShieldCheck size={13} weight="bold" />;
    iconLarge = <ShieldCheck size={28} weight="duotone" />;
    iconBg = "bg-primary text-primary";
    text = "text-primary";
  } else if (category === "warranty_jasa") {
    badgeLabel = "Garansi Servis Dingin";
    ctaText = "Lihat Garansi Servis";
    defaultSummary = "Ringkasan: Garansi Dingin 20-30 Hari • Layanan Prioritas";
    icon = <ShieldCheck size={13} weight="bold" />;
    iconLarge = <ShieldCheck size={28} weight="duotone" />;
    iconBg = "bg-primary text-primary";
    text = "text-primary";
  }

  return {
    category,
    actionUrl,
    thumbnail,
    title: meta.title || "Detail Konteks",
    price: meta.price ? Number(meta.price) : undefined,
    status: meta.status || meta.statusBadge,
    summary: meta.summary || meta.ctx_summary || defaultSummary,
    badgeLabel,
    ctaText,
    badgeTheme: {
      icon,
      iconLarge,
      iconBg,
      text,
    },
  };
}

export function InteractiveContextCard({
  metadata,
  isMe,
}: {
  metadata: Record<string, any>;
  isMe: boolean;
}) {
  const details = resolveContextDetails(metadata);
  const [imgError, setImgError] = useState(false);

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (details.actionUrl) {
      window.open(details.actionUrl, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <div
      onClick={handleClick}
      className={`group relative overflow-hidden rounded-2xl border transition-all duration-200 cursor-pointer shadow-xs hover:shadow-md mb-2.5 max-w-sm sm:max-w-md ${
        isMe
          ? "bg-slate-800/95 hover:bg-slate-800 border-slate-700/80 text-white"
          : "bg-white hover:bg-slate-50 border-slate-200 text-slate-800"
      }`}
    >
      {/* Top Banner: Category Badge & Status */}
      <div
        className={`px-3 py-1.5 flex items-center justify-between gap-2 border-b text-[11px] font-bold ${
          isMe
            ? "bg-slate-900/60 border-slate-700/60"
            : "bg-slate-50/90 border-slate-100"
        }`}
      >
        <div className="flex items-center gap-1.5">
          <span className={`p-1 rounded-md ${details.badgeTheme.iconBg}`}>
            {details.badgeTheme.icon}
          </span>
          <span className={`tracking-wider uppercase font-extrabold ${details.badgeTheme.text}`}>
            {details.badgeLabel}
          </span>
        </div>

        {details.status && (
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
              isMe
                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                : "bg-emerald-50 text-emerald-700 border border-emerald-200"
            }`}
          >
            {details.status}
          </span>
        )}
      </div>

      {/* Main Body: Image Thumbnail + Details */}
      <div className="p-3 flex items-start gap-3">
        {/* Photo Thumbnail */}
        <div className="relative h-16 w-16 sm:h-20 sm:w-20 shrink-0 rounded-xl overflow-hidden bg-slate-100 border border-slate-200/60 shadow-servio-sm">
          {!imgError && details.thumbnail ? (
            <img
              src={details.thumbnail}
              alt={details.title}
              onError={() => setImgError(true)}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="h-full w-full flex items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 text-neutral-muted">
              {details.badgeTheme.iconLarge}
            </div>
          )}
        </div>

        {/* Info Column */}
        <div className="flex-1 min-w-0 flex flex-col justify-between self-stretch">
          <div>
            <h4
              className={`font-bold text-xs sm:text-[13px] leading-snug line-clamp-2 transition-colors ${
                isMe
                  ? "text-slate-100 group-hover:text-emerald-300"
                  : "text-slate-900 group-hover:text-emerald-700"
              }`}
            >
              {details.title}
            </h4>

            {details.price !== undefined && details.price > 0 && (
              <p
                className={`text-xs font-black mt-1 ${
                  isMe ? "text-emerald-400" : "text-emerald-600"
                }`}
              >
                Rp {details.price.toLocaleString("id-ID")}
              </p>
            )}
          </div>

          {/* Ringkasan Summary Box */}
          {details.summary && (
            <div
              className={`mt-2 p-1.5 rounded-lg text-[10.5px] leading-relaxed line-clamp-2 ${
                isMe
                  ? "bg-slate-900/50 text-slate-300 border border-slate-700/50"
                  : "bg-slate-100/80 text-slate-600 border border-slate-200/60"
              }`}
            >
              <span className="font-semibold">{details.summary}</span>
            </div>
          )}
        </div>
      </div>

      {/* Footer CTA: Direct Clickable Link */}
      <div
        className={`px-3 py-2 border-t flex items-center justify-between text-[11px] font-bold transition-colors ${
          isMe
            ? "bg-slate-900/40 border-slate-700/60 text-emerald-400 group-hover:text-emerald-300 group-hover:bg-slate-900/70"
            : "bg-slate-50/80 border-slate-100 text-emerald-700 group-hover:text-emerald-800 group-hover:bg-emerald-50/40"
        }`}
      >
        <span className="flex items-center gap-1.5">
          <span>{details.ctaText}</span>
        </span>
        <span className="flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
          <span>Buka</span>
          <ArrowSquareOut size={13} weight="bold" />
        </span>
      </div>
    </div>
  );
}

export interface ChatMessageItem {
  id: string;
  clientMsgId?: string;
  senderId: string;
  senderName: string;
  senderRole: "customer" | "merchant" | "provider" | "worker" | "support";
  message: string;
  timestamp: string;
  status: "pending" | "sent" | "delivered" | "read" | "failed";
  isRead: boolean;
  errorMessage?: string;
  attachment?: {
    type: "IMAGE" | "FILE";
    url: string;
    name: string;
  };
  contextMetadata?: Record<string, any>;
  replyTo?: ReplySnapshotView | null;
  editedAt?: string | null;
  isDeletedForEveryone?: boolean;
}

export interface ChatConversation {
  id: string;
  partnerId: string;
  partnerName: string;
  partnerRoleTitle: string;
  partnerInitials: string;
  partnerColor: string;
  partnerAvatarUrl?: string;
  partnerProviderName?: string;
  isOnline: boolean;
  category: "ACTIVE_ORDER" | "COMPLETED_ORDER" | "GENERAL_INQUIRY";
  unreadCount: number;
  lastMessage: string;
  lastMessageTime: string;
  messages: ChatMessageItem[];
}

interface UniversalChatViewProps {
  currentEntityRole?: "customer" | "merchant" | "provider" | "worker";
  portalTitle?: string;
}

function getInitials(name: string): string {
  if (!name) return "SV";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function getAvatarColor(idOrName: string): string {
  const colors = [
    "bg-sky-600 text-white",
    "bg-emerald-600 text-white",
    "bg-primary text-white",
    "bg-primary text-white",
    "bg-amber-600 text-white",
    "bg-rose-600 text-white",
  ];
  let hash = 0;
  for (let i = 0; i < idOrName.length; i++) {
    hash = (hash << 5) - hash + idOrName.charCodeAt(i);
    hash |= 0;
  }
  return colors[Math.abs(hash) % colors.length];
}

function mapRoleTitle(entityType?: string): string {
  const norm = (entityType || "").toLowerCase();
  if (norm.includes("worker") || norm.includes("teknisi")) return "Teknisi Lapangan";
  if (norm.includes("merchant") || norm.includes("toko")) return "Merchant Toko";
  if (norm.includes("provider") || norm.includes("bengkel")) return "Provider Jasa";
  return "Pelanggan";
}

const CANONICAL_PARTNER_MAP: Record<
  string,
  {
    userId: string;
    entityId: string;
    name: string;
    role: "merchant" | "provider" | "worker" | "customer";
    avatar: string;
    providerName?: string;
  }
> = {
  // Customer: Ahmad Fauzi
  "692f03fd-2362-485a-9a23-a672bbb4533f": {
    userId: "692f03fd-2362-485a-9a23-a672bbb4533f",
    entityId: "692f03fd-2362-485a-9a23-a672bbb4533f",
    name: "Ahmad Fauzi",
    role: "customer",
    avatar: "/brand/logo.png",
  },
  customer: {
    userId: "692f03fd-2362-485a-9a23-a672bbb4533f",
    entityId: "692f03fd-2362-485a-9a23-a672bbb4533f",
    name: "Ahmad Fauzi",
    role: "customer",
    avatar: "/brand/logo.png",
  },
  "customer-01": {
    userId: "692f03fd-2362-485a-9a23-a672bbb4533f",
    entityId: "692f03fd-2362-485a-9a23-a672bbb4533f",
    name: "Ahmad Fauzi",
    role: "customer",
    avatar: "/brand/logo.png",
  },
  "ahmad fauzi": {
    userId: "692f03fd-2362-485a-9a23-a672bbb4533f",
    entityId: "692f03fd-2362-485a-9a23-a672bbb4533f",
    name: "Ahmad Fauzi",
    role: "customer",
    avatar: "/brand/logo.png",
  },
  // Merchant: BUDIAJASA / Ko Hendra / Sinar AC
  "0c1467e7-af68-4b26-ae84-daa41d51aed0": {
    userId: "4bee4c28-6799-4054-87a3-321e29811921",
    entityId: "0c1467e7-af68-4b26-ae84-daa41d51aed0",
    name: "BUDIAJASA (Ko Hendra)",
    role: "merchant",
    avatar: "/brand/logo.png",
  },
  budiajasa: {
    userId: "4bee4c28-6799-4054-87a3-321e29811921",
    entityId: "0c1467e7-af68-4b26-ae84-daa41d51aed0",
    name: "BUDIAJASA (Ko Hendra)",
    role: "merchant",
    avatar: "/brand/logo.png",
  },
  "merch-sentra-teknik": {
    userId: "4bee4c28-6799-4054-87a3-321e29811921",
    entityId: "0c1467e7-af68-4b26-ae84-daa41d51aed0",
    name: "Sentra Teknik Sparepart",
    role: "merchant",
    avatar: "/brand/logo.png",
  },
  "merchant-01": {
    userId: "4bee4c28-6799-4054-87a3-321e29811921",
    entityId: "0c1467e7-af68-4b26-ae84-daa41d51aed0",
    name: "BUDIAJASA (Ko Hendra)",
    role: "merchant",
    avatar: "/brand/logo.png",
  },

  // Provider: sukses gembira / Budi Santoso / PT Servio Mandiri Teknik
  "0740d857-b665-4191-aaf5-d7dd3611dc1d": {
    userId: "8ecc27f5-d30e-401e-89d5-aceec765a19a",
    entityId: "0740d857-b665-4191-aaf5-d7dd3611dc1d",
    name: "sukses gembira (Budi Santoso)",
    role: "provider",
    avatar: "/brand/logo.png",
  },
  "sukses gembira": {
    userId: "8ecc27f5-d30e-401e-89d5-aceec765a19a",
    entityId: "0740d857-b665-4191-aaf5-d7dd3611dc1d",
    name: "sukses gembira (Budi Santoso)",
    role: "provider",
    avatar: "/brand/logo.png",
  },
  "prov-bintang-teknik": {
    userId: "8ecc27f5-d30e-401e-89d5-aceec765a19a",
    entityId: "0740d857-b665-4191-aaf5-d7dd3611dc1d",
    name: "sukses gembira (Budi Santoso)",
    role: "provider",
    avatar: "/brand/logo.png",
  },
  "provider-01": {
    userId: "8ecc27f5-d30e-401e-89d5-aceec765a19a",
    entityId: "0740d857-b665-4191-aaf5-d7dd3611dc1d",
    name: "sukses gembira (Budi Santoso)",
    role: "provider",
    avatar: "/brand/logo.png",
  },

  // Worker: Ahmad Teknisi
  "acfdfc27-9ba5-472f-bec1-3c372f47fff6": {
    userId: "acfdfc27-9ba5-472f-bec1-3c372f47fff6",
    entityId: "acfdfc27-9ba5-472f-bec1-3c372f47fff6",
    name: "Ahmad Teknisi",
    role: "worker",
    avatar: "/storage/avatars/tY7SeXSkRKHBMrsVkJ3mqGV8Jl6pn6q3H0cRI0f2.jpg",
    providerName: "sukses gembira",
  },
  "worker-01": {
    userId: "acfdfc27-9ba5-472f-bec1-3c372f47fff6",
    entityId: "acfdfc27-9ba5-472f-bec1-3c372f47fff6",
    name: "Ahmad Teknisi",
    role: "worker",
    avatar: "/storage/avatars/tY7SeXSkRKHBMrsVkJ3mqGV8Jl6pn6q3H0cRI0f2.jpg",
    providerName: "sukses gembira",
  },
  "worker-ahmad-01": {
    userId: "acfdfc27-9ba5-472f-bec1-3c372f47fff6",
    entityId: "acfdfc27-9ba5-472f-bec1-3c372f47fff6",
    name: "Ahmad Teknisi",
    role: "worker",
    avatar: "/storage/avatars/tY7SeXSkRKHBMrsVkJ3mqGV8Jl6pn6q3H0cRI0f2.jpg",
    providerName: "sukses gembira",
  },
};

function getChatCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.split("=").slice(1).join("=")) : null;
}

function getChatAuthHeaders(isJson = false): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "X-Requested-With": "XMLHttpRequest",
  };
  if (isJson) {
    headers["Content-Type"] = "application/json";
  }
  const token = getChatCookie("servio_token") || getChatCookie("servio_session");
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  return headers;
}

function resolveRenderableAvatarUrl(raw?: string | null): string | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === "/brand/logo.png") return null;
  return trimmed;
}

async function safeParseChatJson(res: Response): Promise<{
  data: any | null;
  errorMessage: string | null;
  isHtmlOrInvalid: boolean;
}> {
  const rawText = await res.text().catch(() => "");
  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      data: null,
      errorMessage: res.ok ? null : `Terjadi kesalahan server (${res.status}).`,
      isHtmlOrInvalid: false,
    };
  }
  if (trimmed.startsWith("<")) {
    return {
      data: null,
      errorMessage:
        res.status === 401
          ? "Sesi autentikasi tidak valid atau berakhir (401)."
          : `Server mengembalikan respons non-JSON (${res.status}).`,
      isHtmlOrInvalid: true,
    };
  }
  try {
    const parsed = JSON.parse(trimmed);
    const extractedErr =
      parsed?.error?.message ||
      parsed?.message ||
      (!res.ok ? `Permintaan gagal (${res.status}).` : null);
    return {
      data: parsed,
      errorMessage: res.ok && parsed?.success !== false ? null : extractedErr,
      isHtmlOrInvalid: false,
    };
  } catch {
    return {
      data: null,
      errorMessage: `Respons API obrolan tidak valid (${res.status}).`,
      isHtmlOrInvalid: true,
    };
  }
}

export function UniversalChatView({
  currentEntityRole = "customer",
  portalTitle,
}: UniversalChatViewProps) {
  const { user, isLoadingAuth, isAuthenticated, isPublicGuest } = useActiveRole();
  const searchParams = useSearchParams();

  // Resolved current user identity context (never impersonate hardcoded seeds when unauthenticated)
  const getActorContext = useCallback(() => {
    if (isLoadingAuth || isPublicGuest || !isAuthenticated || !user?.id || user.id === "guest") {
      return null;
    }
    return {
      id: user.id,
      name: user.name || "Pengguna",
      role: (user.activeRole || currentEntityRole).toUpperCase(),
      avatar: user.avatarUrl || user.avatar || "/brand/logo.png",
    };
  }, [user, currentEntityRole, isLoadingAuth, isAuthenticated, isPublicGuest]);

  // State
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [isLoadingConversations, setIsLoadingConversations] = useState<boolean>(true);
  const [isLoadingMessages, setIsLoadingMessages] = useState<boolean>(false);
  const [conversationsError, setConversationsError] = useState<string | null>(null);
  const [messagesError, setMessagesError] = useState<string | null>(null);
  const [isReverbLive, setIsReverbLive] = useState<boolean>(() => isReverbConnected());
  const [brokenAvatarMap, setBrokenAvatarMap] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [activeTab, setActiveTab] = useState<"ALL" | "ORDER" | "CATALOG" | "WARRANTY">("ALL");
  const [inputMessage, setInputMessage] = useState<string>("");
  const [showMobileChat, setShowMobileChat] = useState<boolean>(false);
  const [isCameraModalOpen, setIsCameraModalOpen] = useState<boolean>(false);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [replyingTo, setReplyingTo] = useState<ChatMessageItem | null>(null);
  const [editingMsg, setEditingMsg] = useState<ChatMessageItem | null>(null);
  const [partnerTypingMap, setPartnerTypingMap] = useState<Record<string, boolean>>({});
  const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);
  const [toastText, setToastText] = useState<string | null>(null);
  const [visualViewportHeight, setVisualViewportHeight] = useState<number | null>(null);

  // Floating Context Banner State
  const [floatingContext, setFloatingContext] = useState<ContextData | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const composerInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const failedMediaUploadsRef = useRef<Map<string, { blob: Blob; previewUrl: string }>>(new Map());
  const activeChatIdRef = useRef<string | null>(null);
  activeChatIdRef.current = activeChatId;
  const conversationsRef = useRef<ChatConversation[]>([]);
  conversationsRef.current = conversations;
  const handledRealtimeChimesRef = useRef<Set<string>>(new Set());
  const handledReadReceiptsRef = useRef<Set<string>>(new Set());
  const handledDeliveredReceiptsRef = useRef<Set<string>>(new Set());
  const typingIdleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typingClearTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const lastTypingSentAtRef = useRef<number>(0);
  const isSendingTypingTrueRef = useRef<boolean>(false);
  const shouldStickToBottomRef = useRef<boolean>(true);
  const lastMessageCountRef = useRef<number>(0);
  const lastActiveChatForScrollRef = useRef<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showQuickToast = useCallback((text: string) => {
    setToastText(text);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastText(null), 2200);
  }, []);

  const statusRank = useCallback((s?: string) => {
    if (s === "read") return 3;
    if (s === "delivered") return 2;
    if (s === "sent") return 1;
    return 0;
  }, []);

  const markPartnerTyping = useCallback((convId: string, isTyping: boolean) => {
    if (!convId) return;
    if (typingClearTimersRef.current[convId]) {
      clearTimeout(typingClearTimersRef.current[convId]);
      delete typingClearTimersRef.current[convId];
    }
    setPartnerTypingMap((prev) => {
      if (Boolean(prev[convId]) === isTyping) return prev;
      return { ...prev, [convId]: isTyping };
    });
    if (isTyping) {
      typingClearTimersRef.current[convId] = setTimeout(() => {
        setPartnerTypingMap((prev) => (prev[convId] ? { ...prev, [convId]: false } : prev));
        delete typingClearTimersRef.current[convId];
      }, 5500);
    }
  }, []);

  const sendTypingSignal = useCallback(
    (convId: string | null, isTyping: boolean) => {
      if (!convId) return;
      const actor = getActorContext();
      if (!actor) return;
      fetch(`/api/v1/chat/conversations/${convId}/typing`, {
        method: "POST",
        credentials: "include",
        headers: getChatAuthHeaders(true),
        body: JSON.stringify({ is_typing: isTyping }),
      }).catch(() => {});
    },
    [getActorContext]
  );

  const stopTypingNow = useCallback(
    (convId: string | null) => {
      if (typingIdleTimerRef.current) {
        clearTimeout(typingIdleTimerRef.current);
        typingIdleTimerRef.current = null;
      }
      if (isSendingTypingTrueRef.current && convId) {
        isSendingTypingTrueRef.current = false;
        sendTypingSignal(convId, false);
      }
    },
    [sendTypingSignal]
  );

  // Keep layout height synced to visualViewport so mobile keyboard never locks chat scrolling.
  useEffect(() => {
    if (typeof window === "undefined" || !window.visualViewport) return;
    const vv = window.visualViewport;
    const onResize = () => {
      const diff = window.innerHeight - vv.height;
      setVisualViewportHeight(diff > 100 ? Math.round(vv.height) : null);
    };
    vv.addEventListener("resize", onResize);
    onResize();
    return () => vv.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    return () => {
      if (typingIdleTimerRef.current) clearTimeout(typingIdleTimerRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      Object.values(typingClearTimersRef.current).forEach((t) => clearTimeout(t));
    };
  }, []);

  // 1. Parse URL Context Parameters (Catalog, Order, Warranty)
  useEffect(() => {
    const ctxType = searchParams.get("ctx_type") || searchParams.get("context_type");
    const ctxId = searchParams.get("ctx_id") || searchParams.get("order_id") || searchParams.get("product_id");
    const ctxTitle = searchParams.get("ctx_title") || searchParams.get("title");
    const ctxPrice = searchParams.get("ctx_price") ? Number(searchParams.get("ctx_price")) : undefined;
    const ctxStatus = searchParams.get("ctx_status") || searchParams.get("status");
    const ctxThumb = searchParams.get("ctx_thumb") || searchParams.get("thumbnail");
    const ctxSummary = searchParams.get("ctx_summary") || searchParams.get("summary");
    const ctxUrl = searchParams.get("ctx_url") || searchParams.get("action_url");

    if (ctxType && ctxId) {
      let mainType: "catalog" | "order" | "warranty" = "catalog";
      if (ctxType.startsWith("order")) mainType = "order";
      else if (ctxType.startsWith("warranty")) mainType = "warranty";

      let defaultUrl = ctxUrl;
      if (!defaultUrl) {
        if (ctxType === "catalog_barang") defaultUrl = `/products/${ctxId}`;
        else if (ctxType === "catalog_jasa") defaultUrl = `/services/${ctxId}`;
        else if (ctxType === "order_barang") {
          defaultUrl = currentEntityRole === "merchant" ? `/merchant/orders?order_id=${ctxId}` : `/orders/products/${ctxId}`;
        } else if (ctxType === "order_jasa") {
          if (currentEntityRole === "provider") defaultUrl = `/provider/orders/${ctxId}`;
          else if (currentEntityRole === "worker") defaultUrl = `/worker/jobs/${ctxId}`;
          else defaultUrl = `/orders/${ctxId}`;
        } else if (ctxType === "warranty_barang") {
          defaultUrl = currentEntityRole === "merchant" ? `/merchant/warranty` : `/warranties`;
        } else if (ctxType === "warranty_jasa") {
          defaultUrl = currentEntityRole === "provider" ? `/provider/warranty` : `/warranties?tab=submissions`;
        }
      }

      setFloatingContext({
        type: mainType,
        subType: ctxType as any,
        id: ctxId,
        title: ctxTitle || (ctxType.startsWith("order") ? `Pesanan #${ctxId}` : "Detail Layanan / Produk"),
        subtitle: ctxStatus ? `Status: ${ctxStatus}` : undefined,
        price: ctxPrice,
        statusBadge: ctxStatus || undefined,
        thumbnail: ctxThumb || undefined,
        summary: ctxSummary || undefined,
        actionUrl: defaultUrl || undefined,
      });
    }
  }, [searchParams]);

  // 2. Fetch Conversations from Real Backend API
  const fetchConversations = useCallback(async (silent = false) => {
    if (isLoadingAuth) {
      if (!silent) setIsLoadingConversations(true);
      return;
    }

    const actor = getActorContext();
    if (!actor) {
      setIsLoadingConversations(false);
      setConversations([]);
      setConversationsError("Silakan masuk ke akun Anda untuk mengakses obrolan.");
      return;
    }

    if (!silent) {
      setIsLoadingConversations(true);
    }

    try {
      // Unified query parameter extraction (supports partner_* and target_*)
      const rawPartnerId =
        searchParams.get("partner_id") ||
        searchParams.get("target_id") ||
        searchParams.get("target_user_id");
      const rawPartnerType =
        searchParams.get("partner_type") ||
        searchParams.get("target_role") ||
        searchParams.get("partner_role") ||
        "merchant";
      const rawPartnerName =
        searchParams.get("partner_name") ||
        searchParams.get("target_name") ||
        searchParams.get("name");
      const partnerAvatar =
        searchParams.get("partner_avatar") ||
        searchParams.get("target_avatar");

      let targetUserId = rawPartnerId;
      let targetEntityId = rawPartnerId;
      let targetDisplayName = rawPartnerName || "Mitra SERVIO";
      let targetEntityType = (rawPartnerType || "merchant").toLowerCase();
      let targetAvatarUrl: string | undefined = resolveRenderableAvatarUrl(partnerAvatar) || undefined;

      // Canonical Map Lookup if passed an org id or name alias
      if (rawPartnerId) {
        const key = rawPartnerId.toLowerCase().trim();
        const mapped =
          CANONICAL_PARTNER_MAP[key] ||
          Object.values(CANONICAL_PARTNER_MAP).find(
            (p) =>
              p.userId.toLowerCase() === key ||
              p.entityId.toLowerCase() === key ||
              p.name.toLowerCase().includes(key)
          );

        if (mapped) {
          targetUserId = mapped.userId;
          targetEntityId = mapped.entityId;
          targetDisplayName = rawPartnerName || mapped.name;
          targetEntityType = mapped.role;
          targetAvatarUrl =
            resolveRenderableAvatarUrl(partnerAvatar) ||
            resolveRenderableAvatarUrl(mapped.avatar) ||
            undefined;
        }
      }

      let initiatedConvId: string | null = null;
      let initiateErrMessage: string | null = null;

      if (!silent && targetUserId) {
        try {
          const initRes = await fetch("/api/v1/chat/conversations/initiate", {
            method: "POST",
            credentials: "include",
            headers: getChatAuthHeaders(true),
            body: JSON.stringify({
              target_user_id: targetUserId,
              target_entity_type: targetEntityType,
              target_entity_id: targetEntityId || targetUserId,
              target_display_name: targetDisplayName,
              ...(targetAvatarUrl ? { target_avatar_url: targetAvatarUrl } : {}),
              my_entity_type: currentEntityRole,
              my_entity_id: actor.id,
              my_display_name: actor.name,
            }),
          });
          const parsedInit = await safeParseChatJson(initRes);
          if (initRes.ok && !parsedInit.isHtmlOrInvalid && parsedInit.data?.data?.conversation?.id) {
            initiatedConvId = parsedInit.data.data.conversation.id;
          } else {
            initiateErrMessage =
              parsedInit.errorMessage || `Gagal membuka ruang obrolan (${initRes.status}).`;
          }
        } catch (err) {
          initiateErrMessage =
            err instanceof Error ? err.message : "Gagal menghubungi layanan obrolan.";
        }
      }

      // Fetch list of conversations for current actor
      const res = await fetch("/api/v1/chat/conversations", {
        credentials: "include",
        headers: getChatAuthHeaders(false),
      });

      const parsedList = await safeParseChatJson(res);
      if (!res.ok || parsedList.isHtmlOrInvalid) {
        const errMsg =
          res.status === 401
            ? "Sesi obrolan tidak valid atau telah berakhir (401). Silakan muat ulang atau masuk kembali."
            : parsedList.errorMessage || `Gagal memuat daftar obrolan (${res.status}).`;
        throw new Error(errMsg);
      }

      setConversationsError(initiateErrMessage);

      const json = parsedList.data;
      const rawList: any[] = json?.data?.conversations || [];

      const parsed: ChatConversation[] = rawList.map((item) => {
        const partner = item.partner || {};
        const pName = partner.display_name || "Lawan Bicara";
        const lastMsg = item.last_message;
        const msgTime = lastMsg?.created_at
          ? new Date(lastMsg.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
          : "Baru saja";

        const isWorker =
          (partner.entity_type || "").toLowerCase().includes("worker") ||
          (partner.entity_type || "").toLowerCase().includes("teknisi") ||
          pName.toLowerCase().includes("teknisi") ||
          (partner.user_id && CANONICAL_PARTNER_MAP[partner.user_id.toLowerCase()]?.role === "worker");

        const partnerProviderName = isWorker
          ? partner.provider_name ||
            (partner.user_id && CANONICAL_PARTNER_MAP[partner.user_id.toLowerCase()]?.providerName) ||
            searchParams.get("provider_name") ||
            "sukses gembira"
          : undefined;

        return {
          id: item.conversation_id,
          partnerId: partner.user_id || item.conversation_id,
          partnerName: pName,
          partnerRoleTitle: mapRoleTitle(partner.entity_type),
          partnerInitials: getInitials(pName),
          partnerColor: getAvatarColor(partner.user_id || pName),
          partnerAvatarUrl: partner.avatar_url,
          partnerProviderName: partnerProviderName,
          isOnline: Boolean(partner.is_online),
          category: "ACTIVE_ORDER",
          unreadCount: item.unread_count || 0,
          lastMessage: lastMsg?.body || (lastMsg?.media_url ? "[Foto Lampiran]" : "Belum ada pesan"),
          lastMessageTime: msgTime,
          messages: [],
        };
      });

      setConversations((prev) =>
        parsed.map((item) => {
          const existing = prev.find((p) => p.id === item.id);
          return existing && existing.messages.length > 0
            ? { ...item, messages: existing.messages }
            : item;
        })
      );

      // Priority Selection:
      // 1. Directly targetted / initiated conversation from URL
      // 2. Conversation matching targetUserId or targetDisplayName
      // 3. Keep current activeChatId if in list
      // 4. Default: DO NOT auto-select (leave null so right pane is empty by default)
      if (initiatedConvId) {
        setActiveChatId(initiatedConvId);
        setShowMobileChat(true);
      } else if (targetUserId && !silent) {
        const matched = parsed.find(
          (c) =>
            c.id === initiatedConvId ||
            c.partnerId === targetUserId ||
            c.partnerName.toLowerCase().includes(targetDisplayName.toLowerCase()) ||
            targetDisplayName.toLowerCase().includes(c.partnerName.toLowerCase())
        );
        if (matched) {
          setActiveChatId(matched.id);
          setShowMobileChat(true);
        }
      } else {
        setActiveChatId((current) => {
          if (current && parsed.some((c) => c.id === current)) return current;
          if (targetUserId) {
            const matched = parsed.find(
              (c) =>
                c.partnerId === targetUserId ||
                c.partnerName.toLowerCase().includes(targetDisplayName.toLowerCase()) ||
                targetDisplayName.toLowerCase().includes(c.partnerName.toLowerCase())
            );
            if (matched) return matched.id;
          }
          return null;
        });
      }
    } catch (err) {
      if (!silent) {
        setConversationsError(
          err instanceof Error ? err.message : "Gagal memuat daftar obrolan."
        );
      }
      console.error("Error fetching conversations:", err);
    } finally {
      if (!silent) {
        setIsLoadingConversations(false);
      }
    }
  }, [getActorContext, searchParams, currentEntityRole, isLoadingAuth]);

  useEffect(() => {
    if (!isLoadingAuth && isAuthenticated) {
      void fetchConversations(false);
    }
  }, [fetchConversations, isLoadingAuth, isAuthenticated]);

  // Send presence heartbeat every 30s while Web chat is open & visible
  useEffect(() => {
    if (isLoadingAuth || !isAuthenticated || isPublicGuest) return;
    const actor = getActorContext();
    if (!actor) return;

    const sendHeartbeat = (isOnline: boolean) => {
      fetch("/api/v1/chat/presence/heartbeat", {
        method: "POST",
        credentials: "include",
        keepalive: !isOnline,
        headers: getChatAuthHeaders(true),
        body: JSON.stringify({
          is_online: isOnline,
          active_conversation_id: activeChatIdRef.current || null,
        }),
      }).catch(() => {});
    };

    sendHeartbeat(true);
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        sendHeartbeat(true);
      }
    }, 30000);

    const handleVisibility = () => {
      sendHeartbeat(document.visibilityState === "visible");
    };
    const handleUnload = () => {
      sendHeartbeat(false);
    };

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("beforeunload", handleUnload);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("beforeunload", handleUnload);
    };
  }, [isLoadingAuth, isAuthenticated, isPublicGuest, activeChatId, getActorContext]);

  // 3. Fetch Messages for Active Conversation (reusable by initial load & polling fallback)
  const activeChat = conversations.find((c) => c.id === activeChatId) || null;
  const activeChatPartnerNameRef = useRef<string>("Lawan Bicara");
  activeChatPartnerNameRef.current = activeChat?.partnerName || "Lawan Bicara";

  const syncActiveMessages = useCallback(
    async (convId: string, silent = false) => {
      const actor = getActorContext();
      if (!actor || !convId) return;

      if (!silent) {
        setIsLoadingMessages(true);
        setMessagesError(null);
      }

      try {
        const res = await fetch(`/api/v1/chat/conversations/${convId}/messages`, {
          credentials: "include",
          headers: getChatAuthHeaders(false),
        });

        const parsed = await safeParseChatJson(res);
        if (!res.ok || parsed.isHtmlOrInvalid) {
          const errMsg =
            res.status === 401
              ? "Sesi autentikasi gagal (401) saat memuat riwayat pesan."
              : parsed.errorMessage || `Gagal memuat pesan (${res.status}).`;
          if (!silent) setMessagesError(errMsg);
          return;
        }

        setMessagesError(null);
        const rawMsgs: any[] = parsed.data?.data?.messages || [];
        const partnerIsTypingFromServer = Boolean(parsed.data?.data?.partner_is_typing);
        markPartnerTyping(convId, partnerIsTypingFromServer);

        const mappedMsgs: ChatMessageItem[] = rawMsgs.map((m) => {
          const isMe = m.is_me ?? m.sender_id === actor.id;
          const msgRole = m.sender_entity_type || (isMe ? currentEntityRole : "customer");
          const isDeleted = Boolean(m.is_deleted_for_everyone || m.deleted_for_everyone_at);

          return {
            id: m.id,
            clientMsgId: m.client_msg_id || undefined,
            senderId: m.sender_id,
            senderName: isMe ? actor.name : activeChatPartnerNameRef.current,
            senderRole: msgRole as any,
            message: isDeleted ? "" : m.body || "",
            timestamp: m.created_at
              ? new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
              : "",
            status: (m.status as any) || "sent",
            isRead: m.status === "read",
            attachment: !isDeleted && m.media_url
              ? { type: "IMAGE", url: m.media_url, name: "Foto Lampiran" }
              : undefined,
            contextMetadata: !isDeleted ? m.context_metadata || undefined : undefined,
            replyTo: !isDeleted ? m.reply_to || null : null,
            editedAt: !isDeleted ? m.edited_at || null : null,
            isDeletedForEveryone: isDeleted,
          };
        });

        setConversations((prev) =>
          prev.map((c) => {
            if (c.id !== convId) return c;
            const existingById = new Map(c.messages.map((m) => [m.id, m]));
            const existingByClientId = new Map(
              c.messages.filter((m) => m.clientMsgId).map((m) => [m.clientMsgId!, m])
            );
            const mergedServerMsgs = mappedMsgs.map((srv) => {
              const prevMatch =
                existingById.get(srv.id) ||
                (srv.clientMsgId ? existingByClientId.get(srv.clientMsgId) : undefined);
              if (prevMatch && statusRank(prevMatch.status) > statusRank(srv.status)) {
                return {
                  ...srv,
                  status: prevMatch.status,
                  isRead: prevMatch.status === "read",
                };
              }
              return srv;
            });
            const serverClientIds = new Set(
              mappedMsgs.map((m) => m.clientMsgId).filter(Boolean) as string[]
            );
            const serverIds = new Set(mappedMsgs.map((m) => m.id));
            const localUnsynced = c.messages.filter(
              (localMsg) =>
                (localMsg.status === "pending" || localMsg.status === "failed") &&
                !serverIds.has(localMsg.id) &&
                (!localMsg.clientMsgId || !serverClientIds.has(localMsg.clientMsgId))
            );
            return {
              ...c,
              unreadCount: 0,
              messages: [...mergedServerMsgs, ...localUnsynced],
            };
          })
        );

        // Mark unread incoming messages as read in backend & reset unread badge
        const unreadPartnerMsgIds = mappedMsgs
          .filter((m) => m.senderId !== actor.id && m.status !== "read")
          .map((m) => m.id);

        if (unreadPartnerMsgIds.length > 0) {
          fetch(`/api/v1/chat/conversations/${convId}/status`, {
            method: "PATCH",
            credentials: "include",
            headers: getChatAuthHeaders(true),
            body: JSON.stringify({ status: "read", message_ids: unreadPartnerMsgIds }),
          }).catch(() => {});
        }
      } catch (err) {
        if (!silent) {
          setMessagesError(
            err instanceof Error ? err.message : "Gagal memuat riwayat pesan."
          );
        }
      } finally {
        if (!silent) {
          setIsLoadingMessages(false);
        }
      }
    },
    [getActorContext, currentEntityRole, markPartnerTyping, statusRank]
  );

  useEffect(() => {
    setReplyingTo(null);
    setEditingMsg(null);
    if (!activeChatId) return;
    shouldStickToBottomRef.current = true;
    void syncActiveMessages(activeChatId, false);
  }, [activeChatId, syncActiveMessages]);

  // Track Reverb WebSocket connectivity state globally for badge & adaptive polling
  useEffect(() => {
    const unsubscribeConn = onReverbConnectionChange((connected) => {
      setIsReverbLive(connected);
    });
    return () => {
      unsubscribeConn();
    };
  }, []);

  // Scroll message container (never outer viewport/scrollIntoView) only when near bottom or switching rooms.
  useEffect(() => {
    const container = messagesContainerRef.current;
    if (!container || !activeChatId) return;
    const msgCount = activeChat?.messages?.length || 0;
    const roomChanged = lastActiveChatForScrollRef.current !== activeChatId;
    const addedMessages = msgCount > lastMessageCountRef.current;
    lastActiveChatForScrollRef.current = activeChatId;
    lastMessageCountRef.current = msgCount;

    if (roomChanged || (addedMessages && shouldStickToBottomRef.current)) {
      requestAnimationFrame(() => {
        if (messagesContainerRef.current) {
          messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
        }
      });
    }
  }, [activeChatId, activeChat?.messages?.length]);

  // 4. WebSocket Realtime Subscription (Active Room) + Inbox User Channel + Adaptive Auto-Refresh
  const markChimeHandled = useCallback((messageId: string): boolean => {
    const cache = handledRealtimeChimesRef.current;
    if (cache.has(messageId)) return false;
    if (cache.size >= 200) {
      const oldest = cache.values().next().value;
      if (oldest) cache.delete(oldest);
    }
    cache.add(messageId);
    return true;
  }, []);

  const mergeIncomingMessage = useCallback(
    (
      data: any,
      targetConvId: string,
      actor: { id: string; name: string },
      partnerNameFallback: string,
      isRoomActive: boolean
    ) => {
      const incomingClientMsgId = data.client_msg_id || undefined;
      const isIncomingPartner = data.sender_id !== actor.id;

      if (isIncomingPartner && markChimeHandled(String(data.id))) {
        playChatChime();
      }

      const isDeleted = Boolean(data.is_deleted_for_everyone || data.deleted_for_everyone_at);
      const incomingMsg: ChatMessageItem = {
        id: data.id,
        clientMsgId: incomingClientMsgId,
        senderId: data.sender_id,
        senderName: isIncomingPartner ? partnerNameFallback : actor.name,
        senderRole:
          (data.sender_entity_type as any) ||
          (isIncomingPartner ? "merchant" : currentEntityRole),
        message: isDeleted ? "" : data.body || "",
        timestamp: new Date(data.created_at || Date.now()).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        status: (data.status as any) || (isIncomingPartner ? "delivered" : "sent"),
        isRead: data.status === "read",
        attachment: !isDeleted && data.media_url
          ? { type: "IMAGE", url: data.media_url, name: "Foto Lampiran" }
          : undefined,
        contextMetadata: !isDeleted ? data.context_metadata || undefined : undefined,
        replyTo: !isDeleted ? data.reply_to || null : null,
        editedAt: !isDeleted ? data.edited_at || null : null,
        isDeletedForEveryone: isDeleted,
      };

      if (isIncomingPartner) {
        markPartnerTyping(targetConvId, false);
      }

      const existsInCurrentList = conversationsRef.current.some((c) => c.id === targetConvId);
      setConversations((prev) => {
        const exists = prev.some((c) => c.id === targetConvId);
        if (!exists) return prev;

        const updatedList = prev.map((c) => {
          if (c.id !== targetConvId) return c;
          const duplicateIdx = c.messages.findIndex(
            (m) =>
              m.id === incomingMsg.id ||
              (incomingClientMsgId &&
                (m.clientMsgId === incomingClientMsgId || m.id === incomingClientMsgId))
          );

          const alreadyPresent = duplicateIdx >= 0;
          let updatedMessages: ChatMessageItem[];
          if (alreadyPresent) {
            updatedMessages = c.messages.map((m, idx) =>
              idx === duplicateIdx
                ? {
                    ...m,
                    id: incomingMsg.id,
                    clientMsgId: incomingClientMsgId || m.clientMsgId,
                    status: m.status === "read" ? "read" : incomingMsg.status,
                    errorMessage: undefined,
                  }
                : m
            );
          } else {
            updatedMessages = [...c.messages, incomingMsg];
          }

          return {
            ...c,
            lastMessage: data.body || "[Foto Lampiran]",
            lastMessageTime: "Baru saja",
            unreadCount: isRoomActive
              ? 0
              : isIncomingPartner && !alreadyPresent
                ? (c.unreadCount || 0) + 1
                : c.unreadCount,
            messages: updatedMessages,
          };
        });

        const targetIdx = updatedList.findIndex((c) => c.id === targetConvId);
        if (targetIdx > 0) {
          const target = updatedList[targetIdx];
          return [target, ...updatedList.slice(0, targetIdx), ...updatedList.slice(targetIdx + 1)];
        }
        return updatedList;
      });

      if (!existsInCurrentList) {
        void fetchConversations(true);
      }

      if (isIncomingPartner && isRoomActive && document.visibilityState === "visible") {
        const msgKey = String(data.id);
        if (!handledReadReceiptsRef.current.has(msgKey)) {
          if (handledReadReceiptsRef.current.size >= 200) {
            const oldest = handledReadReceiptsRef.current.values().next().value;
            if (oldest) handledReadReceiptsRef.current.delete(oldest);
          }
          handledReadReceiptsRef.current.add(msgKey);
          fetch(`/api/v1/chat/conversations/${targetConvId}/status`, {
            method: "PATCH",
            credentials: "include",
            headers: getChatAuthHeaders(true),
            body: JSON.stringify({ status: "read", message_ids: [data.id] }),
          }).catch(() => {});
        }
      } else if (isIncomingPartner) {
        const msgKey = String(data.id);
        if (!handledDeliveredReceiptsRef.current.has(msgKey)) {
          if (handledDeliveredReceiptsRef.current.size >= 200) {
            const oldest = handledDeliveredReceiptsRef.current.values().next().value;
            if (oldest) handledDeliveredReceiptsRef.current.delete(oldest);
          }
          handledDeliveredReceiptsRef.current.add(msgKey);
          fetch(`/api/v1/chat/conversations/${targetConvId}/status`, {
            method: "PATCH",
            credentials: "include",
            headers: getChatAuthHeaders(true),
            body: JSON.stringify({ status: "delivered", message_ids: [data.id] }),
          }).catch(() => {});
        }
      }
    },
    [currentEntityRole, fetchConversations, markChimeHandled, markPartnerTyping]
  );

  // 4a. User-level Reverb Channel (receives messages across inbox & brand-new initiated chats)
  useEffect(() => {
    if (isLoadingAuth || !isAuthenticated) return;

    const actor = getActorContext();
    if (!actor) return;

    const pusher = getReverbClient();
    if (!pusher) return;

    const userChannelName = `chat.user.${actor.id}`;
    const userChannel = pusher.subscribe(userChannelName);

    const handleUserNewMessage = (data: any) => {
      if (!data?.id) return;
      const convId = String(data.conversation_id || "");
      if (!convId) return;
      const isRoomActive = convId === activeChatIdRef.current;
      mergeIncomingMessage(
        data,
        convId,
        actor,
        isRoomActive ? activeChatPartnerNameRef.current : "Lawan Bicara",
        isRoomActive
      );
    };

    const handleConversationInitiated = () => {
      void fetchConversations(true);
    };

    const handleUserStatusUpdated = (data: any) => {
      const convId = String(data?.conversation_id || "");
      const updatedStatus = data?.status;
      if (!convId || !updatedStatus) return;
      const ids: string[] = Array.isArray(data?.message_ids) ? data.message_ids : [];
      const nextRank = statusRank(updatedStatus);

      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== convId) return c;
          return {
            ...c,
            messages: c.messages.map((m) => {
              const matched =
                ids.length === 0 ||
                ids.includes(m.id) ||
                Boolean(m.clientMsgId && ids.includes(m.clientMsgId));
              if (matched && nextRank > statusRank(m.status)) {
                return { ...m, status: updatedStatus, isRead: updatedStatus === "read" };
              }
              return m;
            }),
          };
        })
      );
    };

    const handleUserTyping = (data: any) => {
      const convId = String(data?.conversation_id || "");
      if (!convId || String(data?.user_id || "") === actor.id) return;
      markPartnerTyping(convId, Boolean(data?.is_typing));
    };

    const handleUserMessageUpdated = (data: any) => {
      const convId = String(data?.conversation_id || "");
      const msgId = String(data?.id || "");
      if (!convId || !msgId) return;
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== convId) return c;
          return {
            ...c,
            messages: c.messages.map((m) =>
              m.id === msgId
                ? { ...m, message: data.body || "", editedAt: data.edited_at || new Date().toISOString() }
                : m
            ),
          };
        })
      );
    };

    const handleUserMessageDeleted = (data: any) => {
      const convId = String(data?.conversation_id || "");
      const msgId = String(data?.id || data?.message_id || "");
      if (!convId || !msgId || data?.scope !== "everyone") return;
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== convId) return c;
          return {
            ...c,
            messages: c.messages.map((m) =>
              m.id === msgId
                ? {
                    ...m,
                    message: "",
                    attachment: undefined,
                    contextMetadata: undefined,
                    replyTo: null,
                    editedAt: null,
                    isDeletedForEveryone: true,
                  }
                : m
            ),
          };
        })
      );
    };

    userChannel.bind("message.new", handleUserNewMessage);
    userChannel.bind("conversation.initiated", handleConversationInitiated);
    userChannel.bind("message.status_updated", handleUserStatusUpdated);
    userChannel.bind("message.typing", handleUserTyping);
    userChannel.bind("message.updated", handleUserMessageUpdated);
    userChannel.bind("message.deleted", handleUserMessageDeleted);

    return () => {
      userChannel.unbind("message.new", handleUserNewMessage);
      userChannel.unbind("conversation.initiated", handleConversationInitiated);
      userChannel.unbind("message.status_updated", handleUserStatusUpdated);
      userChannel.unbind("message.typing", handleUserTyping);
      userChannel.unbind("message.updated", handleUserMessageUpdated);
      userChannel.unbind("message.deleted", handleUserMessageDeleted);
      pusher.unsubscribe(userChannelName);
    };
  }, [
    isLoadingAuth,
    isAuthenticated,
    getActorContext,
    fetchConversations,
    mergeIncomingMessage,
    markPartnerTyping,
    statusRank,
  ]);

  // 4b. Active Conversation Reverb Subscription
  useEffect(() => {
    if (!activeChatId || isLoadingAuth || !isAuthenticated) return;

    const actor = getActorContext();
    if (!actor) return;

    const pusher = getReverbClient();
    const channelName = `chat.${activeChatId}`;
    const channel = pusher ? pusher.subscribe(channelName) : null;

    if (channel) {
      channel.bind("message.new", (data: any) => {
        if (!data?.id) return;
        mergeIncomingMessage(data, activeChatId, actor, activeChatPartnerNameRef.current, true);
      });

      channel.bind("message.status_updated", (data: any) => {
        const updatedStatus = data.status; // 'delivered' or 'read'
        const ids: string[] = Array.isArray(data.message_ids) ? data.message_ids : [];
        const nextRank = statusRank(updatedStatus);

        setConversations((prev) =>
          prev.map((c) => {
            if (c.id === activeChatId) {
              return {
                ...c,
                messages: c.messages.map((m) => {
                  const matched =
                    ids.length === 0 ||
                    ids.includes(m.id) ||
                    Boolean(m.clientMsgId && ids.includes(m.clientMsgId));
                  if (matched && nextRank > statusRank(m.status)) {
                    return { ...m, status: updatedStatus, isRead: updatedStatus === "read" };
                  }
                  return m;
                }),
              };
            }
            return c;
          })
        );
      });

      channel.bind("message.typing", (data: any) => {
        if (String(data?.user_id || "") === actor.id) return;
        markPartnerTyping(activeChatId, Boolean(data?.is_typing));
      });

      channel.bind("message.updated", (data: any) => {
        const msgId = String(data?.id || "");
        if (!msgId) return;
        setConversations((prev) =>
          prev.map((c) => {
            if (c.id !== activeChatId) return c;
            return {
              ...c,
              messages: c.messages.map((m) =>
                m.id === msgId
                  ? { ...m, message: data.body || "", editedAt: data.edited_at || new Date().toISOString() }
                  : m
              ),
            };
          })
        );
      });

      channel.bind("message.deleted", (data: any) => {
        const msgId = String(data?.id || data?.message_id || "");
        if (!msgId || data?.scope !== "everyone") return;
        setConversations((prev) =>
          prev.map((c) => {
            if (c.id !== activeChatId) return c;
            return {
              ...c,
              messages: c.messages.map((m) =>
                m.id === msgId
                  ? {
                      ...m,
                      message: "",
                      attachment: undefined,
                      contextMetadata: undefined,
                      replyTo: null,
                      editedAt: null,
                      isDeletedForEveryone: true,
                    }
                  : m
              ),
            };
          })
        );
      });
    }

    return () => {
      stopTypingNow(activeChatId);
      if (pusher) {
        pusher.unsubscribe(channelName);
      }
    };
  }, [
    activeChatId,
    isLoadingAuth,
    isAuthenticated,
    getActorContext,
    mergeIncomingMessage,
    markPartnerTyping,
    statusRank,
    stopTypingNow,
  ]);

  // 4c. Adaptive Inbox & Room Auto-Refresh (works on Inbox without activeChatId + WS heartbeat safety net)
  const chatAuthReady = !isLoadingAuth && isAuthenticated && !isPublicGuest;
  const refreshInboxSilent = useCallback(() => fetchConversations(true), [fetchConversations]);
  const refreshRoomSilent = useCallback(() => {
    if (!activeChatId) return;
    return syncActiveMessages(activeChatId, true);
  }, [activeChatId, syncActiveMessages]);

  useAutoRefresh(refreshInboxSilent, {
    enabled: chatAuthReady,
    intervalMs: isReverbLive ? 12000 : 4000,
    minGapMs: 1200,
    eventName: "servio:chat-sync",
    channelName: "servio:chat-channel",
    storageKey: "servio:chat-sync",
  });

  useAutoRefresh(refreshRoomSilent, {
    enabled: chatAuthReady && Boolean(activeChatId),
    intervalMs: isReverbLive ? 10000 : 3500,
    minGapMs: 1000,
    eventName: "servio:chat-sync",
    channelName: "servio:chat-channel",
    storageKey: "servio:chat-sync",
  });

  const updateOptimisticMessage = useCallback(
    (convId: string, clientMsgId: string, updater: (msg: ChatMessageItem) => ChatMessageItem) => {
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== convId) return c;
          return {
            ...c,
            messages: c.messages.map((m) =>
              m.clientMsgId === clientMsgId || m.id === clientMsgId ? updater(m) : m
            ),
          };
        })
      );
    },
    []
  );

  const postMessagePayloadToBackend = useCallback(
    async (
      convId: string,
      clientMsgId: string,
      payload: {
        type: string;
        body: string;
        media_url?: string;
        context_metadata?: Record<string, any>;
        reply_to_message_id?: string;
      }
    ) => {
      const res = await fetch(`/api/v1/chat/conversations/${convId}/messages`, {
        method: "POST",
        credentials: "include",
        headers: getChatAuthHeaders(true),
        body: JSON.stringify({
          client_msg_id: clientMsgId,
          type: payload.type,
          body: payload.body,
          ...(payload.media_url ? { media_url: payload.media_url } : {}),
          ...(payload.context_metadata ? { context_metadata: payload.context_metadata } : {}),
          ...(payload.reply_to_message_id
            ? { reply_to_message_id: payload.reply_to_message_id }
            : {}),
        }),
      });

      const parsed = await safeParseChatJson(res);
      const srvMsg = parsed.data?.data?.message;

      if (res.ok && !parsed.isHtmlOrInvalid && srvMsg?.id) {
        failedMediaUploadsRef.current.delete(clientMsgId);
        updateOptimisticMessage(convId, clientMsgId, (m) => ({
          ...m,
          id: srvMsg.id,
          clientMsgId,
          status:
            statusRank(m.status) > statusRank(srvMsg.status || "sent")
              ? m.status
              : ((srvMsg.status as any) || "sent"),
          isRead: m.status === "read" || srvMsg.status === "read",
          replyTo: srvMsg.reply_to || m.replyTo || null,
          errorMessage: undefined,
        }));
        return true;
      }

      const errMsg =
        res.status === 401
          ? "Sesi autentikasi berakhir (401). Muat ulang halaman lalu kirim ulang."
          : parsed.errorMessage || `Pesan gagal terkirim (${res.status}).`;
      updateOptimisticMessage(convId, clientMsgId, (m) => ({
        ...m,
        status: "failed",
        errorMessage: errMsg,
      }));
      return false;
    },
    [updateOptimisticMessage, statusRank]
  );

  // 5. Send Message / Edit Handler (Pola A Smart Auto-Attach + Reply + Edit)
  const handleSendMessage = async (textToSend?: string, attachedContext?: ContextData | null) => {
    const text = (textToSend !== undefined ? textToSend : inputMessage).trim();
    const contextToAttach = attachedContext !== undefined ? attachedContext : floatingContext;

    if (!activeChatId) return;

    // Handle Edit Mode submission
    if (editingMsg && !attachedContext) {
      if (!text) return;
      const targetId = editingMsg.id;
      const convId = activeChatId;
      stopTypingNow(convId);
      setEditingMsg(null);
      setInputMessage("");
      try {
        const res = await fetch(`/api/v1/chat/conversations/${convId}/messages/${targetId}`, {
          method: "PATCH",
          credentials: "include",
          headers: getChatAuthHeaders(true),
          body: JSON.stringify({ body: text }),
        });
        const parsed = await safeParseChatJson(res);
        if (!res.ok || parsed.isHtmlOrInvalid) {
          showQuickToast(parsed.errorMessage || "Gagal mengedit pesan.");
          return;
        }
        const updated = parsed.data?.data?.message;
        setConversations((prev) =>
          prev.map((c) => {
            if (c.id !== convId) return c;
            return {
              ...c,
              messages: c.messages.map((m) =>
                m.id === targetId
                  ? {
                      ...m,
                      message: updated?.body || text,
                      editedAt: updated?.edited_at || new Date().toISOString(),
                    }
                  : m
              ),
            };
          })
        );
        showQuickToast("Pesan berhasil diperbarui.");
      } catch {
        showQuickToast("Gagal menghubungi server untuk edit pesan.");
      }
      return;
    }

    if (!text && !contextToAttach && !isUploading) return;

    const actor = getActorContext();
    if (!actor) {
      setConversationsError("Sesi autentikasi tidak aktif. Silakan masuk terlebih dahulu.");
      return;
    }

    stopTypingNow(activeChatId);
    shouldStickToBottomRef.current = true;

    const replyTarget = replyingTo;
    const replySnapshot: ReplySnapshotView | null = replyTarget
      ? {
          id: replyTarget.id,
          sender_id: replyTarget.senderId,
          sender_name: replyTarget.senderName,
          type: replyTarget.attachment ? "image" : "text",
          body:
            replyTarget.message ||
            (replyTarget.attachment ? "[Foto Lampiran]" : replyTarget.contextMetadata?.title || "[Kartu Konteks]"),
          media_url: replyTarget.attachment?.url || null,
        }
      : null;

    const contextMeta = contextToAttach
      ? {
          order_id: contextToAttach.type === "order" ? contextToAttach.id : undefined,
          catalog_id: contextToAttach.type === "catalog" ? contextToAttach.id : undefined,
          warranty_id: contextToAttach.type === "warranty" ? contextToAttach.id : undefined,
          sub_type: contextToAttach.subType,
          type: contextToAttach.type,
          id: contextToAttach.id,
          title: contextToAttach.title,
          price: contextToAttach.price,
          status: contextToAttach.statusBadge,
          thumbnail: contextToAttach.thumbnail,
          summary: contextToAttach.summary,
          action_url: contextToAttach.actionUrl,
        }
      : undefined;

    let defaultMsgText = "";
    if (contextToAttach) {
      if (contextToAttach.type === "order") {
        defaultMsgText = `Halo, saya ingin menanyakan terkait pesanan ini:`;
      } else if (contextToAttach.type === "warranty") {
        defaultMsgText = `Halo, saya ingin konsultasi klaim garansi terkait:`;
      } else {
        defaultMsgText = `Halo, saya ingin menanyakan ketersediaan produk/layanan ini:`;
      }
    }

    const clientMsgId = `web-msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const optimisticMsg: ChatMessageItem = {
      id: clientMsgId,
      clientMsgId,
      senderId: actor.id,
      senderName: actor.name,
      senderRole: currentEntityRole as any,
      message: text || defaultMsgText,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      status: "pending",
      isRead: false,
      contextMetadata: contextMeta,
      replyTo: replySnapshot,
    };

    // Optimistic UI insert
    setConversations((prev) =>
      prev.map((c) => {
        if (c.id === activeChatId) {
          return {
            ...c,
            lastMessage: optimisticMsg.message,
            lastMessageTime: "Baru saja",
            messages: [...c.messages, optimisticMsg],
          };
        }
        return c;
      })
    );

    setInputMessage("");
    setReplyingTo(null);
    setFloatingContext(null); // Dismiss floating banner once card sent
    if (contextToAttach && typeof window !== "undefined") {
      const url = new URL(window.location.href);
      ["ctx_type", "ctx_id", "context_type", "context_id"].forEach((k) => url.searchParams.delete(k));
      window.history.replaceState(null, "", url.pathname + (url.search || ""));
    }

    // Store to Backend REST API (mark failed cleanly on HTTP/network/HTML error)
    try {
      const msgType = contextToAttach ? `context_${contextToAttach.type}` : "text";
      await postMessagePayloadToBackend(activeChatId, clientMsgId, {
        type: msgType,
        body: optimisticMsg.message,
        context_metadata: contextMeta,
        reply_to_message_id: replyTarget?.id,
      });
    } catch (err) {
      updateOptimisticMessage(activeChatId, clientMsgId, (m) => ({
        ...m,
        status: "failed",
        errorMessage: err instanceof Error ? err.message : "Koneksi ke server obrolan gagal.",
      }));
    }
  };

  // 6. Handle Photo & Camera Upload
  const uploadBlobAndSendMessage = useCallback(
    async (convId: string, clientMsgId: string, blob: Blob) => {
      try {
        setIsUploading(true);
        const formData = new FormData();
        formData.append("file", blob, `chat_${Date.now()}.webp`);

        const res = await fetch("/api/v1/chat/upload-media", {
          method: "POST",
          credentials: "include",
          headers: getChatAuthHeaders(false),
          body: formData,
        });

        const parsedUpload = await safeParseChatJson(res);
        const uploadedUrl = parsedUpload.data?.data?.url;

        if (!res.ok || parsedUpload.isHtmlOrInvalid || !uploadedUrl) {
          const uploadErr =
            res.status === 401
              ? "Sesi autentikasi berakhir (401). Gagal mengunggah foto."
              : parsedUpload.errorMessage || `Gagal mengunggah foto (${res.status}).`;
          updateOptimisticMessage(convId, clientMsgId, (m) => ({
            ...m,
            status: "failed",
            errorMessage: uploadErr,
          }));
          return;
        }

        // Update attachment URL to persistent backend media URL before sending message
        updateOptimisticMessage(convId, clientMsgId, (m) => ({
          ...m,
          attachment: m.attachment ? { ...m.attachment, url: uploadedUrl } : undefined,
        }));

        await postMessagePayloadToBackend(convId, clientMsgId, {
          type: "image",
          body: "",
          media_url: uploadedUrl,
        });
      } catch (err) {
        updateOptimisticMessage(convId, clientMsgId, (m) => ({
          ...m,
          status: "failed",
          errorMessage: err instanceof Error ? err.message : "Gagal mengunggah foto ke server.",
        }));
      } finally {
        setIsUploading(false);
      }
    },
    [postMessagePayloadToBackend, updateOptimisticMessage]
  );

  const handlePhotoUpload = async (blob: Blob, previewUrl: string) => {
    if (!activeChatId) return;
    const actor = getActorContext();
    if (!actor) {
      setConversationsError("Sesi autentikasi tidak aktif. Silakan masuk terlebih dahulu.");
      return;
    }

    const clientMsgId = `web-media-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    failedMediaUploadsRef.current.set(clientMsgId, { blob, previewUrl });

    const optimisticMediaMsg: ChatMessageItem = {
      id: clientMsgId,
      clientMsgId,
      senderId: actor.id,
      senderName: actor.name,
      senderRole: currentEntityRole as any,
      message: "",
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      status: "pending",
      isRead: false,
      attachment: {
        type: "IMAGE",
        url: previewUrl,
        name: "Foto Lampiran",
      },
    };

    setConversations((prev) =>
      prev.map((c) => {
        if (c.id === activeChatId) {
          return {
            ...c,
            lastMessage: "[Foto Lampiran]",
            lastMessageTime: "Baru saja",
            messages: [...c.messages, optimisticMediaMsg],
          };
        }
        return c;
      })
    );

    await uploadBlobAndSendMessage(activeChatId, clientMsgId, blob);
  };

  // Retry failed message using identical clientMsgId for backend idempotency
  const handleRetryMessage = async (failedMsg: ChatMessageItem) => {
    if (!activeChatId) return;
    const retryClientId = failedMsg.clientMsgId || failedMsg.id;
    updateOptimisticMessage(activeChatId, retryClientId, (m) => ({
      ...m,
      status: "pending",
      errorMessage: undefined,
    }));

    const pendingUpload = failedMediaUploadsRef.current.get(retryClientId);
    const hasUploadedMedia = Boolean(
      failedMsg.attachment?.url && !failedMsg.attachment.url.startsWith("blob:")
    );

    if (pendingUpload && !hasUploadedMedia) {
      await uploadBlobAndSendMessage(activeChatId, retryClientId, pendingUpload.blob);
      return;
    }

    const msgType = failedMsg.attachment?.url
      ? "image"
      : failedMsg.contextMetadata?.type
        ? `context_${failedMsg.contextMetadata.type}`
        : "text";

    try {
      await postMessagePayloadToBackend(activeChatId, retryClientId, {
        type: msgType,
        body: failedMsg.message || "",
        media_url: hasUploadedMedia ? failedMsg.attachment?.url : undefined,
        context_metadata: failedMsg.contextMetadata,
      });
    } catch (err) {
      updateOptimisticMessage(activeChatId, retryClientId, (m) => ({
        ...m,
        status: "failed",
        errorMessage: err instanceof Error ? err.message : "Pengiriman ulang gagal.",
      }));
    }
  };

  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const { blob, previewUrl } = await compressImage(file);
      handlePhotoUpload(blob, previewUrl);
    } catch (err) {
      console.error("Compression error:", err);
    }
  };

  const handleDeleteMessage = useCallback(
    async (msg: ChatMessageItem, scope: "me" | "everyone") => {
      if (!activeChatId) return;
      const convId = activeChatId;
      try {
        const res = await fetch(
          `/api/v1/chat/conversations/${convId}/messages/${msg.id}?scope=${scope}`,
          {
            method: "DELETE",
            credentials: "include",
            headers: getChatAuthHeaders(true),
            body: JSON.stringify({ scope }),
          }
        );
        const parsed = await safeParseChatJson(res);
        if (!res.ok || parsed.isHtmlOrInvalid) {
          showQuickToast(parsed.errorMessage || "Gagal menghapus pesan.");
          return;
        }
        setConversations((prev) =>
          prev.map((c) => {
            if (c.id !== convId) return c;
            if (scope === "me") {
              return { ...c, messages: c.messages.filter((m) => m.id !== msg.id) };
            }
            return {
              ...c,
              messages: c.messages.map((m) =>
                m.id === msg.id
                  ? {
                      ...m,
                      message: "",
                      attachment: undefined,
                      contextMetadata: undefined,
                      replyTo: null,
                      editedAt: null,
                      isDeletedForEveryone: true,
                    }
                  : m
              ),
            };
          })
        );
        if (replyingTo?.id === msg.id) setReplyingTo(null);
        if (editingMsg?.id === msg.id) {
          setEditingMsg(null);
          setInputMessage("");
        }
        showQuickToast(scope === "everyone" ? "Pesan dihapus untuk semua orang." : "Pesan dihapus untuk Anda.");
      } catch {
        showQuickToast("Gagal menghubungi server untuk menghapus pesan.");
      }
    },
    [activeChatId, replyingTo, editingMsg, showQuickToast]
  );

  const handleCopyMessage = useCallback(
    async (msg: ChatMessageItem) => {
      const text = msg.message || "";
      if (!text) return;
      try {
        await navigator.clipboard.writeText(text);
        showQuickToast("Teks pesan disalin.");
      } catch {
        showQuickToast("Tidak dapat menyalin pesan.");
      }
    },
    [showQuickToast]
  );

  const handleInputChange = (val: string) => {
    setInputMessage(val);
    if (!activeChatId) return;
    if (val.trim().length > 0) {
      const now = Date.now();
      if (!isSendingTypingTrueRef.current || now - lastTypingSentAtRef.current > 2500) {
        isSendingTypingTrueRef.current = true;
        lastTypingSentAtRef.current = now;
        sendTypingSignal(activeChatId, true);
      }
      if (typingIdleTimerRef.current) clearTimeout(typingIdleTimerRef.current);
      typingIdleTimerRef.current = setTimeout(() => {
        stopTypingNow(activeChatId);
      }, 3000);
    } else {
      stopTypingNow(activeChatId);
    }
  };

  const jumpToMessage = useCallback((targetId?: string) => {
    if (!targetId || !messagesContainerRef.current) return;
    const el = messagesContainerRef.current.querySelector(`[data-msg-id="${targetId}"]`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      setHighlightedMsgId(targetId);
      setTimeout(() => setHighlightedMsgId((cur) => (cur === targetId ? null : cur)), 1600);
    }
  }, []);

  // WhatsApp-style Checkmark / Clock / Failed Status Renderer
  const renderDeliveryStatus = (status?: string, isRead?: boolean) => {
    const effectiveStatus = status || (isRead ? "read" : "sent");

    if (effectiveStatus === "failed") {
      return (
        <span title="Gagal terkirim">
          <WarningCircle size={14} weight="fill" className="text-rose-400 inline-block ml-1" />
        </span>
      );
    }
    if (effectiveStatus === "read") {
      return (
        <span title="Dibaca">
          <Checks size={15} weight="bold" className="text-emerald-400 inline-block ml-1" />
        </span>
      );
    }
    if (effectiveStatus === "delivered") {
      return (
        <span title="Tersampaikan ke penerima">
          <Checks size={15} weight="bold" className="text-slate-300 inline-block ml-1" />
        </span>
      );
    }
    if (effectiveStatus === "sent") {
      return (
        <span title="Terkirim ke server">
          <Check size={14} weight="bold" className="text-slate-300 inline-block ml-1" />
        </span>
      );
    }
    return (
      <span title="Sedang mengirim">
        <Clock size={13} className="text-slate-300 inline-block ml-1 animate-pulse" />
      </span>
    );
  };

  // Role Badge Helper (with optional Provider Affiliation for Technicians)
  const renderRoleBadge = (roleTitle: string, providerName?: string) => {
    const isWorker = roleTitle.toLowerCase().includes("teknisi") || roleTitle.toLowerCase().includes("worker");
    const isMerchant = roleTitle.toLowerCase().includes("merchant") || roleTitle.toLowerCase().includes("toko");
    const isProvider = roleTitle.toLowerCase().includes("provider") || roleTitle.toLowerCase().includes("pt");

    if (isWorker) {
      const parentProvider = providerName || "sukses gembira";
      return (
        <div className="inline-flex items-center gap-1.5 flex-wrap">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800 border border-amber-200">
            <Wrench size={12} weight="bold" /> Teknisi Lapangan
          </span>
          <span
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-sky-light text-primary border border-sky shadow-3xs"
            title={`Teknisi resmi di bawah naungan provider ${parentProvider}`}
          >
            <Buildings size={12} weight="bold" className="text-primary" />
            <span>Naungan: <strong className="font-bold">{parentProvider}</strong></span>
          </span>
        </div>
      );
    }
    if (isMerchant) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-100 text-blue-800 border border-blue-200">
          <Storefront size={12} weight="bold" /> Merchant Toko
        </span>
      );
    }
    if (isProvider) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-sky-light text-primary border border-sky">
          <Users size={12} weight="bold" /> Provider Jasa
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
        <User size={12} weight="bold" /> Pelanggan
      </span>
    );
  };

  // Filter conversations
  const filteredConversations = conversations.filter((c) => {
    const matchesSearch =
      searchQuery.trim() === "" ||
      c.partnerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.lastMessage.toLowerCase().includes(searchQuery.toLowerCase());

    return matchesSearch;
  });

  return (
    <div
      className="h-full max-h-full w-full flex overflow-hidden bg-slate-100/90 font-sans min-h-0"
      style={visualViewportHeight ? { height: `${visualViewportHeight}px`, maxHeight: `${visualViewportHeight}px` } : undefined}
    >
      {/* ========================================================================= */}
      {/* 1. LEFT PANE: CONVERSATION LIST (INBOX) - ONLY INBOX LIST SCROLLS           */}
      {/* ========================================================================= */}
      <div
        className={`w-full md:w-80 lg:w-96 flex-shrink-0 bg-white border-r border-slate-200 flex flex-col h-full min-h-0 overflow-hidden z-10 ${
          showMobileChat ? "hidden md:flex" : "flex"
        }`}
      >
        {/* Inbox Header (FIXED: Never scrolls) */}
        <div className="shrink-0 p-3.5 sm:p-4 border-b border-slate-200 bg-white">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => {
                  if (typeof window !== "undefined" && window.history.length > 1) {
                    window.history.back();
                  } else if (typeof window !== "undefined") {
                    window.location.href = currentEntityRole === "customer" ? "/" : `/${currentEntityRole}/dashboard`;
                  }
                }}
                aria-label="Kembali"
                title="Kembali"
                className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 transition cursor-pointer shrink-0"
              >
                <ArrowLeft size={18} weight="bold" />
              </button>
              <h1 className="text-base sm:text-lg font-bold text-slate-800 truncate">
                {portalTitle || "Obrolan & Pesan"}
              </h1>
            </div>
          </div>

          {/* Search Box */}
          <div className="relative">
            <MagnifyingGlass
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-muted"
            />
            <input
              type="text"
              placeholder="Cari lawan bicara, pesanan, atau layanan..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-base sm:text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-slate-700 placeholder-slate-400"
            />
          </div>

          {/* Filter Tabs */}
          <div className="flex items-center gap-1 mt-3 overflow-x-auto no-scrollbar">
            {(
              [
                { id: "ALL", label: "Semua" },
                { id: "ORDER", label: "Pesanan" },
                { id: "CATALOG", label: "Katalog" },
                { id: "WARRANTY", label: "Garansi" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1 text-xs font-semibold rounded-lg whitespace-nowrap transition ${
                  activeTab === tab.id
                    ? "bg-slate-900 text-white shadow-sm"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Conversation Items List (SCROLLABLE: Only this list scrolls) */}
        <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-slate-100">
          {conversationsError && (
            <div className="m-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start justify-between gap-2">
              <div className="flex items-start gap-2 min-w-0">
                <WarningCircle size={16} weight="fill" className="text-rose-600 shrink-0 mt-0.5" />
                <span className="leading-snug">{conversationsError}</span>
              </div>
              <button
                type="button"
                onClick={() => void fetchConversations(false)}
                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-rose-200 text-rose-700 font-semibold hover:bg-rose-100 transition cursor-pointer"
              >
                <ArrowClockwise size={12} weight="bold" />
                Coba Lagi
              </button>
            </div>
          )}
          {isLoadingConversations ? (
            <div className="p-8 flex flex-col items-center justify-center text-neutral-muted gap-2">
              <SpinnerGap size={24} className="animate-spin text-emerald-600" />
              <span className="text-xs">Memuat daftar obrolan...</span>
            </div>
          ) : filteredConversations.length === 0 ? (
            <div className="p-8 text-center text-neutral-muted flex flex-col items-center">
              <ChatCircleDots size={40} weight="thin" className="text-slate-300 mb-2" />
              <p className="text-xs font-semibold text-slate-600">
                {conversationsError ? "Obrolan tidak dapat dimuat" : "Belum ada obrolan aktif"}
              </p>
              <p className="text-[11px] text-neutral-muted mt-1 max-w-[200px]">
                Mulai percakapan langsung melalui detail katalog atau halaman pesanan.
              </p>
            </div>
          ) : (
            filteredConversations.map((conv) => {
              const isSelected = conv.id === activeChat?.id;
              const convAvatarUrl = resolveRenderableAvatarUrl(conv.partnerAvatarUrl);
              const showConvAvatar = Boolean(convAvatarUrl && !brokenAvatarMap[conv.id]);
              return (
                <button
                  key={conv.id}
                  onClick={() => {
                    if (isSelected) {
                      setActiveChatId(null);
                      setShowMobileChat(false);
                      setFloatingContext(null);
                    } else {
                      setActiveChatId(conv.id);
                      setShowMobileChat(true);
                    }
                  }}
                  className={`w-full p-3.5 flex items-start gap-3 text-left transition cursor-pointer ${
                    isSelected
                      ? "bg-emerald-50/70 border-r-4 border-emerald-600"
                      : "hover:bg-slate-50"
                  }`}
                >
                  {/* Avatar with Online dot */}
                  <div className="relative shrink-0">
                    {showConvAvatar ? (
                      <img
                        src={convAvatarUrl!}
                        alt={conv.partnerName}
                        className="h-11 w-11 rounded-full object-cover shadow-sm border border-slate-200 bg-slate-100"
                        onError={() =>
                          setBrokenAvatarMap((prev) => ({ ...prev, [conv.id]: true }))
                        }
                      />
                    ) : (
                      <div
                        className={`h-11 w-11 rounded-full flex items-center justify-center font-bold text-sm shadow-sm ${
                          conv.partnerColor || "bg-primary text-white"
                        }`}
                      >
                        {conv.partnerInitials}
                      </div>
                    )}
                    {conv.isOnline && (
                      <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-emerald-500 ring-2 ring-white" />
                    )}
                  </div>

                  {/* Details */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span className="font-semibold text-xs text-slate-900 truncate">
                        {conv.partnerName}
                      </span>
                      <span className="text-[11px] text-neutral-muted whitespace-nowrap">
                        {conv.lastMessageTime}
                      </span>
                    </div>

                    <div className="mb-1">{renderRoleBadge(conv.partnerRoleTitle, conv.partnerProviderName)}</div>

                    <p className="text-xs text-slate-500 truncate">{conv.lastMessage}</p>
                  </div>

                  {/* Unread badge */}
                  {conv.unreadCount > 0 && (
                    <span className="shrink-0 h-5 min-w-5 px-1.5 rounded-full bg-emerald-600 text-white text-[11px] font-bold flex items-center justify-center">
                      {conv.unreadCount}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. RIGHT PANE: ACTIVE CHAT ROOM                                           */}
      {/* ========================================================================= */}
      <div
        className={`flex-1 flex flex-col h-full min-h-0 overflow-hidden bg-[#f8fafc] relative ${
          !showMobileChat ? "hidden md:flex" : "flex"
        }`}
      >
        {activeChat ? (
          <>
            {/* Room Header (FIXED: Profile & Controls Never Scroll) */}
            <div className="shrink-0 h-16 px-4 bg-white border-b border-slate-200 flex items-center justify-between shadow-xs z-10">
              <div className="flex items-center gap-3 min-w-0">
                {/* Mobile Back Button */}
                <button
                  type="button"
                  onClick={() => {
                    setShowMobileChat(false);
                    setActiveChatId(null);
                    setFloatingContext(null);
                  }}
                  className="md:hidden p-1.5 -ml-1 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100"
                  title="Kembali ke Daftar Kontak"
                >
                  <ArrowLeft size={20} weight="bold" />
                </button>

                {/* Avatar */}
                <div className="relative shrink-0">
                  {(() => {
                    const headerAvatarUrl = resolveRenderableAvatarUrl(activeChat.partnerAvatarUrl);
                    const showHeaderAvatar = Boolean(
                      headerAvatarUrl && !brokenAvatarMap[`hdr-${activeChat.id}`]
                    );
                    return showHeaderAvatar ? (
                      <img
                        src={headerAvatarUrl!}
                        alt={activeChat.partnerName}
                        className="h-10 w-10 rounded-full object-cover shadow-sm border border-slate-200 bg-slate-100"
                        onError={() =>
                          setBrokenAvatarMap((prev) => ({
                            ...prev,
                            [`hdr-${activeChat.id}`]: true,
                          }))
                        }
                      />
                    ) : (
                      <div
                        className={`h-10 w-10 rounded-full flex items-center justify-center font-bold text-sm shadow-sm ${
                          activeChat.partnerColor || "bg-primary text-white"
                        }`}
                      >
                        {activeChat.partnerInitials}
                      </div>
                    );
                  })()}
                  {activeChat.isOnline && (
                    <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
                  )}
                </div>

                {/* Info */}
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="font-bold text-sm text-slate-900 truncate">
                      {activeChat.partnerName}
                    </h2>
                    {renderRoleBadge(activeChat.partnerRoleTitle, activeChat.partnerProviderName)}
                  </div>
                  <p className="text-[11px] text-slate-500 truncate flex items-center gap-1.5 mt-0.5">
                    {partnerTypingMap[activeChat.id] ? (
                      <span className="text-emerald-600 font-semibold italic animate-pulse">
                        Mengetik...
                      </span>
                    ) : activeChat.isOnline ? (
                      <span className="text-emerald-600 font-medium">● Online</span>
                    ) : isReverbLive ? (
                      <span className="text-emerald-600 font-medium">● Sinkron Realtime</span>
                    ) : (
                      <span>Sinkron Otomatis</span>
                    )}
                    {activeChat.partnerRoleTitle.toLowerCase().includes("teknisi") && (
                      <>
                        <span className="text-slate-300">•</span>
                        <span className="text-slate-600">
                          Mitra Provider: <strong className="text-primary font-semibold">{activeChat.partnerProviderName || "sukses gembira"}</strong>
                        </span>
                      </>
                    )}
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-1 text-slate-600">
                <button
                  type="button"
                  className="p-2 rounded-lg hover:bg-slate-100 hover:text-slate-900 transition"
                  title="Panggilan Telepon"
                >
                  <Phone size={18} />
                </button>
                <button
                  type="button"
                  className="p-2 rounded-lg hover:bg-slate-100 hover:text-slate-900 transition"
                  title="Menu Opsi"
                >
                  <DotsThreeVertical size={20} weight="bold" />
                </button>

                {/* Close/Deselect Chat Button */}
                <div className="h-5 w-px bg-slate-200 mx-1 hidden sm:block" />
                <button
                  type="button"
                  onClick={() => {
                    setActiveChatId(null);
                    setShowMobileChat(false);
                    setFloatingContext(null);
                  }}
                  className="p-2 rounded-lg hover:bg-rose-50 hover:text-rose-600 text-neutral-muted transition cursor-pointer"
                  title="Tutup Ruang Obrolan"
                >
                  <X size={18} weight="bold" />
                </button>
              </div>
            </div>

            {/* Message Feed Area (SCROLLABLE: Only this section scrolls, stays scrollable while typing) */}
            <div
              ref={messagesContainerRef}
              onScroll={() => {
                const el = messagesContainerRef.current;
                if (!el) return;
                shouldStickToBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 140;
              }}
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y p-4 space-y-3.5 bg-slate-50/50"
            >
              {/* Security Pill */}
              <div className="flex justify-center my-2">
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200/80 text-[11px] text-amber-800 font-medium shadow-xs">
                  <ShieldCheck size={14} weight="fill" className="text-amber-600" />
                  <span>Obrolan dilindungi enkripsi SERVIO. Jangan bagikan PIN/Password.</span>
                </div>
              </div>

              {messagesError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <WarningCircle size={16} weight="fill" className="text-rose-600 shrink-0" />
                    <span className="truncate">{messagesError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => activeChatId && void syncActiveMessages(activeChatId, false)}
                    className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-rose-200 text-rose-700 font-semibold hover:bg-rose-100 transition cursor-pointer"
                  >
                    <ArrowClockwise size={12} weight="bold" />
                    Muat Ulang
                  </button>
                </div>
              )}

              {isLoadingMessages ? (
                <div className="py-8 flex items-center justify-center text-neutral-muted gap-2">
                  <SpinnerGap size={20} className="animate-spin text-emerald-600" />
                  <span className="text-xs">Memuat pesan...</span>
                </div>
              ) : activeChat.messages.length === 0 ? (
                <div className="py-12 text-center text-neutral-muted">
                  <p className="text-xs">Belum ada percakapan. Ketik pesan untuk memulai.</p>
                </div>
              ) : (
                activeChat.messages.map((msg) => {
                  const actor = getActorContext();
                  const isMe =
                    msg.senderRole === currentEntityRole ||
                    (actor ? msg.senderId === actor.id : false);
                  const isDeleted = Boolean(msg.isDeletedForEveryone);
                  const canInteract = msg.status !== "pending" && msg.status !== "failed";
                  const canEdit = isMe && !isDeleted && Boolean(msg.message) && !msg.attachment;
                  const canCopy = !isDeleted && Boolean(msg.message);

                  return (
                    <ChatBubbleWrapper
                      key={msg.clientMsgId || msg.id}
                      messageId={msg.id}
                      isMe={isMe}
                      canInteract={canInteract}
                      isDeletedForEveryone={isDeleted}
                      canEdit={canEdit}
                      canCopy={canCopy}
                      isHighlighted={highlightedMsgId === msg.id}
                      onReply={() => {
                        setEditingMsg(null);
                        setReplyingTo(msg);
                        setTimeout(() => composerInputRef.current?.focus(), 40);
                      }}
                      onEdit={() => {
                        setReplyingTo(null);
                        setEditingMsg(msg);
                        setInputMessage(msg.message || "");
                        setTimeout(() => composerInputRef.current?.focus(), 40);
                      }}
                      onCopy={() => void handleCopyMessage(msg)}
                      onDeleteForMe={() => void handleDeleteMessage(msg, "me")}
                      onDeleteForEveryone={() => void handleDeleteMessage(msg, "everyone")}
                    >
                      <div
                        className={`rounded-2xl px-3.5 py-2.5 pr-8 shadow-xs text-xs ${
                          isMe
                            ? "bg-slate-900 text-white rounded-tr-xs"
                            : "bg-white text-slate-800 border border-slate-200/80 rounded-tl-xs"
                        }`}
                      >
                        {isDeleted ? (
                          <p className={`italic text-[12px] ${isMe ? "text-slate-300" : "text-slate-400"}`}>
                            Pesan ini telah dihapus
                          </p>
                        ) : (
                          <>
                            {/* Quoted Reply Preview inside bubble */}
                            {msg.replyTo && (
                              <button
                                type="button"
                                onClick={() => jumpToMessage(msg.replyTo?.id)}
                                className={`mb-2 w-full text-left px-2.5 py-1.5 rounded-lg border-l-[3px] transition cursor-pointer ${
                                  isMe
                                    ? "bg-slate-800/90 border-emerald-400 hover:bg-slate-800"
                                    : "bg-slate-100 border-emerald-500 hover:bg-slate-200/70"
                                }`}
                              >
                                <div
                                  className={`text-[11px] font-bold truncate ${
                                    isMe ? "text-emerald-300" : "text-emerald-700"
                                  }`}
                                >
                                  {msg.replyTo.sender_id && actor && msg.replyTo.sender_id === actor.id
                                    ? "Anda"
                                    : msg.replyTo.sender_id
                                      ? activeChat.partnerName
                                      : msg.replyTo.sender_name || "Balasan"}
                                </div>
                                <div
                                  className={`text-[11px] truncate ${
                                    isMe ? "text-slate-300" : "text-slate-600"
                                  }`}
                                >
                                  {msg.replyTo.body || (msg.replyTo.media_url ? "[Foto Lampiran]" : "[Pesan]")}
                                </div>
                              </button>
                            )}

                            {/* Interactive Context Attached Card inside message */}
                            {msg.contextMetadata && (
                              <InteractiveContextCard
                                metadata={msg.contextMetadata}
                                isMe={isMe}
                              />
                            )}

                            {/* Attached Image if any */}
                            {msg.attachment?.type === "IMAGE" && (
                              <div className="mb-2 rounded-xl overflow-hidden border border-white/20">
                                <img
                                  src={msg.attachment.url}
                                  alt="Lampiran"
                                  className="max-h-60 w-full object-cover cursor-pointer hover:opacity-95 transition"
                                  onClick={() => window.open(msg.attachment?.url, "_blank")}
                                />
                              </div>
                            )}

                            {/* Text Body */}
                            {msg.message && (
                              <p className="whitespace-pre-wrap leading-relaxed select-text">
                                {msg.message}
                              </p>
                            )}
                          </>
                        )}

                        {/* Timestamp, Edited label & WhatsApp Status Checkmarks */}
                        <div
                          className={`flex items-center justify-end gap-1 mt-1 text-[11px] ${
                            isMe ? "text-slate-300" : "text-neutral-muted"
                          }`}
                        >
                          {!isDeleted && msg.editedAt && (
                            <span className="italic opacity-80 mr-0.5">Diedit</span>
                          )}
                          <span>{msg.timestamp}</span>
                          {isMe && renderDeliveryStatus(msg.status, msg.isRead)}
                        </div>
                      </div>

                      {isMe && msg.status === "failed" && (
                        <div className="mt-1 flex items-center gap-2 text-[11px] text-rose-600 justify-end">
                          <span className="max-w-[220px] truncate">
                            {msg.errorMessage || "Pesan gagal terkirim."}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleRetryMessage(msg)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 border border-rose-200 text-rose-700 font-semibold hover:bg-rose-100 transition cursor-pointer"
                          >
                            <ArrowClockwise size={11} weight="bold" />
                            Kirim Ulang
                          </button>
                        </div>
                      )}
                    </ChatBubbleWrapper>
                  );
                })
              )}

              {/* Partner Typing Bubble */}
              {partnerTypingMap[activeChat.id] && (
                <div className="flex items-start">
                  <div className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl rounded-tl-xs bg-white border border-slate-200/80 shadow-xs text-xs text-slate-500 italic">
                    <span className="inline-flex items-center gap-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-bounce" />
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-bounce [animation-delay:120ms]" />
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-bounce [animation-delay:240ms]" />
                    </span>
                    <span className="ml-1">Mengetik...</span>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {toastText && (
              <div className="shrink-0 mx-4 mb-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-medium text-center shadow-sm">
                {toastText}
              </div>
            )}

            {/* ========================================================================= */}
            {/* FLOATING CONTEXT CARD (FIXED: Bar above input, never scrolls)             */}
            {/* ========================================================================= */}
            {floatingContext && (() => {
              const details = resolveContextDetails({
                ...floatingContext,
                sub_type: floatingContext.subType,
                status: floatingContext.statusBadge,
                action_url: floatingContext.actionUrl,
              });

              return (
                <div className="shrink-0 px-4 pt-2.5 pb-2 bg-gradient-to-r from-emerald-50/90 via-sky-50/80 to-sky-50/90 border-t border-emerald-200/80 shadow-xs z-20">
                  <div className="flex items-center justify-between gap-3">
                    {/* Left: Thumbnail & Info */}
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="relative h-14 w-14 sm:h-16 sm:w-16 rounded-xl overflow-hidden bg-white border border-emerald-200 shrink-0 shadow-servio-sm">
                        {details.thumbnail ? (
                          <img
                            src={details.thumbnail}
                            alt={details.title}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="h-full w-full flex items-center justify-center text-emerald-600 bg-emerald-50">
                            {details.badgeTheme.iconLarge}
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap mb-0.5">
                          <span className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-emerald-600 text-white tracking-wider">
                            {details.badgeTheme.icon}
                            {details.badgeLabel}
                          </span>
                          {details.status && (
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                              {details.status}
                            </span>
                          )}
                        </div>

                        <p className="font-bold text-xs text-slate-900 truncate">
                          {details.title}
                        </p>

                        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                          {details.price !== undefined && details.price > 0 && (
                            <span className="text-xs font-black text-emerald-700">
                              Rp {details.price.toLocaleString("id-ID")}
                            </span>
                          )}
                          {details.summary && (
                            <span className="text-[11px] text-slate-600 truncate max-w-xs hidden sm:inline">
                              • {details.summary}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right: Actions */}
                    <div className="flex items-center gap-2 shrink-0">
                      {details.actionUrl && (
                        <button
                          type="button"
                          onClick={() => window.open(details.actionUrl, "_blank", "noopener,noreferrer")}
                          className="hidden sm:flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-servio-sm transition cursor-pointer"
                          title="Buka halaman detail"
                        >
                          <span>Lihat</span>
                          <ArrowSquareOut size={13} weight="bold" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleSendMessage(undefined, floatingContext)}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition active:scale-95 cursor-pointer"
                      >
                        <PaperPlaneRight size={14} weight="fill" />
                        <span>Kirim Kartu Ini</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setFloatingContext(null)}
                        className="p-1.5 rounded-xl text-neutral-muted hover:text-slate-700 hover:bg-white/80 transition cursor-pointer"
                        title="Tutup banner konteks"
                      >
                        <X size={16} weight="bold" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Reply / Edit Preview Bar above Composer */}
            {(replyingTo || editingMsg) && (
              <div className="shrink-0 px-3.5 py-2 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0 flex-1 border-l-[3px] border-emerald-500 pl-2.5">
                  {editingMsg ? (
                    <PencilSimple size={15} weight="bold" className="text-sky-600 shrink-0" />
                  ) : (
                    <ArrowBendUpLeft size={15} weight="bold" className="text-emerald-600 shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-bold text-slate-800 truncate">
                      {editingMsg
                        ? "Edit pesan"
                        : `Balas ke ${
                            replyingTo && getActorContext()?.id === replyingTo.senderId
                              ? "Anda"
                              : activeChat.partnerName
                          }`}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {editingMsg
                        ? editingMsg.message
                        : replyingTo?.message ||
                          (replyingTo?.attachment ? "[Foto Lampiran]" : "[Kartu Konteks]")}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setReplyingTo(null);
                    if (editingMsg) {
                      setEditingMsg(null);
                      setInputMessage("");
                    }
                  }}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 transition cursor-pointer shrink-0"
                  title="Batal"
                >
                  <X size={15} weight="bold" />
                </button>
              </div>
            )}

            {/* Input Controls Bar (FIXED: Never scrolls, always at bottom) */}
            <div className="shrink-0 p-3 bg-white border-t border-slate-200 flex items-center gap-2">
              {/* File Attachment Button */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileInputChange}
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="p-2.5 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition disabled:opacity-50"
                title="Unggah Foto Galeri"
              >
                <Paperclip size={20} />
              </button>

              {/* Camera Snap Button */}
              <button
                onClick={() => setIsCameraModalOpen(true)}
                disabled={isUploading}
                className="p-2.5 rounded-xl text-slate-500 hover:text-emerald-600 hover:bg-slate-100 transition disabled:opacity-50"
                title="Ambil Foto Kamera"
              >
                <Camera size={20} />
              </button>

              {/* Text Input */}
              <div className="flex-1 relative">
                <input
                  ref={composerInputRef}
                  type="text"
                  placeholder={
                    editingMsg
                      ? "Ubah isi pesan... (Tekan Enter)"
                      : `Tulis pesan untuk ${activeChat.partnerName}... (Tekan Enter)`
                  }
                  value={inputMessage}
                  onChange={(e) => handleInputChange(e.target.value)}
                  onBlur={() => stopTypingNow(activeChatId)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSendMessage();
                    } else if (e.key === "Escape" && (replyingTo || editingMsg)) {
                      setReplyingTo(null);
                      if (editingMsg) {
                        setEditingMsg(null);
                        setInputMessage("");
                      }
                    }
                  }}
                  className="w-full px-4 py-2.5 text-base sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-slate-800 placeholder-slate-400"
                />
              </div>

              {/* Send Button */}
              <button
                onClick={() => handleSendMessage()}
                disabled={(!inputMessage.trim() && !floatingContext) || isUploading}
                className="h-10 w-10 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:pointer-events-none text-white flex items-center justify-center shadow-sm transition"
                title="Kirim Pesan"
              >
                <PaperPlaneRight size={18} weight="bold" />
              </button>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center select-none bg-slate-50/50">
            <div className="w-16 h-16 rounded-xl bg-slate-100 flex items-center justify-center mb-3 shadow-inner">
              <ChatCircleDots size={36} weight="duotone" className="text-neutral-muted" />
            </div>
            <h3 className="font-bold text-sm text-slate-700">
              Belum Ada Obrolan Dipilih
            </h3>
            <p className="text-xs text-neutral-muted mt-1 max-w-xs leading-relaxed">
              Pilih salah satu kontak di daftar sebelah kiri untuk membuka ruang obrolan, atau mulai percakapan langsung dari katalog produk, layanan, dan pesanan.
            </p>
          </div>
        )}
      </div>

      {/* Camera Capture Modal */}
      <CameraCaptureModal
        isOpen={isCameraModalOpen}
        onClose={() => setIsCameraModalOpen(false)}
        onCapture={(blob, previewUrl) => handlePhotoUpload(blob, previewUrl)}
      />
    </div>
  );
}
