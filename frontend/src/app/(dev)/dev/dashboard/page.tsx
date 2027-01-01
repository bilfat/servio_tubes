"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle, MagnifyingGlass, ArrowCounterClockwise } from "@phosphor-icons/react";
import { useDevAutoRefresh } from "@/components/dev/DevAutoRefreshContext";
import { JsonInspectorDrawer, InspectorDrawerItem } from "@/components/dev/JsonInspectorDrawer";
import { formatWibTime } from "@/components/dev/devFormatters";
import type { DevErrorRecord, DevErrorStats } from "@/lib/devMonitor/errorStore";

type SourceFilter = "ALL" | "BACKEND" | "FRONTEND";
type RoleFilter = "Semua" | "Customer" | "Provider" | "Teknisi" | "Merchant" | "Internal";
type ResolvedFilter = "ALL" | "OPEN" | "RESOLVED";

const ROLE_FILTERS: RoleFilter[] = ["Semua", "Customer", "Provider", "Teknisi", "Merchant", "Internal"];

function normalizeRole(rawRole?: string | null, routeHint?: string | null): Exclude<RoleFilter, "Semua"> {
  const role = (rawRole || "").toUpperCase();
  const route = (routeHint || "").toLowerCase();
  if (role.includes("PROVIDER") || route.includes("/provider")) return "Provider";
  if (role.includes("WORKER") || role.includes("TECHNICIAN") || role.includes("TEKNISI") || route.includes("/worker")) {
    return "Teknisi";
  }
  if (role.includes("MERCHANT") || role.includes("SUPPLIER") || route.includes("/merchant") || route.includes("/supplier")) {
    return "Merchant";
  }
  if (role.includes("ADMIN") || role.includes("CEO") || role.includes("FINANCE") || route.includes("/admin") || route.includes("/ceo") || route.includes("/finance")) {
    return "Internal";
  }
  return "Customer";
}

