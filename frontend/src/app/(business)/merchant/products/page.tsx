"use client";

import React, { useState, useEffect, useCallback, useMemo, Suspense } from "react";
import { useAutoRefresh } from "@/hooks/useAutoRefresh";
import {
  Package,
  Plus,
  MagnifyingGlass,
  Funnel,
  PencilSimple,
  Power,
  ShieldCheck,
  CheckCircle,
  WarningCircle,
  Tag,
  Coins,
  Stack,
  Trash,
  Image as ImageIcon,
  UploadSimple,
  X,
  ArrowSquareOut,
} from "@phosphor-icons/react";
import { useUrlQueryState } from "@/hooks/useUrlQueryState";
import { productsApi, taxonomyApi, productVariantsApi, productMediaApi } from "@/lib/servioApi";
import type { ApiProduct, ApiProductVariant, ApiBrand } from "@/types/domain";
import { getProductMediaUrl } from "@/types/domain";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { DataTable, DataTableColumn } from "@/components/ui/DataTable";
import { Modal } from "@/components/ui/Modal";
import { MerchantProductFormModals } from "@/components/merchant/products/MerchantProductFormModals";
import { MerchantProductManagerModals } from "@/components/merchant/products/MerchantProductManagerModals";
import { Toast } from "@/components/feedback/Toast";
import Link from "next/link";
import { useAfterSales } from "@/features/afterSales/useAfterSales";

interface CategoryOption {
  id: string;
  name: string;
  code?: string;
}

interface SubcategoryOption {
  id: string;
  category_id: string;
  name: string;
  code?: string;
}

