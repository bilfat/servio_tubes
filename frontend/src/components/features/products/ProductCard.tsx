"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Package,
  ShieldCheck,
  CheckCircle,
  Warning,
  Storefront,
  MapPin,
  Star,
  ArrowRight,
  ShoppingCart,
} from "@phosphor-icons/react";
import { ApiProduct, getProductMediaUrl } from "@/types/domain";
import { formatRupiah } from "@/components/data-display/PriceBreakdown";

export interface ProductCardData {
  id: string;
  title: string;
  category: string;
  price: number;
  stock: number;
  compatibilityTags: string[];
  merchantName: string;
  rating?: number;
  reviewCount?: number;
  merchantRating?: number;
  merchantReviewCount?: number;
  thumbnailUrl?: string;
  warrantyMonths?: number;
}

export interface ProductCardProps {
  product: ApiProduct | ProductCardData;
  categoryLabel?: string;
  distanceStr?: string;
  ratingAvg?: number | null;
  ratingTitle?: string;
  reviewCount?: number;
  onSelectMerchant?: (merchant: { id: string; name: string; city: string }) => void;
  onAddToCart?: (id: string) => void;
  className?: string;
}

function isProductCardData(p: ApiProduct | ProductCardData): p is ProductCardData {
  return !("productId" in p);
}

function hasActiveWarranty(product: ApiProduct): boolean {
  let pol: unknown = product.warrantyPolicy ?? (product as unknown as Record<string, unknown>).warranty_policy;
  let guard = 0;
  while (typeof pol === "string" && guard < 3) {
    guard += 1;
    try {
      const parsed = JSON.parse(pol);
      if (parsed === pol) break;
      pol = parsed;
    } catch {
      break;
    }
  }
  if (!pol || typeof pol !== "object") return false;
  const obj = pol as Record<string, unknown>;
  const durationDays = Number(obj.durationDays ?? obj.duration_days ?? 0);
  const durationMonths = Number(obj.durationMonths ?? obj.duration_months ?? 0);
  const days = durationDays > 0 ? durationDays : durationMonths * 30;
  return Boolean(
    days > 0 ||
      obj.presetId ||
      obj.preset_id ||
      (typeof obj.name === "string" && obj.name.trim() !== "" && obj.name !== "Tanpa Garansi")
  );
}

function formatApiPriceRange(product: ApiProduct): string {
  if (product.priceRangeFormatted) return product.priceRangeFormatted;
  if (product.priceDisplay) return product.priceDisplay;
  if (
    product.minPrice !== undefined &&
    product.maxPrice !== undefined &&
    product.minPrice !== product.maxPrice
  ) {
    return `Rp${product.minPrice.toLocaleString("id-ID")} – Rp${product.maxPrice.toLocaleString("id-ID")}`;
  }
  if (product.minPrice !== undefined && product.minPrice > 0) {
    return `Rp${product.minPrice.toLocaleString("id-ID")}`;
  }
  return "Lihat Detail";
}