function formatClock(timestamp: string): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "--.--";
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${hh}.${mm}`;
}

function formatTodayId(): string {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());
}

export default function DevDashboardPage() {
  const { refreshTick, triggerRefresh } = useDevAutoRefresh();
  const [items, setItems] = useState<DevErrorRecord[]>([]);
  const [stats, setStats] = useState<DevErrorStats>({
    total: 0,
    unresolvedCount: 0,
    backendCount: 0,
    frontendCount: 0,
    byRole: {},
    byService: {},
    storageMode: "DATABASE",
  });
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("ALL");
  const [activeRole, setActiveRole] = useState<RoleFilter>("Semua");
  const [resolvedFilter, setResolvedFilter] = useState<ResolvedFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [drawerItem, setDrawerItem] = useState<InspectorDrawerItem | null>(null);

  const loadErrors = useCallback(async () => {
    try {
      const sp = new URLSearchParams();
      sp.set("limit", "250");
      const res = await fetch(`/api/dev/errors?${sp.toString()}`, { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      setItems(Array.isArray(json.items) ? json.items : []);
      if (json.stats) setStats(json.stats);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadErrors();
  }, [loadErrors, refreshTick]);

  const roleCounts = useMemo(() => {
    const counts: Record<RoleFilter, number> = {
      Semua: 0,
      Customer: 0,
      Provider: 0,
      Teknisi: 0,
      Merchant: 0,
      Internal: 0,
    };
    const scoped = items.filter((item) => {
      if (sourceFilter !== "ALL" && item.source !== sourceFilter) return false;
      if (resolvedFilter === "OPEN" && item.resolved) return false;
      if (resolvedFilter === "RESOLVED" && !item.resolved) return false;
      return true;
    });
    counts.Semua = scoped.length;
    for (const row of scoped) {
      const r = normalizeRole(row.actorRole, row.pageRoute || row.endpoint);
      counts[r] += 1;
    }
    return counts;
  }, [items, sourceFilter, resolvedFilter]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (sourceFilter !== "ALL" && item.source !== sourceFilter) return false;
      if (resolvedFilter === "OPEN" && item.resolved) return false;
      if (resolvedFilter === "RESOLVED" && !item.resolved) return false;
      if (activeRole !== "Semua" && normalizeRole(item.actorRole, item.pageRoute || item.endpoint) !== activeRole) {
        return false;
      }
      if (q) {
        const match =
          item.message.toLowerCase().includes(q) ||
          item.serviceName.toLowerCase().includes(q) ||
          (item.endpoint && item.endpoint.toLowerCase().includes(q)) ||
          (item.fileLocation && item.fileLocation.toLowerCase().includes(q)) ||
          (item.requestId && item.requestId.toLowerCase().includes(q));
        if (!match) return false;
      }
      return true;
    });
  }, [items, sourceFilter, resolvedFilter, activeRole, searchQuery]);

  const handleToggleResolved = async (item: DevErrorRecord, e: React.MouseEvent) => {
    e.stopPropagation();
    setTogglingId(item.eventUid);
    try {
      const res = await fetch("/api/dev/errors", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventUid: item.eventUid, resolved: !item.resolved }),
      });
      if (res.ok) {
        setItems((prev) =>
          prev.map((row) =>
            row.eventUid === item.eventUid ? { ...row, resolved: !item.resolved } : row
          )
        );
        triggerRefresh();
      }
    } finally {
      setTogglingId(null);
    }
  };

  const openDetail = (item: DevErrorRecord) => {
    const isErr = item.level === "CRITICAL" || item.level === "ERROR";
    setDrawerItem({
      title: `[${item.serviceName}] ${item.message}`,
      subtitle: `${item.source === "BACKEND" ? "Backend" : "Frontend"} · ${formatWibTime(item.createdAt)}`,
      badgeText: item.httpStatus ? `HTTP ${item.httpStatus}` : item.level,
      badgeTone: isErr ? "rose" : item.level === "WARNING" ? "amber" : "sky",
      requestId: item.requestId,
      correlationId: item.correlationId,
      metaPairs: [
        { label: "Sumber", value: item.source === "BACKEND" ? "Backend" : "Frontend" },
        { label: "Layanan", value: item.serviceName },
        { label: "Role", value: normalizeRole(item.actorRole, item.pageRoute || item.endpoint) },
        { label: "Endpoint", value: item.method ? `${item.method} ${item.endpoint || ""}` : item.endpoint },
        { label: "Halaman", value: item.pageRoute },
        { label: "Lokasi Kode", value: item.fileLocation },
        { label: "Kode Error", value: item.errorCode },
        { label: "Durasi", value: item.durationMs ? `${item.durationMs} ms` : null },
      ],
      stackTrace: item.stackTrace,
      jsonPayload: item.context,
    });
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold font-display text-slate-900 tracking-tight">
            Riwayat Error
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {formatTodayId()} · seluruh error backend &amp; frontend dalam satu daftar
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold tabular-nums">
          <span className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-700">
            Total: {stats.total}
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700">
            Aktif: {stats.unresolvedCount}
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-blue-50 border border-blue-200 text-[#1D4ED8]">
            Backend: {stats.backendCount}
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-700">
            Frontend: {stats.frontendCount}
          </span>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center gap-3 justify-between">
          {/* Source Toggle */}
          <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-xl self-start">
            {(
              [
                { id: "ALL", label: "Semua Sumber" },
                { id: "BACKEND", label: "Backend" },
                { id: "FRONTEND", label: "Frontend" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSourceFilter(opt.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  sourceFilter === opt.id
                    ? "bg-white text-[#1D4ED8] shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Status Toggle */}
            <select
              value={resolvedFilter}
              onChange={(e) => setResolvedFilter(e.target.value as ResolvedFilter)}
              className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#1D4ED8] focus:bg-white"
            >
              <option value="ALL">Semua Status</option>
              <option value="OPEN">Belum Selesai</option>
              <option value="RESOLVED">Sudah Selesai</option>
            </select>

            {/* Search */}
            <div className="relative min-w-[220px]">
              <MagnifyingGlass
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari pesan, endpoint, ID..."
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1D4ED8] focus:bg-white"
              />
            </div>
          </div>
        </div>

        {/* Role Filter Pills */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {ROLE_FILTERS.map((role) => {
            const isActive = activeRole === role;
            return (
              <button
                key={role}
                type="button"
                onClick={() => setActiveRole(role)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer tabular-nums ${
                  isActive
                    ? "bg-[#1D4ED8] text-white border border-[#1D4ED8]"
                    : "bg-white text-slate-700 border border-slate-200 hover:bg-blue-50 hover:text-[#1D4ED8] hover:border-[#93C5FD]"
                }`}
              >
                {role} ({roleCounts[role]})
              </button>
            );
          })}
        </div>
      </div>

      {/* Unified Error History Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="py-3.5 px-5 w-20">Jam</th>
                <th className="py-3.5 px-3 w-24">Sumber</th>
                <th className="py-3.5 px-3 w-28">Layanan</th>
                <th className="py-3.5 px-3 w-24">Role</th>
                <th className="py-3.5 px-3">Lokasi</th>
                <th className="py-3.5 px-4">Pesan Error</th>
                <th className="py-3.5 px-5 text-right w-28">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs sm:text-sm text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 px-5 text-center text-slate-500">
                    Memuat riwayat error...
                  </td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 px-5 text-center text-slate-500">
                    Tidak ada error yang tercatat untuk filter ini.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => {
                  const roleLabel = normalizeRole(item.actorRole, item.pageRoute || item.endpoint);
                  const isBackend = item.source === "BACKEND";
                  const locationText = item.fileLocation || item.endpoint || item.pageRoute || "-";

                  return (
                    <tr
                      key={item.eventUid}
                      onClick={() => openDetail(item)}
                      className={`hover:bg-slate-50/80 transition-colors cursor-pointer ${
                        item.resolved ? "opacity-60" : ""
                      }`}
                    >
                      <td className="py-3.5 px-5 tabular-nums text-slate-500 whitespace-nowrap align-top">
                        {formatClock(item.createdAt)}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap align-top">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                            isBackend
                              ? "bg-blue-50 text-[#1D4ED8] border-blue-200"
                              : "bg-amber-50 text-amber-700 border-amber-200"
                          }`}
                        >
                          {isBackend ? "Backend" : "Frontend"}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 font-semibold text-slate-900 whitespace-nowrap align-top">
                        {item.serviceName}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap align-top text-slate-600">
                        {roleLabel}
                      </td>
                      <td className="py-3.5 px-3 align-top max-w-[200px]">
                        <div className="font-mono text-xs text-slate-600 truncate" title={locationText}>
                          {locationText}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 align-top max-w-[360px]">
                        <div className="text-slate-900 font-medium line-clamp-2 break-words">
                          {item.httpStatus ? (
                            <span className="mr-1.5 font-semibold text-rose-700">
                              [{item.httpStatus}]
                            </span>
                          ) : null}
                          {item.message}
                        </div>
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap align-top">
                        {stats.storageMode === "DATABASE" ? (
                          <button
                            type="button"
                            disabled={togglingId === item.eventUid}
                            onClick={(e) => handleToggleResolved(item, e)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer disabled:opacity-50 ${
                              item.resolved
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-slate-100 hover:text-slate-700 hover:border-slate-200"
                                : "bg-white text-slate-700 border-slate-200 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200"
                            }`}
                          >
                            {item.resolved ? (
                              <>
                                <ArrowCounterClockwise size={12} />
                                <span>Selesai</span>
                              </>
                            ) : (
                              <>
                                <CheckCircle size={12} />
                                <span>Tandai</span>
                              </>
                            )}
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400">Terbuka</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <JsonInspectorDrawer item={drawerItem} onClose={() => setDrawerItem(null)} />
    </div>
  );
}
