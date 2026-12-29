"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useAutoRefresh } from "@/hooks/useAutoRefresh";
import {
  ShieldCheck,
  Percent,
  Receipt,
  ArrowsClockwise,
  CheckCircle,
  Eye,
  MagnifyingGlass,
  Sparkle,
  WarningCircle,
  Storefront,
  Plus,
  PaperPlaneTilt,
  PencilSimpleLine,
  LockKey,
  Wrench,
  Check,
} from "@phosphor-icons/react";
import { financeApi } from "@/lib/servioApi";
import {
  FeePolicyGroupModel,
  FeePolicyVersionModel,
  FeePolicyTargetModel,
} from "@/types/finance";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { PlatformPolicyModals } from "@/components/features/executive/policies/PlatformPolicyModals";
import { notifyFinanceConfigChanged } from "@/hooks/useFinanceSyncRefresh";

// 5 Canonical Tabs per Finance V3 Final Locked Plan
type PolicyTab = "active" | "draft" | "scheduled" | "history" | "inactive";

interface FlatVersionItem {
  group: FeePolicyGroupModel;
  version: FeePolicyVersionModel;
}

export default function CeoPlatformPoliciesPage() {
  const [activeTab, setActiveTab] = useState<PolicyTab>("active");

  const [policyGroups, setPolicyGroups] = useState<FeePolicyGroupModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [showRevisionModal, setShowRevisionModal] = useState(false);
  const [inspectingItem, setInspectingItem] = useState<FlatVersionItem | null>(null);

  // Selected item for Publish / Revision / Rename
  const [selectedForPublish, setSelectedForPublish] = useState<FlatVersionItem | null>(null);
  const [selectedForRevision, setSelectedForRevision] = useState<FlatVersionItem | null>(null);
  const [selectedForRename, setSelectedForRename] = useState<FlatVersionItem | null>(null);
  const [showRenameModal, setShowRenameModal] = useState(false);
  const [renameInput, setRenameInput] = useState("");
  const [renameDescriptionInput, setRenameDescriptionInput] = useState("");

  // Form states for Create Policy (+ Tambah Aturan Biaya)
  const [newPolicyName, setNewPolicyName] = useState("Kebijakan Biaya & Komisi Barang 2026");
  const [slugRandomNumber, setSlugRandomNumber] = useState<number>(() => Math.floor(1000 + Math.random() * 9000));

  // Helper function to generate slug from name: srv-[nama-aturan]-[random-nomor]
  const generateSlugFromName = (name: string, randNum: number = slugRandomNumber): string => {
    const clean = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 70);
    return clean ? `srv-${clean}-${randNum}` : `srv-${randNum}`;
  };

  const [newPolicySlug, setNewPolicySlug] = useState(() => {
    const initialRand = Math.floor(1000 + Math.random() * 9000);
    const clean = "Kebijakan Biaya & Komisi Barang 2026"
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 70);
    return `srv-${clean}-${initialRand}`;
  });

  const [newPolicyDescription, setNewPolicyDescription] = useState(
    "Kebijakan tarif biaya aplikasi checkout customer dan komisi penjualan merchant produk SERVIO."
  );
  const [newChangeReason, setNewChangeReason] = useState("Penetapan tarif awal operasional order barang");

  // Regenerate random number and refresh slug
  const regenerateSlugRandomNumber = () => {
    const newRand = Math.floor(1000 + Math.random() * 9000);
    setSlugRandomNumber(newRand);
    setNewPolicySlug(generateSlugFromName(newPolicyName, newRand));
  };

  // Open create modal with fresh random number
  const openCreateModal = () => {
    const newRand = Math.floor(1000 + Math.random() * 9000);
    setSlugRandomNumber(newRand);
    setNewPolicySlug(generateSlugFromName(newPolicyName, newRand));
    setShowCreateModal(true);
  };

  // Target Selection Multi-Select: ("CUSTOMER" | "MERCHANT" | "PROVIDER")[]
  const [selectedTargets, setSelectedTargets] = useState<Array<"CUSTOMER" | "MERCHANT" | "PROVIDER">>([
    "CUSTOMER",
    "MERCHANT",
  ]);

  const toggleTarget = (target: "CUSTOMER" | "MERCHANT" | "PROVIDER") => {
    setSelectedTargets((prev) =>
      prev.includes(target) ? prev.filter((t) => t !== target) : [...prev, target]
    );
  };

  // Target 1: Customer Product App Fee (Once per checkout)
  const [customerFeeType, setCustomerFeeType] = useState<"FIXED" | "PERCENTAGE">("FIXED");
  const [customerFeeAmount, setCustomerFeeAmount] = useState<number>(3000);
  const [customerFeePercent, setCustomerFeePercent] = useState<number>(1.0);

  // Target 2: Merchant Product Commission (Per merchant order)
  const [merchantFeeType, setMerchantFeeType] = useState<"FIXED" | "PERCENTAGE">("PERCENTAGE");
  const [merchantFeePercent, setMerchantFeePercent] = useState<number>(5.0);
  const [merchantFeeAmount, setMerchantFeeAmount] = useState<number>(5000);

  // Target 3: Mitra Jasa Commission (Per service order 05B)
  const [providerFeeType, setProviderFeeType] = useState<"FIXED" | "PERCENTAGE">("PERCENTAGE");
  const [providerFeePercent, setProviderFeePercent] = useState<number>(10.0);
  const [providerFeeAmount, setProviderFeeAmount] = useState<number>(10000);

  // Publish Form States
  const [publishMode, setPublishMode] = useState<"IMMEDIATE" | "SCHEDULED">("IMMEDIATE");
  const [publishEffectiveDate, setPublishEffectiveDate] = useState<string>("");

  // Revision Form States
  const [revisionReason, setRevisionReason] = useState("");
  const [revPolicyName, setRevPolicyName] = useState("");
  const [revPolicyDescription, setRevPolicyDescription] = useState("");
  const [revSelectedTargets, setRevSelectedTargets] = useState<Array<"CUSTOMER" | "MERCHANT" | "PROVIDER">>([
    "CUSTOMER",
    "MERCHANT",
  ]);

  const toggleRevTarget = (target: "CUSTOMER" | "MERCHANT" | "PROVIDER") => {
    setRevSelectedTargets((prev) =>
      prev.includes(target) ? prev.filter((t) => t !== target) : [...prev, target]
    );
  };

  const [revCustomerFeeType, setRevCustomerFeeType] = useState<"FIXED" | "PERCENTAGE">("FIXED");
  const [revCustomerAmount, setRevCustomerAmount] = useState<number>(3000);
  const [revCustomerPercent, setRevCustomerPercent] = useState<number>(1.0);
  const [revMerchantFeeType, setRevMerchantFeeType] = useState<"FIXED" | "PERCENTAGE">("PERCENTAGE");
  const [revMerchantPercent, setRevMerchantPercent] = useState<number>(5.0);
  const [revMerchantAmount, setRevMerchantAmount] = useState<number>(5000);
  const [revProviderFeeType, setRevProviderFeeType] = useState<"FIXED" | "PERCENTAGE">("PERCENTAGE");
  const [revProviderFeePercent, setRevProviderFeePercent] = useState<number>(10.0);
  const [revProviderFeeAmount, setRevProviderFeeAmount] = useState<number>(10000);

  // Status Feedback
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadAllPolicies = useCallback(async (silent: unknown = false) => {
    const isSilent = silent === true;
    try {
      if (!isSilent) setLoading(true);
      setError(null);
      const res = await financeApi.policies.list({ per_page: 50 });
      if (res && res.data && Array.isArray(res.data.items)) {
        setPolicyGroups(res.data.items);
      } else if (res && Array.isArray((res as any).items)) {
        setPolicyGroups((res as any).items);
      } else if (!isSilent) {
        setPolicyGroups([]);
      }
    } catch (err: unknown) {
      if (!isSilent) {
        console.error("Gagal memuat daftar kebijakan:", err);
        setError(err instanceof Error ? err.message : "Gagal memuat kebijakan dari Finance Service.");
      }
    } finally {
      if (!isSilent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAllPolicies(false);
  }, [loadAllPolicies]);

  const refreshCeoPoliciesSilent = useCallback(
    () => loadAllPolicies(true),
    [loadAllPolicies]
  );
  useAutoRefresh(refreshCeoPoliciesSilent, {
    enabled: true,
    intervalMs: 20000,
    minGapMs: 4000,
    paused: isSubmitting,
  });

  // Flatten versions with their parent group for tabular rendering
  const allFlattenedVersions: FlatVersionItem[] = useMemo(() => {
    const list: FlatVersionItem[] = [];
    policyGroups.forEach((group) => {
      if (Array.isArray(group.versions)) {
        group.versions.forEach((ver) => {
          list.push({ group, version: ver });
        });
      }
    });
    return list;
  }, [policyGroups]);

  // Tab counts
  const tabCounts = useMemo(() => {
    const counts = { active: 0, draft: 0, scheduled: 0, history: 0, inactive: 0 };
    allFlattenedVersions.forEach((item) => {
      const s = item.version.status;
      if (s === "ACTIVE") counts.active++;
      else if (s === "DRAFT") counts.draft++;
      else if (s === "SCHEDULED") counts.scheduled++;
      else if (s === "HISTORICAL" || s === "SUPERSEDED") counts.history++;
      else if (s === "INACTIVE") counts.inactive++;
    });
    return counts;
  }, [allFlattenedVersions]);

  // Filter flattened versions based on tab and search
  const filteredVersions = useMemo(() => {
    return allFlattenedVersions.filter((item) => {
      const status = item.version.status;
      let matchesTab = false;

      if (activeTab === "active") {
        matchesTab = status === "ACTIVE";
      } else if (activeTab === "draft") {
        matchesTab = status === "DRAFT";
      } else if (activeTab === "scheduled") {
        matchesTab = status === "SCHEDULED";
      } else if (activeTab === "history") {
        matchesTab = status === "HISTORICAL" || status === "SUPERSEDED";
      } else if (activeTab === "inactive") {
        matchesTab = status === "INACTIVE";
      }

      if (!matchesTab) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          item.group.display_name.toLowerCase().includes(q) ||
          item.group.slug.toLowerCase().includes(q) ||
          `v${item.version.version_no}`.toLowerCase().includes(q) ||
          (item.version.change_reason && item.version.change_reason.toLowerCase().includes(q))
        );
      }

      return true;
    });
  }, [allFlattenedVersions, activeTab, searchQuery]);

  // Handle Create Policy Submit
  const handleCreatePolicy = async (shouldPublishImmediately: boolean = false) => {
    try {
      setIsSubmitting(true);
      setError(null);

      if (!newPolicyName.trim()) {
        throw new Error("Nama aturan biaya wajib diisi.");
      }
      if (!newPolicySlug.trim()) {
        throw new Error("Slug aturan biaya wajib diisi.");
      }

      const targetsPayload: any[] = [];

      if (selectedTargets.includes("CUSTOMER")) {
        targetsPayload.push({
          policy_code: "CUSTOMER_PRODUCT_APP_FEE",
          scope: "PRODUCT",
          payer_type: "CUSTOMER",
          fee_type: customerFeeType,
          fixed_amount_idr: customerFeeType === "FIXED" ? customerFeeAmount : null,
          percentage_rate: customerFeeType === "PERCENTAGE" ? customerFeePercent : null,
          charge_scope: "CHECKOUT",
          calculation_base: "CHECKOUT_ELIGIBLE_SUBTOTAL",
        });
      }

      if (selectedTargets.includes("MERCHANT")) {
        targetsPayload.push({
          policy_code: "MERCHANT_PRODUCT_COMMISSION",
          scope: "PRODUCT",
          payer_type: "MERCHANT",
          fee_type: merchantFeeType,
          fixed_amount_idr: merchantFeeType === "FIXED" ? merchantFeeAmount : null,
          percentage_rate: merchantFeeType === "PERCENTAGE" ? merchantFeePercent : null,
          charge_scope: "MERCHANT_ORDER",
          calculation_base: "MERCHANT_PRODUCT_SUBTOTAL",
        });
      }

      if (selectedTargets.includes("PROVIDER")) {
        targetsPayload.push({
          policy_code: "PROVIDER_SERVICE_COMMISSION",
          scope: "SERVICE",
          payer_type: "PROVIDER",
          fee_type: providerFeeType,
          fixed_amount_idr: providerFeeType === "FIXED" ? providerFeeAmount : null,
          percentage_rate: providerFeeType === "PERCENTAGE" ? providerFeePercent : null,
          charge_scope: "SERVICE_ORDER",
          calculation_base: "SERVICE_ORDER_TOTAL",
        });
      }

      if (targetsPayload.length === 0) {
        throw new Error("Pilih minimal satu target penerapan biaya (Pelanggan, Merchant, atau Mitra Jasa).");
      }

      const res = await financeApi.policies.create({
        name: newPolicyName.trim(),
        slug: newPolicySlug.trim(),
        description: newPolicyDescription.trim() || undefined,
        change_reason: newChangeReason.trim() || undefined,
        targets: targetsPayload,
      });

      const groupId = res.data?.group_id;

      if (shouldPublishImmediately && groupId) {
        await financeApi.policies.publish(groupId, {
          version_id: res.data?.version_id,
          effective_from: null,
        });
        notifyFinanceConfigChanged();
        setToastMessage({
          type: "success",
          text: `Aturan '${newPolicyName}' berhasil dibuat dan langsung AKTIF.`,
        });
        setActiveTab("active");
      } else {
        setToastMessage({
          type: "success",
          text: `Draft aturan '${newPolicyName}' (v${res.data?.version_no || 1}) berhasil disimpan.`,
        });
        setActiveTab("draft");
      }

      setShowCreateModal(false);
      await loadAllPolicies();
    } catch (err: unknown) {
      console.error("Gagal membuat aturan biaya:", err);
      setError(err instanceof Error ? err.message : "Gagal membuat kebijakan baru.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Publish Submit
  const handlePublishSubmit = async () => {
    if (!selectedForPublish) return;
    try {
      setIsSubmitting(true);
      setError(null);

      const effectiveFrom =
        publishMode === "SCHEDULED" && publishEffectiveDate ? publishEffectiveDate : null;

      await financeApi.policies.publish(selectedForPublish.group.id, {
        version_id: selectedForPublish.version.id,
        effective_from: effectiveFrom,
      });
      notifyFinanceConfigChanged();

      setToastMessage({
        type: "success",
        text:
          publishMode === "SCHEDULED"
            ? `Versi v${selectedForPublish.version.version_no} dijadwalkan berlaku pada ${publishEffectiveDate}.`
            : `Versi v${selectedForPublish.version.version_no} telah dipublikasikan dan resmi AKTIF!`,
      });

      setShowPublishModal(false);
      setSelectedForPublish(null);
      await loadAllPolicies();
      setActiveTab(publishMode === "SCHEDULED" ? "scheduled" : "active");
    } catch (err: unknown) {
      console.error("Gagal mempublikasikan aturan:", err);
      setError(err instanceof Error ? err.message : "Gagal mempublikasikan aturan.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Create Revision Submit
  const handleCreateRevisionSubmit = async () => {
    if (!selectedForRevision) return;
    try {
      setIsSubmitting(true);
      setError(null);

      if (!revisionReason.trim()) {
        throw new Error("Alasan revisi wajib diisi sebelum menyimpan.");
      }

      const targetsPayload: any[] = [];

      if (revSelectedTargets.includes("CUSTOMER")) {
        targetsPayload.push({
          policy_code: "CUSTOMER_PRODUCT_APP_FEE",
          scope: "PRODUCT",
          payer_type: "CUSTOMER",
          fee_type: revCustomerFeeType,
          fixed_amount_idr: revCustomerFeeType === "FIXED" ? revCustomerAmount : null,
          percentage_rate: revCustomerFeeType === "PERCENTAGE" ? revCustomerPercent : null,
          charge_scope: "CHECKOUT",
          calculation_base: "CHECKOUT_ELIGIBLE_SUBTOTAL",
        });
      }

      if (revSelectedTargets.includes("MERCHANT")) {
        targetsPayload.push({
          policy_code: "MERCHANT_PRODUCT_COMMISSION",
          scope: "PRODUCT",
          payer_type: "MERCHANT",
          fee_type: revMerchantFeeType,
          fixed_amount_idr: revMerchantFeeType === "FIXED" ? revMerchantAmount : null,
          percentage_rate: revMerchantFeeType === "PERCENTAGE" ? revMerchantPercent : null,
          charge_scope: "MERCHANT_ORDER",
          calculation_base: "MERCHANT_PRODUCT_SUBTOTAL",
        });
      }

      if (revSelectedTargets.includes("PROVIDER")) {
        targetsPayload.push({
          policy_code: "PROVIDER_SERVICE_COMMISSION",
          scope: "SERVICE",
          payer_type: "PROVIDER",
          fee_type: revProviderFeeType,
          fixed_amount_idr: revProviderFeeType === "FIXED" ? revProviderFeeAmount : null,
          percentage_rate: revProviderFeeType === "PERCENTAGE" ? revProviderFeePercent : null,
          charge_scope: "SERVICE_ORDER",
          calculation_base: "SERVICE_ORDER_TOTAL",
        });
      }

      if (targetsPayload.length === 0) {
        throw new Error("Pilih minimal satu target penerapan biaya (Pelanggan, Merchant, atau Mitra Jasa).");
      }

      const res = await financeApi.policies.createRevision(selectedForRevision.group.id, {
        name: revPolicyName.trim() || selectedForRevision.group.display_name,
        display_name: revPolicyName.trim() || selectedForRevision.group.display_name,
        description: revPolicyDescription.trim() || selectedForRevision.group.description || undefined,
        change_reason: revisionReason.trim(),
        targets: targetsPayload,
      });

      setToastMessage({
        type: "success",
        text: `Revisi draft v${res.data?.version_no || 2} berhasil dibuat untuk '${revPolicyName.trim() || selectedForRevision.group.display_name}'.`,
      });

      setShowRevisionModal(false);
      setSelectedForRevision(null);
      await loadAllPolicies();
      setActiveTab("draft");
    } catch (err: unknown) {
      console.error("Gagal membuat revisi kebijakan:", err);
      setError(err instanceof Error ? err.message : "Gagal membuat revisi kebijakan.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Quick Rename Rule Submit
  const handleRenameSubmit = async () => {
    if (!selectedForRename || !renameInput.trim()) return;
    try {
      setIsSubmitting(true);
      setError(null);

      await financeApi.policies.updateGroup(selectedForRename.group.id, {
        name: renameInput.trim(),
        display_name: renameInput.trim(),
        description: renameDescriptionInput.trim() || undefined,
      });

      setToastMessage({
        type: "success",
        text: `Nama aturan biaya berhasil diperbarui menjadi '${renameInput.trim()}'.`,
      });

      setShowRenameModal(false);
      setSelectedForRename(null);
      await loadAllPolicies();
    } catch (err: unknown) {
      console.error("Gagal mengubah nama aturan biaya:", err);
      setError(err instanceof Error ? err.message : "Gagal mengubah nama aturan biaya.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Open Revision Modal with auto-detection of existing targets (multi-target mapping)
  const openRevisionModal = (item: FlatVersionItem) => {
    setSelectedForRevision(item);
    setRevisionReason(`Revisi tarif dari v${item.version.version_no}`);
    setRevPolicyName(item.group.display_name || (item.group as any).name || "");
    setRevPolicyDescription(item.group.description || "");

    const targets = item.version.targets || [];
    const custTarget = targets.find(
      (t) =>
        t.policy_code === "CUSTOMER_PRODUCT_APP_FEE" ||
        t.policy_code === "CUSTOMER_SERVICE_APP_FEE" ||
        t.payer_type === "CUSTOMER"
    );
    const merchTarget = targets.find(
      (t) =>
        t.policy_code === "MERCHANT_PRODUCT_COMMISSION" ||
        (t.payer_type === "MERCHANT" && t.scope === "PRODUCT")
    );
    const provTarget = targets.find(
      (t) =>
        t.policy_code === "PROVIDER_SERVICE_COMMISSION" ||
        t.payer_type === "PROVIDER" ||
        (t.scope === "SERVICE" && t.payer_type !== "CUSTOMER")
    );

    // Otomatis petakan target yang aktif: jika dulu BOTH, maka terpilih CUSTOMER dan MERCHANT
    const initialTargets: Array<"CUSTOMER" | "MERCHANT" | "PROVIDER"> = [];
    if (custTarget) initialTargets.push("CUSTOMER");
    if (merchTarget) initialTargets.push("MERCHANT");
    if (provTarget) initialTargets.push("PROVIDER");

    if (initialTargets.length === 0) {
      initialTargets.push("CUSTOMER", "MERCHANT");
    }

    setRevSelectedTargets(initialTargets);

    if (custTarget) {
      setRevCustomerFeeType(custTarget.fee_type === "PERCENTAGE" ? "PERCENTAGE" : "FIXED");
      if (custTarget.fee_type === "PERCENTAGE") {
        setRevCustomerPercent(Number(custTarget.percentage_rate) || 1.0);
      } else {
        setRevCustomerAmount(Number(custTarget.fixed_amount_idr) || 3000);
      }
    } else {
      setRevCustomerFeeType("FIXED");
      setRevCustomerAmount(3000);
      setRevCustomerPercent(1.0);
    }

    if (merchTarget) {
      setRevMerchantFeeType(merchTarget.fee_type === "FIXED" ? "FIXED" : "PERCENTAGE");
      if (merchTarget.fee_type === "FIXED") {
        setRevMerchantAmount(Number(merchTarget.fixed_amount_idr) || 5000);
      } else {
        setRevMerchantPercent(Number(merchTarget.percentage_rate) || 5.0);
      }
    } else {
      setRevMerchantFeeType("PERCENTAGE");
      setRevMerchantPercent(5.0);
      setRevMerchantAmount(5000);
    }

    if (provTarget) {
      setRevProviderFeeType(provTarget.fee_type === "FIXED" ? "FIXED" : "PERCENTAGE");
      if (provTarget.fee_type === "FIXED") {
        setRevProviderFeeAmount(Number(provTarget.fixed_amount_idr) || 10000);
      } else {
        setRevProviderFeePercent(Number(provTarget.percentage_rate) || 10.0);
      }
    } else {
      setRevProviderFeeType("PERCENTAGE");
      setRevProviderFeePercent(10.0);
      setRevProviderFeeAmount(10000);
    }

    setShowRevisionModal(true);
  };

  return (
    <div className="space-y-6 pb-20 font-body text-left">
      {/* Toast Feedback */}
      {toastMessage && (
        <div
          className={`p-4 rounded-2xl flex items-start justify-between gap-3 text-xs font-semibold shadow-md border ${
            toastMessage.type === "success"
              ? "bg-emerald-50 text-emerald-900 border-emerald-200"
              : "bg-rose-50 text-rose-900 border-rose-200"
          }`}
        >
          <div className="flex items-center gap-2">
            {toastMessage.type === "success" ? (
              <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" weight="fill" />
            ) : (
              <WarningCircle className="w-4 h-4 text-rose-600 shrink-0" weight="fill" />
            )}
            <span>{toastMessage.text}</span>
          </div>
          <button
            onClick={() => setToastMessage(null)}
            className="text-neutral-muted hover:text-slate-600 text-xs font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {/* Header */}
      <PageHeader
        title="Kebijakan Platform: Biaya & Komisi"
        description="Tata kelola aturan biaya aplikasi, komisi toko merchant, dan siklus hidup versi tarif resmi platform SERVIO (Order Barang 05A)."
        breadcrumbs={[
          { label: "Executive", href: "/ceo" },
          { label: "Tata Kelola", href: "/ceo/governance" },
          { label: "Kebijakan Biaya" },
        ]}
      />

      {/* Governance & Policy Life-Cycle Metrics Cards (Option B) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Card 1: Active Enforced Policies */}
        <div
          onClick={() => setActiveTab("active")}
          className={`p-5 rounded-xl bg-white border transition-all cursor-pointer shadow-xs relative overflow-hidden flex flex-col justify-between ${
            activeTab === "active" ? "border-emerald-500 ring-2 ring-emerald-500/20" : "border-slate-200/80 hover:border-slate-300"
          }`}
        >
          <div className="flex items-start justify-between">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Kebijakan Aktif (Enforced)
              </span>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-black text-slate-900">
                  {tabCounts.active}
                </span>
                <span className="text-xs font-bold text-slate-500">Aturan</span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  Mengikat
                </span>
              </div>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-100">
              <ShieldCheck size={22} weight="duotone" />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span>Diterapkan langsung pada kalkulasi checkout</span>
            <span className="font-bold text-emerald-700">Lihat Tab Aktif →</span>
          </div>
        </div>

        {/* Card 2: Draft Policies */}
        <div
          onClick={() => setActiveTab("draft")}
          className={`p-5 rounded-xl bg-white border transition-all cursor-pointer shadow-xs relative overflow-hidden flex flex-col justify-between ${
            activeTab === "draft" ? "border-amber-500 ring-2 ring-amber-500/20" : "border-slate-200/80 hover:border-slate-300"
          }`}
        >
          <div className="flex items-start justify-between">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Draft Perumusan
              </span>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-black text-slate-900">
                  {tabCounts.draft}
                </span>
                <span className="text-xs font-bold text-slate-500">Versi Draft</span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                  Perumusan
                </span>
              </div>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center border border-amber-100">
              <PencilSimpleLine size={22} weight="duotone" />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span>Rancangan baru yang belum dipublikasikan</span>
            <span className="font-bold text-amber-700">Lihat Tab Draft →</span>
          </div>
        </div>

        {/* Card 3: Scheduled & Historical Policies */}
        <div
          onClick={() => setActiveTab(tabCounts.scheduled > 0 ? "scheduled" : "history")}
          className={`p-5 rounded-xl bg-white border transition-all cursor-pointer shadow-xs relative overflow-hidden flex flex-col justify-between ${
            activeTab === "scheduled" || activeTab === "history"
              ? "border-sky-500 ring-2 ring-sky-500/20"
              : "border-slate-200/80 hover:border-slate-300"
          }`}
        >
          <div className="flex items-start justify-between">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Terjadwal & Riwayat
              </span>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-black text-slate-900">
                  {tabCounts.scheduled + tabCounts.history}
                </span>
                <span className="text-xs font-bold text-slate-500">Versi</span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200">
                  Arsip & Jadwal
                </span>
              </div>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-sky-50 text-sky-700 flex items-center justify-center border border-sky-100">
              <Sparkle size={22} weight="duotone" />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span>{tabCounts.scheduled} Terjadwal • {tabCounts.history} Riwayat Versi</span>
            <span className="font-bold text-sky-700">Buka Tab →</span>
          </div>
        </div>
      </div>

      {/* Error alert */}
      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 flex items-start gap-3 text-xs">
          <WarningCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" weight="fill" />
          <div className="flex-1">
            <h4 className="font-bold">Kendala API</h4>
            <p className="mt-0.5">{error}</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={loadAllPolicies}
            className="text-xs border-rose-300 text-rose-900 hover:bg-rose-100 rounded-xl"
          >
            Coba Lagi
          </Button>
        </div>
      )}

      {/* Control Bar: 5 Tabs, Refresh, and Action */}
      <div className="p-4 rounded-xl bg-white border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* 5 Canonical Tabs */}
          <div className="flex items-center gap-1 overflow-x-auto pb-1 lg:pb-0 scrollbar-none">
            {[
              { id: "active", label: "Aktif", count: tabCounts.active, color: "emerald" },
              { id: "draft", label: "Draft", count: tabCounts.draft, color: "amber" },
              { id: "scheduled", label: "Terjadwal", count: tabCounts.scheduled, color: "sky" },
              { id: "history", label: "Riwayat", count: tabCounts.history, color: "slate" },
              { id: "inactive", label: "Nonaktif", count: tabCounts.inactive, color: "slate" },
            ].map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as PolicyTab)}
                  className={`px-3.5 py-2 rounded-2xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap ${
                    isActive
                      ? "bg-[#0F4C81] text-white shadow-xs"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-100/70"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                      isActive ? "bg-white/20 text-white" : "bg-slate-200/70 text-slate-700"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={loadAllPolicies}
              disabled={loading}
              className="rounded-2xl border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-bold"
            >
              <ArrowsClockwise className={`w-4 h-4 mr-1.5 text-slate-500 ${loading ? "animate-spin" : ""}`} />
              Segarkan
            </Button>

            <Button
              variant="primary"
              size="sm"
              onClick={openCreateModal}
              className="rounded-2xl bg-[#0F4C81] hover:bg-[#0d3f6b] text-white text-xs font-bold shadow-xs flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" weight="bold" />
              <span>Tambah Aturan Biaya</span>
            </Button>
          </div>
        </div>

        {/* Search Bar */}
        <div className="relative">
          <MagnifyingGlass className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-muted" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari kebijakan berdasarkan nama aturan, slug, versi, atau alasan..."
            className="w-full pl-10 pr-4 py-2 text-base sm:text-sm rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20 focus:border-[#0F4C81] transition-all"
          />
        </div>
      </div>

      {/* Main Table Content */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-16 flex flex-col items-center justify-center gap-3 text-neutral-muted">
            <ArrowsClockwise className="w-8 h-8 animate-spin text-[#0F4C81]" />
            <p className="text-xs font-medium text-slate-500">Memuat data kebijakan dari Finance Service...</p>
          </div>
        ) : filteredVersions.length === 0 ? (
          <div className="p-16 flex flex-col items-center justify-center text-center max-w-md mx-auto">
            <div className="w-14 h-14 rounded-2xl bg-sky-50 text-[#0F4C81] flex items-center justify-center mb-4 border border-sky-100">
              <ShieldCheck className="w-7 h-7" weight="duotone" />
            </div>
            <h3 className="text-sm font-bold text-slate-900">
              Tidak Ada Kebijakan di Tab {activeTab.toUpperCase()}
            </h3>
            <p className="text-xs text-slate-500 mt-1.5 mb-6 leading-relaxed">
              {activeTab === "draft"
                ? "Belum ada draft versi yang sedang dipersiapkan. Klik tombol di bawah untuk membuat aturan biaya baru."
                : activeTab === "active"
                ? "Belum ada kebijakan yang berstatus aktif di database Finance Service. Anda dapat membuat dan langsung menerbitkannya."
                : `Tidak ditemukan aturan kebijakan dengan status ${activeTab}.`}
            </p>
            <Button
              variant="primary"
              size="sm"
              onClick={openCreateModal}
              className="rounded-2xl bg-[#0F4C81] hover:bg-[#0d3f6b] text-white text-xs font-bold"
            >
              <Plus className="w-4 h-4 mr-1.5" weight="bold" />
              + Tambah Aturan Biaya
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                  <th className="py-3.5 px-5">Nama Aturan & Versi</th>
                  <th className="py-3.5 px-4">Untuk Customer</th>
                  <th className="py-3.5 px-4">Untuk Merchant</th>
                  <th className="py-3.5 px-4">Untuk Mitra Jasa</th>
                  <th className="py-3.5 px-4">Status & Efektif</th>
                  <th className="py-3.5 px-4">Alasan Pembaruan</th>
                  <th className="py-3.5 px-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredVersions.map(({ group, version }) => {
                  const targets = version.targets || [];
                  const customerTarget = targets.find(
                    (t) =>
                      t.policy_code === "CUSTOMER_PRODUCT_APP_FEE" ||
                      t.policy_code === "CUSTOMER_SERVICE_APP_FEE" ||
                      t.payer_type === "CUSTOMER"
                  );
                  const merchantTarget = targets.find(
                    (t) =>
                      t.policy_code === "MERCHANT_PRODUCT_COMMISSION" ||
                      (t.payer_type === "MERCHANT" && t.scope === "PRODUCT")
                  );
                  const providerTarget = targets.find(
                    (t) =>
                      t.policy_code === "PROVIDER_SERVICE_COMMISSION" ||
                      t.payer_type === "PROVIDER" ||
                      (t.scope === "SERVICE" && t.payer_type !== "CUSTOMER")
                  );

                  return (
                    <tr
                      key={`${group.id}-v${version.id}`}
                      className="hover:bg-slate-50/60 transition-colors"
                    >
                      <td className="py-4 px-5">
                        <div className="font-extrabold text-slate-900 flex items-center gap-2">
                          <span>{group.display_name}</span>
                          <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-700 font-mono text-[11px] font-bold">
                            v{version.version_no}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono text-neutral-muted mt-0.5">
                          {group.slug}
                        </div>
                      </td>

                      <td className="py-4 px-4">
                        {customerTarget ? (
                          <div>
                            <div className="font-extrabold text-slate-800 flex items-center gap-1.5">
                              <span>
                                {customerTarget.fee_type === "FIXED"
                                  ? `Rp ${(customerTarget.fixed_amount_idr || 0).toLocaleString("id-ID")}`
                                  : `${customerTarget.percentage_rate || 0}%`}
                              </span>
                              <span className="text-[11px] font-bold px-1.5 py-0.2 rounded bg-sky-50 text-sky-700 border border-sky-100">
                                {customerTarget.fee_type === "FIXED" ? "Rp" : "%"}
                              </span>
                            </div>
                            <span className="text-[11px] text-slate-500 font-medium block mt-0.5">
                              Biaya Checkout (Sekali/Transaksi)
                            </span>
                          </div>
                        ) : (
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 text-[11px] font-semibold">
                            — Bebas Biaya
                          </span>
                        )}
                      </td>

                      <td className="py-4 px-4">
                        {merchantTarget ? (
                          <div>
                            <div className="font-extrabold text-slate-800 flex items-center gap-1.5">
                              <span>
                                {merchantTarget.fee_type === "PERCENTAGE"
                                  ? `${merchantTarget.percentage_rate || 0}%`
                                  : `Rp ${(merchantTarget.fixed_amount_idr || 0).toLocaleString("id-ID")}`}
                              </span>
                              <span className="text-[11px] font-bold px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-700 border border-emerald-100">
                                {merchantTarget.fee_type === "PERCENTAGE" ? "%" : "Rp"}
                              </span>
                            </div>
                            <span className="text-[11px] text-slate-500 font-medium block mt-0.5">
                              Komisi Penjualan Per Toko
                            </span>
                          </div>
                        ) : (
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 text-[11px] font-semibold">
                            — Bebas Komisi
                          </span>
                        )}
                      </td>

                      <td className="py-4 px-4">
                        {providerTarget ? (
                          <div>
                            <div className="font-extrabold text-slate-800 flex items-center gap-1.5">
                              <span>
                                {providerTarget.fee_type === "PERCENTAGE"
                                  ? `${providerTarget.percentage_rate || 0}%`
                                  : `Rp ${(providerTarget.fixed_amount_idr || 0).toLocaleString("id-ID")}`}
                              </span>
                              <span className="text-[11px] font-bold px-1.5 py-0.2 rounded bg-sky-light text-primary border border-sky">
                                {providerTarget.fee_type === "PERCENTAGE" ? "%" : "Rp"}
                              </span>
                            </div>
                            <span className="text-[11px] text-slate-500 font-medium block mt-0.5">
                              Komisi Pesanan Jasa (05B)
                            </span>
                          </div>
                        ) : (
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 text-[11px] font-semibold">
                            — Bebas Komisi
                          </span>
                        )}
                      </td>

                      <td className="py-4 px-4">
                        <div className="flex items-center gap-1.5 mb-1">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                              version.status === "ACTIVE"
                                ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                                : version.status === "DRAFT"
                                ? "bg-amber-50 text-amber-800 border border-amber-200"
                                : version.status === "SCHEDULED"
                                ? "bg-sky-50 text-sky-800 border border-sky-200"
                                : "bg-slate-100 text-slate-700 border border-slate-200"
                            }`}
                          >
                            {version.status}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {version.effective_from
                            ? new Date(version.effective_from).toLocaleDateString("id-ID", {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                            : "Langsung saat terbit"}
                        </div>
                      </td>

                      <td className="py-4 px-4 max-w-xs">
                        <p className="text-slate-600 line-clamp-2 text-xs">
                          {version.change_reason || "-"}
                        </p>
                      </td>

                      <td className="py-4 px-5 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setInspectingItem({ group, version })}
                            className="text-xs text-slate-700 hover:bg-slate-100 rounded-xl"
                          >
                            <Eye className="w-3.5 h-3.5 mr-1" />
                            Detail
                          </Button>

                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setSelectedForRename({ group, version });
                              setRenameInput(group.display_name || (group as any).name || "");
                              setRenameDescriptionInput(group.description || "");
                              setShowRenameModal(true);
                            }}
                            className="text-xs text-slate-700 hover:bg-slate-100 rounded-xl"
                            title="Ubah nama aturan kebijakan biaya"
                          >
                            <PencilSimpleLine className="w-3.5 h-3.5 mr-1" />
                            Ganti Nama
                          </Button>

                          {version.status === "DRAFT" && (
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => {
                                setSelectedForPublish({ group, version });
                                setShowPublishModal(true);
                              }}
                              className="text-xs bg-[#0F4C81] hover:bg-[#0d3f6b] text-white rounded-xl shadow-xs"
                            >
                              <PaperPlaneTilt className="w-3.5 h-3.5 mr-1" weight="bold" />
                              Publikasikan
                            </Button>
                          )}

                          {version.status === "ACTIVE" && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openRevisionModal({ group, version })}
                              className="text-xs border-slate-300 text-slate-700 hover:bg-slate-50 rounded-xl"
                            >
                              <PencilSimpleLine className="w-3.5 h-3.5 mr-1" />
                              Buat Revisi
                            </Button>
                          )}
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

      <PlatformPolicyModals
        generateSlugFromName={generateSlugFromName}
        regenerateSlugRandomNumber={regenerateSlugRandomNumber}
        toggleTarget={toggleTarget}
        toggleRevTarget={toggleRevTarget}
        handleCreatePolicy={handleCreatePolicy}
        handlePublishSubmit={handlePublishSubmit}
        handleCreateRevisionSubmit={handleCreateRevisionSubmit}
        handleRenameSubmit={handleRenameSubmit}
        showCreateModal={showCreateModal}
        setShowCreateModal={setShowCreateModal}
        showPublishModal={showPublishModal}
        setShowPublishModal={setShowPublishModal}
        showRevisionModal={showRevisionModal}
        setShowRevisionModal={setShowRevisionModal}
        inspectingItem={inspectingItem}
        setInspectingItem={setInspectingItem}
        selectedForPublish={selectedForPublish}
        selectedForRevision={selectedForRevision}
        showRenameModal={showRenameModal}
        setShowRenameModal={setShowRenameModal}
        renameInput={renameInput}
        setRenameInput={setRenameInput}
        renameDescriptionInput={renameDescriptionInput}
        setRenameDescriptionInput={setRenameDescriptionInput}
        newPolicyName={newPolicyName}
        setNewPolicyName={setNewPolicyName}
        slugRandomNumber={slugRandomNumber}
        newPolicySlug={newPolicySlug}
        setNewPolicySlug={setNewPolicySlug}
        newChangeReason={newChangeReason}
        setNewChangeReason={setNewChangeReason}
        selectedTargets={selectedTargets}
        customerFeeType={customerFeeType}
        setCustomerFeeType={setCustomerFeeType}
        customerFeeAmount={customerFeeAmount}
        setCustomerFeeAmount={setCustomerFeeAmount}
        customerFeePercent={customerFeePercent}
        setCustomerFeePercent={setCustomerFeePercent}
        merchantFeeType={merchantFeeType}
        setMerchantFeeType={setMerchantFeeType}
        merchantFeePercent={merchantFeePercent}
        setMerchantFeePercent={setMerchantFeePercent}
        merchantFeeAmount={merchantFeeAmount}
        setMerchantFeeAmount={setMerchantFeeAmount}
        providerFeeType={providerFeeType}
        setProviderFeeType={setProviderFeeType}
        providerFeePercent={providerFeePercent}
        setProviderFeePercent={setProviderFeePercent}
        providerFeeAmount={providerFeeAmount}
        setProviderFeeAmount={setProviderFeeAmount}
        publishMode={publishMode}
        setPublishMode={setPublishMode}
        publishEffectiveDate={publishEffectiveDate}
        setPublishEffectiveDate={setPublishEffectiveDate}
        revisionReason={revisionReason}
        setRevisionReason={setRevisionReason}
        revPolicyName={revPolicyName}
        setRevPolicyName={setRevPolicyName}
        revSelectedTargets={revSelectedTargets}
        revCustomerFeeType={revCustomerFeeType}
        setRevCustomerFeeType={setRevCustomerFeeType}
        revCustomerAmount={revCustomerAmount}
        setRevCustomerAmount={setRevCustomerAmount}
        revCustomerPercent={revCustomerPercent}
        setRevCustomerPercent={setRevCustomerPercent}
        revMerchantFeeType={revMerchantFeeType}
        setRevMerchantFeeType={setRevMerchantFeeType}
        revMerchantPercent={revMerchantPercent}
        setRevMerchantPercent={setRevMerchantPercent}
        revMerchantAmount={revMerchantAmount}
        setRevMerchantAmount={setRevMerchantAmount}
        revProviderFeeType={revProviderFeeType}
        setRevProviderFeeType={setRevProviderFeeType}
        revProviderFeePercent={revProviderFeePercent}
        setRevProviderFeePercent={setRevProviderFeePercent}
        revProviderFeeAmount={revProviderFeeAmount}
        setRevProviderFeeAmount={setRevProviderFeeAmount}
        isSubmitting={isSubmitting}
      />
    </div>
  );
}