function MerchantProductsContent() {
  const [products, setProducts] = useState<ApiProduct[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [subcategories, setSubcategories] = useState<SubcategoryOption[]>([]);
  const [brands, setBrands] = useState<ApiBrand[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useUrlQueryState<string>("q", "");
  const [categoryFilter, setCategoryFilter] = useUrlQueryState<string>("cat", "ALL");
  const [statusFilter, setStatusFilterState] = useState<string>(() => {
    if (typeof window !== "undefined") {
      const p = new URLSearchParams(window.location.search).get("status");
      if (p && ["ALL", "ACTIVE", "DRAFT", "INACTIVE"].includes(p)) return p;
    }
    return "ALL";
  });

  const setStatusFilter = useCallback((val: string) => {
    setStatusFilterState(val);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (!val || val === "ALL") {
        url.searchParams.delete("status");
      } else {
        url.searchParams.set("status", val);
      }
      window.history.replaceState({}, "", url.toString());
    }
  }, []);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedProductForVariants, setSelectedProductForVariants] = useState<ApiProduct | null>(null);
  const [variantList, setVariantList] = useState<ApiProductVariant[]>([]);
  const [loadingVariants, setLoadingVariants] = useState(false);

  // Media Management State
  const [selectedProductForMedia, setSelectedProductForMedia] = useState<ApiProduct | null>(null);
  const [mediaList, setMediaList] = useState<any[]>([]);
  const [loadingMedia, setLoadingMedia] = useState(false);
  const [mediaActiveTab, setMediaActiveTab] = useState<"GENERAL" | "VARIANT">("GENERAL");
  const [selectedVariantIdForMedia, setSelectedVariantIdForMedia] = useState<string>("");
  const [generalMediaFiles, setGeneralMediaFiles] = useState<File[]>([]);
  const [variantMediaFiles, setVariantMediaFiles] = useState<File[]>([]);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [brokenThumbIds, setBrokenThumbIds] = useState<Record<string, boolean>>({});

  // Form State for Adding Product
  const [formCategoryId, setFormCategoryId] = useState("");
  const [formSubcategoryId, setFormSubcategoryId] = useState("");
  const [formName, setFormName] = useState("");
  const [formBrandName, setFormBrandName] = useState("");
  const [isCustomBrand, setIsCustomBrand] = useState(false);
  const [formDescription, setFormDescription] = useState("");
  const [formGeneralFiles, setFormGeneralFiles] = useState<File[]>([]);
  const [formVariants, setFormVariants] = useState<Array<{ name: string; price: number; stock: number; variantFiles?: File[] }>>([
    { name: "Varian Standard", price: 100000, stock: 10, variantFiles: [] },
  ]);
  const [isCreatingProduct, setIsCreatingProduct] = useState(false);

  // Warranty Policy Configuration State (Phase 07 Preset Integration)
  const { warrantyPresets } = useAfterSales();
  const activeMerchantPresets = useMemo(() => {
    return (warrantyPresets || []).filter(
      (p: any) =>
        (p.organizationType === "MERCHANT" ||
          p.organizationId === "merch-jaya-motor" ||
          p.organizationId === "0c1467e7-af68-4b26-ae84-daa41d51aed0" ||
          (p.organizationId && p.organizationId.toLowerCase().includes("merch"))) &&
        p.isActive
    );
  }, [warrantyPresets]);

  const [hasWarranty, setHasWarranty] = useState<boolean>(true);
  const [selectedPresetId, setSelectedPresetId] = useState<string>("preset-merch-01");
  const [editHasWarranty, setEditHasWarranty] = useState<boolean>(true);
  const [editSelectedPresetId, setEditSelectedPresetId] = useState<string>("preset-merch-01");

  const [warrantyDuration, setWarrantyDuration] = useState(12);
  const [warrantyType, setWarrantyType] = useState("MANUFACTURER_AND_STORE");
  const [warrantyCoverage, setWarrantyCoverage] = useState("Cacat manufaktur, kegagalan fungsi kelistrikan suku cadang");
  const [warrantyExclusions, setWarrantyExclusions] = useState("Kerusakan fisik akibat benturan, kesalahan instalasi non-resmi, atau korsleting");

  // Edit Product Modal State (Step 8)
  const [editingProduct, setEditingProduct] = useState<ApiProduct | null>(null);
  const [editCategoryId, setEditCategoryId] = useState("");
  const [editSubcategoryId, setEditSubcategoryId] = useState("");
  const [editName, setEditName] = useState("");
  const [editBrandName, setEditBrandName] = useState("");
  const [isEditCustomBrand, setIsEditCustomBrand] = useState(false);
  const [editDescription, setEditDescription] = useState("");
  const [editWarrantyDuration, setEditWarrantyDuration] = useState(12);
  const [editWarrantyType, setEditWarrantyType] = useState("MANUFACTURER_AND_STORE");
  const [editWarrantyCoverage, setEditWarrantyCoverage] = useState("");
  const [editWarrantyExclusions, setEditWarrantyExclusions] = useState("");
  const [editFormError, setEditFormError] = useState<string | null>(null);

  // Form State for Adding Variant to existing product
  const [newVarName, setNewVarName] = useState("");
  const [newVarPrice, setNewVarPrice] = useState(100000);
  const [newVarStock, setNewVarStock] = useState(10);
  const [newVarPhotos, setNewVarPhotos] = useState<File[]>([]);
  const [creatingVariantWithPhotos, setCreatingVariantWithPhotos] = useState(false);

  // Existing Variant Editing & Direct Photo Upload State
  const [editingVariantId, setEditingVariantId] = useState<string | null>(null);
  const [editVarName, setEditVarName] = useState("");
  const [editVarPrice, setEditVarPrice] = useState(0);
  const [editVarStock, setEditVarStock] = useState(0);
  const [updatingVariant, setUpdatingVariant] = useState(false);
  const [uploadingVariantId, setUploadingVariantId] = useState<string | null>(null);

  // Delete / Archive Modal State
  const [productToDelete, setProductToDelete] = useState<ApiProduct | null>(null);
  const [deleteReasonOption, setDeleteReasonOption] = useState<string>("Diskontinu / Stok Habis Permanen");
  const [customDeleteReason, setCustomDeleteReason] = useState<string>("");
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Subkategori yang tersedia sesuai kategori terpilih
  const availableFormSubcategories = useMemo(() => {
    if (!formCategoryId) return [];
    return subcategories.filter((s) => s.category_id === formCategoryId);
  }, [subcategories, formCategoryId]);

  const availableEditSubcategories = useMemo(() => {
    if (!editCategoryId) return [];
    return subcategories.filter((s) => s.category_id === editCategoryId);
  }, [subcategories, editCategoryId]);

  const handleCategoryChange = (catId: string) => {
    setFormCategoryId(catId);
    const subs = subcategories.filter((s) => s.category_id === catId);
    if (subs.length > 0) {
      setFormSubcategoryId(subs[0].id);
    } else {
      setFormSubcategoryId("");
    }
  };

  const handleEditCategoryChange = (catId: string) => {
    setEditCategoryId(catId);
    const subs = subcategories.filter((s) => s.category_id === catId);
    if (subs.length > 0) {
      setEditSubcategoryId(subs[0].id);
    } else {
      setEditSubcategoryId("");
    }
  };

  // 1. Load taxonomy once on mount
  useEffect(() => {
    let mounted = true;
    async function loadTaxonomy() {
      try {
        const [catRes, subcatRes, brandRes] = await Promise.all([
          taxonomyApi.getCategories({ master: "PRODUK", status: "ACTIVE" }),
          taxonomyApi.getSubcategories({ master: "PRODUK", status: "ACTIVE" }),
          taxonomyApi.getBrands({ status: "ACTIVE" }),
        ]);
        if (!mounted) return;
        setBrands(brandRes?.data || []);

        const cats: CategoryOption[] = (catRes?.data || []).map((c: any) => ({
          id: c.id,
          name: c.name,
          code: c.code,
        }));
        const subs: SubcategoryOption[] = (subcatRes?.data || []).map((s: any) => ({
          id: s.id,
          category_id: s.category_id,
          name: s.name,
          code: s.code,
        }));

        setCategories(cats);
        setSubcategories(subs);

        if (cats.length > 0) {
          setFormCategoryId((prev) => prev || cats[0].id);
          const matchingSubs = subs.filter((s) => s.category_id === cats[0].id);
          if (matchingSubs.length > 0) {
            setFormSubcategoryId((prev) => prev || matchingSubs[0].id);
          }
        }
      } catch (err: unknown) {
        console.error("Failed to load taxonomy:", err);
      }
    }
    loadTaxonomy();
    return () => {
      mounted = false;
    };
  }, []);

  // 2. Load merchant products
  const loadData = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const prodRes = await productsApi.list({
        scope: "merchant",
        search: searchQuery || undefined,
        categoryId: categoryFilter !== "ALL" ? categoryFilter : undefined,
      });
      setProducts(prodRes.data || []);
    } catch (err: unknown) {
      console.error("Failed to load merchant products:", err);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [searchQuery, categoryFilter]);

  useEffect(() => {
    loadData(false);
  }, [loadData]);

  const refreshProductsSilent = useCallback(() => loadData(true), [loadData]);
  useAutoRefresh(refreshProductsSilent, {
    enabled: true,
    intervalMs: 15000,
    minGapMs: 3000,
    paused: isAddModalOpen || Boolean(editingProduct) || Boolean(editingVariantId),
  });

  useEffect(() => {
    if (!isAddModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsAddModalOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isAddModalOpen]);

  const statusCounts = useMemo(() => {
    return {
      ALL: products.length,
      ACTIVE: products.filter((p) => p.status === "ACTIVE").length,
      DRAFT: products.filter((p) => p.status === "DRAFT").length,
      INACTIVE: products.filter((p) => p.status === "INACTIVE" || p.status === "ARCHIVED").length,
    };
  }, [products]);

  const filteredProducts = useMemo(() => {
    if (!statusFilter || statusFilter === "ALL") return products;
    if (statusFilter === "INACTIVE") {
      return products.filter((p) => p.status === "INACTIVE" || p.status === "ARCHIVED");
    }
    return products.filter((p) => p.status === statusFilter);
  }, [products, statusFilter]);

  const handleAddVariantRow = () => {
    setFormVariants([...formVariants, { name: "", price: 50000, stock: 5 }]);
  };

  const handleRemoveVariantRow = (index: number) => {
    if (formVariants.length <= 1) return;
    setFormVariants(formVariants.filter((_, i) => i !== index));
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formCategoryId) {
      setFormError("Nama produk dan kategori wajib diisi.");
      return;
    }

    const selectedCat = categories.find((c) => c.id === formCategoryId);
    const selectedSubcat = subcategories.find((s) => s.id === formSubcategoryId);

    try {
      setIsCreatingProduct(true);
      const res = await productsApi.create({
        categoryId: formCategoryId,
        categoryName: selectedCat?.name || "Sparepart AC & Pendingin",
        subcategoryId: formSubcategoryId || undefined,
        subcategoryName: selectedSubcat?.name || undefined,
        name: formName.trim(),
        brandName: formBrandName.trim() || undefined,
        description: formDescription.trim() || undefined,
        variants: formVariants.filter((v) => v.name.trim() !== "").map((v) => ({
          name: v.name,
          price: v.price,
          stock: v.stock,
        })),
        warrantyPolicy: (() => {
          const curPreset = activeMerchantPresets.find(
            (p: any) => p.id === (selectedPresetId || activeMerchantPresets[0]?.id)
          );
          if (hasWarranty && curPreset) {
            return {
              presetId: curPreset.id,
              preset_id: curPreset.id,
              name: curPreset.name,
              durationDays: curPreset.durationDays,
              duration_days: curPreset.durationDays,
              durationMonths: Math.round(curPreset.durationDays / 30) || 1,
              coverage: curPreset.coverage || "Perbaikan atau penanganan purna jual jika suku cadang mengalami cacat manufaktur atau malafungsi operasional.",
              exclusions: curPreset.exclusions || "Tidak ada pengecualian khusus.",
              terms: curPreset.terms || "Klaim dapat diajukan pelanggan melalui pusat purnajual selama masa garansi aktif dengan melampirkan bukti kendala produk.",
            };
          }
          if (hasWarranty && Number(warrantyDuration) > 0) {
            return {
              durationMonths: Number(warrantyDuration),
              durationDays: Number(warrantyDuration) * 30,
              duration_days: Number(warrantyDuration) * 30,
              type: warrantyType,
              coverage: warrantyCoverage.trim() || "Perbaikan atau penanganan purna jual jika suku cadang mengalami cacat manufaktur atau malafungsi operasional.",
              exclusions: warrantyExclusions.trim() || "Tidak ada pengecualian khusus.",
              terms: "Klaim dapat diajukan pelanggan melalui pusat purnajual selama masa garansi aktif dengan melampirkan bukti kendala produk.",
            };
          }
          return null;
        })(),
      });

      const newProductId = res.data?.productId;
      if (newProductId) {
        // 1. Upload general photos if chosen
        if (formGeneralFiles.length > 0) {
          try {
            await productMediaApi.uploadMultiple(newProductId, formGeneralFiles, "GENERAL");
          } catch (mErr) {
            console.warn("Could not upload general photos immediately:", mErr);
          }
        }

        // 2. Upload variant-specific photos if chosen
        const hasVariantPhotos = formVariants.some((v) => v.variantFiles && v.variantFiles.length > 0);
        if (hasVariantPhotos) {
          try {
            const detailRes = await productsApi.get(newProductId, { scope: "merchant" });
            const createdVariants = detailRes.data?.variants || [];
            for (let i = 0; i < formVariants.length; i++) {
              const vFiles = formVariants[i].variantFiles;
              const matchedCreated = createdVariants[i];
              if (vFiles && vFiles.length > 0 && matchedCreated?.variantId) {
                await productMediaApi.uploadMultiple(newProductId, vFiles, "VARIANT", matchedCreated.variantId);
              }
            }
          } catch (vErr) {
            console.warn("Could not upload variant photos immediately:", vErr);
          }
        }

        // Activate product
        try {
          await productsApi.activate(newProductId);
        } catch {
          // If activation fails due to missing requirements, it stays DRAFT
        }
      }

      setIsAddModalOpen(false);
      setFormName("");
      setFormBrandName("");
      setIsCustomBrand(false);
      setFormDescription("");
      setFormGeneralFiles([]);
      setFormVariants([{ name: "Varian Standard", price: 100000, stock: 10, variantFiles: [] }]);
      setFormError(null);
      setToastMessage(`Produk "${formName}" berhasil ditambahkan ke katalog toko Anda!`);
      loadData();
    } catch (err: unknown) {
      const e = err as Error;
      setFormError(e.message || "Gagal membuat produk.");
    } finally {
      setIsCreatingProduct(false);
    }
  };

  const handleOpenEditModal = async (p: ApiProduct) => {
    try {
      const res = await productsApi.get(p.productId, { scope: "merchant" });
      const full = res.data || p;
      setEditingProduct(full);
      setEditCategoryId(full.categoryId || "");
      setEditSubcategoryId(full.subcategoryId || "");
      setEditName(full.name || "");
      const currentBrand = (full.brandName || "").trim();
      setEditBrandName(currentBrand);
      const isRegistered = brands.some((b) => b.name.toLowerCase() === currentBrand.toLowerCase());
      setIsEditCustomBrand(!isRegistered && Boolean(currentBrand));
      setEditDescription(full.description || "");
      let pol = full.warrantyPolicy || (full as any).warranty_policy;
      if (typeof pol === "string" && pol.trim().startsWith("{")) {
        try { pol = JSON.parse(pol); } catch {}
      }
      const hasExistingWar = Boolean(
        pol && (
          (pol.durationMonths && pol.durationMonths > 0) ||
          (pol.durationDays && pol.durationDays > 0) ||
          (pol.duration_days && pol.duration_days > 0) ||
          pol.presetId || pol.preset_id
        )
      );
      setEditHasWarranty(hasExistingWar);
      if (pol?.presetId || pol?.preset_id) {
        setEditSelectedPresetId(pol.presetId || pol.preset_id);
      } else if (activeMerchantPresets[0]?.id) {
        setEditSelectedPresetId(activeMerchantPresets[0].id);
      }
      setEditWarrantyDuration(pol?.durationMonths ?? (pol?.durationDays ? Math.round(pol.durationDays / 30) : 0));
      setEditWarrantyType(pol?.type || "MANUFACTURER_AND_STORE");
      setEditWarrantyCoverage(pol?.coverage || "Cacat manufaktur, kegagalan fungsi kelistrikan suku cadang");
      setEditWarrantyExclusions(pol?.exclusions || "Kerusakan fisik akibat benturan, kesalahan instalasi non-resmi, atau korsleting");
      setEditFormError(null);
    } catch {
      setEditingProduct(p);
      setEditCategoryId(p.categoryId || "");
      setEditSubcategoryId(p.subcategoryId || "");
      setEditName(p.name || "");
      setEditFormError(null);
    }
  };

  const handleUpdateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct || !editName.trim() || !editCategoryId) {
      setEditFormError("Nama produk dan kategori wajib diisi.");
      return;
    }

    try {
      const curEditPreset = activeMerchantPresets.find(
        (p: any) => p.id === (editSelectedPresetId || activeMerchantPresets[0]?.id)
      );
      const computedEditWarrantyPolicy = editHasWarranty ? (
        curEditPreset ? {
          presetId: curEditPreset.id,
          preset_id: curEditPreset.id,
          name: curEditPreset.name,
          durationDays: curEditPreset.durationDays,
          duration_days: curEditPreset.durationDays,
          durationMonths: Math.round(curEditPreset.durationDays / 30) || 1,
          coverage: curEditPreset.coverage || "Perbaikan atau penanganan purna jual jika suku cadang mengalami cacat manufaktur atau malafungsi operasional.",
          exclusions: curEditPreset.exclusions || "Tidak ada pengecualian khusus.",
          terms: curEditPreset.terms || "Klaim dapat diajukan pelanggan melalui pusat purnajual selama masa garansi aktif dengan melampirkan bukti kendala produk.",
        } : (editingProduct?.warrantyPolicy ? {
          ...editingProduct.warrantyPolicy,
          presetId: editSelectedPresetId || editingProduct.warrantyPolicy.presetId || editingProduct.warrantyPolicy.preset_id,
          preset_id: editSelectedPresetId || editingProduct.warrantyPolicy.preset_id || editingProduct.warrantyPolicy.presetId,
          terms: editingProduct.warrantyPolicy.terms || "Klaim dapat diajukan pelanggan melalui pusat purnajual selama masa garansi aktif dengan melampirkan bukti kendala produk.",
        } : {
          presetId: editSelectedPresetId || "preset-merch-01",
          preset_id: editSelectedPresetId || "preset-merch-01",
          name: "Garansi Toko",
          durationDays: Number(editWarrantyDuration) > 0 ? Number(editWarrantyDuration) * 30 : 30,
          duration_days: Number(editWarrantyDuration) > 0 ? Number(editWarrantyDuration) * 30 : 30,
          durationMonths: Number(editWarrantyDuration) || 1,
          type: editWarrantyType || "MANUFACTURER_AND_STORE",
          coverage: editWarrantyCoverage.trim() || "Perbaikan atau penanganan purna jual jika suku cadang mengalami cacat manufaktur atau malafungsi operasional.",
          exclusions: editWarrantyExclusions.trim() || "Tidak ada pengecualian khusus.",
          terms: "Klaim dapat diajukan pelanggan melalui pusat purnajual selama masa garansi aktif dengan melampirkan bukti kendala produk.",
        })
      ) : null;

      await productsApi.update(
        editingProduct.productId,
        {
          categoryId: editCategoryId,
          subcategoryId: editSubcategoryId || undefined,
          name: editName.trim(),
          brandName: editBrandName.trim() || undefined,
          description: editDescription.trim() || undefined,
          warrantyPolicy: computedEditWarrantyPolicy ?? undefined,
        },
        editingProduct.lockVersion || 1
      );

      setProducts((prev) =>
        prev.map((item) =>
          item.productId === editingProduct.productId
            ? {
                ...item,
                name: editName.trim(),
                categoryId: editCategoryId,
                subcategoryId: editSubcategoryId || item.subcategoryId,
                brandName: editBrandName.trim() || item.brandName,
                description: editDescription.trim() || item.description,
                warrantyPolicy: computedEditWarrantyPolicy ?? undefined,
                warranty_policy: computedEditWarrantyPolicy,
                lockVersion: (item.lockVersion || 1) + 1,
              }
            : item
        )
      );

      setEditingProduct(null);
      setToastMessage(`Produk "${editName}" berhasil diperbarui!`);
      await loadData();
    } catch (err: unknown) {
      const e = err as any;
      setEditFormError(e.message || "Gagal memperbarui produk.");
    }
  };

  const handleToggleStatus = async (p: ApiProduct) => {
    const targetStatus = p.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    try {
      setToastMessage(`Mengubah status "${p.name}" ke ${targetStatus}...`);
      await productsApi.changeStatus(p.productId, targetStatus, p.lockVersion || 1);
      setToastMessage(`Status "${p.name}" berhasil diubah menjadi ${targetStatus}!`);
      loadData();
    } catch (err: unknown) {
      const e = err as any;
      let msg = e.message || "Gagal mengubah status produk.";
      if (e.data?.blocking_reasons && Array.isArray(e.data.blocking_reasons) && e.data.blocking_reasons.length > 0) {
        msg += " Alasan: " + e.data.blocking_reasons.join(", ");
      }
      setToastMessage(msg);
    }
  };

  const handleOpenVariantModal = async (product: ApiProduct) => {
    setSelectedProductForVariants(product);
    setLoadingVariants(true);
    try {
      const res = await productVariantsApi.list(product.productId);
      setVariantList(res.data || []);
    } catch (err: unknown) {
      console.error("Failed to load variants:", err);
    } finally {
      setLoadingVariants(false);
    }
  };

  const handleStartEditVariant = (v: ApiProductVariant) => {
    setEditingVariantId(v.variantId);
    setEditVarName(v.name);
    setEditVarPrice(v.price);
    setEditVarStock(v.stock);
  };

  const handleCancelEditVariant = () => {
    setEditingVariantId(null);
  };

  const handleSaveEditVariant = async (v: ApiProductVariant) => {
    if (!selectedProductForVariants) return;
    try {
      setUpdatingVariant(true);
      await productVariantsApi.update(
        selectedProductForVariants.productId,
        v.variantId,
        {
          name: editVarName.trim() || v.name,
          price: Number(editVarPrice),
          stock: Number(editVarStock),
        },
        v.lockVersion || 1
      );
      setToastMessage(`Varian "${editVarName || v.name}" berhasil diperbarui!`);
      setEditingVariantId(null);
      const res = await productVariantsApi.list(selectedProductForVariants.productId);
      setVariantList(res.data || []);
      loadData();
    } catch (err: unknown) {
      const e = err as Error;
      setToastMessage(e.message || "Gagal memperbarui data varian.");
    } finally {
      setUpdatingVariant(false);
    }
  };

  const handleUploadPhotosToExistingVariant = async (variantId: string, files: FileList | null) => {
    if (!selectedProductForVariants || !files || files.length === 0) return;
    const fileArray = Array.from(files);
    try {
      setUploadingVariantId(variantId);
      await productMediaApi.uploadMultiple(
        selectedProductForVariants.productId,
        fileArray,
        "VARIANT",
        variantId
      );
      setToastMessage(`${fileArray.length} Foto varian berhasil diunggah!`);
      const res = await productVariantsApi.list(selectedProductForVariants.productId);
      setVariantList(res.data || []);
      loadData();
    } catch (err: unknown) {
      const e = err as Error;
      setToastMessage(e.message || "Gagal mengunggah foto varian.");
    } finally {
      setUploadingVariantId(null);
    }
  };

  const handleDeleteVariantPhoto = async (mediaId: string) => {
    if (!selectedProductForVariants) return;
    if (!confirm("Hapus foto varian ini?")) return;
    try {
      await productMediaApi.delete(selectedProductForVariants.productId, mediaId, selectedProductForVariants.lockVersion || 1);
      setToastMessage("Foto varian berhasil dihapus.");
      const res = await productVariantsApi.list(selectedProductForVariants.productId);
      setVariantList(res.data || []);
      loadData();
    } catch (err: unknown) {
      const e = err as Error;
      setToastMessage(e.message || "Gagal menghapus foto varian.");
    }
  };

  const handleAddNewVariantToProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProductForVariants || !newVarName.trim()) return;

    try {
      setCreatingVariantWithPhotos(true);
      const createdRes = await productVariantsApi.create(selectedProductForVariants.productId, {
        name: newVarName.trim(),
        price: Number(newVarPrice),
        stock: Number(newVarStock),
        status: "ACTIVE",
      });

      const createdVariantId = createdRes.data?.variantId || (createdRes.data as any)?._id;

      if (createdVariantId && newVarPhotos.length > 0) {
        await productMediaApi.uploadMultiple(
          selectedProductForVariants.productId,
          newVarPhotos,
          "VARIANT",
          createdVariantId
        );
      }

      setNewVarName("");
      setNewVarPrice(100000);
      setNewVarStock(10);
      setNewVarPhotos([]);
      setToastMessage("Varian baru beserta foto khusus berhasil ditambahkan!");
      const res = await productVariantsApi.list(selectedProductForVariants.productId);
      setVariantList(res.data || []);
      loadData();
    } catch (err: unknown) {
      const e = err as Error;
      setToastMessage(e.message || "Gagal menambahkan varian.");
    } finally {
      setCreatingVariantWithPhotos(false);
    }
  };

  const handleToggleVariantStatus = async (v: ApiProductVariant) => {
    if (!selectedProductForVariants) return;
    const target = v.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    try {
      await productVariantsApi.changeStatus(
        selectedProductForVariants.productId,
        v.variantId,
        target,
        v.lockVersion || 1
      );
      setToastMessage(`Status varian "${v.name}" diubah ke ${target}.`);
      const res = await productVariantsApi.list(selectedProductForVariants.productId);
      setVariantList(res.data || []);
      loadData();
    } catch (err: unknown) {
      const e = err as Error;
      setToastMessage(e.message || "Gagal mengubah status varian.");
    }
  };

  const handleDeleteVariant = async (v: ApiProductVariant) => {
    if (!selectedProductForVariants) return;
    if (!confirm(`Hapus varian "${v.name}" dari produk ini?`)) return;
    try {
      await productVariantsApi.delete(
        selectedProductForVariants.productId,
        v.variantId,
        v.lockVersion || 1
      );
      setToastMessage(`Varian "${v.name}" berhasil dihapus.`);
      const res = await productVariantsApi.list(selectedProductForVariants.productId);
      setVariantList(res.data || []);
      loadData();
    } catch (err: unknown) {
      const e = err as Error;
      setToastMessage(e.message || "Gagal menghapus varian.");
    }
  };

  const handleOpenMediaModal = async (p: ApiProduct) => {
    setSelectedProductForMedia(p);
    setLoadingMedia(true);
    setMediaError(null);
    setGeneralMediaFiles([]);
    setVariantMediaFiles([]);
    setMediaActiveTab("GENERAL");
    if (p.variants && p.variants.length > 0) {
      setSelectedVariantIdForMedia(p.variants[0].variantId);
    }
    try {
      const res = await productsApi.get(p.productId, { scope: "merchant" });
      const fullProd = res.data || p;
      setSelectedProductForMedia(fullProd);
      setMediaList(fullProd.media || []);
      if (fullProd.variants && fullProd.variants.length > 0) {
        setSelectedVariantIdForMedia(fullProd.variants[0].variantId);
      }
    } catch {
      setMediaList(p.media || []);
    } finally {
      setLoadingMedia(false);
    }
  };

  const handleUploadGeneralMedia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProductForMedia || generalMediaFiles.length === 0) {
      setMediaError("Pilih minimal satu file gambar umum terlebih dahulu.");
      return;
    }

    try {
      setUploadingMedia(true);
      setMediaError(null);
      await productMediaApi.uploadMultiple(
        selectedProductForMedia.productId,
        generalMediaFiles,
        "GENERAL"
      );
      setToastMessage(`${generalMediaFiles.length} Foto umum berhasil diunggah!`);
      setGeneralMediaFiles([]);
      const res = await productsApi.get(selectedProductForMedia.productId, { scope: "merchant" });
      setSelectedProductForMedia(res.data);
      setMediaList(res.data?.media || []);
      loadData();
    } catch (err: unknown) {
      const e = err as Error;
      setMediaError(e.message || "Gagal mengunggah foto umum.");
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleUploadVariantMedia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProductForMedia || variantMediaFiles.length === 0) {
      setMediaError("Pilih minimal satu file gambar khusus varian.");
      return;
    }
    const targetVarId = selectedVariantIdForMedia || selectedProductForMedia.variants?.[0]?.variantId;
    if (!targetVarId) {
      setMediaError("Pilih varian produk tujuan terlebih dahulu.");
      return;
    }

    try {
      setUploadingMedia(true);
      setMediaError(null);
      await productMediaApi.uploadMultiple(
        selectedProductForMedia.productId,
        variantMediaFiles,
        "VARIANT",
        targetVarId
      );
      setToastMessage(`${variantMediaFiles.length} Foto khusus varian berhasil diunggah!`);
      setVariantMediaFiles([]);
      const res = await productsApi.get(selectedProductForMedia.productId, { scope: "merchant" });
      setSelectedProductForMedia(res.data);
      setMediaList(res.data?.media || []);
      loadData();
    } catch (err: unknown) {
      const e = err as Error;
      setMediaError(e.message || "Gagal mengunggah foto varian.");
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleDeleteMediaItem = async (mediaId: string) => {
    if (!selectedProductForMedia) return;
    if (!confirm("Hapus foto ini dari listing produk?")) return;
    try {
      await productMediaApi.delete(selectedProductForMedia.productId, mediaId, selectedProductForMedia.lockVersion || 1);
      setToastMessage("Foto berhasil dihapus.");
      const res = await productsApi.get(selectedProductForMedia.productId, { scope: "merchant" });
      setSelectedProductForMedia(res.data);
      setMediaList(res.data?.media || []);
      loadData();
    } catch (err: unknown) {
      const e = err as Error;
      setMediaError(e.message || "Gagal menghapus foto.");
    }
  };

  const handlePromptDelete = (product: ApiProduct) => {
    setProductToDelete(product);
    setDeleteReasonOption("Diskontinu / Stok Habis Permanen");
    setCustomDeleteReason("");
  };

  const handleConfirmDelete = async () => {
    if (!productToDelete) return;
    const finalReason = deleteReasonOption === "Lainnya"
      ? (customDeleteReason.trim() || "Ditarik oleh toko mitra")
      : deleteReasonOption;

    try {
      setIsDeleting(true);
      await productsApi.delete(productToDelete.productId, productToDelete.lockVersion || 1, finalReason);
      setToastMessage(`Produk "${productToDelete.name}" berhasil ditarik dari etalase.`);
      setProductToDelete(null);
      loadData();
    } catch (err: unknown) {
      const e = err as Error;
      setToastMessage(e.message || "Gagal menghapus produk.");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="w-full space-y-6 pb-16 font-sans">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-20 right-6 z-50 p-4 rounded-2xl bg-white text-slate-900 border border-slate-200 shadow-xl flex items-center gap-3 animate-in fade-in slide-in-from-top-2">
          <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle size={20} weight="fill" />
          </div>
          <span className="text-xs font-semibold">{toastMessage}</span>
        </div>
      )}

      {/* Header */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-servio-sm">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-2 rounded-xl bg-primary/10 text-primary">
                <Package size={22} weight="bold" />
              </span>
              <h1 className="text-xl font-bold text-slate-900 font-heading">
                Katalog Suku Cadang &amp; Komponen Toko
              </h1>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Kelola listing produk, varian spesifikasi, harga jual langsung, dan kuantitas stok inventaris toko Anda
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <Link
              href="/merchant/stocks"
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 shadow-servio-sm"
            >
              <Stack size={16} weight="bold" className="text-[#0F4C81]" />
              <span>Manajemen Stok (Batch)</span>
            </Link>
            <Link
              href="/merchant/products/new"
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-primary hover:bg-primary-dark text-white text-[13px] font-semibold transition-colors"
            >
              <Plus size={18} weight="bold" aria-hidden="true" />
              <span>Tambah Produk Baru</span>
            </Link>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        {/* Status Tab Navigation */}
        <div className="flex items-center gap-2 border-b border-slate-200/90 pb-3 overflow-x-auto">
          {[
            { id: "ALL", label: "Semua Produk", count: statusCounts.ALL, badgeClass: "bg-slate-100 text-slate-700" },
            { id: "ACTIVE", label: "Aktif (Tayang Publik)", count: statusCounts.ACTIVE, badgeClass: "bg-emerald-100 text-emerald-800" },
            { id: "DRAFT", label: "Draf (Belum Tayang)", count: statusCounts.DRAFT, badgeClass: "bg-amber-100 text-amber-800" },
            { id: "INACTIVE", label: "Nonaktif / Arsip", count: statusCounts.INACTIVE, badgeClass: "bg-slate-200 text-slate-800" },
          ].map((tab) => {
            const isActive = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  isActive
                    ? "bg-[#0F4C81] text-white shadow-xs"
                    : "bg-white text-slate-600 border border-slate-200/90 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[11px] px-2 py-0.5 rounded-full font-extrabold ${
                    isActive ? "bg-white/20 text-white" : tab.badgeClass
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search & Filters */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-servio-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex-1 relative">
            <MagnifyingGlass
              size={18}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-muted"
            />
            <input
              type="text"
              placeholder="Cari berdasarkan nama produk atau merek..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-base sm:text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20 focus:border-[#0F4C81]"
            />
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <Funnel size={16} />
              <span>Kategori:</span>
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="text-base sm:text-sm py-2 px-3 rounded-xl border border-slate-200 bg-white font-medium text-slate-700 cursor-pointer"
            >
              <option value="ALL">Semua Kategori</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Product DataTable (Sticky Header, Row Limit, Pagination) */}
        <DataTable<ApiProduct>
          data={filteredProducts}
          rowKey={(p) => p.productId}
          isLoading={loading}
          emptyTitle={
            statusFilter === "ALL"
              ? "Belum ada produk terdaftar"
              : statusFilter === "ACTIVE"
              ? "Tidak ada produk aktif saat ini"
              : statusFilter === "DRAFT"
              ? "Tidak ada produk berstatus draf"
              : "Tidak ada produk nonaktif atau diarsipkan"
          }
          emptyDescription={
            statusFilter === "ALL"
              ? 'Klik "Tambah Produk Baru" untuk mendaftarkan suku cadang ke katalog toko.'
              : "Ubah filter status atau pencarian untuk menampilkan katalog produk Anda."
          }
          columns={[
            {
              key: "product",
              header: "Produk & Merek",
              render: (p) => {
                const thumbUrl = p.primary_image_url || getProductMediaUrl(p.media);
                const brandDisplay = p.brandName || (p as any).brand;
                const generalCount = Array.isArray(p.media)
                  ? p.media.filter((m: any) => typeof m !== "string" && (m.scope === "GENERAL" || (!m.variantId && !m.variant_id && m.scope !== "VARIANT"))).length
                  : p.primary_image_url ? 1 : 0;
                const variantCount = Array.isArray(p.media)
                  ? p.media.filter((m: any) => typeof m !== "string" && (m.scope === "VARIANT" || m.variantId || m.variant_id)).length
                  : (p.variants ? p.variants.reduce((acc, v) => acc + (v.media?.length || 0), 0) : 0);

                return (
                  <div className="flex items-center gap-3 min-w-[230px]">
                    <div className="relative w-11 h-11 rounded-xl bg-slate-100 border border-slate-200/90 overflow-hidden flex items-center justify-center shrink-0">
                      {thumbUrl && !brokenThumbIds[p.productId] ? (
                        <img
                          src={thumbUrl}
                          alt={p.name}
                          onError={() => setBrokenThumbIds((prev) => ({ ...prev, [p.productId]: true }))}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Package size={20} className="text-neutral-muted" />
                      )}
                    </div>
                    <div className="space-y-1 min-w-0">
                      <div className="font-bold text-slate-900 leading-snug line-clamp-1 text-xs">{p.name}</div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {brandDisplay ? (
                          <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[11px] font-bold bg-sky-50 text-[#0F4C81] border border-sky-100">
                            {brandDisplay}
                          </span>
                        ) : (
                          <span className="text-[11px] text-neutral-muted italic">OEM</span>
                        )}
                        {generalCount > 0 ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <ImageIcon size={10} weight="fill" /> {generalCount} Foto
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                            <WarningCircle size={10} weight="fill" /> Butuh Foto
                          </span>
                        )}
                        {variantCount > 0 && (
                          <span className="inline-flex items-center px-1.5 py-0.2 rounded-full text-[11px] font-bold bg-sky-light text-primary border border-sky">
                            {variantCount} Varian
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              },
            },
            {
              key: "category",
              header: "Kategori & Subkategori",
              render: (p) => {
                const resolvedCategoryName = p.categoryName || categories.find((c) => c.id === p.categoryId)?.name || p.categoryId || "Kategori Produk";
                const resolvedSubcategoryName = p.subcategoryName || subcategories.find((s) => s.id === p.subcategoryId)?.name;
                return (
                  <div className="space-y-1">
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold text-[11px] inline-block border border-slate-200/80">
                      {resolvedCategoryName}
                    </span>
                    {resolvedSubcategoryName && (
                      <div className="text-[11px] text-slate-500 font-medium flex items-center gap-1">
                        <Tag size={11} className="text-neutral-muted shrink-0" />
                        <span>{resolvedSubcategoryName}</span>
                      </div>
                    )}
                  </div>
                );
              },
            },
            {
              key: "price",
              header: "Varian & Harga",
              render: (p) => (
                <div>
                  <div className="font-bold text-[#0F4C81] text-xs">
                    {p.priceRangeFormatted ||
                      p.priceDisplay ||
                      (p.minPrice !== undefined && p.maxPrice !== undefined && p.minPrice > 0
                        ? p.minPrice !== p.maxPrice
                          ? `Rp${p.minPrice.toLocaleString("id-ID")} - Rp${p.maxPrice.toLocaleString("id-ID")}`
                          : `Rp${p.minPrice.toLocaleString("id-ID")}`
                        : "Belum diatur")}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {p.variantCount || (p.variants ? p.variants.length : 0)} Varian
                  </div>
                </div>
              ),
            },
            {
              key: "stock",
              header: "Sisa Stok",
              align: "center",
              render: (p) => {
                const stockVal = p.totalStock ?? p.variants?.reduce((acc, v) => acc + (v.stock || 0), 0) ?? 0;
                return (
                  <span className={`font-mono font-bold text-xs ${stockVal > 5 ? "text-emerald-700" : stockVal > 0 ? "text-amber-700" : "text-rose-600"}`}>
                    {stockVal} unit
                  </span>
                );
              },
            },
            {
              key: "sold",
              header: "Terjual",
              align: "center",
              render: (p) => (
                <span className="font-mono font-bold text-xs text-slate-800">
                  {p.totalSold ?? 0} unit
                </span>
              ),
            },
            {
              key: "warranty",
              header: "Garansi Toko",
              render: (p) => {
                let pol = p.warrantyPolicy || (p as any).warranty_policy;
                while (typeof pol === "string") {
                  try {
                    const parsed = JSON.parse(pol);
                    if (parsed === pol) break;
                    pol = parsed;
                  } catch {
                    break;
                  }
                }
                const hasWar = Boolean(
                  pol && (
                    (pol.durationDays && pol.durationDays > 0) ||
                    (pol.duration_days && pol.duration_days > 0) ||
                    (pol.durationMonths && pol.durationMonths > 0) ||
                    (pol.duration_months && pol.duration_months > 0) ||
                    pol.presetId || pol.preset_id ||
                    (pol.name && pol.name !== "Tanpa Garansi")
                  )
                );
                if (!hasWar) {
                  return (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-slate-500 bg-slate-50 border border-slate-200 text-[11px] font-medium">
                      Tanpa Garansi
                    </span>
                  );
                }
                const days = pol.durationDays || pol.duration_days || (pol.durationMonths ? pol.durationMonths * 30 : (pol.duration_months ? pol.duration_months * 30 : null));
                const name = pol.name || pol.presetName || pol.preset_name || "Garansi Toko";
                const label = days ? `${name} (${days} Hari)` : name;
                return (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold whitespace-nowrap">
                    <ShieldCheck size={12} weight="fill" className="text-emerald-600 shrink-0" />
                    <span>{label}</span>
                  </span>
                );
              },
            },
            {
              key: "status",
              header: "Status",
              align: "center",
              render: (p) => (
                <Badge
                  variant={p.status === "ACTIVE" ? "success" : p.status === "DRAFT" ? "warning" : "neutral"}
                  size="sm"
                >
                  {p.status === "ARCHIVED" ? "DIARSIPKAN" : p.status === "DRAFT" ? "DRAF" : p.status === "ACTIVE" ? "AKTIF" : "NONAKTIF"}
                </Badge>
              ),
            },
            {
              key: "actions",
              header: "Aksi",
              align: "right",
              render: (p) => {
                const generalCount = Array.isArray(p.media)
                  ? p.media.filter((m: any) => typeof m !== "string" && (m.scope === "GENERAL" || (!m.variantId && !m.variant_id && m.scope !== "VARIANT"))).length
                  : p.primary_image_url ? 1 : 0;
                const variantCount = Array.isArray(p.media)
                  ? p.media.filter((m: any) => typeof m !== "string" && (m.scope === "VARIANT" || m.variantId || m.variant_id)).length
                  : (p.variants ? p.variants.reduce((acc, v) => acc + (v.media?.length || 0), 0) : 0);

                return (
                  <div className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(p)}
                      className={`h-7 px-2 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition border cursor-pointer ${
                        p.status === "ACTIVE"
                          ? "border-slate-200 text-slate-600 hover:text-rose-600 hover:bg-rose-50"
                          : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                      }`}
                    >
                      <Power size={12} weight="bold" />
                      <span>{p.status === "ACTIVE" ? "Nonaktifkan" : p.status === "ARCHIVED" ? "Pulihkan" : "Aktifkan"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenMediaModal(p)}
                      className="h-7 px-2 rounded-lg text-[11px] font-semibold border border-slate-200 text-slate-700 bg-white hover:bg-sky-50 hover:border-sky-300 hover:text-[#0F4C81] flex items-center gap-1 transition cursor-pointer"
                    >
                      <ImageIcon size={12} weight="bold" />
                      <span>Foto ({generalCount + variantCount})</span>
                    </button>
                    <Link
                      id={`edit-product-${p.productId}`}
                      href={`/merchant/products/${encodeURIComponent(p.productId)}/edit`}
                      className="min-h-[32px] px-2.5 rounded-lg text-xs font-semibold border border-slate-300 text-neutral-dark bg-white hover:bg-slate-50 hover:text-primary flex items-center gap-1 transition-colors"
                    >
                      <PencilSimple size={13} weight="bold" aria-hidden="true" />
                      <span>Edit</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleOpenVariantModal(p)}
                      className="h-7 px-2 rounded-lg text-[11px] font-semibold border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 hover:text-[#0F4C81] flex items-center gap-1 transition cursor-pointer"
                    >
                      <Stack size={12} weight="bold" />
                      <span>Varian</span>
                    </button>
                    {p.status !== "ARCHIVED" && (
                      <button
                        type="button"
                        onClick={() => handlePromptDelete(p)}
                        className="h-7 px-2 rounded-lg text-[11px] font-semibold border border-slate-200 text-neutral-muted hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 flex items-center justify-center transition cursor-pointer"
                        title="Arsipkan produk"
                      >
                        <Trash size={12} weight="bold" />
                      </button>
                    )}
                  </div>
                );
              },
            },
          ] as DataTableColumn<ApiProduct>[]}
        />
      </div>

      <MerchantProductFormModals
        isAddModalOpen={isAddModalOpen}
        setIsAddModalOpen={setIsAddModalOpen}
        handleCreateProduct={handleCreateProduct}
        formError={formError}
        formCategoryId={formCategoryId}
        handleCategoryChange={handleCategoryChange}
        categories={categories}
        formSubcategoryId={formSubcategoryId}
        setFormSubcategoryId={setFormSubcategoryId}
        availableFormSubcategories={availableFormSubcategories}
        formName={formName}
        setFormName={setFormName}
        isCustomBrand={isCustomBrand}
        setIsCustomBrand={setIsCustomBrand}
        formBrandName={formBrandName}
        setFormBrandName={setFormBrandName}
        brands={brands}
        formGeneralFiles={formGeneralFiles}
        setFormGeneralFiles={setFormGeneralFiles}
        formDescription={formDescription}
        setFormDescription={setFormDescription}
        formVariants={formVariants}
        setFormVariants={setFormVariants}
        handleAddVariantRow={handleAddVariantRow}
        handleRemoveVariantRow={handleRemoveVariantRow}
        hasWarranty={hasWarranty}
        setHasWarranty={setHasWarranty}
        activeMerchantPresets={activeMerchantPresets}
        selectedPresetId={selectedPresetId}
        setSelectedPresetId={setSelectedPresetId}
        isCreatingProduct={isCreatingProduct}
        editingProduct={editingProduct}
        setEditingProduct={setEditingProduct}
        handleUpdateProduct={handleUpdateProduct}
        editFormError={editFormError}
        editCategoryId={editCategoryId}
        handleEditCategoryChange={handleEditCategoryChange}
        editSubcategoryId={editSubcategoryId}
        setEditSubcategoryId={setEditSubcategoryId}
        availableEditSubcategories={availableEditSubcategories}
        editName={editName}
        setEditName={setEditName}
        isEditCustomBrand={isEditCustomBrand}
        setIsEditCustomBrand={setIsEditCustomBrand}
        editBrandName={editBrandName}
        setEditBrandName={setEditBrandName}
        editDescription={editDescription}
        setEditDescription={setEditDescription}
        editHasWarranty={editHasWarranty}
        setEditHasWarranty={setEditHasWarranty}
        editSelectedPresetId={editSelectedPresetId}
        setEditSelectedPresetId={setEditSelectedPresetId}
      />

      <MerchantProductManagerModals
        selectedProductForVariants={selectedProductForVariants}
        setSelectedProductForVariants={setSelectedProductForVariants}
        variantList={variantList}
        loadingVariants={loadingVariants}
        editingVariantId={editingVariantId}
        setEditingVariantId={setEditingVariantId}
        editVarName={editVarName}
        setEditVarName={setEditVarName}
        editVarPrice={editVarPrice}
        setEditVarPrice={setEditVarPrice}
        editVarStock={editVarStock}
        setEditVarStock={setEditVarStock}
        updatingVariant={updatingVariant}
        uploadingVariantId={uploadingVariantId}
        handleStartEditVariant={handleStartEditVariant}
        handleCancelEditVariant={handleCancelEditVariant}
        handleSaveEditVariant={handleSaveEditVariant}
        handleToggleVariantStatus={handleToggleVariantStatus}
        handleDeleteVariant={handleDeleteVariant}
        handleUploadPhotosToExistingVariant={handleUploadPhotosToExistingVariant}
        handleDeleteVariantPhoto={handleDeleteVariantPhoto}
        newVarName={newVarName}
        setNewVarName={setNewVarName}
        newVarPrice={newVarPrice}
        setNewVarPrice={setNewVarPrice}
        newVarStock={newVarStock}
        setNewVarStock={setNewVarStock}
        newVarPhotos={newVarPhotos}
        setNewVarPhotos={setNewVarPhotos}
        creatingVariantWithPhotos={creatingVariantWithPhotos}
        handleAddNewVariantToProduct={handleAddNewVariantToProduct}
        selectedProductForMedia={selectedProductForMedia}
        setSelectedProductForMedia={setSelectedProductForMedia}
        mediaList={mediaList}
        loadingMedia={loadingMedia}
        mediaActiveTab={mediaActiveTab}
        setMediaActiveTab={setMediaActiveTab}
        selectedVariantIdForMedia={selectedVariantIdForMedia}
        setSelectedVariantIdForMedia={setSelectedVariantIdForMedia}
        generalMediaFiles={generalMediaFiles}
        setGeneralMediaFiles={setGeneralMediaFiles}
        variantMediaFiles={variantMediaFiles}
        setVariantMediaFiles={setVariantMediaFiles}
        uploadingMedia={uploadingMedia}
        mediaError={mediaError}
        handleUploadGeneralMedia={handleUploadGeneralMedia}
        handleUploadVariantMedia={handleUploadVariantMedia}
        handleDeleteMediaItem={handleDeleteMediaItem}
        productToDelete={productToDelete}
        setProductToDelete={setProductToDelete}
        deleteReasonOption={deleteReasonOption}
        setDeleteReasonOption={setDeleteReasonOption}
        customDeleteReason={customDeleteReason}
        setCustomDeleteReason={setCustomDeleteReason}
        isDeleting={isDeleting}
        handleConfirmDelete={handleConfirmDelete}
      />
    </div>
  );
}

export default function MerchantProductsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-xs text-neutral-muted">Memuat katalog merchant...</div>}>
      <MerchantProductsContent />
    </Suspense>
  );
}
