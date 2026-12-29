"use client";

import React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { DataTable } from "@/components/ui/DataTable";
import {
  Folder,
  TreeStructure,
  Wrench,
  Info,
  Archive,
  Images,
  ShieldCheck,
  Eye,
  ArrowCounterClockwise,
  PencilSimple,
  Power,
  MagnifyingGlass,
  MapPin,
} from "@phosphor-icons/react";
import type { ExtendedProviderMasterService } from "@/app/(business)/provider/services/page";

export interface ProviderServiceCatalogTabProps {
  uniqueTakenCategoriesCount: number;
  uniqueTakenSubcategoriesCount: number;
  totalActiveServicesCount: number;
  totalAllServicesCount: number;
  totalInactiveServicesCount: number;
  totalDraftServicesCount: number;
  totalArchivedServicesCount: number;
  authWarning: string | null;
  selectedStatusFilter: string;
  setSelectedStatusFilter: React.Dispatch<React.SetStateAction<string>>;
  filteredServices: ExtendedProviderMasterService[];
  isLoadingServices: boolean;
  myServicesLength: number;
  brokenThumbUrls: Record<string, boolean>;
  setBrokenThumbUrls: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  searchQuery: string;
  setSearchQuery: React.Dispatch<React.SetStateAction<string>>;
  selectedCategoryFilter: string;
  handleCategoryFilterChange: (catId: string) => void;
  takenCategories: { id: string; name: string }[];
  selectedSubcategoryFilter: string;
  setSelectedSubcategoryFilter: React.Dispatch<React.SetStateAction<string>>;
  takenSubcategories: { id: string; name: string; categoryId: string }[];
  getCategoryIcon: (catId: string, catName?: string) => React.ElementType;
  getServiceWarrantyConfig: (id: string) => any;
  setInspectingService: React.Dispatch<React.SetStateAction<ExtendedProviderMasterService | null>>;
  handleRestoreService: (svc: ExtendedProviderMasterService) => void;
  handleOpenEditModal: (svc: ExtendedProviderMasterService) => void;
  handleToggleStatus: (svc: ExtendedProviderMasterService) => void;
  handleArchiveService: (svc: ExtendedProviderMasterService) => void;
  handleOpenAddModal: () => void;
}

