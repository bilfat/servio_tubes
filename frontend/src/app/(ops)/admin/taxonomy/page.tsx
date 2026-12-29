"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import { useActiveRole } from "@/context/RoleContext";
import { useAutoRefresh } from "@/hooks/useAutoRefresh";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Badge } from "@/components/ui/Badge";
import { TaxonomyCrudModals } from "@/features/admin/components/taxonomy/TaxonomyCrudModals";
import { TaxonomyGovernanceTabs } from "@/features/admin/components/taxonomy/TaxonomyGovernanceTabs";
import {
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
  Folder,
  TreeStructure,
  Plus,
  PencilSimple,
  CheckCircle,
  XCircle,
  ToggleLeft,
  ToggleRight,
  MagnifyingGlass,
  PaperPlaneTilt,
  Trash,
  ClipboardText,
  Tag,
  ArrowsClockwise,
  Image as ImageIcon,
} from "@phosphor-icons/react";
import {
  taxonomyApi,
  ApiCategoryMaster,
  ApiCategoryNode,
  ApiSubcategoryNode,
  ApiCategorySuggestion,
  ApiCategoryAuditLog,
} from "@/lib/servioApi";
import {
  CategoryIconRenderer,
  CategoryIconPicker,
  isCustomImageIcon,
} from "@/components/common/CategoryIconPicker";
import type { ApiBrand } from "@/types/domain";

// Mapping Icon Phosphor ke Komponen React
export const CATEGORY_ICON_MAP: Record<string, React.ElementType> = {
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
  Folder,
};

// Daftar Icon Pilihan untuk Modal Tambah Kategori Jasa
export const AVAILABLE_SERVICE_ICONS = [
  { name: "Wrench", label: "Repair & Teknik", icon: Wrench, isDefault: true },
  { name: "HouseLine", label: "Home & Bangunan", icon: HouseLine, isDefault: true },
  { name: "Broom", label: "Cleaning & Kebersihan", icon: Broom, isDefault: true },
  { name: "GearSix", label: "Maintenance & Mesin", icon: GearSix, isDefault: true },
  { name: "TreeEvergreen", label: "Environment & Taman", icon: TreeEvergreen, isDefault: true },
  { name: "Car", label: "Automotive & Kendaraan", icon: Car, isDefault: true },
  { name: "Lightning", label: "Kelistrikan & Daya", icon: Lightning },
  { name: "Drop", label: "Pipa Air & Plumbing", icon: Drop },
  { name: "Flame", label: "Gas & Pemanas", icon: Flame },
  { name: "Fan", label: "AC & Ventilasi", icon: Fan },
  { name: "PaintRoller", label: "Pengecatan & Dinding", icon: PaintRoller },
  { name: "Scissors", label: "Grooming & Potong", icon: Scissors },
  { name: "Plug", label: "Elektronik & Perangkat", icon: Plug },
  { name: "DeviceMobile", label: "Gadget & Handphone", icon: DeviceMobile },
  { name: "Camera", label: "CCTV & Keamanan", icon: Camera },
  { name: "ShieldCheck", label: "Inspeksi & Sertifikasi", icon: ShieldCheck },
  { name: "Truck", label: "Logistik & Pindahan", icon: Truck },
  { name: "Lock", label: "Ahli Kunci & Brankas", icon: Lock },
  { name: "FirstAid", label: "Sanitasi Medis & Fogging", icon: FirstAid },
  { name: "Folder", label: "Umum & Lainnya", icon: Folder },
];

type MainModuleTab = "JASA" | "PRODUK" | "REQUESTS" | "BRANDS" | "AUDIT";
type SubModuleTab = "CATEGORY" | "SUBCATEGORY";
type RequestFilterStatus = "ALL" | "NEW" | "PROCESSING" | "APPROVED" | "FULFILLED" | "REJECTED";

const REQUEST_FILTER_OPTIONS: { id: RequestFilterStatus; label: string }[] = [
  { id: "ALL", label: "All" },
  { id: "NEW", label: "New" },
  { id: "PROCESSING", label: "In Review" },
  { id: "APPROVED", label: "Approved" },
  { id: "FULFILLED", label: "Published" },
  { id: "REJECTED", label: "Rejected" },
];

