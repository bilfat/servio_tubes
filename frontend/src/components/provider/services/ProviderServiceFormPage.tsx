"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  UploadSimple,
  Trash,
  WarningCircle,
  CheckCircle,
} from "@phosphor-icons/react";
import {
  providerServiceApi,
  serviceDefinitionApi,
  taxonomyApi,
  OFFICIAL_CITIES,
  type ApiProviderMasterService,
} from "@/lib/servioApi";
import { useAfterSales } from "@/features/afterSales/useAfterSales";
import { useActiveRole } from "@/context/RoleContext";
import { Button } from "@/components/ui/Button";
import { Toast } from "@/components/feedback/Toast";
import { SectionCard } from "@/components/business/BusinessUi";

interface ServiceDefOption {
  id: string;
  name: string;
  category_id: string;
  subcategory_id: string;
  description?: string;
}

interface TaxonomyItem {
  id: string;
  name: string;
  categoryId?: string;
}

export function ProviderServiceFormPage({
  mode,
  serviceId,
}: {
  mode: "create" | "edit";
  serviceId?: string;
}) {
  const router = useRouter();
  const { user } = useActiveRole();
  const { warrantyPresets } = useAfterSales();

  const currentOrgId = user?.activeOrganization?.id || user?.organizationId || "";
  const activeProviderPresets = useMemo(
    () =>
      (warrantyPresets || []).filter(
        (p) =>
          p.isActive &&
          (p.organizationType === "PROVIDER" ||
            (currentOrgId && p.organizationId === currentOrgId))
      ),
    [warrantyPresets, currentOrgId]
  );

  const [definitions, setDefinitions] = useState<ServiceDefOption[]>([]);
  const [categories, setCategories] = useState<TaxonomyItem[]>([]);
  const [subcategories, setSubcategories] = useState<TaxonomyItem[]>([]);

  const [isLoadingInitial, setIsLoadingInitial] = useState(mode === "edit");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [lockVersion, setLockVersion] = useState<number>(1);
  const [existingMedia, setExistingMedia] = useState<Array<{ id: string; url: string }>>([]);

  // Explicit safe choices — no auto-selected service definition, price, or warranty
  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const [selectedSubcategoryId, setSelectedSubcategoryId] = useState("");
  const [selectedDefId, setSelectedDefId] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [description, setDescription] = useState("");

  // Pricing & survey
  const [priceModel, setPriceModel] = useState<"RANGE" | "AFTER_SURVEY" | "FREE">("RANGE");
  const [priceMin, setPriceMin] = useState("");
  const [priceMax, setPriceMax] = useState("");
  const [surveyAvailability, setSurveyAvailability] = useState<"AVAILABLE" | "NOT_AVAILABLE">("AVAILABLE");
  const [surveyFeeModel, setSurveyFeeModel] = useState<"FREE" | "PAID" | "UNSELECTED">("UNSELECTED");
  const [surveyFee, setSurveyFee] = useState("");

  // Coverage
  const [coverageCities, setCoverageCities] = useState<string[]>([]);

  // Media
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [filePreviews, setFilePreviews] = useState<string[]>([]);

  // Warranty (explicit choice)
  const [warrantyChoice, setWarrantyChoice] = useState<"UNSELECTED" | "NONE" | "PRESET">("UNSELECTED");
  const [selectedPresetId, setSelectedPresetId] = useState("");

  const [isDirty, setIsDirty] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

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
      serviceDefinitionApi.list(),
      taxonomyApi.getCategories({ master: "JASA", status: "ACTIVE" }),
      taxonomyApi.getSubcategories({ master: "JASA", status: "ACTIVE" }),
    ]).then(([defRes, catRes, subRes]) => {
      if (!active) return;
      if (defRes.status === "fulfilled" && Array.isArray(defRes.value?.data)) {
        setDefinitions(defRes.value.data);
      }
      if (catRes.status === "fulfilled" && Array.isArray(catRes.value?.data)) {
        setCategories(catRes.value.data.map((c: { id: string; name: string }) => ({ id: c.id, name: c.name })));
      }
      if (subRes.status === "fulfilled" && Array.isArray(subRes.value?.data)) {
        setSubcategories(
          subRes.value.data.map((s: { id: string; name: string; category_id?: string; categoryId?: string }) => ({
            id: s.id,
            name: s.name,
            categoryId: s.category_id || s.categoryId,
          }))
        );
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (mode !== "edit" || !serviceId) return;
    let active = true;
    setIsLoadingInitial(true);
    setLoadError(null);
    providerServiceApi
      .get(serviceId)
      .then((res) => {
        if (!active) return;
        const s = res?.data;
        if (!s) {
          setLoadError("Layanan tidak ditemukan.");
          return;
        }
        setLockVersion(Number(s.lock_version || 1));
        setSelectedDefId(s.service_definition_id || s.serviceDefinitionId || s.definition?.id || "");
        setSelectedCategoryId(s.definition?.category_id || s.categoryId || "");
        setSelectedSubcategoryId(s.definition?.subcategory_id || s.subcategoryId || "");
        setDisplayName(s.display_name || s.name || "");
        setDescription(s.description || "");
        const pm = s.pricing?.model || s.price_model || "RANGE";
        setPriceModel(pm === "FREE" || pm === "AFTER_SURVEY" ? pm : "RANGE");
        setPriceMin(s.priceMin ? String(s.priceMin) : "");
        setPriceMax(s.priceMax ? String(s.priceMax) : "");
        setSurveyAvailability(
          s.survey?.availability === "NOT_AVAILABLE" || s.surveyAvailability === "NOT_AVAILABLE"
            ? "NOT_AVAILABLE"
            : "AVAILABLE"
        );
        const sfm = s.survey?.fee_model || s.surveyFeeModel || "";
        if (sfm === "FREE") setSurveyFeeModel("FREE");
        else if (sfm === "PAID") {
          setSurveyFeeModel("PAID");
          setSurveyFee(String(s.survey?.fee_idr ?? s.surveyFee ?? ""));
        }
        setCoverageCities(
          Array.isArray(s.coverage_city_codes)
            ? s.coverage_city_codes
            : Array.isArray(s.coverage_cities)
            ? s.coverage_cities.map((c: { city_code: string }) => c.city_code)
            : []
        );
        setExistingMedia(
          Array.isArray(s.media)
            ? s.media.map((m: { id: string; url: string }) => ({ id: m.id, url: m.url }))
            : []
        );
        const wc = s.warranty_config || s.warrantyConfig;
        if (wc && (wc.enabled || wc.duration_days > 0 || wc.durationDays > 0)) {
          setWarrantyChoice("PRESET");
          setSelectedPresetId(wc.preset_id || wc.presetId || "");
        } else {
          setWarrantyChoice("NONE");
        }
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : "Gagal memuat detail layanan.");
      })
      .finally(() => {
        if (active) setIsLoadingInitial(false);
      });
    return () => {
      active = false;
    };
  }, [mode, serviceId]);

  useEffect(() => {
    const urls = newFiles.map((f) => URL.createObjectURL(f));
    setFilePreviews(urls);
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, [newFiles]);

  const filteredSubcategories = useMemo(
    () =>
      selectedCategoryId
        ? subcategories.filter((s) => s.categoryId === selectedCategoryId)
        : subcategories,
    [subcategories, selectedCategoryId]
  );

  const filteredDefinitions = useMemo(() => {
    return definitions.filter((d) => {
      if (selectedCategoryId && d.category_id !== selectedCategoryId) return false;
      if (selectedSubcategoryId && d.subcategory_id !== selectedSubcategoryId) return false;
      return true;
    });
  }, [definitions, selectedCategoryId, selectedSubcategoryId]);

  const toggleCity = (code: string) => {
    setCoverageCities((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
    setIsDirty(true);
  };

  const buildWarrantyConfig = () => {
    if (warrantyChoice === "NONE") {
      return { enabled: false, duration_days: 0 };
    }
    const preset = activeProviderPresets.find((p) => p.id === selectedPresetId);
    if (!preset) return undefined;
    return {
      enabled: true,
      preset_id: preset.id,
      preset_name: preset.name,
      duration_days: preset.durationDays,
      warranty_type: "SERVICE_WORKMANSHIP",
      coverage_summary: preset.coverage || "",
      exclusions: preset.exclusions || "",
    };
  };

  const validate = (): string | null => {
    if (mode === "create" && !selectedDefId) {
      return "Pilih jenis layanan terlebih dahulu.";
    }
    if (displayName.trim().length < 3) {
      return "Nama penawaran layanan wajib diisi minimal 3 karakter.";
    }
    if (priceModel === "RANGE") {
      const min = Number(priceMin);
      const max = Number(priceMax);
      if (!priceMin || !Number.isFinite(min) || min <= 0) {
        return "Tarif minimum wajib diisi lebih dari Rp 0.";
      }
      if (!priceMax || !Number.isFinite(max) || max < min) {
        return "Tarif maksimum harus sama atau lebih besar dari tarif minimum.";
      }
    }
    if (surveyAvailability === "AVAILABLE") {
      if (surveyFeeModel === "UNSELECTED") {
        return "Pilih apakah biaya survei gratis atau berbayar.";
      }
      if (surveyFeeModel === "PAID" && (!surveyFee || Number(surveyFee) <= 0)) {
        return "Nominal biaya survei wajib diisi lebih dari Rp 0.";
      }
    }
    if (coverageCities.length === 0) {
      return "Pilih minimal satu kota jangkauan layanan.";
    }
    if (warrantyChoice === "UNSELECTED") {
      return "Konfirmasi ketentuan garansi layanan (tanpa garansi atau pilih paket).";
    }
    if (warrantyChoice === "PRESET" && !selectedPresetId) {
      return "Pilih paket garansi layanan yang diinginkan.";
    }
    return null;
  };

  const handleSubmit = async (activateAfterSave: boolean) => {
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
      const surveyPayload = {
        availability: surveyAvailability,
        requirement: "OPTIONAL" as const,
        fee_model: (surveyFeeModel === "PAID" ? "PAID" : "FREE") as "FREE" | "PAID",
        fee_idr: surveyFeeModel === "PAID" ? Number(surveyFee) : 0,
      };
      const pricingPayload = {
        model: priceModel,
        min_price_idr: priceModel === "RANGE" ? Number(priceMin) : priceModel === "FREE" ? 0 : null,
        max_price_idr: priceModel === "RANGE" ? Number(priceMax) : priceModel === "FREE" ? 0 : null,
      };
      const warrantyConfig = buildWarrantyConfig();

      if (mode === "create") {
        const res = await providerServiceApi.create({
          service_definition_id: selectedDefId,
          display_name: displayName.trim(),
          description: description.trim(),
          pricing: pricingPayload,
          survey: surveyPayload,
          coverage_city_codes: coverageCities,
          ...(warrantyConfig ? { warranty_config: warrantyConfig } : {}),
        } as Parameters<typeof providerServiceApi.create>[0]);

        const rawCreated = res?.data as unknown as
          | ({ data?: ApiProviderMasterService } & Partial<ApiProviderMasterService>)
          | undefined;
        const createdService = rawCreated?.data ?? rawCreated;
        const createdId = createdService?.id || "";
        const createdLv = Number(createdService?.lock_version || 1);
        if (createdId && newFiles.length > 0) {
          await providerServiceApi.uploadMultipleMedia(createdId, newFiles);
        }
        if (createdId && activateAfterSave) {
          await providerServiceApi.changeStatus(createdId, "ACTIVE", createdLv).catch(() => {});
        }
        setIsDirty(false);
        setToast({
          message: activateAfterSave
            ? "Layanan berhasil disimpan dan diaktifkan."
            : "Layanan berhasil disimpan sebagai draf.",
          type: "success",
        });
        setTimeout(() => router.push("/provider/services"), 500);
      } else if (serviceId) {
        await providerServiceApi.update(
          serviceId,
          {
            display_name: displayName.trim(),
            description: description.trim(),
            pricing: pricingPayload,
            survey: surveyPayload,
            ...(warrantyConfig ? { warranty_config: warrantyConfig } : {}),
          },
          lockVersion
        );
        await providerServiceApi.updateCoverageCities(serviceId, coverageCities, lockVersion).catch(() => {});
        if (newFiles.length > 0) {
          await providerServiceApi.uploadMultipleMedia(serviceId, newFiles);
        }
        setIsDirty(false);
        setToast({ message: "Perubahan layanan berhasil disimpan.", type: "success" });
        setTimeout(() => router.push("/provider/services"), 500);
      }
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Gagal menyimpan layanan. Periksa kembali isian Anda."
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
        <p className="text-base font-semibold text-neutral-dark">Layanan Tidak Dapat Dimuat</p>
        <p className="text-sm text-neutral-slate">{loadError}</p>
        <Link
          href="/provider/services"
          className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-lg bg-primary text-white text-sm font-semibold"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Kembali ke Katalog Layanan</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl space-y-5 pb-16 font-body">
      <div className="space-y-2">
        <Link
          href="/provider/services"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-slate hover:text-primary min-h-[36px]"
        >
          <ArrowLeft size={16} weight="bold" aria-hidden="true" />
          <span>Kembali ke Layanan</span>
        </Link>
        <h1 className="type-h1 text-neutral-dark">
          {mode === "create" ? "Tambah Layanan" : "Edit Layanan"}
        </h1>
        <p className="type-body text-neutral-slate">
          Lengkapi jenis layanan, tarif, ketentuan survei, cakupan area, dan garansi. Perubahan tarif tidak memengaruhi pesanan yang sudah berjalan.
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

      {/* 1. Jenis Layanan */}
      <SectionCard title="Jenis Layanan">
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="svc-cat" className="text-xs font-semibold text-neutral-dark block">
                Kategori Jasa
              </label>
              <select
                id="svc-cat"
                value={selectedCategoryId}
                disabled={mode === "edit"}
                onChange={(e) => {
                  setSelectedCategoryId(e.target.value);
                  setSelectedSubcategoryId("");
                  setSelectedDefId("");
                  setIsDirty(true);
                }}
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white text-base sm:text-sm text-neutral-dark disabled:bg-slate-100 disabled:text-neutral-muted cursor-pointer"
              >
                <option value="">Semua kategori jasa</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="svc-subcat" className="text-xs font-semibold text-neutral-dark block">
                Subkategori Jasa
              </label>
              <select
                id="svc-subcat"
                value={selectedSubcategoryId}
                disabled={mode === "edit"}
                onChange={(e) => {
                  setSelectedSubcategoryId(e.target.value);
                  setSelectedDefId("");
                  setIsDirty(true);
                }}
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white text-base sm:text-sm text-neutral-dark disabled:bg-slate-100 disabled:text-neutral-muted cursor-pointer"
              >
                <option value="">Semua subkategori</option>
                {filteredSubcategories.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="svc-def" className="text-xs font-semibold text-neutral-dark block">
              Pilih Jenis Layanan {mode === "create" && <span className="text-error">*</span>}
            </label>
            <select
              id="svc-def"
              value={selectedDefId}
              disabled={mode === "edit"}
              onChange={(e) => {
                const nextId = e.target.value;
                setSelectedDefId(nextId);
                const def = definitions.find((d) => d.id === nextId);
                if (def) {
                  setSelectedCategoryId(def.category_id);
                  setSelectedSubcategoryId(def.subcategory_id);
                  if (!displayName.trim()) setDisplayName(def.name);
                }
                setIsDirty(true);
              }}
              className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white text-base sm:text-sm text-neutral-dark disabled:bg-slate-100 disabled:text-neutral-muted cursor-pointer"
            >
              <option value="">Pilih jenis layanan yang sesuai</option>
              {filteredDefinitions.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            <p className="text-xs text-neutral-slate">
              Jenis layanan belum tersedia?{" "}
              <Link href="/provider/services?tab=usulan" className="font-semibold text-primary hover:underline">
                Ajukan kategori layanan baru
              </Link>
            </p>
          </div>
        </div>
      </SectionCard>

      {/* 2. Informasi Layanan */}
      <SectionCard title="Informasi Layanan">
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="svc-name" className="text-xs font-semibold text-neutral-dark block">
              Nama Penawaran Layanan <span className="text-error">*</span>
            </label>
            <input
              id="svc-name"
              type="text"
              value={displayName}
              onChange={(e) => {
                setDisplayName(e.target.value);
                setIsDirty(true);
              }}
              placeholder="Contoh: Cuci & Perawatan AC Split 0.5–2 PK"
              className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 bg-white text-base sm:text-sm text-neutral-dark"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="svc-desc" className="text-xs font-semibold text-neutral-dark block">
              Deskripsi &amp; Cakupan Pekerjaan
            </label>
            <textarea
              id="svc-desc"
              rows={4}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                setIsDirty(true);
              }}
              placeholder="Jelaskan tahapan pengerjaan, apa saja yang termasuk, dan persiapan yang perlu diketahui pelanggan."
              className="w-full p-3.5 rounded-lg border border-slate-300 bg-white text-base sm:text-sm text-neutral-dark"
            />
          </div>
        </div>
      </SectionCard>

      {/* 3. Portofolio / Media */}
      <SectionCard title="Portofolio & Foto Layanan">
        <div className="flex flex-wrap gap-3">
          {existingMedia.map((m) => (
            <div key={m.id} className="w-24 h-24 rounded-lg border border-slate-200 overflow-hidden bg-slate-50">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={m.url} alt="Foto layanan tersimpan" className="w-full h-full object-cover" />
            </div>
          ))}
          {filePreviews.map((url, idx) => (
            <div key={url} className="relative w-24 h-24 rounded-lg border border-slate-200 overflow-hidden bg-slate-50">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt={`Pratinjau foto ${idx + 1}`} className="w-full h-full object-cover" />
              <button
                type="button"
                onClick={() => setNewFiles((prev) => prev.filter((_, i) => i !== idx))}
                aria-label="Hapus foto"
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
              onChange={(e) => {
                const list = Array.from(e.target.files || []);
                if (list.length > 0) {
                  setNewFiles((prev) => [...prev, ...list].slice(0, 6));
                  setIsDirty(true);
                }
                e.target.value = "";
              }}
              className="sr-only"
            />
          </label>
        </div>
      </SectionCard>

      {/* 4. Tarif & Biaya Survei */}
      <SectionCard
        title="Tarif & Biaya Survei"
        description="Isi rentang estimasi harga jasa dan ketentuan biaya survei secara jelas."
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="svc-price-model" className="text-xs font-semibold text-neutral-dark block">
              Model Tarif Jasa
            </label>
            <select
              id="svc-price-model"
              value={priceModel}
              onChange={(e) => {
                setPriceModel(e.target.value as "RANGE" | "AFTER_SURVEY" | "FREE");
                setIsDirty(true);
              }}
              className="w-full sm:max-w-xs min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white text-base sm:text-sm text-neutral-dark cursor-pointer"
            >
              <option value="RANGE">Estimasi Rentang Harga</option>
              <option value="AFTER_SURVEY">Ditentukan Setelah Survei</option>
              <option value="FREE">Gratis</option>
            </select>
          </div>

          {priceModel === "RANGE" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="svc-price-min" className="text-xs font-semibold text-neutral-dark block">
                  Tarif Minimum (Rp) <span className="text-error">*</span>
                </label>
                <input
                  id="svc-price-min"
                  type="number"
                  min={1}
                  inputMode="numeric"
                  value={priceMin}
                  onChange={(e) => {
                    setPriceMin(e.target.value);
                    setIsDirty(true);
                  }}
                  placeholder="Contoh: 75000"
                  className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 bg-white text-base sm:text-sm tabular-nums text-neutral-dark"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="svc-price-max" className="text-xs font-semibold text-neutral-dark block">
                  Tarif Maksimum (Rp) <span className="text-error">*</span>
                </label>
                <input
                  id="svc-price-max"
                  type="number"
                  min={1}
                  inputMode="numeric"
                  value={priceMax}
                  onChange={(e) => {
                    setPriceMax(e.target.value);
                    setIsDirty(true);
                  }}
                  placeholder="Contoh: 250000"
                  className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 bg-white text-base sm:text-sm tabular-nums text-neutral-dark"
                />
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-slate-100 space-y-3">
            <div className="space-y-1.5">
              <label htmlFor="svc-survey-avail" className="text-xs font-semibold text-neutral-dark block">
                Layanan Survei / Diagnosis
              </label>
              <select
                id="svc-survey-avail"
                value={surveyAvailability}
                onChange={(e) => {
                  setSurveyAvailability(e.target.value as "AVAILABLE" | "NOT_AVAILABLE");
                  setIsDirty(true);
                }}
                className="w-full sm:max-w-xs min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white text-base sm:text-sm text-neutral-dark cursor-pointer"
              >
                <option value="AVAILABLE">Tersedia survei / diagnosis</option>
                <option value="NOT_AVAILABLE">Tanpa survei awal</option>
              </select>
            </div>

            {surveyAvailability === "AVAILABLE" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="svc-survey-fee-model" className="text-xs font-semibold text-neutral-dark block">
                    Biaya Survei <span className="text-error">*</span>
                  </label>
                  <select
                    id="svc-survey-fee-model"
                    value={surveyFeeModel}
                    onChange={(e) => {
                      setSurveyFeeModel(e.target.value as "FREE" | "PAID" | "UNSELECTED");
                      if (e.target.value !== "PAID") setSurveyFee("");
                      setIsDirty(true);
                    }}
                    className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white text-base sm:text-sm text-neutral-dark cursor-pointer"
                  >
                    <option value="UNSELECTED">Pilih biaya survei</option>
                    <option value="FREE">Gratis</option>
                    <option value="PAID">Berbayar</option>
                  </select>
                </div>

                {surveyFeeModel === "PAID" && (
                  <div className="space-y-1.5">
                    <label htmlFor="svc-survey-fee" className="text-xs font-semibold text-neutral-dark block">
                      Nominal Biaya Survei (Rp) <span className="text-error">*</span>
                    </label>
                    <input
                      id="svc-survey-fee"
                      type="number"
                      min={1}
                      inputMode="numeric"
                      value={surveyFee}
                      onChange={(e) => {
                        setSurveyFee(e.target.value);
                        setIsDirty(true);
                      }}
                      placeholder="Contoh: 50000"
                      className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 bg-white text-base sm:text-sm tabular-nums text-neutral-dark"
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </SectionCard>

      {/* 5. Area Layanan */}
      <SectionCard title="Kota Layanan">
        <div className="space-y-4">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-neutral-dark">
              Kota Jangkauan Layanan <span className="text-error">*</span>
            </p>
            <div className="flex flex-wrap gap-2">
              {OFFICIAL_CITIES.map((city) => {
                const selected = coverageCities.includes(city.code);
                return (
                  <button
                    key={city.code}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleCity(city.code)}
                    className={`min-h-[38px] px-3 rounded-full border text-xs font-semibold transition-colors cursor-pointer ${
                      selected
                        ? "bg-primary text-white border-primary"
                        : "bg-white text-neutral-slate border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    {city.name}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </SectionCard>

      {/* 6. Garansi */}
      <SectionCard
        title="Ketentuan Garansi"
        description="Pilih secara eksplisit apakah layanan menyertakan garansi pengerjaan."
      >
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-3">
            <label className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg border border-slate-300 cursor-pointer text-sm">
              <input
                type="radio"
                name="svc-warranty"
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
                name="svc-warranty"
                checked={warrantyChoice === "PRESET"}
                onChange={() => {
                  setWarrantyChoice("PRESET");
                  setIsDirty(true);
                }}
                className="accent-primary"
              />
              <span className="font-medium text-neutral-dark">Gunakan paket garansi bengkel</span>
            </label>
          </div>

          {warrantyChoice === "PRESET" && (
            <div className="space-y-1.5">
              <label htmlFor="svc-warranty-preset" className="text-xs font-semibold text-neutral-dark block">
                Paket Garansi <span className="text-error">*</span>
              </label>
              <select
                id="svc-warranty-preset"
                value={selectedPresetId}
                onChange={(e) => {
                  setSelectedPresetId(e.target.value);
                  setIsDirty(true);
                }}
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white text-base sm:text-sm text-neutral-dark cursor-pointer"
              >
                <option value="">Pilih paket garansi</option>
                {activeProviderPresets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.durationDays} hari)
                  </option>
                ))}
              </select>
              {activeProviderPresets.length === 0 && (
                <p className="text-xs text-neutral-slate">
                  Belum ada paket garansi aktif.{" "}
                  <Link href="/provider/warranty?tab=opsi" className="font-semibold text-primary hover:underline">
                    Buat paket garansi
                  </Link>
                </p>
              )}
            </div>
          )}
        </div>
      </SectionCard>

      {/* Footer */}
      <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-end gap-2.5">
        <Link
          href="/provider/services"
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
              Simpan Draf
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              isLoading={isSubmitting}
              leftIcon={<CheckCircle size={16} weight="bold" />}
              onClick={() => void handleSubmit(true)}
            >
              Simpan &amp; Aktifkan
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