export function ProviderServiceCatalogTab({
  uniqueTakenCategoriesCount,
  uniqueTakenSubcategoriesCount,
  totalActiveServicesCount,
  totalAllServicesCount,
  totalInactiveServicesCount,
  totalDraftServicesCount,
  totalArchivedServicesCount,
  authWarning,
  selectedStatusFilter,
  setSelectedStatusFilter,
  filteredServices,
  isLoadingServices,
  myServicesLength,
  brokenThumbUrls,
  setBrokenThumbUrls,
  searchQuery,
  setSearchQuery,
  selectedCategoryFilter,
  handleCategoryFilterChange,
  takenCategories,
  selectedSubcategoryFilter,
  setSelectedSubcategoryFilter,
  takenSubcategories,
  getCategoryIcon,
  getServiceWarrantyConfig,
  setInspectingService,
  handleRestoreService,
  handleOpenEditModal,
  handleToggleStatus,
  handleArchiveService,
  handleOpenAddModal,
}: ProviderServiceCatalogTabProps) {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-servio-sm flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-muted">
              Kategori Diambil
            </p>
            <div className="flex items-baseline gap-2">
              <span className="type-kpi text-neutral-dark tabular-nums">
                {uniqueTakenCategoriesCount}
              </span>
              <span className="text-xs text-neutral-slate font-medium">Kategori</span>
            </div>
            <p className="text-[11px] text-neutral-muted">
              Diambil pada katalog penawaran Anda
            </p>
          </div>
          <div className="w-11 h-11 rounded-lg bg-sky-light text-primary flex items-center justify-center shrink-0">
            <Folder size={22} weight="duotone" />
          </div>
        </div>

        <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-servio-sm flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-muted">
              Subkategori Diambil
            </p>
            <div className="flex items-baseline gap-2">
              <span className="type-kpi text-neutral-dark tabular-nums">
                {uniqueTakenSubcategoriesCount}
              </span>
              <span className="text-xs text-neutral-slate font-medium">Subkategori</span>
            </div>
            <p className="text-[11px] text-neutral-muted">
              Cakupan spesialisasi pengerjaan jasa
            </p>
          </div>
          <div className="w-11 h-11 rounded-lg bg-sky-light text-primary flex items-center justify-center shrink-0">
            <TreeStructure size={22} weight="duotone" />
          </div>
        </div>

        <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-servio-sm flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-muted">
              Total Layanan Aktif
            </p>
            <div className="flex items-baseline gap-2">
              <span className="type-kpi text-emerald-700 tabular-nums">
                {totalActiveServicesCount}
              </span>
              <span className="text-xs text-neutral-slate font-medium">Layanan</span>
            </div>
            <p className="text-[11px] text-neutral-muted">
              Layanan berstatus aktif tayang ke publik
            </p>
          </div>
          <div className="w-11 h-11 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <Wrench size={22} weight="duotone" />
          </div>
        </div>
      </div>

      {authWarning && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-900 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Info size={18} weight="fill" className="text-amber-700 shrink-0" />
            <span>{authWarning}</span>
          </div>
          <Link
            href="/auth/login"
            className="min-h-[36px] px-3.5 py-1.5 bg-amber-700 hover:bg-amber-800 text-white font-semibold rounded-lg transition-colors text-center shrink-0 inline-flex items-center justify-center"
          >
            Masuk Sekarang
          </Link>
        </div>
      )}

      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        {[
          { id: "ALL", label: "Semua Layanan", count: totalAllServicesCount, color: "bg-slate-100 text-neutral-dark" },
          { id: "ACTIVE", label: "Aktif (Tayang)", count: totalActiveServicesCount, color: "bg-emerald-50 text-emerald-700" },
          { id: "INACTIVE", label: "Nonaktif", count: totalInactiveServicesCount, color: "bg-amber-50 text-amber-800" },
          { id: "DRAFT", label: "Draf", count: totalDraftServicesCount, color: "bg-orange-50 text-orange-700" },
          { id: "ARCHIVED", label: "Arsip (Archive)", count: totalArchivedServicesCount, color: "bg-slate-100 text-neutral-dark" },
        ].map((tab) => {
          const isSelected = selectedStatusFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              id={`tab-status-${tab.id.toLowerCase()}`}
              onClick={() => setSelectedStatusFilter(tab.id)}
              className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-bold transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer border ${
                isSelected
                  ? "bg-primary text-white border-primary shadow-servio-sm"
                  : "bg-white text-neutral-slate hover:bg-slate-50 hover:text-neutral-dark border-slate-200"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                  isSelected ? "bg-white/20 text-white" : tab.color
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {selectedStatusFilter === "ARCHIVED" && (
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-neutral-slate text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Archive size={18} weight="duotone" className="text-neutral-slate shrink-0" />
            <span>
              <strong>Mode Arsip Katalog Layanan:</strong> Layanan yang diarsipkan disembunyikan dari katalog publik konsumen dan tidak menerima pesanan baru. Histori pengerjaan, garansi, dan invoice transaksi tetap aman tersimpan. Anda dapat mengaktifkannya kembali dengan tombol <strong>Pulihkan</strong>.
            </span>
          </div>
        </div>
      )}

      <DataTable<ExtendedProviderMasterService>
        columns={[
          {
            key: "service",
            header: "Layanan",
            render: (service) => (
              <div className="flex items-start gap-2.5 max-w-[260px]">
                {service.thumbnailUrl && !brokenThumbUrls[service.thumbnailUrl] ? (
                  <img
                    src={service.thumbnailUrl}
                    alt={service.name}
                    onError={() =>
                      setBrokenThumbUrls((prev) =>
                        service.thumbnailUrl ? { ...prev, [service.thumbnailUrl]: true } : prev
                      )
                    }
                    className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-neutral-muted shrink-0">
                    <Images size={16} />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="font-bold text-neutral-dark truncate">{service.name}</p>
                  <p className="text-[11px] text-neutral-slate truncate">
                    {service.description || "-"}
                  </p>
                </div>
              </div>
            ),
          },
          {
            key: "category",
            header: "Kategori & Subkategori",
            render: (service) => {
              const CatIcon = getCategoryIcon(service.categoryId, service.categoryName);
              return (
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-neutral-dark text-[11px] font-bold">
                    <CatIcon size={11} weight="duotone" />
                    <span>{service.categoryName || "Kategori"}</span>
                  </span>
                  <p className="text-[11px] font-semibold text-neutral-slate">
                    {service.subcategoryName || "-"}
                  </p>
                </div>
              );
            },
          },
          {
            key: "price",
            header: "Kisaran Tarif",
            render: (service) => (
              <div className="whitespace-nowrap">
                <p className="font-bold text-neutral-dark tabular-nums">
                  Rp {Number(service.priceMin || 0).toLocaleString("id-ID")} - Rp{" "}
                  {Number(service.priceMax || 0).toLocaleString("id-ID")}
                </p>
                <p className="text-[11px] text-neutral-muted tabular-nums">
                  {service.surveyFeeModel === "FREE" || Number(service.surveyFee || 0) === 0
                    ? "Survei Gratis"
                    : `Survei Rp ${Number(service.surveyFee || 0).toLocaleString("id-ID")}`}
                </p>
              </div>
            ),
          },
          {
            key: "duration",
            header: "Durasi",
            render: (service) => (
              <span className="font-semibold text-neutral-dark whitespace-nowrap">
                {service.durationMin || 1} - {service.durationMax || 2}{" "}
                {service.durationUnit === "DAY"
                  ? "Hari"
                  : service.durationUnit === "MINUTE"
                  ? "Menit"
                  : "Jam"}
              </span>
            ),
          },
          {
            key: "warranty",
            header: "Garansi",
            render: (service) => {
              const cfg =
                (service as any).warrantyConfig ||
                (service as any).warranty_config ||
                getServiceWarrantyConfig(service.id);
              const isWarOn = Boolean(
                cfg?.warrantyEnabled ?? ((service as any).warrantyDays > 0)
              );
              const days =
                cfg?.durationDays ||
                cfg?.duration_days ||
                (service as any).warrantyDays ||
                30;
              if (!isWarOn) {
                return <span className="text-[11px] text-neutral-muted">Tanpa Garansi</span>;
              }
              return (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold whitespace-nowrap">
                  <ShieldCheck size={12} weight="fill" />
                  <span>{days} Hari</span>
                </span>
              );
            },
          },
          {
            key: "status",
            header: "Status",
            render: (service) => (
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                  service.status === "ACTIVE"
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : service.status === "ARCHIVED"
                    ? "bg-slate-100 text-neutral-slate border-slate-300"
                    : service.status === "DRAFT"
                    ? "bg-amber-50 text-amber-800 border-amber-200"
                    : "bg-slate-100 text-neutral-muted border-slate-200"
                }`}
              >
                {service.status === "ACTIVE"
                  ? "Aktif"
                  : service.status === "ARCHIVED"
                  ? "Arsip"
                  : service.status === "DRAFT"
                  ? "Konsep"
                  : "Nonaktif"}
              </span>
            ),
          },
          {
            key: "actions",
            header: "Aksi",
            align: "right",
            render: (service) => (
              <div
                className="inline-flex items-center justify-end gap-1.5"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => setInspectingService(service)}
                  className="min-h-[32px] px-2.5 rounded-lg border border-slate-200 bg-white text-neutral-dark hover:bg-slate-100 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Eye size={12} weight="bold" />
                  <span>Lihat</span>
                </button>
                {service.status === "ARCHIVED" ? (
                  <button
                    type="button"
                    onClick={() => handleRestoreService(service)}
                    className="min-h-[32px] px-2.5 rounded-lg border border-sky bg-sky-light text-primary text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ArrowCounterClockwise size={12} weight="bold" />
                    <span>Pulihkan</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => handleOpenEditModal(service)}
                      className="min-h-[32px] px-2.5 rounded-lg border border-slate-200 bg-white text-neutral-dark hover:bg-slate-50 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <PencilSimple size={12} weight="bold" />
                      <span>Ubah</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(service)}
                      className={`min-h-[32px] px-2.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                        service.status === "ACTIVE"
                          ? "border-slate-200 text-neutral-slate hover:bg-amber-50 hover:text-amber-800"
                          : "border-emerald-200 bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      <Power size={12} weight="bold" />
                      <span>{service.status === "ACTIVE" ? "Nonaktifkan" : "Aktifkan"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleArchiveService(service)}
                      title="Arsipkan layanan"
                      className="min-h-[32px] px-2 rounded-lg border border-slate-200 text-neutral-muted hover:text-rose-600 hover:bg-rose-50 inline-flex items-center cursor-pointer"
                    >
                      <Archive size={12} weight="bold" />
                    </button>
                  </>
                )}
              </div>
            ),
          },
        ]}
        data={filteredServices}
        rowKey={(s) => s.id}
        isLoading={isLoadingServices && myServicesLength === 0}
        onRowClick={(s) => setInspectingService(s)}
        toolbarLeft={
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative w-full sm:w-60">
              <MagnifyingGlass
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-muted"
              />
              <input
                type="text"
                placeholder="Cari layanan atau subkategori..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full min-h-[40px] pl-8 pr-3 rounded-lg border border-slate-300 bg-white text-base sm:text-sm"
              />
            </div>
            <select
              value={selectedCategoryFilter}
              onChange={(e) => handleCategoryFilterChange(e.target.value)}
              className="min-h-[40px] px-3 rounded-lg border border-slate-300 bg-white text-base sm:text-sm font-semibold text-neutral-dark cursor-pointer"
            >
              <option value="ALL">Semua Kategori ({takenCategories.length})</option>
              {takenCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={selectedSubcategoryFilter}
              onChange={(e) => setSelectedSubcategoryFilter(e.target.value)}
              className="min-h-[40px] px-3 rounded-lg border border-slate-300 bg-white text-base sm:text-sm font-semibold text-neutral-dark cursor-pointer"
            >
              <option value="ALL">Semua Subkategori ({takenSubcategories.length})</option>
              {takenSubcategories.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.name}
                </option>
              ))}
            </select>
          </div>
        }
        toolbarRight={
          <Link
            href="/provider/profile?tab=area"
            className="min-h-[38px] px-3 rounded-lg border border-sky bg-sky-light text-primary text-xs font-bold inline-flex items-center gap-1 hover:bg-sky/50"
          >
            <MapPin size={13} weight="fill" />
            <span>Atur Area Jangkauan</span>
          </Link>
        }
        emptyTitle="Belum ada layanan pada daftar"
        emptyDescription="Tambahkan layanan bengkel baru agar muncul dan dapat dipesan oleh pelanggan."
        emptyAction={
          <Button variant="primary" size="sm" onClick={handleOpenAddModal}>
            Tambah Layanan Sekarang
          </Button>
        }
      />
    </div>
  );
}