export default function AdminTaxonomyPage() {
  const { user } = useActiveRole();

  // Tab Utama: Layanan Jasa, Produk & Barang, Pengajuan Mitra, Merek Produk, Audit Log
  const [mainTab, setMainTab] = useState<MainModuleTab>("JASA");
  // Sub-tab di dalam Jasa atau Produk: Kategori vs Sub Kategori
  const [subTab, setSubTab] = useState<SubModuleTab>("CATEGORY");
  // Filter Status untuk Kategori & Sub Kategori Jasa & Barang
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");

  const [searchQuery, setSearchQuery] = useState("");
  const [brandSearchQuery, setBrandSearchQuery] = useState("");
  const [brandStatusFilter, setBrandStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");
  const [requestStatusFilter, setRequestStatusFilter] = useState<RequestFilterStatus>("ALL");
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Live Backend Data States
  const [masters, setMasters] = useState<ApiCategoryMaster[]>([]);
  const [categories, setCategories] = useState<ApiCategoryNode[]>([]);
  const [subcategories, setSubcategories] = useState<ApiSubcategoryNode[]>([]);
  const [requests, setRequests] = useState<ApiCategorySuggestion[]>([]);
  const [auditLogs, setAuditLogs] = useState<ApiCategoryAuditLog[]>([]);
  const [brands, setBrands] = useState<ApiBrand[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // =========================================================================
  // BRANDS MANAGEMENT STATE
  // =========================================================================
  const [isAddBrandOpen, setIsAddBrandOpen] = useState(false);
  const [editingBrand, setEditingBrand] = useState<ApiBrand | null>(null);
  const [deleteBrandTarget, setDeleteBrandTarget] = useState<ApiBrand | null>(null);

  const [brandFormName, setBrandFormName] = useState("");
  const [brandFormLogo, setBrandFormLogo] = useState("");
  const [brandFormDesc, setBrandFormDesc] = useState("");
  const [brandFormStatus, setBrandFormStatus] = useState<"ACTIVE" | "INACTIVE">("ACTIVE");

  // =========================================================================
  // MODALS STATE
  // =========================================================================

  // Modal: Tambah Kategori Jasa (Nama + Icon Picker)
  const [isAddJasaCategoryOpen, setIsAddJasaCategoryOpen] = useState(false);
  const [newJasaCatName, setNewJasaCatName] = useState("");
  const [newJasaCatIcon, setNewJasaCatIcon] = useState("Wrench");

  // Modal: Tambah Sub Kategori Jasa (Pilih Kategori Induk Jasa + Nama)
  const [isAddJasaSubOpen, setIsAddJasaSubOpen] = useState(false);
  const [newJasaSubCatId, setNewJasaSubCatId] = useState("");
  const [newJasaSubName, setNewJasaSubName] = useState("");

  // Modal: Tambah Kategori Barang (Nama + Ikon/Foto)
  const [isAddProdukCategoryOpen, setIsAddProdukCategoryOpen] = useState(false);
  const [newProdukCatName, setNewProdukCatName] = useState("");
  const [newProdukCatIcon, setNewProdukCatIcon] = useState("Package");

  // Modal: Tambah Sub Kategori Barang (Pilih Kategori Induk Barang + Nama)
  const [isAddProdukSubOpen, setIsAddProdukSubOpen] = useState(false);
  const [newProdukSubCatId, setNewProdukSubCatId] = useState("");
  const [newProdukSubName, setNewProdukSubName] = useState("");

  // Edit Kategori Modal
  const [editingCategory, setEditingCategory] = useState<ApiCategoryNode | null>(null);
  const [editCatName, setEditCatName] = useState("");
  const [editCatIcon, setEditCatIcon] = useState("Folder");

  // Edit Subkategori Modal
  const [editingSub, setEditingSub] = useState<ApiSubcategoryNode | null>(null);
  const [editSubName, setEditSubName] = useState("");

  // Ubah Status Modals
  const [statusCategoryModal, setStatusCategoryModal] = useState<{
    cat: ApiCategoryNode;
    nextStatus: "ACTIVE" | "INACTIVE";
  } | null>(null);
  const [statusSubcategoryModal, setStatusSubcategoryModal] = useState<{
    sub: ApiSubcategoryNode;
    nextStatus: "ACTIVE" | "INACTIVE";
  } | null>(null);

  // Hard Delete Form States
  const [deleteCategoryTarget, setDeleteCategoryTarget] = useState<ApiCategoryNode | null>(null);
  const [deleteCategoryReason, setDeleteCategoryReason] = useState("");
  const [deleteCategoryConfirmName, setDeleteCategoryConfirmName] = useState("");
  const [deleteCategoryError, setDeleteCategoryError] = useState<string | null>(null);

  const [deleteSubcategoryTarget, setDeleteSubcategoryTarget] = useState<ApiSubcategoryNode | null>(null);
  const [deleteSubcategoryReason, setDeleteSubcategoryReason] = useState("");
  const [deleteSubcategoryConfirmName, setDeleteSubcategoryConfirmName] = useState("");
  const [deleteSubcategoryError, setDeleteSubcategoryError] = useState<string | null>(null);

  const openDeleteCategory = (cat: ApiCategoryNode) => {
    setDeleteCategoryTarget(cat);
    setDeleteCategoryReason("");
    setDeleteCategoryConfirmName("");
    setDeleteCategoryError(null);
  };

  const closeDeleteCategory = () => {
    setDeleteCategoryTarget(null);
    setDeleteCategoryReason("");
    setDeleteCategoryConfirmName("");
    setDeleteCategoryError(null);
  };

  const openDeleteSubcategory = (sub: ApiSubcategoryNode) => {
    setDeleteSubcategoryTarget(sub);
    setDeleteSubcategoryReason("");
    setDeleteSubcategoryConfirmName("");
    setDeleteSubcategoryError(null);
  };

  const closeDeleteSubcategory = () => {
    setDeleteSubcategoryTarget(null);
    setDeleteSubcategoryReason("");
    setDeleteSubcategoryConfirmName("");
    setDeleteSubcategoryError(null);
  };

  // Request Review Modal
  const [selectedReq, setSelectedReq] = useState<ApiCategorySuggestion | null>(null);
  const [reviewAction, setReviewAction] = useState<"APPROVED" | "PROCESSING" | "FULFILLED" | "REJECTED">("APPROVED");
  const [reviewReason, setReviewReason] = useState("");
  const [fulfilledNodeType, setFulfilledNodeType] = useState<"CATEGORY" | "SUBCATEGORY">("SUBCATEGORY");
  const [fulfilledNodeId, setFulfilledNodeId] = useState("");
  const [linkedRequestId, setLinkedRequestId] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const showError = (err: any) => {
    let msg = "";
    if (typeof err === "string") {
      msg = err;
    } else if (err?.errors && typeof err.errors === "object") {
      const details = Object.entries(err.errors)
        .map(([field, msgs]) => `${field}: ${Array.isArray(msgs) ? msgs.join(", ") : msgs}`)
        .join("; ");
      msg = `${err.message || "Validasi gagal"}: ${details}`;
    } else {
      msg = err?.message || "Terjadi kesalahan.";
    }
    setErrorMessage(msg);
    setTimeout(() => setErrorMessage(null), 6000);
  };

  // Load data dari Category Service
  const loadData = useCallback(async (silent = false) => {
    try {
      if (!silent) setIsLoading(true);
      const [mastersRes, catsRes, subsRes, reqsRes, auditRes, brandsRes] = await Promise.allSettled([
        taxonomyApi.getMasters(),
        taxonomyApi.getCategories({ limit: 100, include_inactive: true }),
        taxonomyApi.getSubcategories({ limit: 100, include_inactive: true }),
        taxonomyApi.getRequests(),
        taxonomyApi.getAuditLogs({ limit: 50 }),
        taxonomyApi.getBrands(),
      ]);

      if (mastersRes.status === "fulfilled" && Array.isArray(mastersRes.value?.data)) {
        setMasters(mastersRes.value.data);
      }

      if (catsRes.status === "fulfilled" && Array.isArray(catsRes.value?.data)) {
        setCategories(catsRes.value.data);
      }

      if (subsRes.status === "fulfilled" && Array.isArray(subsRes.value?.data)) {
        setSubcategories(subsRes.value.data);
      }

      if (reqsRes.status === "fulfilled" && Array.isArray(reqsRes.value?.data)) {
        setRequests(reqsRes.value.data);
      }

      if (auditRes.status === "fulfilled" && Array.isArray(auditRes.value?.data)) {
        setAuditLogs(auditRes.value.data);
      }

      if (brandsRes.status === "fulfilled" && Array.isArray(brandsRes.value?.data)) {
        setBrands(brandsRes.value.data);
      }
    } catch (err: any) {
      if (!silent) {
        console.warn("Failed to load category service data:", err);
        showError(err);
      }
    } finally {
      if (!silent) setIsLoading(false);
    }
  }, []);

  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleManualRefresh = async () => {
    try {
      setIsRefreshing(true);
      await loadData(false);
      showToast("Data taksonomi berhasil diperbarui.");
    } catch (err: any) {
      showError(err?.message || "Gagal memperbarui data taksonomi.");
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

  const refreshTaxonomySilent = useCallback(() => loadData(true), [loadData]);
  useAutoRefresh(refreshTaxonomySilent, {
    enabled: true,
    intervalMs: 15000,
    minGapMs: 3000,
  });

  // Master Root IDs
  const jasaMasterId = useMemo(
    () => masters.find((m) => m.code === "JASA")?.id || "804cc0e5-9a5a-43c1-9acd-fc5fe7712c35",
    [masters]
  );
  const produkMasterId = useMemo(
    () => masters.find((m) => m.code === "PRODUK")?.id || "6a03b42e-0171-40ad-ac0a-e452b86855dd",
    [masters]
  );

  // Kategori Jasa & Kategori Produk Aktif
  const jasaCategories = useMemo(
    () => categories.filter((c) => c.master_code === "JASA"),
    [categories]
  );
  const produkCategories = useMemo(
    () => categories.filter((c) => c.master_code === "PRODUK"),
    [categories]
  );

  // Subkategori Jasa & Subkategori Produk
  const jasaSubcategories = useMemo(
    () => subcategories.filter((s) => s.master_code === "JASA"),
    [subcategories]
  );
  const produkSubcategories = useMemo(
    () => subcategories.filter((s) => s.master_code === "PRODUK"),
    [subcategories]
  );

  // Inisialisasi dropdown kategori induk saat membuka modal subkategori
  useEffect(() => {
    if (jasaCategories.length > 0 && !newJasaSubCatId) {
      setNewJasaSubCatId(jasaCategories[0].id);
    }
    if (produkCategories.length > 0 && !newProdukSubCatId) {
      setNewProdukSubCatId(produkCategories[0].id);
    }
  }, [jasaCategories, produkCategories, newJasaSubCatId, newProdukSubCatId]);

  // Status statistics for JASA & PRODUK
  const taxonomyStats = useMemo(() => {
    const jCatsTotal = jasaCategories.length;
    const jCatsActive = jasaCategories.filter((c) => c.status === "ACTIVE").length;
    const jCatsInactive = jasaCategories.filter((c) => c.status !== "ACTIVE").length;

    const jSubsTotal = jasaSubcategories.length;
    const jSubsActive = jasaSubcategories.filter((s) => s.status === "ACTIVE").length;
    const jSubsInactive = jasaSubcategories.filter((s) => s.status !== "ACTIVE").length;

    const pCatsTotal = produkCategories.length;
    const pCatsActive = produkCategories.filter((c) => c.status === "ACTIVE").length;
    const pCatsInactive = produkCategories.filter((c) => c.status !== "ACTIVE").length;

    const pSubsTotal = produkSubcategories.length;
    const pSubsActive = produkSubcategories.filter((s) => s.status === "ACTIVE").length;
    const pSubsInactive = produkSubcategories.filter((s) => s.status !== "ACTIVE").length;

    return {
      jasa: {
        category: { total: jCatsTotal, active: jCatsActive, inactive: jCatsInactive },
        subcategory: { total: jSubsTotal, active: jSubsActive, inactive: jSubsInactive },
        totalInactive: jCatsInactive + jSubsInactive,
      },
      produk: {
        category: { total: pCatsTotal, active: pCatsActive, inactive: pCatsInactive },
        subcategory: { total: pSubsTotal, active: pSubsActive, inactive: pSubsInactive },
        totalInactive: pCatsInactive + pSubsInactive,
      },
    };
  }, [jasaCategories, jasaSubcategories, produkCategories, produkSubcategories]);

  const currentTabCounts = useMemo(() => {
    const branch = mainTab === "JASA" ? taxonomyStats.jasa : taxonomyStats.produk;
    return subTab === "CATEGORY" ? branch.category : branch.subcategory;
  }, [mainTab, subTab, taxonomyStats]);

  // Filtered List berdasarkan search query & statusFilter
  const displayedCategories = useMemo(() => {
    const list = mainTab === "JASA" ? jasaCategories : produkCategories;
    return list.filter((c) => {
      if (statusFilter === "ACTIVE" && c.status !== "ACTIVE") return false;
      if (statusFilter === "INACTIVE" && c.status === "ACTIVE") return false;

      return (
        !searchQuery ||
        c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.code.toLowerCase().includes(searchQuery.toLowerCase())
      );
    });
  }, [mainTab, jasaCategories, produkCategories, searchQuery, statusFilter]);

  const displayedSubcategories = useMemo(() => {
    const list = mainTab === "JASA" ? jasaSubcategories : produkSubcategories;
    return list.filter((s) => {
      if (statusFilter === "ACTIVE" && s.status !== "ACTIVE") return false;
      if (statusFilter === "INACTIVE" && s.status === "ACTIVE") return false;

      return (
        !searchQuery ||
        s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (s.category_name || "").toLowerCase().includes(searchQuery.toLowerCase())
      );
    });
  }, [mainTab, jasaSubcategories, produkSubcategories, searchQuery, statusFilter]);

  // Pengelompokan Sub Kategori per Kategori Induk (UI Hierarkis User-Friendly)
  const groupedSubcategories = useMemo(() => {
    const parentCats = mainTab === "JASA" ? jasaCategories : produkCategories;
    
    const groups: {
      category: ApiCategoryNode;
      subcategories: ApiSubcategoryNode[];
    }[] = [];

    parentCats.forEach((cat) => {
      const matchingSubs = displayedSubcategories.filter((s) => s.category_id === cat.id);
      
      if (statusFilter === "INACTIVE") {
        if (matchingSubs.length > 0 || cat.status !== "ACTIVE") {
          groups.push({ category: cat, subcategories: matchingSubs });
        }
      } else if (searchQuery.trim()) {
        const catMatches =
          cat.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          cat.code.toLowerCase().includes(searchQuery.toLowerCase());
        if (catMatches || matchingSubs.length > 0) {
          groups.push({ category: cat, subcategories: matchingSubs });
        }
      } else {
        groups.push({ category: cat, subcategories: matchingSubs });
      }
    });

    const knownCatIds = new Set(parentCats.map((c) => c.id));
    const orphans = displayedSubcategories.filter((s) => !knownCatIds.has(s.category_id));
    if (orphans.length > 0) {
      groups.push({
        category: {
          id: "other",
          master_id: "",
          master_code: mainTab === "JASA" ? "JASA" : "PRODUK",
          name: "Kategori Lainnya",
          code: "OTHER",
          description: null,
          icon_name: "Folder",
          status: "ACTIVE",
          effective_active: true,
          sort_order: 99,
          lock_version: 1,
          created_at: "",
          updated_at: "",
        },
        subcategories: orphans,
      });
    }

    return groups;
  }, [mainTab, jasaCategories, produkCategories, displayedSubcategories, searchQuery, statusFilter]);

  // Request status counts
  const pendingRequestsCount = useMemo(
    () => requests.filter((r) => r.status === "NEW").length,
    [requests]
  );

  // =========================================================================
  // ACTIONS: KATEGORI JASA
  // =========================================================================
  const handleCreateJasaCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newJasaCatName.trim()) return;

    try {
      setIsSubmitting(true);
      const res = await taxonomyApi.createCategory({
        master_id: jasaMasterId,
        name: newJasaCatName.trim(),
        icon_name: newJasaCatIcon || "Wrench",
      });
      const createdCatId = res.data?.id;
      if (linkedRequestId && createdCatId) {
        try {
          await taxonomyApi.reviewRequest(linkedRequestId, {
            to_status: "FULFILLED",
            fulfilled_node: {
              node_type: "CATEGORY",
              node_id: createdCatId,
            },
          });
        } catch (linkErr) {
          console.warn("Failed to fulfill linked request:", linkErr);
        }
        setLinkedRequestId(null);
      }
      showToast(`Kategori Jasa "${newJasaCatName.trim()}" berhasil dibuat di sistem.`);
      setIsAddJasaCategoryOpen(false);
      setNewJasaCatName("");
      loadData();
    } catch (err: any) {
      showError(err.message || "Gagal membuat kategori jasa.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateJasaSubcategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newJasaSubName.trim() || !newJasaSubCatId) return;

    try {
      setIsSubmitting(true);
      const res = await taxonomyApi.createSubcategory({
        category_id: newJasaSubCatId,
        name: newJasaSubName.trim(),
      });
      const createdSubId = res.data?.id;
      if (linkedRequestId && createdSubId) {
        try {
          await taxonomyApi.reviewRequest(linkedRequestId, {
            to_status: "FULFILLED",
            fulfilled_node: {
              node_type: "SUBCATEGORY",
              node_id: createdSubId,
            },
          });
        } catch (linkErr) {
          console.warn("Failed to fulfill linked request:", linkErr);
        }
        setLinkedRequestId(null);
      }
      showToast(`Subkategori Jasa "${newJasaSubName.trim()}" berhasil dibuat di sistem.`);
      setIsAddJasaSubOpen(false);
      setNewJasaSubName("");
      loadData();
    } catch (err: any) {
      showError(err.message || "Gagal membuat subkategori jasa.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // =========================================================================
  // ACTIONS: KATEGORI BARANG / PRODUK
  // =========================================================================
  const handleCreateProdukCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProdukCatName.trim()) return;

    try {
      setIsSubmitting(true);
      const res = await taxonomyApi.createCategory({
        master_id: produkMasterId,
        name: newProdukCatName.trim(),
        icon_name: newProdukCatIcon || "Package",
      });
      const createdCatId = res.data?.id;
      if (linkedRequestId && createdCatId) {
        try {
          await taxonomyApi.reviewRequest(linkedRequestId, {
            to_status: "FULFILLED",
            fulfilled_node: {
              node_type: "CATEGORY",
              node_id: createdCatId,
            },
          });
        } catch (linkErr) {
          console.warn("Failed to fulfill linked request:", linkErr);
        }
        setLinkedRequestId(null);
      }
      showToast(`Kategori Barang "${newProdukCatName.trim()}" berhasil dibuat di sistem.`);
      setIsAddProdukCategoryOpen(false);
      setNewProdukCatName("");
      loadData();
    } catch (err: any) {
      showError(err.message || "Gagal membuat kategori barang.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateProdukSubcategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProdukSubName.trim() || !newProdukSubCatId) return;

    try {
      setIsSubmitting(true);
      const res = await taxonomyApi.createSubcategory({
        category_id: newProdukSubCatId,
        name: newProdukSubName.trim(),
      });
      const createdSubId = res.data?.id;
      if (linkedRequestId && createdSubId) {
        try {
          await taxonomyApi.reviewRequest(linkedRequestId, {
            to_status: "FULFILLED",
            fulfilled_node: {
              node_type: "SUBCATEGORY",
              node_id: createdSubId,
            },
          });
        } catch (linkErr) {
          console.warn("Failed to fulfill linked request:", linkErr);
        }
        setLinkedRequestId(null);
      }
      showToast(`Subkategori Barang "${newProdukSubName.trim()}" berhasil dibuat di sistem.`);
      setIsAddProdukSubOpen(false);
      setNewProdukSubName("");
      loadData();
    } catch (err: any) {
      showError(err.message || "Gagal membuat subkategori barang.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // =========================================================================
  // ACTIONS: EDIT & STATUS
  // =========================================================================
  const handleUpdateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCategory || !editCatName.trim()) return;

    try {
      setIsSubmitting(true);
      await taxonomyApi.updateCategory(
        editingCategory.id,
        {
          name: editCatName.trim(),
          icon_name: editCatIcon,
        },
        editingCategory.lock_version
      );
      showToast(`Kategori "${editCatName.trim()}" berhasil diperbarui.`);
      setEditingCategory(null);
      loadData();
    } catch (err: any) {
      showError(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateSubcategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSub || !editSubName.trim()) return;

    try {
      setIsSubmitting(true);
      await taxonomyApi.updateSubcategory(
        editingSub.id,
        {
          name: editSubName.trim(),
        },
        editingSub.lock_version
      );
      showToast(`Subkategori "${editSubName.trim()}" berhasil diperbarui.`);
      setEditingSub(null);
      loadData();
    } catch (err: any) {
      showError(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChangeCategoryStatus = async () => {
    if (!statusCategoryModal) return;

    try {
      setIsSubmitting(true);
      await taxonomyApi.changeCategoryStatus(
        statusCategoryModal.cat.id,
        statusCategoryModal.nextStatus,
        `Diubah ke ${statusCategoryModal.nextStatus} oleh Admin Operasi`,
        statusCategoryModal.cat.lock_version
      );
      showToast(`Status kategori "${statusCategoryModal.cat.name}" berhasil diubah.`);
      setStatusCategoryModal(null);
      loadData();
    } catch (err: any) {
      showError(err.message || "Gagal mengubah status kategori.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChangeSubcategoryStatus = async () => {
    if (!statusSubcategoryModal) return;

    try {
      setIsSubmitting(true);
      await taxonomyApi.changeSubcategoryStatus(
        statusSubcategoryModal.sub.id,
        statusSubcategoryModal.nextStatus,
        `Diubah ke ${statusSubcategoryModal.nextStatus} oleh Admin Operasi`,
        statusSubcategoryModal.sub.lock_version
      );
      showToast(`Status subkategori "${statusSubcategoryModal.sub.name}" berhasil diubah.`);
      setStatusSubcategoryModal(null);
      loadData();
    } catch (err: any) {
      showError(err.message || "Gagal mengubah status subkategori.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteCategory = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!deleteCategoryTarget) return;

    if (!deleteCategoryReason.trim()) {
      setDeleteCategoryError("Alasan penghapusan permanen wajib diisi.");
      return;
    }
    if (deleteCategoryReason.trim().length < 5) {
      setDeleteCategoryError("Alasan penghapusan minimal 5 karakter.");
      return;
    }
    if (deleteCategoryConfirmName.trim().toLowerCase() !== deleteCategoryTarget.name.trim().toLowerCase()) {
      setDeleteCategoryError(`Ketik ulang nama kategori "${deleteCategoryTarget.name}" dengan benar untuk konfirmasi.`);
      return;
    }

    try {
      setIsSubmitting(true);
      setDeleteCategoryError(null);
      await taxonomyApi.deleteCategory(
        deleteCategoryTarget.id,
        deleteCategoryTarget.lock_version,
        deleteCategoryReason.trim()
      );
      showToast(`Kategori "${deleteCategoryTarget.name}" berhasil dihapus.`);
      closeDeleteCategory();
      loadData();
    } catch (err: any) {
      const msg = err.message || "Gagal menghapus kategori. Pastikan tidak ada subkategori atau pesanan terkait.";
      setDeleteCategoryError(msg);
      showError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteSubcategory = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!deleteSubcategoryTarget) return;

    if (!deleteSubcategoryReason.trim()) {
      setDeleteSubcategoryError("Alasan penghapusan permanen wajib diisi.");
      return;
    }
    if (deleteSubcategoryReason.trim().length < 5) {
      setDeleteSubcategoryError("Alasan penghapusan minimal 5 karakter.");
      return;
    }
    if (deleteSubcategoryConfirmName.trim().toLowerCase() !== deleteSubcategoryTarget.name.trim().toLowerCase()) {
      setDeleteSubcategoryError(`Ketik ulang nama subkategori "${deleteSubcategoryTarget.name}" dengan benar untuk konfirmasi.`);
      return;
    }

    try {
      setIsSubmitting(true);
      setDeleteSubcategoryError(null);
      await taxonomyApi.deleteSubcategory(
        deleteSubcategoryTarget.id,
        deleteSubcategoryTarget.lock_version,
        deleteSubcategoryReason.trim()
      );
      showToast(`Subkategori "${deleteSubcategoryTarget.name}" berhasil dihapus.`);
      closeDeleteSubcategory();
      loadData();
    } catch (err: any) {
      const msg = err.message || "Gagal menghapus subkategori. Pastikan tidak ada penawaran katalog terkait.";
      setDeleteSubcategoryError(msg);
      showError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Review Usulan Mitra
  const handleExecuteRequestReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReq) return;

    if (reviewAction === "REJECTED" && !reviewReason.trim()) {
      showError("Alasan penolakan wajib diisi untuk penolakan pengajuan.");
      return;
    }

    if (reviewAction === "APPROVED" && !reviewReason.trim()) {
      showError("Keterangan jadwal kapan ditambahkan ke sistem wajib diisi.");
      return;
    }

    if (reviewAction === "FULFILLED" && !fulfilledNodeId) {
      showError("Pilih node taksonomi resmi yang ditautkan untuk memenuhi pengajuan.");
      return;
    }

    try {
      setIsSubmitting(true);
      await taxonomyApi.reviewRequest(
        selectedReq.id,
        {
          to_status: reviewAction,
          review_reason: reviewReason.trim() || undefined,
          fulfilled_node:
            reviewAction === "FULFILLED"
              ? {
                  node_type: fulfilledNodeType,
                  node_id: fulfilledNodeId,
                }
              : null,
        },
        selectedReq.lock_version
      );

      showToast(
        reviewAction === "APPROVED"
          ? "Pengajuan berhasil disetujui (ACC) & dijadwalkan! Kategori/subkategori belum dibuat hingga Admin menginputnya ke sistem."
          : reviewAction === "PROCESSING"
          ? "Pengajuan ditandai sedang diproses."
          : reviewAction === "FULFILLED"
          ? "Pengajuan berhasil disetujui & ditandai sudah aktif di sistem."
          : "Pengajuan berhasil ditolak."
      );
      setSelectedReq(null);
      setReviewReason("");
      setFulfilledNodeId("");
      loadData();
    } catch (err: any) {
      showError(err.message || "Gagal memproses review pengajuan.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenInputToSystem = (req: ApiCategorySuggestion) => {
    setLinkedRequestId(req.id);
    if (req.request_type === "SUBCATEGORY") {
      if (req.master_code === "JASA") {
        setNewJasaSubCatId(req.proposed_parent_category_id || (jasaCategories[0]?.id || ""));
        setNewJasaSubName(req.suggested_name);
        setIsAddJasaSubOpen(true);
      } else {
        setNewProdukSubCatId(req.proposed_parent_category_id || (produkCategories[0]?.id || ""));
        setNewProdukSubName(req.suggested_name);
        setIsAddProdukSubOpen(true);
      }
    } else {
      if (req.master_code === "JASA") {
        setNewJasaCatName(req.suggested_name);
        setIsAddJasaCategoryOpen(true);
      } else {
        setNewProdukCatName(req.suggested_name);
        setIsAddProdukCategoryOpen(true);
      }
    }
  };

  // =========================================================================
  // BRAND ACTIONS (CRUD & STATUS)
  // =========================================================================
  const handleOpenAddBrand = () => {
    setBrandFormName("");
    setBrandFormLogo("");
    setBrandFormDesc("");
    setBrandFormStatus("ACTIVE");
    setIsAddBrandOpen(true);
  };

  const handleOpenEditBrand = (brand: ApiBrand) => {
    setEditingBrand(brand);
    setBrandFormName(brand.name);
    setBrandFormLogo(brand.logo_url || brand.logoUrl || "");
    setBrandFormDesc(brand.description || "");
    setBrandFormStatus(brand.status);
  };

  const handleCreateBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!brandFormName.trim()) {
      showError("Nama merek wajib diisi.");
      return;
    }
    try {
      setIsSubmitting(true);
      await taxonomyApi.createBrand({
        name: brandFormName.trim(),
        logo_url: brandFormLogo.trim() || undefined,
        description: brandFormDesc.trim() || undefined,
        status: brandFormStatus,
      });
      showToast(`Merek "${brandFormName}" berhasil ditambahkan ke direktori resmi!`);
      setIsAddBrandOpen(false);
      loadData();
    } catch (err: any) {
      showError(err.message || "Gagal menambahkan merek.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBrand || !brandFormName.trim()) {
      showError("Nama merek wajib diisi.");
      return;
    }
    try {
      setIsSubmitting(true);
      await taxonomyApi.updateBrand(editingBrand.id, {
        name: brandFormName.trim(),
        logo_url: brandFormLogo.trim() || undefined,
        description: brandFormDesc.trim() || undefined,
        status: brandFormStatus,
      });
      showToast(`Merek "${brandFormName}" berhasil diperbarui!`);
      setEditingBrand(null);
      loadData();
    } catch (err: any) {
      showError(err.message || "Gagal memperbarui merek.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleBrandStatus = async (brand: ApiBrand) => {
    const nextStatus = brand.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    try {
      setIsSubmitting(true);
      await taxonomyApi.updateBrand(brand.id, { status: nextStatus });
      showToast(`Status merek "${brand.name}" berhasil diubah menjadi ${nextStatus === "ACTIVE" ? "Aktif" : "Nonaktif"}.`);
      loadData();
    } catch (err: any) {
      showError(err.message || "Gagal mengubah status merek.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteBrand = async () => {
    if (!deleteBrandTarget) return;
    try {
      setIsSubmitting(true);
      await taxonomyApi.deleteBrand(deleteBrandTarget.id);
      showToast(`Merek "${deleteBrandTarget.name}" berhasil dihapus.`);
      setDeleteBrandTarget(null);
      loadData();
    } catch (err: any) {
      showError(err.message || "Gagal menghapus merek.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 font-body pb-20">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-20 right-6 z-50 p-4 rounded-2xl bg-slate-900 text-white shadow-xl flex items-center gap-3 animate-in fade-in slide-in-from-top-2 text-xs font-semibold">
          <CheckCircle size={20} className="text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Error Notification */}
      {errorMessage && (
        <div className="fixed top-20 right-6 z-50 p-4 rounded-2xl bg-rose-900 text-white shadow-xl flex items-center gap-3 animate-in fade-in slide-in-from-top-2 text-xs font-semibold">
          <XCircle size={20} className="text-rose-300" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Page Header */}
      <PageHeader
        title="Manajemen Kategori dan Sub Kategori"
        description="Kelola kategori dan subkategori layanan jasa serta produk & barang resmi platform SERVIO secara mandiri."
        breadcrumbs={[
          { label: "Operations", href: "/admin/dashboard" },
          { label: "Kategori dan Sub Kategori", href: "/admin/taxonomy" },
        ]}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={handleManualRefresh}
            disabled={isLoading || isRefreshing}
            className="flex items-center gap-2 border-slate-200 bg-white hover:bg-slate-50 text-slate-700 shadow-servio-sm font-bold cursor-pointer"
          >
            <ArrowsClockwise
              size={16}
              className={`${isRefreshing || isLoading ? "animate-spin text-[#0F4C81]" : "text-slate-600"}`}
            />
            <span>{isRefreshing || isLoading ? "Memperbarui..." : "Perbarui Data"}</span>
          </Button>
        }
      />

      {/* 4 TAB UTAMA: JASA, PRODUK, PENGAJUAN, AUDIT */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200/80 pb-2">
        <button
          type="button"
          onClick={() => {
            setMainTab("JASA");
            setSubTab("CATEGORY");
          }}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
            mainTab === "JASA"
              ? "bg-[#0F4C81] text-white shadow-xs"
              : "bg-white border border-slate-200 text-slate-600 hover:text-slate-900"
          }`}
        >
          <Wrench size={16} weight={mainTab === "JASA" ? "fill" : "bold"} />
          <span>Layanan Jasa ({jasaCategories.length})</span>
          {taxonomyStats.jasa.totalInactive > 0 && (
            <span
              className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold ${
                mainTab === "JASA"
                  ? "bg-amber-400 text-slate-950"
                  : "bg-amber-100 text-amber-900 border border-amber-300"
              }`}
              title={`${taxonomyStats.jasa.totalInactive} item jasa nonaktif`}
            >
              {taxonomyStats.jasa.totalInactive} nonaktif
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setMainTab("PRODUK");
            setSubTab("CATEGORY");
          }}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
            mainTab === "PRODUK"
              ? "bg-[#0F4C81] text-white shadow-xs"
              : "bg-white border border-slate-200 text-slate-600 hover:text-slate-900"
          }`}
        >
          <Package size={16} weight={mainTab === "PRODUK" ? "fill" : "bold"} />
          <span>Produk &amp; Barang ({produkCategories.length})</span>
          {taxonomyStats.produk.totalInactive > 0 && (
            <span
              className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold ${
                mainTab === "PRODUK"
                  ? "bg-amber-400 text-slate-950"
                  : "bg-amber-100 text-amber-900 border border-amber-300"
              }`}
              title={`${taxonomyStats.produk.totalInactive} item barang nonaktif`}
            >
              {taxonomyStats.produk.totalInactive} nonaktif
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setMainTab("REQUESTS")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
            mainTab === "REQUESTS"
              ? "bg-[#0F4C81] text-white shadow-xs"
              : "bg-white border border-slate-200 text-slate-600 hover:text-slate-900"
          }`}
        >
          <PaperPlaneTilt size={16} weight={mainTab === "REQUESTS" ? "fill" : "bold"} />
          <span>Pengajuan Mitra ({requests.length})</span>
          {pendingRequestsCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-900 text-[11px] font-black">
              {pendingRequestsCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setMainTab("BRANDS")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
            mainTab === "BRANDS"
              ? "bg-[#0F4C81] text-white shadow-xs"
              : "bg-white border border-slate-200 text-slate-600 hover:text-slate-900"
          }`}
        >
          <Tag size={16} weight={mainTab === "BRANDS" ? "fill" : "bold"} />
          <span>Merek Produk ({brands.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setMainTab("AUDIT")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
            mainTab === "AUDIT"
              ? "bg-[#0F4C81] text-white shadow-xs"
              : "bg-white border border-slate-200 text-slate-600 hover:text-slate-900"
          }`}
        >
          <ClipboardText size={16} weight={mainTab === "AUDIT" ? "fill" : "bold"} />
          <span>Audit Log</span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* KONTEN TAB: JASA ATAU PRODUK                                             */}
      {/* ========================================================================= */}
      {(mainTab === "JASA" || mainTab === "PRODUK") && (
        <div className="space-y-4">
          {/* Sub-Tab Selector, Status Filter & Tombol Tambah */}
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-200/80 shadow-xs">
            {/* Bagian Kiri: Sub-Tab Switcher & Status Filter Segmented Controls */}
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Sub-Tab Switcher */}
              <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setSubTab("CATEGORY")}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    subTab === "CATEGORY"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Kategori {mainTab === "JASA" ? "Jasa" : "Barang"} (
                  {mainTab === "JASA" ? jasaCategories.length : produkCategories.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSubTab("SUBCATEGORY")}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    subTab === "SUBCATEGORY"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Sub Kategori {mainTab === "JASA" ? "Jasa" : "Barang"} (
                  {mainTab === "JASA" ? jasaSubcategories.length : produkSubcategories.length})
                </button>
              </div>

              {/* Status Segmented Tabs: Semua | Aktif | Nonaktif */}
              <div className="flex items-center gap-1 bg-slate-100/90 p-1 rounded-xl border border-slate-200/60">
                <button
                  type="button"
                  onClick={() => setStatusFilter("ALL")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    statusFilter === "ALL"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <span>Semua</span>
                  <span className="text-[11px] px-1.5 py-0.2 rounded-full bg-slate-200 text-slate-700">
                    {currentTabCounts.total}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter("ACTIVE")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    statusFilter === "ACTIVE"
                      ? "bg-white text-emerald-700 shadow-xs ring-1 ring-emerald-500/20"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                  <span>Aktif</span>
                  <span className="text-[11px] px-1.5 py-0.2 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
                    {currentTabCounts.active}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter("INACTIVE")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    statusFilter === "INACTIVE"
                      ? "bg-amber-500 text-slate-950 shadow-xs ring-1 ring-amber-500/30"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${statusFilter === "INACTIVE" ? "bg-slate-950" : "bg-amber-500"}`}></span>
                  <span>Nonaktif</span>
                  <span
                    className={`text-[11px] px-1.5 py-0.2 rounded-full font-bold ${
                      statusFilter === "INACTIVE"
                        ? "bg-slate-950/20 text-slate-950"
                        : currentTabCounts.inactive > 0
                        ? "bg-amber-200 text-amber-900 font-extrabold"
                        : "bg-slate-200 text-slate-500"
                    }`}
                  >
                    {currentTabCounts.inactive}
                  </span>
                </button>
              </div>
            </div>

            {/* Search Input & Action Buttons */}
            <div className="flex items-center gap-2">
              <div className="relative w-full sm:w-56">
                <MagnifyingGlass size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-muted" />
                <input
                  type="text"
                  placeholder="Cari nama..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-base sm:text-sm font-medium"
                />
              </div>

              {/* Tombol Refresh Cepat */}
              <button
                type="button"
                onClick={handleManualRefresh}
                disabled={isLoading || isRefreshing}
                className="p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-[#0F4C81] hover:bg-slate-50 transition cursor-pointer shrink-0 disabled:opacity-50"
                title="Refresh / Perbarui Data Taksonomi"
              >
                <ArrowsClockwise
                  size={16}
                  className={isRefreshing || isLoading ? "animate-spin text-[#0F4C81]" : ""}
                />
              </button>

              {/* Tombol Tambah Kategori / Sub Kategori */}
              {mainTab === "JASA" && subTab === "CATEGORY" && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setIsAddJasaCategoryOpen(true)}
                  className="flex items-center gap-1.5 shrink-0"
                >
                  <Plus size={16} weight="bold" />
                  <span>Tambah Kategori Jasa</span>
                </Button>
              )}

              {mainTab === "JASA" && subTab === "SUBCATEGORY" && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setIsAddJasaSubOpen(true)}
                  className="flex items-center gap-1.5 shrink-0"
                >
                  <Plus size={16} weight="bold" />
                  <span>Tambah Sub Kategori Jasa</span>
                </Button>
              )}

              {mainTab === "PRODUK" && subTab === "CATEGORY" && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setIsAddProdukCategoryOpen(true)}
                  className="flex items-center gap-1.5 shrink-0"
                >
                  <Plus size={16} weight="bold" />
                  <span>Tambah Kategori Barang</span>
                </Button>
              )}

              {mainTab === "PRODUK" && subTab === "SUBCATEGORY" && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setIsAddProdukSubOpen(true)}
                  className="flex items-center gap-1.5 shrink-0"
                >
                  <Plus size={16} weight="bold" />
                  <span>Tambah Sub Kategori Barang</span>
                </Button>
              )}
            </div>
          </div>

          {/* TABEL: DAFTAR KATEGORI */}
          {subTab === "CATEGORY" && (
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200/80 text-slate-500 font-bold uppercase tracking-wider text-[11px]">
                    <tr>
                      <th className="py-3.5 px-4">Nama Kategori</th>
                      <th className="py-3.5 px-4 text-center">Ikon</th>
                      <th className="py-3.5 px-4">Kode Taksonomi</th>
                      <th className="py-3.5 px-4 text-center">Sub Kategori Terdaftar</th>
                      <th className="py-3.5 px-4 text-center">Status</th>
                      <th className="py-3.5 px-4 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {displayedCategories.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-neutral-muted font-semibold space-y-2">
                          <p>
                            {statusFilter === "INACTIVE"
                              ? `Tidak ada kategori ${mainTab.toLowerCase()} yang berstatus nonaktif saat ini.`
                              : statusFilter === "ACTIVE"
                              ? `Tidak ada kategori ${mainTab.toLowerCase()} yang aktif.`
                              : isLoading
                              ? "Memuat kategori..."
                              : `Belum ada kategori ${mainTab.toLowerCase()}.`}
                          </p>
                          {statusFilter !== "ALL" && (
                            <button
                              type="button"
                              onClick={() => setStatusFilter("ALL")}
                              className="text-xs text-[#0F4C81] hover:underline font-bold cursor-pointer inline-block mt-1"
                            >
                              Tampilkan Semua Kategori
                            </button>
                          )}
                        </td>
                      </tr>
                    ) : (
                      displayedCategories.map((cat) => {
                        const IconComponent = CATEGORY_ICON_MAP[cat.icon_name || ""] || Folder;
                        const childCount = subcategories.filter((s) => s.category_id === cat.id).length;
                        const isInactive = cat.status !== "ACTIVE";

                        return (
                          <tr
                            key={cat.id}
                            className={`transition ${
                              isInactive
                                ? "bg-amber-50/20 hover:bg-amber-50/40 text-slate-600"
                                : "hover:bg-slate-50/60"
                            }`}
                          >
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-2.5">
                                <span className={`p-2 rounded-xl border shrink-0 flex items-center justify-center ${
                                  isInactive
                                    ? "bg-slate-100 text-slate-500 border-slate-200"
                                    : "bg-sky-50 text-[#0F4C81] border-sky-200"
                                }`}>
                                  <CategoryIconRenderer
                                    iconName={cat.icon_name}
                                    categoryName={cat.name}
                                    size={18}
                                    weight="duotone"
                                  />
                                </span>
                                <div>
                                  <span className={`font-bold text-sm ${isInactive ? "text-slate-700" : "text-slate-900"}`}>
                                    {cat.name}
                                  </span>
                                  {isInactive && (
                                    <span className="ml-2 text-[11px] text-amber-700 font-semibold">
                                      (Disembunyikan dari publik)
                                    </span>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-center">
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-mono text-[11px] max-w-[140px] truncate">
                                <CategoryIconRenderer iconName={cat.icon_name} categoryName={cat.name} size={15} />
                                <span className="truncate">
                                  {isCustomImageIcon(cat.icon_name) ? "Foto Kustom" : cat.icon_name || (mainTab === "JASA" ? "Wrench" : "Package")}
                                </span>
                              </span>
                            </td>
                            <td className="py-3.5 px-4 font-mono text-[11px] text-slate-600">{cat.code}</td>
                            <td className="py-3.5 px-4 text-center font-bold text-slate-700">{childCount}</td>
                            <td className="py-3.5 px-4 text-center">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                                  cat.status === "ACTIVE"
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                    : "bg-amber-50 text-amber-800 border-amber-300 font-extrabold"
                                }`}
                              >
                                {cat.status === "ACTIVE" ? "Aktif" : "Nonaktif"}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingCategory(cat);
                                    setEditCatName(cat.name);
                                    setEditCatIcon(cat.icon_name || (cat.master_code === "JASA" ? "Wrench" : "Package"));
                                  }}
                                  className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 cursor-pointer"
                                  title="Edit Kategori"
                                >
                                  <PencilSimple size={14} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setStatusCategoryModal({
                                      cat,
                                      nextStatus: cat.status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
                                    })
                                  }
                                  className={`p-1.5 rounded-lg border text-xs font-bold flex items-center gap-1 transition cursor-pointer ${
                                    cat.status === "ACTIVE"
                                      ? "border-amber-200 text-amber-700 hover:bg-amber-50"
                                      : "border-emerald-300 text-emerald-700 hover:bg-emerald-50 bg-emerald-50/40"
                                  }`}
                                  title={cat.status === "ACTIVE" ? "Nonaktifkan Kategori" : "Aktifkan Kembali Kategori"}
                                >
                                  {cat.status === "ACTIVE" ? (
                                    <ToggleRight size={16} weight="fill" />
                                  ) : (
                                    <ToggleLeft size={16} className="text-emerald-600" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openDeleteCategory(cat)}
                                  className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 hover:text-rose-800 cursor-pointer"
                                  title="Hapus Kategori"
                                >
                                  <Trash size={14} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* PENGELOMPOKAN SUB KATEGORI PER KATEGORI INDUK */}
          {subTab === "SUBCATEGORY" && (
            <div className="space-y-4">
              {groupedSubcategories.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center text-neutral-muted font-semibold shadow-xs space-y-2">
                  <p>
                    {statusFilter === "INACTIVE"
                      ? `Tidak ada subkategori ${mainTab.toLowerCase()} yang berstatus nonaktif saat ini.`
                      : statusFilter === "ACTIVE"
                      ? `Tidak ada subkategori ${mainTab.toLowerCase()} yang aktif.`
                      : isLoading
                      ? "Memuat subkategori..."
                      : `Tidak ada subkategori ${mainTab.toLowerCase()} yang ditemukan.`}
                  </p>
                  {statusFilter !== "ALL" && (
                    <button
                      type="button"
                      onClick={() => setStatusFilter("ALL")}
                      className="text-xs text-[#0F4C81] hover:underline font-bold cursor-pointer inline-block mt-1"
                    >
                      Tampilkan Semua Subkategori
                    </button>
                  )}
                </div>
              ) : (
                groupedSubcategories.map(({ category: cat, subcategories: subs }) => {
                  const IconComponent = CATEGORY_ICON_MAP[cat.icon_name || ""] || Folder;
                  const isCatInactive = cat.status !== "ACTIVE";
                  return (
                    <div
                      key={cat.id}
                      className={`bg-white rounded-2xl border shadow-xs overflow-hidden transition-all hover:border-slate-300 ${
                        isCatInactive ? "border-amber-200/80 bg-amber-50/10" : "border-slate-200/80"
                      }`}
                    >
                      {/* Header Kategori Induk */}
                      <div className="bg-slate-50/80 px-5 py-3.5 border-b border-slate-200/80 flex items-center justify-between flex-wrap gap-2">
                        <div className="flex items-center gap-3">
                          <span className={`p-2.5 rounded-xl border shadow-servio-sm shrink-0 flex items-center justify-center ${
                            isCatInactive ? "bg-slate-100 text-slate-500 border-slate-200" : "bg-white text-[#0F4C81] border-slate-200/90"
                          }`}>
                            <CategoryIconRenderer
                              iconName={cat.icon_name}
                              categoryName={cat.name}
                              size={20}
                              weight="duotone"
                            />
                          </span>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className={`font-bold text-sm tracking-tight ${isCatInactive ? "text-slate-700" : "text-slate-900"}`}>{cat.name}</h3>
                              {cat.code && <span className="font-mono text-[11px] text-neutral-muted font-semibold">({cat.code})</span>}
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                                  cat.status === "ACTIVE"
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                    : "bg-amber-50 text-amber-800 border-amber-300 font-extrabold"
                                }`}
                              >
                                {cat.status === "ACTIVE" ? "Kategori Aktif" : "Kategori Nonaktif"}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              {subs.length} Sub Kategori Terdaftar di bawah kategori ini
                            </p>
                          </div>
                        </div>

                        {/* Tombol Cepat: Tambah Sub Kategori ke Kategori Ini */}
                        {cat.id !== "other" && (
                          <button
                            type="button"
                            onClick={() => {
                              if (mainTab === "JASA") {
                                setNewJasaSubCatId(cat.id);
                                setNewJasaSubName("");
                                setIsAddJasaSubOpen(true);
                              } else {
                                setNewProdukSubCatId(cat.id);
                                setNewProdukSubName("");
                                setIsAddProdukSubOpen(true);
                              }
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-[#0F4C81] hover:bg-sky-50/70 hover:border-sky-300 font-bold text-xs shadow-servio-sm transition cursor-pointer"
                          >
                            <Plus size={14} weight="bold" />
                            <span>Tambah Sub ke {cat.name}</span>
                          </button>
                        )}
                      </div>

                      {/* Tabel Sub Kategori dalam Kategori Induk */}
                      {subs.length === 0 ? (
                        <div className="p-6 text-center text-neutral-muted text-xs font-medium bg-slate-50/30">
                          Belum ada subkategori pada kategori <span className="font-bold text-slate-600">{cat.name}</span>. Klik tombol di atas untuk menambahkan.
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50/50 border-b border-slate-100 text-neutral-muted font-bold uppercase tracking-wider text-[11px]">
                              <tr>
                                <th className="py-2.5 px-5">Nama Sub Kategori</th>
                                <th className="py-2.5 px-4">Kode Taksonomi</th>
                                <th className="py-2.5 px-4 text-center">Status</th>
                                <th className="py-2.5 px-5 text-right">Aksi</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 font-medium">
                              {subs.map((sub) => {
                                const isSubInactive = sub.status !== "ACTIVE";
                                return (
                                  <tr
                                    key={sub.id}
                                    className={`transition ${
                                      isSubInactive
                                        ? "bg-amber-50/20 hover:bg-amber-50/40 text-slate-600"
                                        : "hover:bg-slate-50/60"
                                    }`}
                                  >
                                    <td className="py-3 px-5">
                                      <div className="flex items-center gap-2.5">
                                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isSubInactive ? "bg-amber-400" : "bg-slate-300"}`}></span>
                                        <div>
                                          <span className={`font-bold text-sm ${isSubInactive ? "text-slate-700" : "text-slate-900"}`}>{sub.name}</span>
                                          {isSubInactive && (
                                            <span className="ml-2 text-[11px] text-amber-700 font-semibold">
                                              (Disembunyikan dari publik)
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    </td>
                                    <td className="py-3 px-4 font-mono text-[11px] text-slate-600">{sub.code}</td>
                                    <td className="py-3 px-4 text-center">
                                      <span
                                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                                          sub.status === "ACTIVE"
                                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                            : "bg-amber-50 text-amber-800 border-amber-300 font-extrabold"
                                        }`}
                                      >
                                        {sub.status === "ACTIVE" ? "Aktif" : "Nonaktif"}
                                      </span>
                                    </td>
                                    <td className="py-3 px-5 text-right">
                                      <div className="flex items-center justify-end gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setEditingSub(sub);
                                            setEditSubName(sub.name);
                                          }}
                                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition cursor-pointer"
                                          title="Edit Sub Kategori"
                                        >
                                          <PencilSimple size={14} />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setStatusSubcategoryModal({
                                              sub,
                                              nextStatus: sub.status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
                                            })
                                          }
                                          className={`p-1.5 rounded-lg border text-xs font-bold flex items-center gap-1 transition cursor-pointer ${
                                            sub.status === "ACTIVE"
                                              ? "border-amber-200 text-amber-700 hover:bg-amber-50"
                                              : "border-emerald-300 text-emerald-700 hover:bg-emerald-50 bg-emerald-50/40"
                                          }`}
                                          title={sub.status === "ACTIVE" ? "Nonaktifkan Sub Kategori" : "Aktifkan Kembali Sub Kategori"}
                                        >
                                          {sub.status === "ACTIVE" ? (
                                            <ToggleRight size={16} weight="fill" />
                                          ) : (
                                            <ToggleLeft size={16} className="text-emerald-600" />
                                          )}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => openDeleteSubcategory(sub)}
                                          className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 hover:text-rose-800 transition cursor-pointer"
                                          title="Hapus Sub Kategori"
                                        >
                                          <Trash size={14} />
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      <TaxonomyGovernanceTabs
        REQUEST_FILTER_OPTIONS={REQUEST_FILTER_OPTIONS}
        handleOpenInputToSystem={handleOpenInputToSystem}
        handleOpenAddBrand={handleOpenAddBrand}
        handleOpenEditBrand={handleOpenEditBrand}
        handleToggleBrandStatus={handleToggleBrandStatus}
        mainTab={mainTab}
        brandSearchQuery={brandSearchQuery}
        setBrandSearchQuery={setBrandSearchQuery}
        brandStatusFilter={brandStatusFilter}
        setBrandStatusFilter={setBrandStatusFilter}
        requestStatusFilter={requestStatusFilter}
        setRequestStatusFilter={setRequestStatusFilter}
        requests={requests}
        auditLogs={auditLogs}
        brands={brands}
        setDeleteBrandTarget={setDeleteBrandTarget}
        setSelectedReq={setSelectedReq}
        setReviewAction={setReviewAction}
        setReviewReason={setReviewReason}
        setFulfilledNodeType={setFulfilledNodeType}
        setFulfilledNodeId={setFulfilledNodeId}
      />
      {/* ========================================================================= */}
      <TaxonomyCrudModals
        closeDeleteCategory={closeDeleteCategory}
        closeDeleteSubcategory={closeDeleteSubcategory}
        jasaCategories={jasaCategories}
        produkCategories={produkCategories}
        handleCreateJasaCategory={handleCreateJasaCategory}
        handleCreateJasaSubcategory={handleCreateJasaSubcategory}
        handleCreateProdukCategory={handleCreateProdukCategory}
        handleCreateProdukSubcategory={handleCreateProdukSubcategory}
        handleUpdateCategory={handleUpdateCategory}
        handleUpdateSubcategory={handleUpdateSubcategory}
        handleChangeCategoryStatus={handleChangeCategoryStatus}
        handleChangeSubcategoryStatus={handleChangeSubcategoryStatus}
        handleDeleteCategory={handleDeleteCategory}
        handleDeleteSubcategory={handleDeleteSubcategory}
        handleExecuteRequestReview={handleExecuteRequestReview}
        handleCreateBrand={handleCreateBrand}
        handleUpdateBrand={handleUpdateBrand}
        handleDeleteBrand={handleDeleteBrand}
        isAddBrandOpen={isAddBrandOpen}
        setIsAddBrandOpen={setIsAddBrandOpen}
        editingBrand={editingBrand}
        setEditingBrand={setEditingBrand}
        deleteBrandTarget={deleteBrandTarget}
        setDeleteBrandTarget={setDeleteBrandTarget}
        brandFormName={brandFormName}
        setBrandFormName={setBrandFormName}
        brandFormLogo={brandFormLogo}
        setBrandFormLogo={setBrandFormLogo}
        brandFormDesc={brandFormDesc}
        setBrandFormDesc={setBrandFormDesc}
        brandFormStatus={brandFormStatus}
        setBrandFormStatus={setBrandFormStatus}
        isAddJasaCategoryOpen={isAddJasaCategoryOpen}
        setIsAddJasaCategoryOpen={setIsAddJasaCategoryOpen}
        newJasaCatName={newJasaCatName}
        setNewJasaCatName={setNewJasaCatName}
        newJasaCatIcon={newJasaCatIcon}
        setNewJasaCatIcon={setNewJasaCatIcon}
        isAddJasaSubOpen={isAddJasaSubOpen}
        setIsAddJasaSubOpen={setIsAddJasaSubOpen}
        newJasaSubCatId={newJasaSubCatId}
        setNewJasaSubCatId={setNewJasaSubCatId}
        newJasaSubName={newJasaSubName}
        setNewJasaSubName={setNewJasaSubName}
        isAddProdukCategoryOpen={isAddProdukCategoryOpen}
        setIsAddProdukCategoryOpen={setIsAddProdukCategoryOpen}
        newProdukCatName={newProdukCatName}
        setNewProdukCatName={setNewProdukCatName}
        newProdukCatIcon={newProdukCatIcon}
        setNewProdukCatIcon={setNewProdukCatIcon}
        isAddProdukSubOpen={isAddProdukSubOpen}
        setIsAddProdukSubOpen={setIsAddProdukSubOpen}
        newProdukSubCatId={newProdukSubCatId}
        setNewProdukSubCatId={setNewProdukSubCatId}
        newProdukSubName={newProdukSubName}
        setNewProdukSubName={setNewProdukSubName}
        editingCategory={editingCategory}
        setEditingCategory={setEditingCategory}
        editCatName={editCatName}
        setEditCatName={setEditCatName}
        editCatIcon={editCatIcon}
        setEditCatIcon={setEditCatIcon}
        editingSub={editingSub}
        setEditingSub={setEditingSub}
        editSubName={editSubName}
        setEditSubName={setEditSubName}
        statusCategoryModal={statusCategoryModal}
        setStatusCategoryModal={setStatusCategoryModal}
        statusSubcategoryModal={statusSubcategoryModal}
        setStatusSubcategoryModal={setStatusSubcategoryModal}
        deleteCategoryTarget={deleteCategoryTarget}
        deleteCategoryReason={deleteCategoryReason}
        setDeleteCategoryReason={setDeleteCategoryReason}
        deleteCategoryConfirmName={deleteCategoryConfirmName}
        setDeleteCategoryConfirmName={setDeleteCategoryConfirmName}
        deleteCategoryError={deleteCategoryError}
        setDeleteCategoryError={setDeleteCategoryError}
        deleteSubcategoryTarget={deleteSubcategoryTarget}
        deleteSubcategoryReason={deleteSubcategoryReason}
        setDeleteSubcategoryReason={setDeleteSubcategoryReason}
        deleteSubcategoryConfirmName={deleteSubcategoryConfirmName}
        setDeleteSubcategoryConfirmName={setDeleteSubcategoryConfirmName}
        deleteSubcategoryError={deleteSubcategoryError}
        setDeleteSubcategoryError={setDeleteSubcategoryError}
        selectedReq={selectedReq}
        setSelectedReq={setSelectedReq}
        reviewAction={reviewAction}
        setReviewAction={setReviewAction}
        reviewReason={reviewReason}
        setReviewReason={setReviewReason}
        isSubmitting={isSubmitting}
      />
    </div>
  );
}
