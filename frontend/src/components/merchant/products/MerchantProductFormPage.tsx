"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Plus,
  Trash,
  UploadSimple,
  Package,
  WarningCircle,
  CheckCircle,
} from "@phosphor-icons/react";
import {
  productsApi,
  productVariantsApi,
  productMediaApi,
  taxonomyApi,
} from "@/lib/servioApi";
import type { ApiProduct, ApiBrand, ApiProductVariant } from "@/types/domain";
import { useAfterSales } from "@/features/afterSales/useAfterSales";
import { useActiveRole } from "@/context/RoleContext";
import { Button } from "@/components/ui/Button";
import { Toast } from "@/components/feedback/Toast";
import { SectionCard } from "@/components/business/BusinessUi";
import { formatIdr } from "@/components/business/BusinessDomainLabels";

interface CategoryOption {
  id: string;
  name: string;
}

interface SubcategoryOption {
  id: string;
  category_id: string;
  name: string;
}

interface VariantDraft {
  name: string;
  price: string;
  stock: string;
}

export function MerchantProductFormPage({
  mode,
  productId,
}: {
  mode: "create" | "edit";
  productId?: string;
}) {
  const router = useRouter();
  const { user } = useActiveRole();
  const { warrantyPresets } = useAfterSales();

  const currentOrgId = user?.activeOrganization?.id || user?.organizationId || "";
  const activeMerchantPresets = useMemo(
    () =>
      (warrantyPresets || []).filter(
        (p) =>
          p.isActive &&
          (p.organizationType === "MERCHANT" ||
            (currentOrgId && p.organizationId === currentOrgId))
      ),
    [warrantyPresets, currentOrgId]
  );

  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [subcategories, setSubcategories] = useState<SubcategoryOption[]>([]);
  const [brands, setBrands] = useState<ApiBrand[]>([]);

  const [isLoadingInitial, setIsLoadingInitial] = useState(mode === "edit");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [existingProduct, setExistingProduct] = useState<ApiProduct | null>(null);
  const [existingVariants, setExistingVariants] = useState<ApiProductVariant[]>([]);
  const [existingMedia, setExistingMedia] = useState<Array<{ id: string; url: string }>>([]);

  // Explicit safe defaults — NO silent auto-selected category/price/stock/warranty!
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [subcategoryId, setSubcategoryId] = useState("");
  const [brandName, setBrandName] = useState("");
  const [isCustomBrand, setIsCustomBrand] = useState(false);
  const [description, setDescription] = useState("");

  // Media uploads
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [filePreviews, setFilePreviews] = useState<string[]>([]);

  // Variants (create mode)
  const [useMultipleVariants, setUseMultipleVariants] = useState(false);
  const [singlePrice, setSinglePrice] = useState("");
  const [singleStock, setSingleStock] = useState("");
  const [variantDrafts, setVariantDrafts] = useState<VariantDraft[]>([
    { name: "", price: "", stock: "" },
  ]);

  // Warranty (explicit choice)
  const [warrantyChoice, setWarrantyChoice] = useState<"UNSELECTED" | "NONE" | "PRESET">("UNSELECTED");
  const [selectedPresetId, setSelectedPresetId] = useState("");

  const [isDirty, setIsDirty] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  // Warn before accidentally leaving with unsaved changes
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (isDirty && !isSubmitting) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty, isSubmitting]);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      taxonomyApi.getCategories({ master: "PRODUK", status: "ACTIVE" }),
      taxonomyApi.getSubcategories({ master: "PRODUK", status: "ACTIVE" }),
      taxonomyApi.getBrands({ status: "ACTIVE" }),
    ]).then(([catRes, subRes, brRes]) => {
      if (!active) return;
      if (catRes.status === "fulfilled" && Array.isArray(catRes.value?.data)) {
        setCategories(catRes.value.data.map((c: { id: string; name: string }) => ({ id: c.id, name: c.name })));
      }
      if (subRes.status === "fulfilled" && Array.isArray(subRes.value?.data)) {
        setSubcategories(
          subRes.value.data.map((s: { id: string; category_id: string; name: string }) => ({
            id: s.id,
            category_id: s.category_id,
            name: s.name,
          }))
        );
      }
      if (brRes.status === "fulfilled" && Array.isArray(brRes.value?.data)) {
        setBrands(brRes.value.data);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (mode !== "edit" || !productId) return;
    let active = true;
    setIsLoadingInitial(true);
    setLoadError(null);
    Promise.all([
      productsApi.get(productId, { scope: "merchant" }),
      productVariantsApi.list(productId),
    ])
      .then(([prodRes, varRes]) => {
        if (!active) return;
        const p = prodRes?.data;
        if (!p) {
          setLoadError("Produk tidak ditemukan.");
          return;
        }
        setExistingProduct(p);
        setName(p.name || "");
        setCategoryId(p.categoryId || "");
        setSubcategoryId(p.subcategoryId || "");
        setBrandName(p.brandName || "");
        setDescription(p.description || "");
        const wp = (p as { warrantyPolicy?: { has_warranty?: boolean; preset_id?: string } | null }).warrantyPolicy;
        if (wp && wp.has_warranty) {
          setWarrantyChoice("PRESET");
          setSelectedPresetId(wp.preset_id || "");
        } else {
          setWarrantyChoice("NONE");
        }
        const mediaArr = Array.isArray(p.media) ? p.media : [];
        setExistingMedia(
          mediaArr
            .map((m) =>
              typeof m === "string"
                ? { id: "", url: m }
                : { id: m.id || "", url: m.url || "" }
            )
            .filter((m) => Boolean(m.url))
        );
        if (Array.isArray(varRes?.data)) {
          setExistingVariants(varRes.data);
        }
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : "Gagal memuat data produk.");
      })
      .finally(() => {
        if (active) setIsLoadingInitial(false);
      });
    return () => {
      active = false;
    };
  }, [mode, productId]);

  useEffect(() => {
    const urls = newFiles.map((f) => URL.createObjectURL(f));
    setFilePreviews(urls);
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, [newFiles]);

  const availableSubcategories = useMemo(
    () => (categoryId ? subcategories.filter((s) => s.category_id === categoryId) : []),
    [subcategories, categoryId]
  );

  const handleFilesAdded = (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = Array.from(e.target.files || []);
    if (list.length === 0) return;
    setNewFiles((prev) => [...prev, ...list].slice(0, 8));
    setIsDirty(true);
    e.target.value = "";
  };

  const buildWarrantyPayload = () => {
    if (warrantyChoice === "NONE") {
      return { has_warranty: false, duration_months: 0 };
    }
    const preset = activeMerchantPresets.find((p) => p.id === selectedPresetId);
    if (!preset) return null;
    const months = Math.max(1, Math.round((preset.durationDays || 30) / 30));
    return {
      has_warranty: true,
      preset_id: preset.id,
      preset_name: preset.name,
      duration_days: preset.durationDays,
      duration_months: months,
      type: "STORE_WARRANTY",
      coverage: preset.coverage || "",
      exclusions: preset.exclusions || "",
    };
  };

  const validate = (): string | null => {
    if (name.trim().length < 3) return "Nama produk wajib diisi minimal 3 karakter.";
    if (!categoryId) return "Pilih kategori produk terlebih dahulu.";
    if (availableSubcategories.length > 0 && !subcategoryId) {
      return "Pilih subkategori produk terlebih dahulu.";
    }
    if (warrantyChoice === "UNSELECTED") {
      return "Konfirmasi pilihan garansi produk (pilih Tanpa Garansi atau salah satu paket garansi).";
    }
    if (warrantyChoice === "PRESET" && !selectedPresetId) {
      return "Pilih paket garansi yang ingin diterapkan pada produk ini.";
    }

    if (mode === "create") {
      if (!useMultipleVariants) {
        const pNum = Number(singlePrice);
        const sNum = Number(singleStock);
        if (!singlePrice || !Number.isFinite(pNum) || pNum <= 0) {
          return "Harga produk wajib diisi lebih dari Rp 0.";
        }
        if (singleStock === "" || !Number.isInteger(sNum) || sNum < 0) {
          return "Stok awal wajib diisi bilangan bulat minimal 0.";
        }
      } else {
        if (variantDrafts.length === 0) return "Tambahkan minimal satu varian produk.";
        for (const v of variantDrafts) {
          if (!v.name.trim()) return "Setiap varian wajib memiliki nama.";
          if (!v.price || Number(v.price) <= 0) return `Harga varian "${v.name || "-"}" wajib lebih dari Rp 0.`;
          if (v.stock === "" || !Number.isInteger(Number(v.stock)) || Number(v.stock) < 0) {
            return `Stok awal varian "${v.name || "-"}" wajib minimal 0.`;
          }
        }
      }
    }

    return null;
  };

  const handleSubmit = async (publishAfterCreate: boolean) => {
    if (isSubmitting) return;
    setFormError(null);
    const errMsg = validate();
    if (errMsg) {
      setFormError(errMsg);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    setIsSubmitting(true);
    try {
      const warrantyPolicy = buildWarrantyPayload();

      if (mode === "create") {
        const variantsPayload = useMultipleVariants
          ? variantDrafts.map((v) => ({
              name: v.name.trim(),
              price: Number(v.price),
              stock: Number(v.stock),
              status: "ACTIVE",
            }))
          : [
              {
                name: "Varian Standar",
                price: Number(singlePrice),
                stock: Number(singleStock),
                status: "ACTIVE",
              },
            ];

        const createdRes = await productsApi.create({
          name: name.trim(),
          categoryId,
          subcategoryId: subcategoryId || undefined,
          brandName: brandName.trim() || undefined,
          description: description.trim() || undefined,
          variants: variantsPayload,
          warrantyPolicy,
        });

        const createdId = createdRes?.data?.productId || createdRes?.data?._id || "";
        if (createdId && newFiles.length > 0) {
          await productMediaApi.uploadMultiple(createdId, newFiles, "GENERAL");
        }
        if (createdId && publishAfterCreate) {
          const lv = Number((createdRes?.data as { lockVersion?: number })?.lockVersion || 1);
          await productsApi.changeStatus(createdId, "ACTIVE", lv).catch(() => {});
        }
        setIsDirty(false);
        setToast({
          message: publishAfterCreate
            ? "Produk berhasil disimpan dan dipublikasikan."
            : "Produk berhasil disimpan.",
          type: "success",
        });
        setTimeout(() => router.push("/merchant/products"), 500);
      } else if (productId && existingProduct) {
        const lockVersion = Number(existingProduct.lockVersion || 1);
        await productsApi.update(
          productId,
          {
            name: name.trim(),
            categoryId,
            subcategoryId: subcategoryId || undefined,
            brandName: brandName.trim() || undefined,
            description: description.trim() || undefined,
            warrantyPolicy,
          },
          lockVersion
        );
        if (newFiles.length > 0) {
          await productMediaApi.uploadMultiple(productId, newFiles, "GENERAL");
        }
        setIsDirty(false);
        setToast({ message: "Perubahan produk berhasil disimpan.", type: "success" });
        setTimeout(() => router.push("/merchant/products"), 500);
      }
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Gagal menyimpan produk. Periksa kembali isian Anda."
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoadingInitial) {
    return (
      <div className="max-w-4xl space-y-4">
        <div className="h-7 w-44 rounded bg-slate-100 animate-pulse" />
        <div className="h-72 rounded-xl border border-slate-200 bg-white animate-pulse" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="max-w-lg py-10 space-y-3">
        <p className="text-base font-semibold text-neutral-dark">Produk Tidak Dapat Dimuat</p>
        <p className="text-sm text-neutral-slate">{loadError}</p>
        <Link
          href="/merchant/products"
          className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-lg bg-primary text-white text-sm font-semibold"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Kembali ke Katalog</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl space-y-5 pb-16 font-body">
      <div className="space-y-2">
        <Link
          href="/merchant/products"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-slate hover:text-primary min-h-[36px]"
        >
          <ArrowLeft size={16} weight="bold" aria-hidden="true" />
          <span>Kembali ke Katalog Produk</span>
        </Link>
        <h1 className="type-h1 text-neutral-dark">
          {mode === "create" ? "Tambah Produk" : "Edit Produk"}
        </h1>
        <p className="type-body text-neutral-slate">
          {mode === "create"
            ? "Lengkapi informasi produk, harga, stok awal, dan ketentuan garansi secara eksplisit."
            : "Perbarui informasi produk. Untuk perubahan jumlah stok, gunakan menu Stok agar riwayat batch tetap akurat."}
        </p>
      </div>

      {formError && (
        <div
          role="alert"
          className="p-3.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-800 text-sm flex items-start gap-2.5"
        >
          <WarningCircle size={18} weight="fill" className="shrink-0 mt-0.5 text-rose-700" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      )}

      {/* 1. Informasi Produk */}
      <SectionCard title="Informasi Produk">
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="prod-name" className="text-xs font-semibold text-neutral-dark block">
              Nama Produk <span className="text-error">*</span>
            </label>
            <input
              id="prod-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setIsDirty(true);
              }}
              placeholder="Contoh: Kapasitor AC 35uF 450V"
              className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 bg-white text-base sm:text-sm text-neutral-dark focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="prod-cat" className="text-xs font-semibold text-neutral-dark block">
                Kategori <span className="text-error">*</span>
              </label>
              <select
                id="prod-cat"
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setSubcategoryId("");
                  setIsDirty(true);
                }}
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white text-base sm:text-sm text-neutral-dark cursor-pointer focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
              >
                <option value="">Pilih kategori produk</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="prod-subcat" className="text-xs font-semibold text-neutral-dark block">
                Subkategori {availableSubcategories.length > 0 && <span className="text-error">*</span>}
              </label>
              <select
                id="prod-subcat"
                value={subcategoryId}
                disabled={!categoryId || availableSubcategories.length === 0}
                onChange={(e) => {
                  setSubcategoryId(e.target.value);
                  setIsDirty(true);
                }}
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white text-base sm:text-sm text-neutral-dark disabled:bg-slate-100 disabled:text-neutral-muted cursor-pointer"
              >
                <option value="">
                  {!categoryId
                    ? "Pilih kategori dahulu"
                    : availableSubcategories.length === 0
                    ? "Tidak ada subkategori"
                    : "Pilih subkategori"}
                </option>
                {availableSubcategories.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <p className="text-xs text-neutral-slate">
            Kategori belum tersedia?{" "}
            <Link href="/merchant/taxonomy-request" className="font-semibold text-primary hover:underline">
              Ajukan kategori baru
            </Link>
          </p>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="prod-brand" className="text-xs font-semibold text-neutral-dark">
                Merek / OEM
              </label>
              <button
                type="button"
                onClick={() => {
                  setIsCustomBrand((prev) => !prev);
                  setBrandName("");
                }}
                className="text-xs font-semibold text-primary hover:underline cursor-pointer"
              >
                {isCustomBrand ? "Pilih dari daftar merek" : "Tulis merek manual"}
              </button>
            </div>
            {isCustomBrand || brands.length === 0 ? (
              <input
                id="prod-brand"
                type="text"
                value={brandName}
                onChange={(e) => {
                  setBrandName(e.target.value);
                  setIsDirty(true);
                }}
                placeholder="Nama merek (opsional)"
                className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 bg-white text-base sm:text-sm text-neutral-dark"
              />
            ) : (
              <select
                id="prod-brand"
                value={brandName}
                onChange={(e) => {
                  setBrandName(e.target.value);
                  setIsDirty(true);
                }}
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white text-base sm:text-sm text-neutral-dark cursor-pointer"
              >
                <option value="">Tanpa merek / pilih merek</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.name}>
                    {b.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="prod-desc" className="text-xs font-semibold text-neutral-dark block">
              Deskripsi Produk
            </label>
            <textarea
              id="prod-desc"
              rows={4}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                setIsDirty(true);
              }}
              placeholder="Jelaskan spesifikasi, kompatibilitas unit, dan kondisi produk."
              className="w-full p-3.5 rounded-lg border border-slate-300 bg-white text-base sm:text-sm text-neutral-dark focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>
        </div>
      </SectionCard>

      {/* 2. Foto & Media */}
      <SectionCard title="Foto Produk" description="Unggah foto produk yang jelas (maksimal 8 foto baru).">
        <div className="space-y-3">
          <div className="flex flex-wrap gap-3">
            {existingMedia.map((m) => (
              <div
                key={m.id || m.url}
                className="w-24 h-24 rounded-lg border border-slate-200 overflow-hidden bg-slate-50"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={m.url}
                  alt="Foto produk tersimpan"
                  className="w-full h-full object-cover"
                />
              </div>
            ))}
            {filePreviews.map((url, idx) => (
              <div
                key={url}
                className="relative w-24 h-24 rounded-lg border border-slate-200 overflow-hidden bg-slate-50"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt={`Pratinjau foto ${idx + 1}`} className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => setNewFiles((prev) => prev.filter((_, i) => i !== idx))}
                  aria-label="Hapus foto baru"
                  className="absolute top-1 right-1 w-6 h-6 rounded-full bg-neutral-dark/80 text-white flex items-center justify-center cursor-pointer"
                >
                  <Trash size={12} aria-hidden="true" />
                </button>
              </div>
            ))}
            <label className="w-24 h-24 rounded-lg border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 flex flex-col items-center justify-center gap-1 text-xs font-medium text-neutral-slate cursor-pointer">
              <UploadSimple size={18} aria-hidden="true" />
              <span>Tambah</span>
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={handleFilesAdded}
                className="sr-only"
              />
            </label>
          </div>
        </div>
      </SectionCard>

      {/* 3. Harga, Varian & Stok Awal */}
      <SectionCard
        title={mode === "create" ? "Harga, Varian & Stok Awal" : "Varian & Persediaan"}
        description={
          mode === "create"
            ? "Masukkan harga dan stok awal secara eksplisit. Tidak ada nilai bawaan otomatis."
            : "Perubahan jumlah stok dilakukan di menu Stok untuk menjaga pencatatan batch."
        }
      >
        {mode === "create" ? (
          <div className="space-y-4">
            <label className="inline-flex items-center gap-2 text-sm text-neutral-dark cursor-pointer">
              <input
                type="checkbox"
                checked={useMultipleVariants}
                onChange={(e) => {
                  setUseMultipleVariants(e.target.checked);
                  setIsDirty(true);
                }}
                className="w-4 h-4 accent-primary"
              />
              <span>Produk ini memiliki beberapa varian (ukuran, kapasitas, atau tipe)</span>
            </label>

            {!useMultipleVariants ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="single-price" className="text-xs font-semibold text-neutral-dark block">
                    Harga Jual (Rp) <span className="text-error">*</span>
                  </label>
                  <input
                    id="single-price"
                    type="number"
                    min={1}
                    inputMode="numeric"
                    value={singlePrice}
                    onChange={(e) => {
                      setSinglePrice(e.target.value);
                      setIsDirty(true);
                    }}
                    placeholder="Contoh: 85000"
                    className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 bg-white text-base sm:text-sm tabular-nums text-neutral-dark"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="single-stock" className="text-xs font-semibold text-neutral-dark block">
                    Stok Awal (unit) <span className="text-error">*</span>
                  </label>
                  <input
                    id="single-stock"
                    type="number"
                    min={0}
                    step={1}
                    inputMode="numeric"
                    value={singleStock}
                    onChange={(e) => {
                      setSingleStock(e.target.value);
                      setIsDirty(true);
                    }}
                    placeholder="Contoh: 20"
                    className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 bg-white text-base sm:text-sm tabular-nums text-neutral-dark"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {variantDrafts.map((v, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-3 pb-3 border-b border-slate-100 last:border-b-0 items-end"
                  >
                    <div className="sm:col-span-5 space-y-1">
                      <label className="text-xs font-semibold text-neutral-dark block">
                        Nama Varian {idx + 1} <span className="text-error">*</span>
                      </label>
                      <input
                        type="text"
                        value={v.name}
                        onChange={(e) =>
                          setVariantDrafts((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, name: e.target.value } : row))
                          )
                        }
                        placeholder="Contoh: 25 uF"
                        className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white text-base sm:text-sm text-neutral-dark"
                      />
                    </div>
                    <div className="sm:col-span-3 space-y-1">
                      <label className="text-xs font-semibold text-neutral-dark block">
                        Harga (Rp) <span className="text-error">*</span>
                      </label>
                      <input
                        type="number"
                        min={1}
                        inputMode="numeric"
                        value={v.price}
                        onChange={(e) =>
                          setVariantDrafts((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, price: e.target.value } : row))
                          )
                        }
                        placeholder="0"
                        className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white text-base sm:text-sm tabular-nums text-neutral-dark"
                      />
                    </div>
                    <div className="sm:col-span-3 space-y-1">
                      <label className="text-xs font-semibold text-neutral-dark block">
                        Stok Awal <span className="text-error">*</span>
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={1}
                        inputMode="numeric"
                        value={v.stock}
                        onChange={(e) =>
                          setVariantDrafts((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, stock: e.target.value } : row))
                          )
                        }
                        placeholder="0"
                        className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white text-base sm:text-sm tabular-nums text-neutral-dark"
                      />
                    </div>
                    <div className="sm:col-span-1 flex justify-end">
                      {variantDrafts.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setVariantDrafts((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label={`Hapus varian ${idx + 1}`}
                          className="min-w-[44px] min-h-[44px] rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 flex items-center justify-center cursor-pointer"
                        >
                          <Trash size={16} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setVariantDrafts((prev) => [...prev, { name: "", price: "", stock: "" }])
                  }
                  leftIcon={<Plus size={14} weight="bold" />}
                >
                  Tambah Varian
                </Button>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {existingVariants.length === 0 ? (
              <p className="text-sm text-neutral-slate">Belum ada varian terdaftar.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {existingVariants.map((v) => (
                  <li key={v.variantId} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-sm">
                    <div className="flex items-center gap-2 min-w-0">
                      <Package size={16} className="text-neutral-muted shrink-0" aria-hidden="true" />
                      <span className="font-semibold text-neutral-dark truncate">{v.name}</span>
                    </div>
                    <div className="flex items-center gap-4 tabular-nums">
                      <span className="font-semibold text-neutral-dark">{formatIdr(v.price)}</span>
                      <span className="text-xs text-neutral-slate">Stok: {v.stock} unit</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <div className="pt-2 flex flex-wrap items-center gap-3 text-xs">
              <Link
                href={`/merchant/stocks?search=${encodeURIComponent(name)}`}
                className="font-semibold text-primary hover:underline"
              >
                Ubah stok melalui menu Stok
              </Link>
              <Link
                href="/merchant/products"
                className="font-medium text-neutral-slate hover:text-neutral-dark"
              >
                Kelola varian lanjutan di Katalog
              </Link>
            </div>
          </div>
        )}
      </SectionCard>

      {/* 4. Garansi */}
      <SectionCard
        title="Ketentuan Garansi"
        description="Pilih secara eksplisit apakah produk memiliki perlindungan garansi."
      >
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-3">
            <label className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg border border-slate-300 cursor-pointer text-sm">
              <input
                type="radio"
                name="warranty-choice"
                checked={warrantyChoice === "NONE"}
                onChange={() => {
                  setWarrantyChoice("NONE");
                  setSelectedPresetId("");
                  setIsDirty(true);
                }}
                className="accent-primary"
              />
              <span className="font-medium text-neutral-dark">Tanpa garansi tambahan</span>
            </label>
            <label className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg border border-slate-300 cursor-pointer text-sm">
              <input
                type="radio"
                name="warranty-choice"
                checked={warrantyChoice === "PRESET"}
                onChange={() => {
                  setWarrantyChoice("PRESET");
                  setIsDirty(true);
                }}
                className="accent-primary"
              />
              <span className="font-medium text-neutral-dark">Gunakan paket garansi toko</span>
            </label>
          </div>

          {warrantyChoice === "PRESET" && (
            <div className="space-y-1.5">
              <label htmlFor="prod-warranty-preset" className="text-xs font-semibold text-neutral-dark block">
                Paket Garansi <span className="text-error">*</span>
              </label>
              <select
                id="prod-warranty-preset"
                value={selectedPresetId}
                onChange={(e) => {
                  setSelectedPresetId(e.target.value);
                  setIsDirty(true);
                }}
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white text-base sm:text-sm text-neutral-dark cursor-pointer"
              >
                <option value="">Pilih paket garansi</option>
                {activeMerchantPresets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.durationDays} hari)
                  </option>
                ))}
              </select>
              {activeMerchantPresets.length === 0 && (
                <p className="text-xs text-neutral-slate">
                  Belum ada paket garansi aktif.{" "}
                  <Link href="/merchant/warranty?tab=settings" className="font-semibold text-primary hover:underline">
                    Buat paket garansi
                  </Link>
                </p>
              )}
            </div>
          )}
        </div>
      </SectionCard>

      {/* Footer Actions */}
      <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-end gap-2.5">
        <Link
          href="/merchant/products"
          className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold text-neutral-dark"
        >
          Batal
        </Link>
        {mode === "create" ? (
          <>
            <Button
              type="button"
              variant="outline"
              size="md"
              disabled={isSubmitting}
              onClick={() => void handleSubmit(false)}
            >
              Simpan Produk
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              isLoading={isSubmitting}
              leftIcon={<CheckCircle size={16} weight="bold" />}
              onClick={() => void handleSubmit(true)}
            >
              Simpan &amp; Publikasikan
            </Button>
          </>
        ) : (
          <Button
            type="button"
            variant="primary"
            size="md"
            isLoading={isSubmitting}
            onClick={() => void handleSubmit(false)}
          >
            Simpan Perubahan
          </Button>
        )}
      </div>

      {toast && (
        <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />
      )}
    </div>
  );
}
