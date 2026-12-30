"use client";

import React, { useMemo, useState } from "react";
import { ArrowsClockwise } from "@phosphor-icons/react";
import { useDevAutoRefresh } from "@/components/dev/DevAutoRefreshContext";
import { formatWibTime } from "@/components/dev/devFormatters";

type HealthFilter = "Semua" | "Berjalan" | "Bermasalah";

export default function DevHealthPage() {
  const {
    healthServices,
    topSummary,
    hasLoadedHealth,
    isRefreshingSummary,
    triggerRefresh,
  } = useDevAutoRefresh();

  const [activeFilter, setActiveFilter] = useState<HealthFilter>("Semua");

  const services = healthServices;
  const checkedAt = topSummary.checkedAt;
  const loading = !hasLoadedHealth;
  const pinging = isRefreshingSummary && hasLoadedHealth;

  const counts = useMemo(() => {
    const running = services.filter((s) => s.status === "UP").length;
    const issue = services.length - running;
    return {
      Semua: services.length,
      Berjalan: running,
      Bermasalah: issue,
    };
  }, [services]);

  const filteredServices = useMemo(() => {
    if (activeFilter === "Berjalan") return services.filter((s) => s.status === "UP");
    if (activeFilter === "Bermasalah") return services.filter((s) => s.status !== "UP");
    return services;
  }, [services, activeFilter]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold font-display text-slate-900 tracking-tight">
            Servio · Tes Fitur &amp; Service
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {checkedAt
              ? `Pengecekan terakhir: ${formatWibTime(checkedAt)}`
              : "Mengecek ketersediaan seluruh microservice backend"}
          </p>
        </div>

        <button
          type="button"
          onClick={triggerRefresh}
          disabled={pinging}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-blue-700 text-white font-semibold text-xs sm:text-sm transition-colors cursor-pointer disabled:opacity-60 self-start sm:self-auto"
        >
          <ArrowsClockwise size={15} className={pinging ? "animate-spin" : ""} />
          <span>{pinging ? "Mengetes..." : "Jalankan Tes Ulang"}</span>
        </button>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {(["Semua", "Berjalan", "Bermasalah"] as HealthFilter[]).map((filter) => {
          const isActive = activeFilter === filter;
          return (
            <button
              key={filter}
              type="button"
              onClick={() => setActiveFilter(filter)}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer tabular-nums ${
                isActive
                  ? "bg-[#1D4ED8] text-white border border-[#1D4ED8]"
                  : "bg-white text-[#1D4ED8] border border-[#93C5FD] hover:bg-blue-50"
              }`}
            >
              {filter} ({counts[filter]})
            </button>
          );
        })}
      </div>

      {/* Clean Service Test Table */}
      <div className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200/80 text-xs font-bold text-slate-900">
                <th className="py-3.5 px-5">Service</th>
                <th className="py-3.5 px-4">Endpoint</th>
                <th className="py-3.5 px-4 w-28">Status</th>
                <th className="py-3.5 px-4 w-24">HTTP</th>
                <th className="py-3.5 px-4 w-24">Waktu</th>
                <th className="py-3.5 px-5">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs sm:text-sm text-slate-700">
              {loading && services.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 px-5 text-center text-slate-500">
                    Menjalankan tes endpoint seluruh service...
                  </td>
                </tr>
              ) : filteredServices.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 px-5 text-center text-slate-500">
                    Tidak ada service untuk filter {activeFilter}.
                  </td>
                </tr>
              ) : (
                filteredServices.map((svc) => {
                  const statusLabel =
                    svc.status === "UP"
                      ? "Berjalan"
                      : svc.status === "DEGRADED"
                        ? "Terganggu"
                        : "Gagal";
                  const statusClass =
                    svc.status === "UP"
                      ? "text-emerald-700 font-semibold"
                      : svc.status === "DEGRADED"
                        ? "text-amber-700 font-semibold"
                        : "text-rose-700 font-semibold";
                  const note =
                    svc.status === "UP"
                      ? "OK"
                      : svc.httpError || svc.dbError || "Tidak dapat dihubungi";

                  return (
                    <tr key={svc.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-5 font-bold text-slate-900 whitespace-nowrap">
                        {svc.shortName}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 font-mono text-xs">
                        {svc.healthUrl}
                      </td>
                      <td className={`py-3.5 px-4 whitespace-nowrap ${statusClass}`}>
                        {statusLabel}
                      </td>
                      <td className="py-3.5 px-4 tabular-nums text-slate-600 whitespace-nowrap">
                        {svc.httpStatus ?? "-"}
                      </td>
                      <td className="py-3.5 px-4 tabular-nums text-slate-600 whitespace-nowrap">
                        {svc.latencyMs} ms
                      </td>
                      <td className="py-3.5 px-5 text-slate-700">{note}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