export function ProductCard({
  product,
  categoryLabel,
  distanceStr,
  ratingAvg,
  ratingTitle,
  reviewCount,
  onSelectMerchant,
  onAddToCart,
  className = "",
}: ProductCardProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const legacy = isProductCardData(product);

  const productId = legacy ? product.id : product.productId;
  const title = legacy ? product.title : product.name;
  const totalStock = legacy
    ? product.stock
    : (product.totalStock ?? product.variants?.reduce((acc, v) => acc + (v.stock || 0), 0) ?? 0);
  const isOutOfStock = totalStock <= 0;
  const isLowStock = legacy && totalStock > 0 && totalStock <= 3;

  const mediaSrc = legacy ? (product.thumbnailUrl || null) : getProductMediaUrl(product.media);
  const warrantyAvailable = legacy
    ? Boolean(
        (product.warrantyMonths && product.warrantyMonths > 0) ||
          ((product as unknown as Record<string, unknown>).warrantyDays &&
            Number((product as unknown as Record<string, unknown>).warrantyDays) > 0)
      )
    : hasActiveWarranty(product);

  const merchantCity = legacy ? "Jakarta Pusat" : (product.merchant?.city || product.merchantCity || "Jakarta Pusat");
  const merchantName = legacy
    ? (product.merchantName || "Toko Mitra Resmi")
    : (product.merchantName || product.merchant?.name || "Toko Mitra Resmi");
  const merchantOrgId = legacy ? undefined : product.merchantOrganizationId;

  const displayCategory = categoryLabel || (legacy ? product.category : product.categoryName) || "Suku Cadang";
  const priceLabel = legacy ? "Harga Resmi" : "Rentang Harga";
  const priceDisplay = legacy ? formatRupiah(product.price) : formatApiPriceRange(product);

  // Resolve combined rating when legacy ProductCardData is passed without explicit ratingAvg
  let resolvedRatingAvg: number | null = ratingAvg ?? null;
  let resolvedReviewCount: number = reviewCount ?? 0;
  let resolvedRatingTitle: string | undefined = ratingTitle;

  if (legacy && ratingAvg === undefined) {
    const hasProdR = Boolean((product.reviewCount ?? 0) > 0 && (product.rating ?? 0) > 0);
    const hasMerchR = Boolean((product.merchantReviewCount ?? 0) > 0 && (product.merchantRating ?? 0) > 0);
    if (hasProdR && hasMerchR) {
      resolvedRatingAvg = ((product.rating ?? 0) + (product.merchantRating ?? 0)) / 2;
      resolvedRatingTitle = `Rating rata-rata: ${resolvedRatingAvg.toFixed(1)} (Produk: ${(product.rating ?? 0).toFixed(1)} & Toko: ${(product.merchantRating ?? 0).toFixed(1)})`;
    } else if (hasProdR) {
      resolvedRatingAvg = product.rating ?? null;
    } else if (hasMerchR) {
      resolvedRatingAvg = product.merchantRating ?? null;
    } else if ((product.rating ?? 0) > 0) {
      resolvedRatingAvg = product.rating ?? null;
    }
    resolvedReviewCount = (product.reviewCount ?? 0) > 0 ? (product.reviewCount ?? 0) : (product.merchantReviewCount ?? 0);
  }

  return (
    <div
      className={`w-full rounded-xl border border-rose-200/75 sm:border-slate-200 bg-white overflow-hidden hover:shadow-servio-sm hover:border-rose-300 transition-all duration-200 flex flex-col font-body text-left group ${className}`}
    >
      {/* Product Photo Frame (Warm Goods Tint) */}
      <Link
        href={`/products/${productId}`}
        prefetch={false}
        className="relative h-32 sm:h-44 bg-rose-50/40 sm:bg-slate-50 border-b border-rose-100/80 block overflow-hidden shrink-0"
      >
        {mediaSrc && !imageFailed ? (
          <img
            src={mediaSrc}
            alt={title}
            onError={() => setImageFailed(true)}
            className="w-full h-full object-contain p-2 sm:p-4 group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center opacity-25 group-hover:scale-105 transition-transform duration-300">
            <Package size={44} weight="duotone" className="text-secondary" />
          </div>
        )}

        <div className="absolute top-1.5 right-1.5 sm:top-2.5 sm:right-2.5 z-10">
          {isOutOfStock ? (
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-200 text-neutral-dark">
              Habis
            </span>
          ) : isLowStock ? (
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 inline-flex items-center gap-1">
              <Warning size={11} weight="fill" />
              <span>Sisa {totalStock}</span>
            </span>
          ) : (
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 inline-flex items-center gap-1">
              <CheckCircle size={11} weight="fill" />
              <span>Siap</span>
            </span>
          )}
        </div>

        <span className="absolute bottom-1.5 left-1.5 sm:bottom-2.5 sm:left-2.5 z-10 text-[11px] font-semibold px-2 py-0.5 rounded-md bg-rose-50/95 text-secondary border border-rose-200">
          Barang
        </span>
      </Link>

      {/* Card Body */}
      <div className="p-2.5 sm:p-4 flex-1 flex flex-col justify-between gap-2 sm:gap-3">
        <div className="space-y-1.5 sm:space-y-2 min-w-0">
          <div className="flex items-center justify-between gap-1 flex-wrap">
            <span className="text-[11px] sm:text-xs font-semibold px-2 py-0.5 rounded-full bg-rose-50 text-secondary border border-rose-200 leading-snug truncate max-w-full">
              {displayCategory}
            </span>
            {warrantyAvailable && (
              <span className="hidden sm:inline-flex text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 items-center gap-1 whitespace-nowrap">
                <ShieldCheck size={12} weight="fill" className="text-emerald-700 shrink-0" />
                <span>Bergaransi</span>
              </span>
            )}
          </div>

          <Link href={`/products/${productId}`} prefetch={false} className="block">
            <h3 className="text-xs sm:text-sm font-semibold font-display text-neutral-dark group-hover:text-secondary transition-colors line-clamp-2 leading-snug">
              {title}
            </h3>
          </Link>

          <div className="flex items-center flex-wrap gap-1 min-w-0">
            {onSelectMerchant && merchantOrgId ? (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onSelectMerchant({
                    id: merchantOrgId,
                    name: merchantName,
                    city: merchantCity,
                  });
                }}
                className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-semibold text-neutral-dark hover:text-secondary bg-slate-50 hover:bg-rose-50 px-2 py-0.5 sm:py-1 rounded-md border border-slate-200 transition-colors text-left cursor-pointer max-w-full"
                title={`Lihat toko: ${merchantName} (${merchantCity})`}
              >
                <Storefront size={12} weight="bold" className="text-secondary shrink-0" />
                <span className="truncate">{merchantName}</span>
              </button>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-semibold text-neutral-dark bg-slate-50 px-2 py-0.5 sm:py-1 rounded-md border border-slate-200 max-w-full">
                <Storefront size={12} weight="bold" className="text-secondary shrink-0" />
                <span className="truncate">{merchantName}</span>
              </span>
            )}

            {distanceStr && (
              <span
                className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 whitespace-nowrap shrink-0"
                title={`Jarak toko: ${distanceStr}`}
              >
                <MapPin size={11} weight="fill" className="text-emerald-700 shrink-0" />
                <span>{distanceStr}</span>
              </span>
            )}
          </div>

          {legacy && product.compatibilityTags.length > 0 && (
            <div className="hidden sm:flex flex-wrap gap-1">
              {product.compatibilityTags.slice(0, 2).map((tag) => (
                <span
                  key={tag}
                  className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-sky-light text-primary border border-sky-200"
                >
                  Cocok: {tag}
                </span>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between flex-wrap gap-1 pt-0.5 text-[11px] sm:text-xs">
            <span className="hidden sm:inline text-neutral-slate font-medium">
              {legacy
                ? (totalStock > 0 ? `Stok: ${totalStock}` : "Stok habis")
                : `${product.variantCount || product.variants?.length || 1} Varian \u2022 ${product.brandName || "Universal / OEM"}`}
            </span>

            {resolvedRatingAvg !== null && resolvedRatingAvg > 0 ? (
              <span
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 bg-amber-50 px-1.5 sm:px-2 py-0.5 rounded-md border border-amber-200 whitespace-nowrap"
                title={resolvedRatingTitle}
              >
                <Star size={11} weight="fill" className="text-amber-500 shrink-0" />
                <span>{resolvedRatingAvg.toFixed(1)}</span>
                <span className="text-neutral-slate font-normal hidden sm:inline">({resolvedReviewCount} ulasan)</span>
                <span className="text-neutral-slate font-normal sm:hidden">({resolvedReviewCount})</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] text-neutral-muted whitespace-nowrap">
                <Star size={11} className="text-neutral-disabled shrink-0" />
                <span>Baru</span>
              </span>
            )}

            {warrantyAvailable && (
              <span className="sm:hidden inline-flex items-center gap-0.5 text-[11px] font-semibold text-emerald-700">
                <ShieldCheck size={12} weight="fill" className="shrink-0" />
                <span>Garansi</span>
              </span>
            )}
          </div>
        </div>

        {/* Footer Price & CTA */}
        <div className="pt-2 sm:pt-3 border-t border-slate-100 flex items-center sm:items-end justify-between gap-1.5 sm:gap-2.5">
          <div className="min-w-0 flex-1">
            <p className="hidden sm:block text-[11px] text-neutral-muted font-semibold uppercase tracking-wider">
              {priceLabel}
            </p>
            <p className="text-[13px] sm:text-sm font-bold font-display text-secondary tabular-nums leading-snug truncate">
              {priceDisplay}
            </p>
          </div>

          {onAddToCart ? (
            <button
              type="button"
              disabled={isOutOfStock}
              onClick={() => onAddToCart(productId)}
              className={`p-2 sm:p-2.5 rounded-lg transition-colors flex items-center justify-center min-w-[36px] min-h-[36px] sm:min-w-[44px] sm:min-h-[44px] shrink-0 ${
                isOutOfStock
                  ? "bg-slate-100 text-neutral-disabled cursor-not-allowed"
                  : "bg-secondary text-white hover:bg-secondary-dark cursor-pointer"
              }`}
              title="Tambah ke Keranjang"
              aria-label="Tambah ke Keranjang"
            >
              <ShoppingCart size={16} weight="bold" />
            </button>
          ) : (
            <Link
              href={`/products/${productId}`}
              prefetch={false}
              className="min-h-[32px] sm:min-h-[40px] px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg bg-rose-50 text-secondary border border-rose-200 group-hover:bg-secondary group-hover:text-white text-[11px] sm:text-xs font-semibold transition-colors inline-flex items-center gap-1 shrink-0 whitespace-nowrap"
              title="Lihat Detail Produk"
            >
              <span>Beli</span>
              <ArrowRight size={12} weight="bold" className="hidden sm:inline" />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
