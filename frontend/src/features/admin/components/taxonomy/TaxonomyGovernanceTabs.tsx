"use client";

import React from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Plus, MagnifyingGlass, Tag, Package, PencilSimple, ToggleRight, ToggleLeft, Trash } from "@phosphor-icons/react";

export interface TaxonomyGovernanceTabsProps {
  [key: string]: any;
}

export function TaxonomyGovernanceTabs(props: TaxonomyGovernanceTabsProps) {
  const {
    REQUEST_FILTER_OPTIONS,
    handleOpenInputToSystem,
    handleOpenAddBrand,
    handleOpenEditBrand,
    handleToggleBrandStatus,
    mainTab,
    brandSearchQuery,
    setBrandSearchQuery,
    brandStatusFilter,
    setBrandStatusFilter,
    requestStatusFilter,
    setRequestStatusFilter,
    requests,
    auditLogs,
    brands,
    setDeleteBrandTarget,
    setSelectedReq,
    setReviewAction,
    setReviewReason,
    setFulfilledNodeType,
    setFulfilledNodeId,
  } = props;

  return (
    <>
      {/* TAB: PENGAJUAN MITRA                                                      */}
      {/* ========================================================================= */}
      {mainTab === "REQUESTS" && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Antrean Pengajuan Kategori &amp; Subkategori Mitra</h2>
              <p className="text-xs text-slate-500">
                Usulan penambahan spesialisasi dari Merchant, Service Provider, dan Supplier.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 bg-slate-100/90 p-1 rounded-xl">
              {REQUEST_FILTER_OPTIONS.map((opt: any) => {
                const isActive = requestStatusFilter === opt.id;
                const count =
                  opt.id === "ALL"
                    ? requests.length
                    : requests.filter((r: any) => r.status === opt.id).length;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setRequestStatusFilter(opt.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                      isActive
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900 hover:bg-white/50"
                    }`}
                  >
                    <span>{opt.label}</span>
                    <span
                      className={`text-[11px] px-1.5 py-0.2 rounded-full font-bold tabular-nums ${
                        isActive
                          ? "bg-[#0F4C81] text-white"
                          : "bg-slate-200/80 text-slate-600"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200/80 text-slate-500 font-bold uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="py-3.5 px-4">Request No.</th>
                    <th className="py-3.5 px-4">Proposed Specification</th>
                    <th className="py-3.5 px-4">Type &amp; Master</th>
                    <th className="py-3.5 px-4">Requester</th>
                    <th className="py-3.5 px-4 text-center">Status</th>
                    <th className="py-3.5 px-4 text-right">Review Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {requests.filter(
                    (r: any) => requestStatusFilter === "ALL" || r.status === requestStatusFilter
                  ).length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-neutral-muted font-semibold">
                        No proposals found matching the selected filter.
                      </td>
                    </tr>
                  ) : (
                    requests
                      .filter((r: any) => requestStatusFilter === "ALL" || r.status === requestStatusFilter)
                      .map((req: any) => (
                        <tr key={req.id} className="hover:bg-slate-50/60 transition">
                          <td className="py-3.5 px-4 font-mono font-bold text-[#0F4C81]">{req.request_number}</td>
                          <td className="py-3.5 px-4">
                            <p className="font-bold text-slate-900">{req.suggested_name}</p>
                            <p className="text-[11px] text-slate-500 line-clamp-1">{req.reason}</p>
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[11px] font-bold text-slate-700">
                              {req.request_type} • {req.master_code}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="font-bold text-slate-800">{req.submitted_by_name || req.submitted_by_role}</p>
                            <p className="text-[11px] text-slate-500">{new Date(req.created_at).toLocaleDateString("id-ID")}</p>
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            {req.status === "NEW" && <Badge variant="warning" size="sm">Menunggu Review</Badge>}
                            {req.status === "PROCESSING" && <Badge variant="neutral" size="sm">Sedang Diproses</Badge>}
                            {req.status === "APPROVED" && <Badge variant="success" size="sm">Disetujui (Terjadwal)</Badge>}
                            {req.status === "FULFILLED" && <Badge variant="primary" size="sm">Sudah Aktif di Sistem</Badge>}
                            {req.status === "REJECTED" && <Badge variant="danger" size="sm">Ditolak</Badge>}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            {["NEW", "PROCESSING"].includes(req.status) ? (
                              <Button
                                variant="primary"
                                size="sm"
                                onClick={() => {
                                  setSelectedReq(req);
                                  setReviewAction("APPROVED");
                                  setReviewReason("");
                                  setFulfilledNodeType(req.request_type);
                                  setFulfilledNodeId("");
                                }}
                              >
                                Review Usulan
                              </Button>
                            ) : req.status === "APPROVED" ? (
                              <div className="flex items-center justify-end gap-2">
                                <Button
                                  variant="primary"
                                  size="sm"
                                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                                  onClick={() => handleOpenInputToSystem(req)}
                                >
                                  + Input ke Sistem
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="text-slate-600 border-slate-300 hover:bg-slate-50 text-[11px]"
                                  onClick={() => {
                                    setSelectedReq(req);
                                    setReviewAction("REJECTED");
                                    setReviewReason("");
                                  }}
                                >
                                  Batal/Tolak
                                </Button>
                              </div>
                            ) : (
                              <span className="text-[11px] text-neutral-muted font-semibold italic">
                                {req.status === "FULFILLED" ? "Telah Terbit" : "Ditolak"}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB: MEREK PRODUK (BRANDS REGISTRY)                                      */}
      {/* ========================================================================= */}
      {mainTab === "BRANDS" && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Master Merek &amp; Brand Resmi Platform</h2>
              <p className="text-xs text-slate-500">
                Kelola direktori merek resmi suku cadang &amp; barang. Merek ini dapat dipilih oleh Merchant dan difilter oleh Pelanggan.
              </p>
            </div>
            <Button
              variant="primary"
              size="sm"
              onClick={handleOpenAddBrand}
              className="flex items-center gap-2 bg-[#0F4C81] text-white shrink-0"
            >
              <Plus size={16} weight="bold" />
              <span>Tambah Merek Baru</span>
            </Button>
          </div>

          {/* Search & Filter Bar */}
          <div className="bg-white p-3 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative w-full sm:w-72">
              <MagnifyingGlass size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-muted" />
              <input
                type="text"
                placeholder="Cari nama atau deskripsi merek..."
                value={brandSearchQuery}
                onChange={(e) => setBrandSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-base sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20 font-medium"
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 font-medium">Filter Status:</span>
              <select
                value={brandStatusFilter}
                onChange={(e) => setBrandStatusFilter(e.target.value as any)}
                className="text-base sm:text-sm py-2 px-3 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-700 focus:outline-none"
              >
                <option value="ALL">Semua Status</option>
                <option value="ACTIVE">Aktif</option>
                <option value="INACTIVE">Nonaktif</option>
              </select>
            </div>
          </div>

          {/* Tabel Merek dengan Scroll Internal */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="max-h-[520px] overflow-y-auto overflow-x-auto scrollbar-thin">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="sticky top-0 z-10 bg-slate-100 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px] shadow-xs">
                  <tr>
                    <th className="py-3 px-4 bg-slate-100">Foto / Logo Merek</th>
                    <th className="py-3 px-4 bg-slate-100">Nama Merek &amp; Slug</th>
                    <th className="py-3 px-4 bg-slate-100">Deskripsi / Keterangan</th>
                    <th className="py-3 px-4 bg-slate-100 text-center">Produk Terkait</th>
                    <th className="py-3 px-4 bg-slate-100 text-center">Status</th>
                    <th className="py-3 px-4 bg-slate-100 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {brands
                    .filter((b: any) => {
                      const matchStatus = brandStatusFilter === "ALL" || b.status === brandStatusFilter;
                      const q = brandSearchQuery.toLowerCase();
                      const matchSearch =
                        !q || b.name.toLowerCase().includes(q) || (b.description && b.description.toLowerCase().includes(q));
                      return matchStatus && matchSearch;
                    })
                    .length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-neutral-muted font-semibold">
                        Belum ada merek terdaftar atau tidak cocok dengan filter pencarian.
                      </td>
                    </tr>
                  ) : (
                    brands
                      .filter((b: any) => {
                        const matchStatus = brandStatusFilter === "ALL" || b.status === brandStatusFilter;
                        const q = brandSearchQuery.toLowerCase();
                        const matchSearch =
                          !q || b.name.toLowerCase().includes(q) || (b.description && b.description.toLowerCase().includes(q));
                        return matchStatus && matchSearch;
                      })
                      .map((brand: any) => (
                        <tr key={brand.id} className="hover:bg-slate-50/60 transition">
                          <td className="py-3.5 px-4">
                            <div className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200/80 flex items-center justify-center overflow-hidden shrink-0 shadow-servio-sm">
                              {brand.logo_url || brand.logoUrl ? (
                                <img
                                  src={brand.logo_url || brand.logoUrl}
                                  alt={brand.name}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <Tag size={20} className="text-neutral-muted" />
                              )}
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-bold text-slate-900 text-sm">{brand.name}</div>
                            <div className="text-[11px] text-neutral-muted font-mono mt-0.5">slug: {brand.slug}</div>
                          </td>
                          <td className="py-3.5 px-4 text-slate-600 max-w-xs">
                            <p className="line-clamp-2">{brand.description || "-"}</p>
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-sky-50 border border-sky-200 text-[#0F4C81] text-xs font-bold">
                              <Package size={13} weight="bold" />
                              <span>{brand.product_count ?? brand.productCount ?? 0} Produk</span>
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <span
                              className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                                brand.status === "ACTIVE"
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : "bg-slate-100 text-slate-500 border-slate-200"
                              }`}
                            >
                              {brand.status === "ACTIVE" ? "Aktif" : "Nonaktif"}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleOpenEditBrand(brand)}
                                className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition"
                                title="Edit Merek"
                              >
                                <PencilSimple size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleBrandStatus(brand)}
                                className={`p-1.5 rounded-lg border text-xs font-bold flex items-center gap-1 transition ${
                                  brand.status === "ACTIVE"
                                    ? "border-amber-200 text-amber-700 hover:bg-amber-50"
                                    : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                                }`}
                                title={brand.status === "ACTIVE" ? "Nonaktifkan Merek" : "Aktifkan Merek"}
                              >
                                {brand.status === "ACTIVE" ? (
                                  <ToggleRight size={16} weight="fill" />
                                ) : (
                                  <ToggleLeft size={16} />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteBrandTarget(brand)}
                                className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 hover:text-rose-800 transition"
                                title="Hapus Merek"
                              >
                                <Trash size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB: AUDIT LOG (TABEL DENGAN SCROLL INTERNAL MANDIRI)                      */}
      {/* ========================================================================= */}
      {mainTab === "AUDIT" && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Audit Trail Perubahan Taksonomi Kategori</h2>
              <p className="text-xs text-slate-500">
                Catatan kronologis immutable dari seluruh aksi mutasi kategori dan subkategori.
              </p>
            </div>
            <div className="text-xs font-bold text-slate-600 bg-slate-100 px-3 py-1.5 rounded-xl border border-slate-200">
              Total {auditLogs.length} Catatan Log
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="max-h-[520px] overflow-y-auto overflow-x-auto scrollbar-thin">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="sticky top-0 z-10 bg-slate-100 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px] shadow-xs">
                  <tr>
                    <th className="py-3 px-4 bg-slate-100">Waktu</th>
                    <th className="py-3 px-4 bg-slate-100">Aksi</th>
                    <th className="py-3 px-4 bg-slate-100">Entitas</th>
                    <th className="py-3 px-4 bg-slate-100">Aktor / Role</th>
                    <th className="py-3 px-4 bg-slate-100">Alasan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {auditLogs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-neutral-muted font-semibold">
                        Belum ada catatan log audit.
                      </td>
                    </tr>
                  ) : (
                    auditLogs.map((log: any) => (
                      <tr key={log.id} className="hover:bg-slate-50/60 transition">
                        <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                          {(() => {
                            const rawTime = log.occurred_at || log.created_at;
                            if (!rawTime) return "-";
                            const clean = String(rawTime).replace(/ZZ$/, "Z");
                            const d = new Date(clean);
                            return !isNaN(d.getTime())
                              ? d.toLocaleString("id-ID", {
                                  day: "2-digit",
                                  month: "short",
                                  year: "numeric",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })
                              : "-";
                          })()}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="font-mono font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded text-[11px]">
                            {log.action}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-bold text-slate-800">{log.entity_type}</td>
                        <td className="py-3.5 px-4 font-bold text-[#0F4C81]">{log.actor_name || log.actor_role}</td>
                        <td className="py-3.5 px-4 text-slate-600">{log.reason || "-"}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

    </>
  );
}
