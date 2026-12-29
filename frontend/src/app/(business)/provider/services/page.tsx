"use client";

import React, { Suspense, useState, useMemo, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { useAutoRefresh } from "@/hooks/useAutoRefresh";
import { useSearchParams, useRouter } from "next/navigation";
import { useDomainRepository } from "@/lib/repository/domainRepository";
import { useActiveRole } from "@/context/RoleContext";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { DataTable, DataTableColumn } from "@/components/ui/DataTable";
import { ServicePerformanceTab } from "@/components/provider/ServicePerformanceTab";
import { TaxonomyRequestTab } from "@/components/provider/TaxonomyRequestTab";
import {
  ProviderServiceInspectModal,
  ProviderServiceArchiveModal,
  ProviderServiceFeedbackModal,
} from "@/components/provider/services/ProviderServiceDialogModals";
import { ProviderAddServiceModal } from "@/components/provider/services/ProviderAddServiceModal";
import { ProviderEditServiceModal } from "@/components/provider/services/ProviderEditServiceModal";
import { ProviderServiceCatalogTab } from "@/components/provider/services/ProviderServiceCatalogTab";
import {
  providerServiceApi,
  providerWarrantyApi,
  taxonomyApi,
  serviceDefinitionApi,
  normalizeServiceName,
  sanitizeServiceDisplayName,
  ApiProviderMasterService,
  OFFICIAL_CITIES,
} from "@/lib/servioApi";
import { useAfterSales } from "@/features/afterSales/useAfterSales";
import {
  Wrench,
  Plus,
  PencilSimple,
  CheckCircle,
  ToggleLeft,
  ToggleRight,
  MagnifyingGlass,
  ArrowRight,
  MapPin,
  Clock,
  Info,
  CurrencyCircleDollar,
  Sparkle,
  Folder,
  House,
  Car,
  TreeStructure,
  GearSix,
  Check,
  ShieldCheck,
  Funnel,
  Table,
  SquaresFour,
  Eye,
  Copy,
  CalendarBlank,
  Code,
  X,
  UploadSimple,
  Images,
  Trash,
  Star,
  WarningCircle,
  Power,
  Archive,
  ArrowCounterClockwise,
  ArrowsClockwise,
  XCircle,
  ArrowSquareOut,
  Lock,
} from "@phosphor-icons/react";
import { ProviderMasterService, ProviderServiceMethod } from "@/types/domain";

export interface ExtendedProviderMasterService extends ProviderMasterService {
  serviceDefinitionId?: string;
  canonicalName?: string;
  priceModel?: string;
  currency?: string;
  surveyAvailability?: string;
  surveyRequirement?: string;
  surveyFeeModel?: string;
  durationMin?: number | null;
  durationMax?: number | null;
  durationUnit?: string | null;
  coverageCityCodes?: string[];
  includedItems?: string[];
  excludedItems?: string[];
  customerRequirements?: string[];
  media?: { id: string; url: string; is_primary?: boolean; sort_order?: number }[];
  thumbnailUrl?: string;
  lockVersion?: number;
  rawOffering?: any;
}


function getCategoryIcon(catId: string, catName?: string) {
  const target = `${catId} ${catName || ""}`.toLowerCase();
  if (target.includes("repair") || target.includes("teknik") || target.includes("perbaikan")) return Wrench;
  if (target.includes("home") || target.includes("building") || target.includes("bangunan") || target.includes("rumah")) return House;
  if (target.includes("clean") || target.includes("kebersihan")) return Sparkle;
  if (target.includes("maint") || target.includes("perawatan")) return GearSix;
  if (target.includes("env") || target.includes("lingkungan") || target.includes("taman")) return TreeStructure;
  if (target.includes("auto") || target.includes("otomotif") || target.includes("kendaraan")) return Car;
  return Folder;
}

function ProviderServiceOfferingsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const repo = useDomainRepository();
  const { user } = useActiveRole();

  const currentProviderId = user.id || "usr-prov-001";
  const currentProviderName = user.organizationName || user.name || "PT Servio Mandiri Teknik";

  const [pageTab, setPageTab] = useState<"katalog" | "performa" | "usulan">(() => {
    const t = searchParams.get("tab");
    if (t === "performa") return "performa";
    if (t === "usulan" || t === "taxonomy") return "usulan";
    return "katalog";
  });

  useEffect(() => {
    const t = searchParams.get("tab");
    if (t === "performa") setPageTab("performa");
    else if (t === "usulan" || t === "taxonomy") setPageTab("usulan");
  }, [searchParams]);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>("ALL");
  const [selectedSubcategoryFilter, setSelectedSubcategoryFilter] = useState<string>("ALL");
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>("ALL");
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Canonical API State
  const [apiServices, setApiServices] = useState<ApiProviderMasterService[]>([]);
  const [apiServiceDefinitions, setApiServiceDefinitions] = useState<
    { id: string; code?: string; name: string; normalized_name: string; category_id: string; subcategory_id: string; description?: string; status: string }[]
  >([]);
  const [apiCategories, setApiCategories] = useState<{ id: string; name: string; code?: string; status: string }[]>([]);
  const [apiSubcategories, setApiSubcategories] = useState<{ id: string; categoryId: string; categoryName?: string; name: string; code?: string; status: string }[]>([]);
  const [apiWarrantyDurations, setApiWarrantyDurations] = useState<{ id: string; durationDays: number; status: string }[]>([]);
  const [apiStoreActive, setApiStoreActive] = useState<boolean | null>(null);
  const [isLoadingServices, setIsLoadingServices] = useState(true);
  const [authWarning, setAuthWarning] = useState<string | null>(null);

  // After-Sales Phase 07 Preset Integration
  const { warrantyPresets } = useAfterSales();
  const activeProviderPresets = useMemo(() => {
    return (warrantyPresets || []).filter(
      (p: any) =>
        (p.organizationType === "PROVIDER" ||
          p.organizationId === "0740d857-b665-4191-aaf5-d7dd3611dc1d" ||
          p.organizationId === currentProviderId ||
          (p.organizationId && p.organizationId.toLowerCase().includes("prov"))) &&
        p.isActive
    );
  }, [warrantyPresets, currentProviderId]);
  const [selectedServicePresetId, setSelectedServicePresetId] = useState<string>("preset-prov-01");
  const [editSelectedServicePresetId, setEditSelectedServicePresetId] = useState<string>("preset-prov-01");

  // View Mode: Table (Analitik & Rapi) by default, Grid as option
  const [viewMode, setViewMode] = useState<"TABLE" | "GRID">("TABLE");
  const [inspectingService, setInspectingService] = useState<ExtendedProviderMasterService | null>(null);
  const [inspectTab, setInspectTab] = useState<"ANALYSIS" | "JSON">("ANALYSIS");
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const getCityInfo = (code: string) => {
    return OFFICIAL_CITIES.find((c) => c.code === code) || { code, name: code, province: "Indonesia" };
  };

  const handleCopy = (text: string, label: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(text);
    }
    setCopiedField(label);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return "-";
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return dateStr;
    }
  };

  const fetchCanonicalData = useCallback(async (silent = false) => {
    try {
      if (!silent) setIsLoadingServices(true);
      setAuthWarning(null);
      const [svcRes, defRes, catRes, subRes, warRes] = await Promise.allSettled([
        providerServiceApi.list(),
        serviceDefinitionApi.list(),
        taxonomyApi.getCategories({ master: "JASA", status: "ACTIVE" }),
        taxonomyApi.getSubcategories({ master: "JASA", status: "ACTIVE" }),
        providerWarrantyApi.getSettings(),
      ]);

      if (svcRes.status === "fulfilled" && svcRes.value?.data) {
        setApiServices(svcRes.value.data);
      } else if (svcRes.status === "rejected" && !silent) {
        const err = svcRes.reason as { status?: number; message?: string };
        if (err?.status === 401) {
          setAuthWarning("Sesi telah kadaluarsa atau Anda belum masuk sebagai akun Mitra Penyedia. Data pratinjau lokal digunakan.");
        }
        console.warn("Notice: Provider services API could not be loaded (using local preview):", err?.message || err);
      }

      if (defRes.status === "fulfilled" && Array.isArray(defRes.value?.data)) {
        setApiServiceDefinitions(defRes.value.data);
      }

      if (catRes.status === "fulfilled" && Array.isArray(catRes.value?.data)) {
        setApiCategories(
          catRes.value.data.map((c: any) => ({
            id: c.id || c._id,
            name: c.name,
            code: c.code,
            status: c.status,
          }))
        );
      }

      if (subRes.status === "fulfilled" && Array.isArray(subRes.value?.data)) {
        setApiSubcategories(
          subRes.value.data.map((s: any) => ({
            id: s.id || s._id,
            categoryId: s.category_id || s.categoryId,
            categoryName: s.category_name || s.categoryName,
            name: s.name,
            code: s.code,
            status: s.status,
          }))
        );
      }

      if (warRes.status === "fulfilled" && warRes.value?.data) {
        const warData = warRes.value.data as any;
        setApiStoreActive(
          warData.settings?.status === "ACTIVE" ||
          warData.isStoreActive === true ||
          warData.status === "ACTIVE"
        );
        if (Array.isArray(warData.activeDurations)) {
          setApiWarrantyDurations(
            warData.activeDurations.map((d: any) => ({
              id: d.id || d._id || `dur-${d.durationDays}`,
              durationDays: d.durationDays,
              status: d.status,
            }))
          );
        }
      }
    } catch (e) {
      if (!silent) {
        console.warn("Notice: Canonical data loading error:", e);
      }
    } finally {
      if (!silent) setIsLoadingServices(false);
      setHasLoadedTaxonomy(true);
    }
  }, []);

  useEffect(() => {
    void fetchCanonicalData(false);
  }, [fetchCanonicalData]);

  // Add Service Modal Form State
  const [brokenThumbUrls, setBrokenThumbUrls] = useState<Record<string, boolean>>({});
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [serviceInputMode, setServiceInputMode] = useState<"SELECT_MASTER" | "CREATE_MASTER">("SELECT_MASTER");
  const [selectedMasterDefId, setSelectedMasterDefId] = useState("");
  const [masterSearchQuery, setMasterSearchQuery] = useState("");
  const [masterFilterCatId, setMasterFilterCatId] = useState<string>("ALL");
  const [selectedCatId, setSelectedCatId] = useState("");
  const [selectedSubId, setSelectedSubId] = useState("");
  const [serviceName, setServiceName] = useState("");
  const [serviceDesc, setServiceDesc] = useState("");
  const [availabilityState, setAvailabilityState] = useState<{
    status: "idle" | "checking" | "available" | "duplicate";
    normalizedName: string;
    conflict: {
      id: string;
      name: string;
      normalized_name: string;
      category_id: string;
      subcategory_id: string;
      status: string;
    } | null;
  }>({ status: "idle", normalizedName: "", conflict: null });
  const [priceMin, setPriceMin] = useState<number>(75000);
  const [priceMax, setPriceMax] = useState<number>(150000);
  const [surveyFeeType, setSurveyFeeType] = useState<"FREE" | "PAID">("FREE");
  const [surveyFee, setSurveyFee] = useState<number>(0);
  const [durationMin, setDurationMin] = useState<number>(1);
  const [durationMax, setDurationMax] = useState<number>(2);
  const [durationUnit, setDurationUnit] = useState<"MINUTE" | "HOUR" | "DAY">("HOUR");
  const [selectedCityCodes, setSelectedCityCodes] = useState<string[]>(["JKT-BARAT", "JKT-SEL", "TNG-KOTA"]);

  const handleToggleCityCode = (code: string) => {
    setSelectedCityCodes((prev) =>
      prev.includes(code)
        ? prev.length > 1
          ? prev.filter((c) => c !== code)
          : prev
        : [...prev, code]
    );
  };

  // Dedicated Confirmation Modal for Archiving Service (replaces native window.confirm)
  const [serviceToArchive, setServiceToArchive] = useState<ExtendedProviderMasterService | null>(null);
  const [isArchiving, setIsArchiving] = useState(false);

  // Custom Feedback / Alert Modal (replaces native window.alert)
  interface FeedbackModalState {
    isOpen: boolean;
    type?: "warning" | "error" | "info" | "success";
    title: string;
    message: string;
    onConfirm?: () => void;
  }
  const [feedbackModal, setFeedbackModal] = useState<FeedbackModalState | null>(null);

  const showFeedback = (
    title: string,
    message: string,
    type: "warning" | "error" | "info" | "success" = "warning",
    onConfirm?: () => void
  ) => {
    setFeedbackModal({
      isOpen: true,
      type,
      title,
      message,
      onConfirm,
    });
  };

  // Edit Service Modal State (Point 4: Edit SEMUA data katalog layanan)
  const [editingService, setEditingService] = useState<ExtendedProviderMasterService | null>(null);

  const refreshServicesSilent = useCallback(
    () => fetchCanonicalData(true),
    [fetchCanonicalData]
  );
  useAutoRefresh(refreshServicesSilent, {
    enabled: true,
    intervalMs: 15000,
    minGapMs: 3000,
    paused: isAddModalOpen || Boolean(editingService),
  });
  const [editName, setEditName] = useState("");
  const [editCatId, setEditCatId] = useState("");
  const [editSubId, setEditSubId] = useState("");
  const [editPriceMin, setEditPriceMin] = useState<number>(0);
  const [editPriceMax, setEditPriceMax] = useState<number>(0);
  const [editSurveyFeeType, setEditSurveyFeeType] = useState<"FREE" | "PAID">("FREE");
  const [editSurveyFee, setEditSurveyFee] = useState<number>(0);
  const [editDesc, setEditDesc] = useState("");
  const [editDurationMin, setEditDurationMin] = useState<number>(1);
  const [editDurationMax, setEditDurationMax] = useState<number>(2);
  const [editDurationUnit, setEditDurationUnit] = useState<"MINUTE" | "HOUR" | "DAY">("HOUR");
  const [editCityCodes, setEditCityCodes] = useState<string[]>([]);
  const [editExistingMedia, setEditExistingMedia] = useState<{ id: string; url: string; is_primary?: boolean }[]>([]);
  const [editNewPhotos, setEditNewPhotos] = useState<File[]>([]);
  const [editNewPhotoPreviews, setEditNewPhotoPreviews] = useState<{ file: File; previewUrl: string; isPrimary: boolean }[]>([]);
  const [isEditSubmitting, setIsEditSubmitting] = useState(false);
  const [isEditDragOver, setIsEditDragOver] = useState(false);
  const editFileInputRef = useRef<HTMLInputElement>(null);

  const handleToggleEditCityCode = (code: string) => {
    setEditCityCodes((prev) =>
      prev.includes(code)
        ? prev.length > 1
          ? prev.filter((c) => c !== code)
          : prev
        : [...prev, code]
    );
  };

  const handleEditPhotoFiles = (files: FileList | File[]) => {
    const incoming = Array.from(files);
    const validFiles: File[] = [];
    const newPreviews: { file: File; previewUrl: string; isPrimary: boolean }[] = [];

    for (const f of incoming) {
      if (!["image/jpeg", "image/png", "image/webp"].includes(f.type)) {
        showFeedback("Format Tidak Didukung", `Format file "${f.name}" tidak didukung. Harap gunakan JPG, PNG, atau WEBP.`, "warning");
        continue;
      }
      if (f.size > 5 * 1024 * 1024) {
        showFeedback("Ukuran Melebihi Batas", `Ukuran foto "${f.name}" melebihi batas 5MB.`, "warning");
        continue;
      }
      validFiles.push(f);
      newPreviews.push({
        file: f,
        previewUrl: URL.createObjectURL(f),
        isPrimary: false,
      });
    }

    if (validFiles.length === 0) return;

    setEditNewPhotos((prev) => [...prev, ...validFiles]);
    setEditNewPhotoPreviews((prev) => {
      const combined = [...prev, ...newPreviews];
      if (editExistingMedia.length === 0 && !combined.some((p) => p.isPrimary) && combined.length > 0) {
        combined[0].isPrimary = true;
      }
      return combined;
    });
  };

  const handleRemoveExistingMedia = async (mediaId: string) => {
    if (!editingService) return;
    try {
      await providerServiceApi.deleteMedia(editingService.id, mediaId);
    } catch {
      // ignore
    }
    setEditExistingMedia((prev) => prev.filter((m) => m.id !== mediaId));
  };

  const handleRemoveEditNewPhoto = (index: number) => {
    const removed = editNewPhotoPreviews[index];
    if (removed) {
      URL.revokeObjectURL(removed.previewUrl);
    }
    const nextPreviews = editNewPhotoPreviews.filter((_, i) => i !== index);
    const nextFiles = editNewPhotos.filter((_, i) => i !== index);
    if (removed?.isPrimary && nextPreviews.length > 0) {
      nextPreviews[0].isPrimary = true;
    }
    setEditNewPhotoPreviews(nextPreviews);
    setEditNewPhotos(nextFiles);
  };

  // Warranty configuration state (Part A Section 4 & Part B Section 45, Level 07 Item 85)
  const providerWarrantySettings = repo.getProviderWarrantySettings(currentProviderId);
  const isStoreActive = apiStoreActive !== null ? apiStoreActive : (providerWarrantySettings?.status === "ACTIVE");

  const activeDurations = useMemo(() => {
    if (apiWarrantyDurations.length > 0) {
      return apiWarrantyDurations.filter((d) => d.status === "ACTIVE");
    }
    return repo.getProviderWarrantyDurations(currentProviderId);
  }, [apiWarrantyDurations, repo, currentProviderId]);

  const [warrantyDurationDays, setWarrantyDurationDays] = useState<number>(30);
  const [editWarrantyDurationDays, setEditWarrantyDurationDays] = useState<number>(0);
  const [isWarrantySupported, setIsWarrantySupported] = useState<boolean>(true);
  const [editWarrantySupported, setEditWarrantySupported] = useState<boolean>(true);

  // Multi-Photo Upload State for New Service
  const [selectedPhotos, setSelectedPhotos] = useState<File[]>([]);
  const [photoPreviews, setPhotoPreviews] = useState<{ file: File; previewUrl: string; isPrimary: boolean }[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handlePhotoFiles = (files: FileList | File[]) => {
    const incoming = Array.from(files);
    const validFiles: File[] = [];
    const newPreviews: { file: File; previewUrl: string; isPrimary: boolean }[] = [];

    for (const f of incoming) {
      if (!["image/jpeg", "image/png", "image/webp"].includes(f.type)) {
        showFeedback("Format Tidak Didukung", `Format file "${f.name}" tidak didukung. Harap gunakan JPG, PNG, atau WEBP.`, "warning");
        continue;
      }
      if (f.size > 5 * 1024 * 1024) {
        showFeedback("Ukuran Melebihi Batas", `Ukuran foto "${f.name}" melebihi batas 5MB.`, "warning");
        continue;
      }
      validFiles.push(f);
      newPreviews.push({
        file: f,
        previewUrl: URL.createObjectURL(f),
        isPrimary: false,
      });
    }

    if (validFiles.length === 0) return;

    setSelectedPhotos((prev) => [...prev, ...validFiles]);
    setPhotoPreviews((prev) => {
      const combined = [...prev, ...newPreviews];
      if (combined.length > 0 && !combined.some((p) => p.isPrimary)) {
        combined[0].isPrimary = true;
      }
      return combined;
    });
  };

  const handleRemovePhoto = (index: number) => {
    const target = photoPreviews[index];
    if (target?.previewUrl) {
      URL.revokeObjectURL(target.previewUrl);
    }
    const updatedPreviews = photoPreviews.filter((_, i) => i !== index);
    const updatedFiles = selectedPhotos.filter((_, i) => i !== index);
    if (updatedPreviews.length > 0 && !updatedPreviews.some((p) => p.isPrimary)) {
      updatedPreviews[0].isPrimary = true;
    }
    setPhotoPreviews(updatedPreviews);
    setSelectedPhotos(updatedFiles);
  };

  const handleSetPrimaryPhoto = (index: number) => {
    setPhotoPreviews((prev) =>
      prev.map((p, i) => ({
        ...p,
        isPrimary: i === index,
      }))
    );
    setSelectedPhotos((prev) => {
      if (index >= prev.length) return prev;
      const item = prev[index];
      const rest = prev.filter((_, i) => i !== index);
      return [item, ...rest];
    });
  };

  const actor = useMemo(
    () => ({
      id: currentProviderId,
      name: currentProviderName,
    }),
    [currentProviderId, currentProviderName]
  );

  // Canonical category and subcategory state
  const [hasLoadedTaxonomy, setHasLoadedTaxonomy] = useState(false);

  // Active categories & subcategories (strictly canonical from API once loaded)
  const activeCategories = useMemo(() => {
    if (hasLoadedTaxonomy) {
      return apiCategories.filter((c) => c.status === "ACTIVE");
    }
    return [];
  }, [hasLoadedTaxonomy, apiCategories]);

  // Cascading subcategories based on selected category (strictly canonical from API once loaded)
  const availableSubcategories = useMemo(() => {
    if (!selectedCatId || !hasLoadedTaxonomy) return [];
    return apiSubcategories.filter(
      (s) => (s.categoryId === selectedCatId || String(s.categoryId) === String(selectedCatId)) && s.status === "ACTIVE"
    );
  }, [hasLoadedTaxonomy, apiSubcategories, selectedCatId]);

  const editAvailableSubcategories = useMemo(() => {
    if (!editCatId || !hasLoadedTaxonomy) return [];
    return apiSubcategories.filter(
      (s) => (s.categoryId === editCatId || String(s.categoryId) === String(editCatId)) && s.status === "ACTIVE"
    );
  }, [hasLoadedTaxonomy, apiSubcategories, editCatId]);

  const handleEditCategoryChange = (catId: string) => {
    setEditCatId(catId);
    const subcats = apiSubcategories.filter(
      (s) => (s.categoryId === catId || String(s.categoryId) === String(catId)) && s.status === "ACTIVE"
    );
    setEditSubId(subcats[0]?.id || "");
  };

  // Provider's own services (strictly canonical from API)
  const myServices: ExtendedProviderMasterService[] = useMemo(() => {
    if (!isLoadingServices) {
      return apiServices.map((s: any) => {
        const catId = s.categoryId || s.service_definition?.category_id || s.category_id || "";
        const subId = s.subcategoryId || s.service_definition?.subcategory_id || s.subcategory_id || "";
        const cat = apiCategories.find((c) => c.id?.toLowerCase() === catId?.toLowerCase());
        const sub = apiSubcategories.find((sc) => sc.id?.toLowerCase() === subId?.toLowerCase());

        return {
          id: s.id || s._id,
          providerId: s.providerId || s.provider_organization_id || currentProviderId,
          providerName: s.providerName || currentProviderName,
          serviceDefinitionId: s.service_definition_id || s.service_definition?.id || "",
          canonicalName: s.service_definition?.name || sub?.name || s.subcategoryName || "Canonical Jasa",
          categoryId: catId,
          categoryName: cat?.name || sub?.categoryName || s.categoryName || s.service_definition?.category_name || "Kategori Layanan",
          subcategoryId: subId,
          subcategoryName: sub?.name || s.subcategoryName || s.service_definition?.name || "Jasa Layanan",
          name: s.display_name || s.name || "Layanan Jasa",
          description: s.description || "",
          priceModel: s.pricing?.model || (Number(s.pricing?.min_price_idr ?? 0) === 0 && Number(s.pricing?.max_price_idr ?? 0) === 0 ? "FREE" : "RANGE"),
          priceMin: Number(s.pricing?.min_price_idr ?? s.min_price_idr ?? s.priceMin ?? 0) || 0,
          priceMax: Number(s.pricing?.max_price_idr ?? s.max_price_idr ?? s.priceMax ?? s.pricing?.min_price_idr ?? s.min_price_idr ?? s.priceMin ?? 0) || 0,
          currency: s.pricing?.currency || "IDR",
          surveyAvailability: s.survey?.availability || s.survey_availability || s.surveyAvailability || "AVAILABLE",
          surveyRequirement: s.survey?.requirement || s.survey_requirement || s.surveyRequirement || "OPTIONAL",
          surveyFeeModel: s.survey?.fee_model || s.survey_fee_model || s.surveyFeeModel || ((Number(s.survey?.fee_idr ?? s.survey_fee_idr ?? s.surveyFee ?? 0) || 0) > 0 ? "PAID" : "FREE"),
          surveyFee: (s.survey?.fee_model === "FREE" || s.survey_fee_model === "FREE" || s.surveyFeeModel === "FREE") ? 0 : (Number(s.survey?.fee_idr ?? s.survey_fee_idr ?? s.surveyFee ?? 0) || 0),
          durationMin: s.duration?.min ?? 1,
          durationMax: s.duration?.max ?? 2,
          durationUnit: s.duration?.unit ?? "HOUR",
          coverageCityCodes: Array.isArray(s.coverage_city_codes) ? s.coverage_city_codes : [],
          includedItems: Array.isArray(s.included_items) ? s.included_items : [],
          excludedItems: Array.isArray(s.excluded_items) ? s.excluded_items : [],
          customerRequirements: Array.isArray(s.customer_requirements) ? s.customer_requirements : [],
          serviceMethods: [] as ProviderServiceMethod[],
          status: s.status || "ACTIVE",
          availability: s.availability || "AVAILABLE",
          warrantyConfig: s.warrantyConfig,
          media: Array.isArray(s.media) ? s.media : [],
          thumbnailUrl: s.primary_media?.url || s.thumbnailUrl || (Array.isArray(s.media) && s.media.length > 0 ? s.media[0].url : ""),
          lockVersion: s.lock_version || 1,
          createdAt: s.createdAt || s.created_at,
          updatedAt: s.updatedAt || s.updated_at,
          rawOffering: s,
        };
      });
    }
    return [];
  }, [isLoadingServices, apiServices, apiCategories, apiSubcategories, currentProviderId, currentProviderName]);

  // Unique categories taken by provider in their catalog offerings
  const takenCategories = useMemo(() => {
    const map = new Map<string, { id: string; name: string }>();
    myServices.forEach((s) => {
      const catId = s.categoryId || (s as any).rawOffering?.service_definition?.category_id;
      if (catId) {
        const catObj = apiCategories.find((c) => c.id?.toLowerCase() === catId?.toLowerCase());
        const catName = catObj?.name || s.categoryName || catId;
        if (!map.has(catId.toLowerCase())) {
          map.set(catId.toLowerCase(), { id: catId, name: catName });
        }
      }
    });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [myServices, apiCategories]);

  // Unique subcategories taken by provider in their catalog offerings (cascading based on category filter)
  const takenSubcategories = useMemo(() => {
    const map = new Map<string, { id: string; name: string; categoryId: string }>();
    myServices.forEach((s) => {
      const catId = s.categoryId || (s as any).rawOffering?.service_definition?.category_id || "";
      const subId = s.subcategoryId || (s as any).rawOffering?.service_definition?.subcategory_id;
      if (subId) {
        if (selectedCategoryFilter === "ALL" || catId.toLowerCase() === selectedCategoryFilter.toLowerCase()) {
          const subObj = apiSubcategories.find((sc) => sc.id?.toLowerCase() === subId?.toLowerCase());
          const subName = subObj?.name || s.subcategoryName || subId;
          if (!map.has(subId.toLowerCase())) {
            map.set(subId.toLowerCase(), { id: subId, name: subName, categoryId: catId });
          }
        }
      }
    });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [myServices, selectedCategoryFilter, apiSubcategories]);

  // Total unique categories & subcategories count across all offerings
  const uniqueTakenCategoriesCount = useMemo(() => {
    const set = new Set<string>();
    myServices.forEach((s) => {
      const catId = s.categoryId || (s as any).rawOffering?.service_definition?.category_id;
      if (catId) set.add(catId.toLowerCase());
    });
    return set.size;
  }, [myServices]);

  const uniqueTakenSubcategoriesCount = useMemo(() => {
    const set = new Set<string>();
    myServices.forEach((s) => {
      const subId = s.subcategoryId || (s as any).rawOffering?.service_definition?.subcategory_id;
      if (subId) set.add(subId.toLowerCase());
    });
    return set.size;
  }, [myServices]);

  const handleCategoryFilterChange = (catId: string) => {
    setSelectedCategoryFilter(catId);
    setSelectedSubcategoryFilter("ALL");
  };

  // Status counters
  const totalAllServicesCount = useMemo(() => myServices.length, [myServices]);
  const totalActiveServicesCount = useMemo(() => {
    return myServices.filter((s) => s.status === "ACTIVE").length;
  }, [myServices]);
  const totalInactiveServicesCount = useMemo(() => {
    return myServices.filter((s) => s.status === "INACTIVE").length;
  }, [myServices]);
  const totalDraftServicesCount = useMemo(() => {
    return myServices.filter((s) => s.status === "DRAFT").length;
  }, [myServices]);
  const totalArchivedServicesCount = useMemo(() => {
    return myServices.filter((s) => s.status === "ARCHIVED").length;
  }, [myServices]);

  const filteredServices = useMemo(() => {
    return myServices.filter((s) => {
      const matchesCategory =
        selectedCategoryFilter === "ALL" ||
        s.categoryId?.toLowerCase() === selectedCategoryFilter.toLowerCase() ||
        (s as any).rawOffering?.service_definition?.category_id?.toLowerCase() === selectedCategoryFilter.toLowerCase();

      const matchesSubcategory =
        selectedSubcategoryFilter === "ALL" ||
        s.subcategoryId?.toLowerCase() === selectedSubcategoryFilter.toLowerCase() ||
        (s as any).rawOffering?.service_definition?.subcategory_id?.toLowerCase() === selectedSubcategoryFilter.toLowerCase();

      const matchesStatus =
        selectedStatusFilter === "ALL" || s.status === selectedStatusFilter;

      const q = searchQuery.toLowerCase();
      const matchesSearch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        (s.categoryName || "").toLowerCase().includes(q) ||
        (s.subcategoryName || "").toLowerCase().includes(q);

      return matchesCategory && matchesSubcategory && matchesStatus && matchesSearch;
    });
  }, [myServices, selectedCategoryFilter, selectedSubcategoryFilter, selectedStatusFilter, searchQuery]);

  // Map active Master Service IDs already offered by this provider (non-archived)
  const ownedDefinitionIds = useMemo(() => {
    const set = new Set<string>();
    myServices.forEach((s) => {
      if (s.status !== "ARCHIVED") {
        const id = s.serviceDefinitionId || (s as any).rawOffering?.service_definition_id;
        if (id) set.add(String(id).toLowerCase());
      }
    });
    return set;
  }, [myServices]);

  const resolvedMasterDefinitions = useMemo(() => {
    return apiServiceDefinitions
      .filter((d) => d.status === "ACTIVE")
      .map((d) => {
        const cat = apiCategories.find((c) => c.id?.toLowerCase() === d.category_id?.toLowerCase());
        const sub = apiSubcategories.find((s) => s.id?.toLowerCase() === d.subcategory_id?.toLowerCase());
        return {
          ...d,
          categoryName: cat?.name || "Kategori Jasa",
          subcategoryName: sub?.name || "Subkategori Jasa",
          isOwned: ownedDefinitionIds.has(String(d.id).toLowerCase()),
        };
      });
  }, [apiServiceDefinitions, apiCategories, apiSubcategories, ownedDefinitionIds]);

  const filteredMasterDefinitions = useMemo(() => {
    const q = normalizeServiceName(masterSearchQuery);
    return resolvedMasterDefinitions.filter((d) => {
      const catMatch =
        masterFilterCatId === "ALL" ||
        d.category_id?.toLowerCase() === masterFilterCatId.toLowerCase();
      if (!catMatch) return false;
      if (!q) return true;
      return (
        d.normalized_name.includes(q) ||
        d.name.toLowerCase().includes(q) ||
        d.categoryName.toLowerCase().includes(q) ||
        d.subcategoryName.toLowerCase().includes(q)
      );
    });
  }, [resolvedMasterDefinitions, masterFilterCatId, masterSearchQuery]);

  const selectedMasterDefinition = useMemo(() => {
    if (!selectedMasterDefId) return null;
    return resolvedMasterDefinitions.find((d) => d.id === selectedMasterDefId) || null;
  }, [resolvedMasterDefinitions, selectedMasterDefId]);

  const handleSelectMasterDefinition = (def: {
    id: string;
    name: string;
    category_id: string;
    subcategory_id: string;
    description?: string;
  }) => {
    setSelectedMasterDefId(def.id);
    setSelectedCatId(def.category_id);
    setSelectedSubId(def.subcategory_id);
    setServiceName(def.name);
    if (!serviceDesc.trim() && def.description) {
      setServiceDesc(def.description);
    }
  };

  const handleSwitchToExistingMaster = (conflict: {
    id: string;
    name: string;
    category_id: string;
    subcategory_id: string;
    description?: string;
  }) => {
    setServiceInputMode("SELECT_MASTER");
    setMasterFilterCatId("ALL");
    setMasterSearchQuery(conflict.name);
    handleSelectMasterDefinition(conflict);
  };

  // Live global case-insensitive & whitespace-normalized uniqueness check when creating a new Master
  useEffect(() => {
    if (!isAddModalOpen || serviceInputMode !== "CREATE_MASTER") {
      return;
    }

    const sanitized = sanitizeServiceDisplayName(serviceName);
    const norm = normalizeServiceName(sanitized);

    if (!norm) {
      setAvailabilityState({ status: "idle", normalizedName: "", conflict: null });
      return;
    }

    // Immediate local check across all loaded master definitions (any category/subcategory)
    const localConflict = apiServiceDefinitions.find(
      (d) => (d.normalized_name || normalizeServiceName(d.name)) === norm
    );

    if (localConflict) {
      setAvailabilityState({
        status: "duplicate",
        normalizedName: norm,
        conflict: {
          id: localConflict.id,
          name: localConflict.name,
          normalized_name: localConflict.normalized_name || norm,
          category_id: localConflict.category_id,
          subcategory_id: localConflict.subcategory_id,
          status: localConflict.status,
        },
      });
      return;
    }

    setAvailabilityState((prev) => ({ ...prev, status: "checking", normalizedName: norm }));
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await serviceDefinitionApi.checkAvailability(sanitized);
        if (cancelled) return;
        const payload = res?.data;
        if (payload && !payload.available && payload.conflict) {
          setAvailabilityState({
            status: "duplicate",
            normalizedName: payload.normalized_name || norm,
            conflict: payload.conflict,
          });
        } else {
          setAvailabilityState({
            status: "available",
            normalizedName: payload?.normalized_name || norm,
            conflict: null,
          });
        }
      } catch {
        if (!cancelled) {
          setAvailabilityState({
            status: "available",
            normalizedName: norm,
            conflict: null,
          });
        }
      }
    }, 280);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isAddModalOpen, serviceInputMode, serviceName, apiServiceDefinitions]);

  const handleOpenAddModal = () => {
    const defaultCat = activeCategories[0]?.id || "";
    const firstAvailableMaster = resolvedMasterDefinitions.find((d) => !d.isOwned);
    setServiceInputMode(resolvedMasterDefinitions.length > 0 ? "SELECT_MASTER" : "CREATE_MASTER");
    setMasterSearchQuery("");
    setMasterFilterCatId("ALL");
    setAvailabilityState({ status: "idle", normalizedName: "", conflict: null });

    if (firstAvailableMaster) {
      setSelectedMasterDefId(firstAvailableMaster.id);
      setSelectedCatId(firstAvailableMaster.category_id);
      setSelectedSubId(firstAvailableMaster.subcategory_id);
      setServiceName(firstAvailableMaster.name);
      setServiceDesc(firstAvailableMaster.description || "");
    } else {
      setSelectedMasterDefId("");
      setSelectedCatId(defaultCat);
      const subcats = defaultCat
        ? apiSubcategories.filter((s) => (s.categoryId === defaultCat || String(s.categoryId) === String(defaultCat)) && s.status === "ACTIVE")
        : [];
      setSelectedSubId(subcats[0]?.id || "");
      setServiceName("");
      setServiceDesc("");
    }
    setPriceMin(75000);
    setPriceMax(150000);
    setSurveyFeeType("FREE");
    setSurveyFee(0);
    setDurationMin(1);
    setDurationMax(2);
    setDurationUnit("HOUR");
    setSelectedCityCodes(["JKT-BARAT", "JKT-SEL", "TNG-KOTA"]);
    setWarrantyDurationDays(activeDurations[0]?.durationDays || 30);
    setIsWarrantySupported(isStoreActive);
    photoPreviews.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    setSelectedPhotos([]);
    setPhotoPreviews([]);
    setIsAddModalOpen(true);
  };

  const handleOpenEditModal = (service: ExtendedProviderMasterService) => {
    setEditingService(service);
    setEditName(service.name || (service as any).displayName || "");
    const serviceCatId = (service as any).categoryId || (service as any).service_definition?.category_id || activeCategories[0]?.id || "";
    setEditCatId(serviceCatId);
    setEditSubId((service as any).subcategoryId || (service as any).service_definition?.subcategory_id || "");
    setEditDesc(service.description || "");
    setEditPriceMin(Number(service.priceMin ?? 0));
    setEditPriceMax(Number(service.priceMax ?? 0));

    const rawFee = Number(service.surveyFee ?? (service as any).survey?.fee_idr ?? (service as any).survey_fee_idr ?? 0);
    const rawModel = (service as any).surveyFeeModel || (service as any).survey?.fee_model || (service as any).survey_fee_model;
    const isPaid = rawModel === "PAID" || (rawModel !== "FREE" && rawFee > 0);
    setEditSurveyFeeType(isPaid ? "PAID" : "FREE");
    setEditSurveyFee(isPaid ? (rawFee || 50000) : 0);

    setEditDurationMin((service as any).durationMin || 1);
    setEditDurationMax((service as any).durationMax || 2);
    setEditDurationUnit(((service as any).durationUnit as any) || "HOUR");

    const existingCities = (service as any).coverageCityCodes || (service as any).coverage_city_codes;
    setEditCityCodes(
      Array.isArray(existingCities) && existingCities.length > 0
        ? [...existingCities]
        : ["JKT-BARAT", "JKT-SEL", "TNG-KOTA"]
    );
    setEditExistingMedia(Array.isArray((service as any).media) ? [...(service as any).media] : []);
    setEditNewPhotos([]);
    setEditNewPhotoPreviews([]);

    const cfg = (service as any).warrantyConfig || (service as any).warranty_config || repo.getServiceWarrantyConfig(service.id);
    const hasWar = cfg?.warrantyEnabled !== undefined
      ? Boolean(cfg.warrantyEnabled)
      : Boolean((cfg?.durationDays && cfg.durationDays > 0) || (cfg?.duration_days && cfg.duration_days > 0) || (service as any).warrantyDays > 0 || isStoreActive);
    setEditWarrantySupported(hasWar);
    const warDays = cfg?.durationDays || cfg?.duration_days || (service as any).warrantyDays || activeDurations[0]?.durationDays || 30;
    setEditWarrantyDurationDays(warDays);
    if (cfg?.warranty_option_id || cfg?.presetId) {
      setEditSelectedServicePresetId(cfg.warranty_option_id || cfg.presetId);
    } else if (activeProviderPresets[0]?.id) {
      setEditSelectedServicePresetId(activeProviderPresets[0].id);
    }
  };

  const handleCategoryChange = (catId: string) => {
    setSelectedCatId(catId);
    const subcats = apiSubcategories.filter(
      (s) => (s.categoryId === catId || String(s.categoryId) === String(catId)) && s.status === "ACTIVE"
    );
    setSelectedSubId(subcats[0]?.id || "");
  };

  // Synchronize category and subcategory selection when modal is opened or categories load
  useEffect(() => {
    if (!isAddModalOpen) return;
    if (!selectedCatId && activeCategories.length > 0) {
      setSelectedCatId(activeCategories[0].id);
    }
  }, [isAddModalOpen, selectedCatId, activeCategories]);

  useEffect(() => {
    if (!isAddModalOpen) return;
    if (availableSubcategories.length > 0) {
      const exists = availableSubcategories.some((s) => s.id === selectedSubId);
      if (!exists) {
        setSelectedSubId(availableSubcategories[0].id);
      }
    } else {
      setSelectedSubId("");
    }
  }, [isAddModalOpen, availableSubcategories, selectedSubId]);

  const handleSaveNewService = async (e: React.FormEvent, status: "ACTIVE" | "DRAFT") => {
    e.preventDefault();

    if (serviceInputMode === "SELECT_MASTER" && !selectedMasterDefinition) {
      showFeedback(
        "Pilih Master Layanan",
        "Silakan pilih salah satu layanan dari daftar Master Layanan, atau pindah ke tab Buat Nama Layanan Baru.",
        "warning"
      );
      return;
    }

    if (serviceInputMode === "CREATE_MASTER") {
      if (!selectedCatId || !selectedSubId || !sanitizeServiceDisplayName(serviceName)) {
        showFeedback(
          "Lengkapi Data Master Layanan",
          "Untuk membuat layanan baru, kategori, subkategori, dan nama layanan wajib diisi.",
          "warning"
        );
        return;
      }
      if (availabilityState.status === "duplicate" && availabilityState.conflict) {
        showFeedback(
          "Nama Layanan Sudah Ada di Master",
          `Nama layanan "${availabilityState.conflict.name}" sudah terdaftar di Master Layanan global (pengecekan tidak membedakan huruf besar/kecil atau spasi). Gunakan layanan master yang sudah ada.`,
          "warning"
        );
        return;
      }
    }

    if (status === "ACTIVE" && selectedPhotos.length === 0) {
      showFeedback(
        "Foto Portofolio Diperlukan",
        "Untuk langsung mengaktifkan layanan, penawaran wajib memiliki minimal 1 foto portofolio utama. Silakan unggah minimal 1 foto atau pilih 'Simpan Draf'.",
        "warning"
      );
      return;
    }

    setIsSubmitting(true);
    try {
      let defId = "";
      let canonicalServiceName = "";

      if (serviceInputMode === "SELECT_MASTER" && selectedMasterDefinition) {
        if (selectedMasterDefinition.isOwned) {
          showFeedback(
            "Layanan Sudah Ditawarkan",
            `Bengkel Anda sudah memiliki penawaran untuk "${selectedMasterDefinition.name}". Silakan ubah penawaran yang ada atau pilih Master Layanan lain.`,
            "warning"
          );
          setIsSubmitting(false);
          return;
        }
        defId = selectedMasterDefinition.id;
        canonicalServiceName = selectedMasterDefinition.name;
      } else {
        // Create & immediately activate new global Master Service Definition
        const cleanName = sanitizeServiceDisplayName(serviceName);
        try {
          const createdDefRes = await serviceDefinitionApi.providerCreate({
            name: cleanName,
            category_id: selectedCatId,
            subcategory_id: selectedSubId,
            description: serviceDesc.trim() || undefined,
          });
          const createdDef = createdDefRes?.data;
          if (!createdDef?.id) {
            throw new Error("Master layanan gagal didaftarkan.");
          }
          defId = createdDef.id;
          canonicalServiceName = createdDef.name || cleanName;
          setApiServiceDefinitions((prev) => [...prev, createdDef]);
        } catch (defErr: any) {
          const conflict = defErr?.errors?.conflict;
          if (defErr?.status === 409 && conflict?.id) {
            setAvailabilityState({
              status: "duplicate",
              normalizedName: conflict.normalized_name || normalizeServiceName(cleanName),
              conflict,
            });
            showFeedback(
              "Nama Layanan Sudah Ada di Master",
              `Nama layanan "${conflict.name}" sudah terdaftar di Master Layanan global. Silakan klik "Gunakan Layanan Master Ini" pada form.`,
              "warning"
            );
            setIsSubmitting(false);
            return;
          }
          throw defErr;
        }
      }

      if (ownedDefinitionIds.has(defId.toLowerCase())) {
        showFeedback(
          "Duplikat Penawaran Layanan",
          "Penyedia jasa Anda sudah memiliki penawaran untuk layanan master ini.",
          "warning"
        );
        setIsSubmitting(false);
        return;
      }

      const isSurveyPaid = surveyFeeType === "PAID" && Number(surveyFee) > 0;

      const curPreset = activeProviderPresets.find(
        (p: any) => p.id === (selectedServicePresetId || activeProviderPresets[0]?.id)
      );
      const computedWarrantyConfig = isWarrantySupported ? {
        warrantyEnabled: true,
        warranty_option_id: curPreset?.id || null,
        presetId: curPreset?.id || null,
        name: curPreset?.name || `Garansi Layanan ${warrantyDurationDays} Hari`,
        presetName: curPreset?.name || `Garansi Layanan ${warrantyDurationDays} Hari`,
        duration_days: curPreset?.durationDays || warrantyDurationDays || 30,
        durationDays: curPreset?.durationDays || warrantyDurationDays || 30,
        coverage: curPreset?.coverage || "Jaminan perbaikan ulang purna jual untuk pengerjaan teknisi.",
        exclusions: (curPreset?.exclusions && curPreset.exclusions.trim() !== "" && curPreset.exclusions !== "null") ? curPreset.exclusions : "Tidak ada pengecualian khusus.",
        terms: curPreset?.terms || "Klaim dapat diajukan konsumen di pusat purnajual selama masa garansi aktif dengan mengunggah foto/video kendala pengerjaan teknisi.",
      } : {
        warrantyEnabled: false,
        duration_days: 0,
        durationDays: 0,
      };

      const created = await (providerServiceApi.create as any)({
        service_definition_id: defId,
        display_name: canonicalServiceName || serviceName.trim(),
        description: serviceDesc.trim(),
        pricing: {
          model: Number(priceMin) === 0 && Number(priceMax) === 0 ? "FREE" : "RANGE",
          min_price_idr: Number(priceMin),
          max_price_idr: Number(priceMax),
        },
        survey: {
          availability: "AVAILABLE",
          requirement: "OPTIONAL",
          fee_model: isSurveyPaid ? "PAID" : "FREE",
          fee_idr: isSurveyPaid ? Number(surveyFee) : 0,
        },
        surveyFee: isSurveyPaid ? Number(surveyFee) : 0,
        surveyFeeModel: isSurveyPaid ? "PAID" : "FREE",
        surveyAvailability: "AVAILABLE",
        surveyRequirement: "OPTIONAL",
        duration: {
          min: Number(durationMin) || 1,
          max: Number(durationMax) || 2,
          unit: durationUnit,
        },
        coverage_city_codes: selectedCityCodes,
        warranty_config: computedWarrantyConfig,
      });

      const createdOfferingId = (created as any)?.data?.id || (created as any)?.id;

      // Batch upload all selected photos directly to database table service_offering_media
      if (createdOfferingId && selectedPhotos.length > 0) {
        try {
          await providerServiceApi.uploadMultipleMedia(createdOfferingId, selectedPhotos);
        } catch (uploadErr) {
          console.warn("Gagal mengunggah foto ke database:", uploadErr);
        }
      }

      // DEC04-01 Direct Publication: if user chose ACTIVE, immediately activate without approval queue
      if (status === "ACTIVE" && createdOfferingId) {
        try {
          let freshLock = 1;
          try {
            const fresh = await providerServiceApi.get(createdOfferingId);
            if (fresh?.data?.lock_version) freshLock = fresh.data.lock_version;
          } catch {}
          await providerServiceApi.changeStatus(createdOfferingId, "ACTIVE", freshLock);
        } catch (actErr: any) {
          console.warn("Direct activation error:", actErr);
          showFeedback(
            "Aktivasi Langsung Tertunda",
            `Layanan berhasil disimpan sebagai Draf, namun aktivasi langsung belum berhasil: ${actErr?.message || "Pastikan minimal 1 foto utama terunggah."}`,
            "warning"
          );
        }
      }

      await fetchCanonicalData();
      setIsAddModalOpen(false);
      photoPreviews.forEach((p) => URL.revokeObjectURL(p.previewUrl));
      setSelectedPhotos([]);
      setPhotoPreviews([]);
      setToastMessage(
        `Layanan "${canonicalServiceName || serviceName}" berhasil disimpan ke database (Survei: ${isSurveyPaid ? `Rp ${Number(surveyFee).toLocaleString("id-ID")}` : "Gratis Survei"})${selectedPhotos.length > 0 ? ` bersama ${selectedPhotos.length} foto` : ""}${status === "ACTIVE" ? " & langsung aktif" : " sebagai draf"}.`
      );
      setTimeout(() => setToastMessage(null), 3500);
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : "Gagal menambahkan layanan";
      if ((err as any)?.status === 409 || errMsg.includes("409") || (err as any)?.code === "SERVICE_DUPLICATE_OFFERING") {
        showFeedback(
          "Duplikat Layanan Ditemukan",
          "Penawaran untuk subkategori layanan ini sudah pernah dibuat sebelumnya. Anda tidak dapat membuat duplikat untuk subkategori yang sama.",
          "warning"
        );
      } else {
        showFeedback("Gagal Menambahkan Layanan", errMsg, "error");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveEditService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingService) return;
    if (!editName.trim()) {
      showFeedback("Validasi Nama Layanan", "Nama layanan tidak boleh kosong.", "warning");
      return;
    }
    if (editPriceMin < 0 || editPriceMax < editPriceMin) {
      showFeedback("Validasi Rentang Harga", "Harga maksimum tidak boleh lebih kecil dari harga minimum.", "warning");
      return;
    }

    setIsEditSubmitting(true);
    try {
      // 0. Fetch latest lock_version from backend to avoid any stale version conflict
      let lockVersion = (editingService as any).lockVersion || (editingService as any).lock_version || 1;
      try {
        const fresh = await providerServiceApi.get(editingService.id);
        if (fresh?.data?.lock_version) {
          lockVersion = fresh.data.lock_version;
        }
      } catch (e) {
        console.warn("Could not fetch fresh lock_version:", e);
      }

      const isSurveyPaid = editSurveyFeeType === "PAID" && Number(editSurveyFee) > 0;

      const curEditPreset = activeProviderPresets.find(
        (p: any) => p.id === (editSelectedServicePresetId || activeProviderPresets[0]?.id)
      );
      const computedEditWarrantyConfig = editWarrantySupported ? {
        warrantyEnabled: true,
        warranty_option_id: curEditPreset?.id || null,
        presetId: curEditPreset?.id || null,
        name: curEditPreset?.name || `Garansi Layanan ${editWarrantyDurationDays} Hari`,
        presetName: curEditPreset?.name || `Garansi Layanan ${editWarrantyDurationDays} Hari`,
        duration_days: curEditPreset?.durationDays || editWarrantyDurationDays || 30,
        durationDays: curEditPreset?.durationDays || editWarrantyDurationDays || 30,
        coverage: curEditPreset?.coverage || "Jaminan perbaikan ulang purna jual untuk pengerjaan teknisi.",
        exclusions: (curEditPreset?.exclusions && curEditPreset.exclusions.trim() !== "" && curEditPreset.exclusions !== "null") ? curEditPreset.exclusions : "Tidak ada pengecualian khusus.",
        terms: curEditPreset?.terms || "Klaim dapat diajukan konsumen di pusat purnajual selama masa garansi aktif dengan mengunggah foto/video kendala pengerjaan teknisi.",
      } : {
        warrantyEnabled: false,
        duration_days: 0,
        durationDays: 0,
      };

      // 1. Update offering details while preserving canonical Master Service naming across workshops
      const updateRes = await providerServiceApi.update(
        editingService.id,
        {
          description: editDesc,
          priceMin: editPriceMin,
          priceMax: editPriceMax,
          surveyFee: isSurveyPaid ? Number(editSurveyFee) : 0,
          surveyFeeModel: isSurveyPaid ? "PAID" : "FREE",
          survey: {
            availability: "AVAILABLE",
            requirement: "OPTIONAL",
            fee_model: isSurveyPaid ? "PAID" : "FREE",
            fee_idr: isSurveyPaid ? Number(editSurveyFee) : 0,
          },
          duration: {
            min: editDurationMin,
            max: editDurationMax,
            unit: editDurationUnit,
          },
          warranty_config: computedEditWarrantyConfig,
        },
        lockVersion
      );

      const nextLock = (updateRes as any)?.data?.lock_version || (lockVersion + 1);

      // 2. Update coverage cities only if changed
      const oldCities = (editingService as any).coverageCityCodes || (editingService as any).coverage_city_codes || [];
      const hasCitiesChanged =
        editCityCodes.length !== oldCities.length ||
        !editCityCodes.every((c) => oldCities.includes(c));

      if (hasCitiesChanged && editCityCodes.length > 0) {
        await providerServiceApi.updateCoverageCities(
          editingService.id,
          editCityCodes,
          nextLock
        );
      }

      // 3. Upload new photos if any
      if (editNewPhotos.length > 0) {
        await providerServiceApi.uploadMultipleMedia(editingService.id, editNewPhotos);
      }

      // 4. Update local state immediately
      setApiServices((prev) =>
        prev.map((s: any) => {
          if (s.id === editingService.id || s._id === editingService.id) {
            return {
              ...s,
              name: editName,
              display_name: editName,
              description: editDesc,
              priceMin: editPriceMin,
              priceMax: editPriceMax,
              surveyFee: editSurveyFee,
              durationMin: editDurationMin,
              durationMax: editDurationMax,
              durationUnit: editDurationUnit,
              coverageCityCodes: editCityCodes,
              coverage_city_codes: editCityCodes,
              media: [
                ...editExistingMedia,
                ...editNewPhotoPreviews.map((p, idx) => ({
                  id: "med-new-" + idx,
                  url: p.previewUrl,
                  is_primary: p.isPrimary,
                })),
              ],
            };
          }
          return s;
        })
      );

      // Clean up object URLs
      editNewPhotoPreviews.forEach((p) => URL.revokeObjectURL(p.previewUrl));
      setEditNewPhotos([]);
      setEditNewPhotoPreviews([]);
      setEditingService(null);

      setToastMessage(`Perubahan katalog layanan "${editName}" berhasil disimpan ke database!`);
      setTimeout(() => setToastMessage(null), 3500);

      fetchCanonicalData();
    } catch (err: unknown) {
      showFeedback("Gagal Memperbarui Layanan", err instanceof Error ? err.message : "Gagal memperbarui layanan", "error");
    } finally {
      setIsEditSubmitting(false);
    }
  };

  const handleToggleStatus = async (service: ExtendedProviderMasterService) => {
    try {
      const nextStatus = service.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";

      // 0. Fetch latest service data from backend to check fresh media and lock_version
      let lockVersion = service.lockVersion || service.lock_version || 1;
      let freshMedia = service.media || (service as any).rawOffering?.media || [];
      try {
        const fresh = await providerServiceApi.get(service.id);
        if (fresh?.data) {
          lockVersion = fresh.data.lock_version || lockVersion;
          if (Array.isArray(fresh.data.media)) {
            freshMedia = fresh.data.media;
          }
        }
      } catch (e) {
        console.warn("Could not fetch fresh detail for status toggle:", e);
      }

      // Direct Activation guard (DEC04-01): must have at least 1 photo
      const hasMedia = Array.isArray(freshMedia) && freshMedia.length > 0;
      if (nextStatus === "ACTIVE" && !hasMedia) {
        showFeedback(
          "Foto Portofolio Wajib Diunggah",
          "Layanan ini belum memiliki foto utama portofolio. Sesuai ketentuan sistem, penawaran jasa wajib memiliki minimal 1 foto sebelum dapat diaktifkan ke publik. Silakan klik tombol 'Edit' dan unggah foto portofolio terlebih dahulu.",
          "warning"
        );
        return;
      }

      await providerServiceApi.changeStatus(service.id, nextStatus, lockVersion);

      setApiServices((prev) =>
        prev.map((s: any) =>
          (s.id === service.id || s._id === service.id) ? { ...s, status: nextStatus } : s
        )
      );

      setToastMessage(
        `Status layanan "${service.name}" diubah menjadi ${nextStatus === "INACTIVE" ? "Nonaktif" : "Aktif"}.`
      );
      setTimeout(() => setToastMessage(null), 3000);
      fetchCanonicalData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Gagal mengubah status layanan";
      if ((err as any)?.code === "SERVICE_MEDIA_PRIMARY_REQUIRED" || msg.includes("foto utama")) {
        showFeedback(
          "Foto Portofolio Diperlukan",
          "Layanan ini belum memiliki foto utama. Silakan klik tombol 'Edit' dan unggah foto portofolio terlebih dahulu sebelum mengaktifkannya.",
          "warning"
        );
      } else {
        showFeedback("Gagal Mengubah Status", msg, "error");
      }
    }
  };

  const handleArchiveService = (service: ExtendedProviderMasterService) => {
    setServiceToArchive(service);
  };

  const confirmExecuteArchive = async () => {
    if (!serviceToArchive) return;
    setIsArchiving(true);
    try {
      const lockVersion = serviceToArchive.lockVersion || serviceToArchive.lock_version || 1;
      try {
        await providerServiceApi.destroy(serviceToArchive.id, lockVersion);
      } catch {
        await providerServiceApi.changeStatus(serviceToArchive.id, "ARCHIVED", lockVersion);
      }

      setApiServices((prev) =>
        prev.map((s: any) =>
          (s.id === serviceToArchive.id || s._id === serviceToArchive.id) ? { ...s, status: "ARCHIVED" } : s
        )
      );

      const archivedName = serviceToArchive.name;
      setServiceToArchive(null);
      setToastMessage(`Layanan "${archivedName}" berhasil diarsipkan ke tab Arsip.`);
      setTimeout(() => setToastMessage(null), 3500);
      fetchCanonicalData();
    } catch (err: unknown) {
      showFeedback(
        "Gagal Mengarsipkan Layanan",
        err instanceof Error ? err.message : "Gagal mengarsipkan layanan",
        "error"
      );
    } finally {
      setIsArchiving(false);
    }
  };

  const handleRestoreService = async (service: ExtendedProviderMasterService) => {
    try {
      const lockVersion = service.lockVersion || service.lock_version || 1;
      await providerServiceApi.changeStatus(service.id, "ACTIVE", lockVersion);

      setApiServices((prev) =>
        prev.map((s: any) =>
          (s.id === service.id || s._id === service.id) ? { ...s, status: "ACTIVE" } : s
        )
      );

      setToastMessage(`Layanan "${service.name}" berhasil dipulihkan dari arsip dan diaktifkan kembali.`);
      setTimeout(() => setToastMessage(null), 3500);
      fetchCanonicalData();
    } catch (err: unknown) {
      showFeedback(
        "Gagal Memulihkan Layanan",
        err instanceof Error ? err.message : "Gagal memulihkan layanan dari arsip",
        "error"
      );
    }
  };

  const handleToggleAvailability = async (service: ExtendedProviderMasterService) => {
    try {
      const nextAvailability = service.availability === "UNAVAILABLE" ? "AVAILABLE" : "UNAVAILABLE";
      await providerServiceApi.update(service.id, { availability: nextAvailability });
      await fetchCanonicalData();
      setToastMessage(
        `Ketersediaan layanan "${service.name}" diubah menjadi ${nextAvailability === "AVAILABLE" ? "Tersedia (Available)" : "Tidak Tersedia (Unavailable)"}.`
      );
      setTimeout(() => setToastMessage(null), 3000);
    } catch (err: unknown) {
      showFeedback(
        "Gagal Mengubah Ketersediaan",
        err instanceof Error ? err.message : "Gagal mengubah ketersediaan layanan",
        "error"
      );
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

      {/* Page Header */}
      <PageHeader
        title="Katalog & Performa Layanan"
        description="Kelola penawaran layanan bengkel, pantau statistik pemesanan serta penyelesaian diagnosis, atau ajukan kategori baru."
        breadcrumbs={[
          { label: "Mitra Bengkel", href: "/provider/dashboard" },
          { label: "Katalog & Performa Layanan", href: "/provider/services" },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fetchCanonicalData()}
              disabled={isLoadingServices}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition shadow-servio-sm cursor-pointer disabled:opacity-50"
              title="Muat Ulang Data dari Server"
            >
              <ArrowsClockwise
                size={15}
                weight="bold"
                className={isLoadingServices ? "animate-spin text-[#0F4C81]" : "text-slate-600"}
              />
              <span>{isLoadingServices ? "Memuat..." : "Segarkan Data"}</span>
            </button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleOpenAddModal}
              className="flex items-center gap-1.5 shadow-servio-sm"
            >
              <Plus size={16} weight="bold" />
              <span>Tambah Layanan</span>
            </Button>
          </div>
        }
      />

      {/* 3 Consolidated Section Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 overflow-x-auto scrollbar-none">
        {(
          [
            { id: "katalog", label: `Daftar Layanan (${totalAllServicesCount})` },
            { id: "performa", label: "Performa & Pemesanan Layanan" },
            { id: "usulan", label: "Usulan Kategori Baru" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setPageTab(tab.id);
              router.replace(tab.id === "katalog" ? "/provider/services" : `/provider/services?tab=${tab.id}`);
            }}
            className={`px-4 py-2.5 text-xs font-bold border-b-2 transition whitespace-nowrap cursor-pointer ${
              pageTab === tab.id
                ? "border-[#0F4C81] text-[#0F4C81]"
                : "border-transparent text-slate-500 hover:text-slate-900"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {pageTab === "performa" ? (
        <ServicePerformanceTab
          onSelectServiceName={(name) => {
            setSearchQuery(name);
            setPageTab("katalog");
            router.replace("/provider/services");
          }}
        />
      ) : pageTab === "usulan" ? (
        <TaxonomyRequestTab />
      ) : (
        <ProviderServiceCatalogTab
          uniqueTakenCategoriesCount={uniqueTakenCategoriesCount}
          uniqueTakenSubcategoriesCount={uniqueTakenSubcategoriesCount}
          totalActiveServicesCount={totalActiveServicesCount}
          totalAllServicesCount={totalAllServicesCount}
          totalInactiveServicesCount={totalInactiveServicesCount}
          totalDraftServicesCount={totalDraftServicesCount}
          totalArchivedServicesCount={totalArchivedServicesCount}
          authWarning={authWarning}
          selectedStatusFilter={selectedStatusFilter}
          setSelectedStatusFilter={setSelectedStatusFilter}
          filteredServices={filteredServices}
          isLoadingServices={isLoadingServices}
          myServicesLength={myServices.length}
          brokenThumbUrls={brokenThumbUrls}
          setBrokenThumbUrls={setBrokenThumbUrls}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          selectedCategoryFilter={selectedCategoryFilter}
          handleCategoryFilterChange={handleCategoryFilterChange}
          takenCategories={takenCategories}
          selectedSubcategoryFilter={selectedSubcategoryFilter}
          setSelectedSubcategoryFilter={setSelectedSubcategoryFilter}
          takenSubcategories={takenSubcategories}
          getCategoryIcon={getCategoryIcon}
          getServiceWarrantyConfig={repo.getServiceWarrantyConfig}
          setInspectingService={setInspectingService}
          handleRestoreService={handleRestoreService}
          handleOpenEditModal={handleOpenEditModal}
          handleToggleStatus={handleToggleStatus}
          handleArchiveService={handleArchiveService}
          handleOpenAddModal={handleOpenAddModal}
        />
      )}
      {/* MODAL: INSPEKSI DETAIL PENAWARAN LAYANAN & METADATA DATABASE */}
      <ProviderServiceInspectModal
        service={inspectingService}
        copiedField={copiedField}
        isStoreActive={isStoreActive}
        getServiceWarrantyConfig={repo.getServiceWarrantyConfig}
        getCategoryIcon={getCategoryIcon}
        onCopy={handleCopy}
        onClose={() => setInspectingService(null)}
        onEdit={handleOpenEditModal}
      />
      <ProviderAddServiceModal
        isAddModalOpen={isAddModalOpen}
        setIsAddModalOpen={setIsAddModalOpen}
        serviceInputMode={serviceInputMode}
        setServiceInputMode={setServiceInputMode}
        selectedMasterDefId={selectedMasterDefId}
        masterSearchQuery={masterSearchQuery}
        setMasterSearchQuery={setMasterSearchQuery}
        masterFilterCatId={masterFilterCatId}
        setMasterFilterCatId={setMasterFilterCatId}
        selectedCatId={selectedCatId}
        selectedSubId={selectedSubId}
        setSelectedSubId={setSelectedSubId}
        serviceName={serviceName}
        setServiceName={setServiceName}
        serviceDesc={serviceDesc}
        setServiceDesc={setServiceDesc}
        availabilityState={availabilityState}
        priceMin={priceMin}
        setPriceMin={setPriceMin}
        priceMax={priceMax}
        setPriceMax={setPriceMax}
        surveyFeeType={surveyFeeType}
        setSurveyFeeType={setSurveyFeeType}
        surveyFee={surveyFee}
        setSurveyFee={setSurveyFee}
        durationMin={durationMin}
        setDurationMin={setDurationMin}
        durationMax={durationMax}
        setDurationMax={setDurationMax}
        durationUnit={durationUnit}
        setDurationUnit={setDurationUnit}
        selectedServicePresetId={selectedServicePresetId}
        setSelectedServicePresetId={setSelectedServicePresetId}
        warrantyDurationDays={warrantyDurationDays}
        setWarrantyDurationDays={setWarrantyDurationDays}
        isWarrantySupported={isWarrantySupported}
        setIsWarrantySupported={setIsWarrantySupported}
        selectedPhotos={selectedPhotos}
        setSelectedPhotos={setSelectedPhotos}
        photoPreviews={photoPreviews}
        setPhotoPreviews={setPhotoPreviews}
        isSubmitting={isSubmitting}
        isDragOver={isDragOver}
        setIsDragOver={setIsDragOver}
        fileInputRef={fileInputRef}
        resolvedMasterDefinitions={resolvedMasterDefinitions}
        filteredMasterDefinitions={filteredMasterDefinitions}
        selectedMasterDefinition={selectedMasterDefinition}
        activeCategories={activeCategories}
        availableSubcategories={availableSubcategories}
        activeProviderPresets={activeProviderPresets}
        handleCategoryChange={handleCategoryChange}
        handleSelectMasterDefinition={handleSelectMasterDefinition}
        handleSwitchToExistingMaster={handleSwitchToExistingMaster}
        handlePhotoFiles={handlePhotoFiles}
        handleSetPrimaryPhoto={handleSetPrimaryPhoto}
        handleRemovePhoto={handleRemovePhoto}
        handleSaveNewService={handleSaveNewService}
      />

      <ProviderEditServiceModal
        editingService={editingService}
        setEditingService={setEditingService}
        editName={editName}
        editDesc={editDesc}
        setEditDesc={setEditDesc}
        editPriceMin={editPriceMin}
        setEditPriceMin={setEditPriceMin}
        editPriceMax={editPriceMax}
        setEditPriceMax={setEditPriceMax}
        editSurveyFeeType={editSurveyFeeType}
        setEditSurveyFeeType={setEditSurveyFeeType}
        editSurveyFee={editSurveyFee}
        setEditSurveyFee={setEditSurveyFee}
        editDurationMin={editDurationMin}
        setEditDurationMin={setEditDurationMin}
        editDurationMax={editDurationMax}
        setEditDurationMax={setEditDurationMax}
        editDurationUnit={editDurationUnit}
        setEditDurationUnit={setEditDurationUnit}
        editExistingMedia={editExistingMedia}
        editNewPhotos={editNewPhotos}
        setEditNewPhotos={setEditNewPhotos}
        editNewPhotoPreviews={editNewPhotoPreviews}
        setEditNewPhotoPreviews={setEditNewPhotoPreviews}
        isEditSubmitting={isEditSubmitting}
        isEditDragOver={isEditDragOver}
        setIsEditDragOver={setIsEditDragOver}
        editFileInputRef={editFileInputRef}
        editSelectedServicePresetId={editSelectedServicePresetId}
        setEditSelectedServicePresetId={setEditSelectedServicePresetId}
        editWarrantyDurationDays={editWarrantyDurationDays}
        setEditWarrantyDurationDays={setEditWarrantyDurationDays}
        editWarrantySupported={editWarrantySupported}
        setEditWarrantySupported={setEditWarrantySupported}
        activeProviderPresets={activeProviderPresets}
        activeDurations={activeDurations}
        handleEditPhotoFiles={handleEditPhotoFiles}
        handleRemoveExistingMedia={handleRemoveExistingMedia}
        handleRemoveEditNewPhoto={handleRemoveEditNewPhoto}
        handleSaveEditService={handleSaveEditService}
      />
      <ProviderServiceArchiveModal
        service={serviceToArchive}
        isArchiving={isArchiving}
        onClose={() => setServiceToArchive(null)}
        onConfirm={confirmExecuteArchive}
      />

      <ProviderServiceFeedbackModal
        feedbackModal={feedbackModal}
        onClose={() => setFeedbackModal(null)}
      />
    </div>
  );
}

export default function ProviderServiceOfferingsPage() {
  return (
    <Suspense fallback={null}>
      <ProviderServiceOfferingsContent />
    </Suspense>
  );
}
