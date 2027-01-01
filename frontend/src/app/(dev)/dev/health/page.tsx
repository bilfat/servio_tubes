"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowsClockwise, PlugsConnected } from "@phosphor-icons/react";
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
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold font-display text-slate-900 tracking-tight">
            Status Layanan
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {checkedAt
              ? `Pengecekan terakhir: ${formatWibTime(checkedAt)}`
              : "Memeriksa ketersediaan seluruh layanan backend"}
          </p>
        </div>

        <button
          type="button"
          onClick={triggerRefresh}
          disabled={pinging}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-blue-700 text-white font-semibold text-xs sm:text-sm transition-colors cursor-pointer disabled:opacity-60 self-start sm:self-auto"
        >
          <ArrowsClockwise size={15} className={pinging ? "animate-spin" : ""} />
          <span>{pinging ? "Memeriksa..." : "Cek Ulang"}</span>
        </button>
      </div>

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

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="py-3.5 px-5">Layanan</th>
                <th className="py-3.5 px-4">Jalur Pemeriksaan</th>
                <th className="py-3.5 px-4 w-28">Status</th>
                <th className="py-3.5 px-4 w-20">HTTP</th>
                <th className="py-3.5 px-4 w-24">Respons</th>
                <th className="py-3.5 px-4">Keterangan</th>
                <th className="py-3.5 px-5 text-right w-28">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs sm:text-sm text-slate-700">
              {loading && services.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 px-5 text-center text-slate-500">
                    Memeriksa status seluruh layanan...
                  </td>
                </tr>
              ) : filteredServices.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 px-5 text-center text-slate-500">
                    Tidak ada layanan untuk filter {activeFilter}.
                  </td>
                </tr>
              ) : (
                filteredServices.map((svc) => {
                  const statusLabel =
                    svc.status === "UP"
                      ? "Aktif"
                      : svc.status === "DEGRADED"
                        ? "Terganggu"
                        : "Gangguan";
                  const statusClass =
                    svc.status === "UP"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : svc.status === "DEGRADED"
                        ? "bg-amber-50 text-amber-700 border-amber-200"
                        : "bg-rose-50 text-rose-700 border-rose-200";
                  const note =
                    svc.status === "UP"
                      ? svc.recentLogErrors > 0
                        ? `${svc.recentLogErrors} error tercatat`
                        : "Normal"
                      : svc.httpError || svc.dbError || "Tidak dapat dihubungi";

                  return (
                    <tr key={svc.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <div className="font-semibold text-slate-900">{svc.shortName}</div>
                        <div className="text-[11px] text-slate-500">{svc.name}</div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 font-mono text-xs">
                        {svc.healthPath || svc.healthUrl}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className={`inline-flex px-2.5 py-0.5 rounded-full border text-xs font-semibold ${statusClass}`}>
                          {statusLabel}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 tabular-nums text-slate-600 whitespace-nowrap">
                        {svc.httpStatus ?? "-"}
                      </td>
                      <td className="py-3.5 px-4 tabular-nums text-slate-600 whitespace-nowrap">
                        {svc.latencyMs} ms
                      </td>
                      <td className="py-3.5 px-4 text-slate-700">{note}</td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <Link
                          href={`/dev/api-tester?service=${svc.id}`}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white hover:bg-blue-50 text-[#1D4ED8] border border-slate-200 hover:border-[#93C5FD] text-xs font-semibold transition-colors"
                        >
                          <PlugsConnected size={13} />
                          <span>Tes API</span>
                        </Link>
                      </td>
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
