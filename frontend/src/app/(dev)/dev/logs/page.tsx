"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Bug, Funnel, GitBranch, MagnifyingGlass } from "@phosphor-icons/react";
import { useDevAutoRefresh } from "@/components/dev/DevAutoRefreshContext";
import { JsonInspectorDrawer, InspectorDrawerItem } from "@/components/dev/JsonInspectorDrawer";
import { formatWibTime } from "@/components/dev/devFormatters";
import type { ParsedLogEntry } from "@/lib/devMonitor/logParser";

interface ServiceOption {
  id: string;
  shortName: string;
  name?: string;
}

function DevLogsContent() {
  const searchParams = useSearchParams();
  const initialService = searchParams.get("serviceId") || "ALL";
  const initialReqId = searchParams.get("requestId") || "";

  const { refreshTick } = useDevAutoRefresh();

  const [serviceId, setServiceId] = useState(initialService);
  const [level, setLevel] = useState("ERRORS_ONLY");
  const [requestId, setRequestId] = useState(initialReqId);
  const [q, setQ] = useState("");
  const [entries, setEntries] = useState<ParsedLogEntry[]>([]);
  const [services, setServices] = useState<ServiceOption[]>([]);
  const [summary, setSummary] = useState({ totalParsed: 0, errorCount: 0, warningCount: 0 });
  const [loading, setLoading] = useState(true);
  const [drawerItem, setDrawerItem] = useState<InspectorDrawerItem | null>(null);

  const loadLogs = useCallback(async () => {
    try {
      const sp = new URLSearchParams();
      if (serviceId !== "ALL") sp.set("serviceId", serviceId);
      if (level) sp.set("level", level);
      if (requestId.trim()) sp.set("requestId", requestId.trim());
      if (q.trim()) sp.set("q", q.trim());
      sp.set("limit", "150");

      const res = await fetch(`/api/dev/logs?${sp.toString()}`, { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      setEntries(json.entries || []);
      setServices(json.services || []);
      if (json.summary) setSummary(json.summary);
    } finally {
      setLoading(false);
    }
  }, [serviceId, level, requestId, q]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs, refreshTick]);

  const openLogDrawer = (log: ParsedLogEntry) => {
    const isErr = ["EMERGENCY", "ALERT", "CRITICAL", "ERROR"].includes(log.level);
    setDrawerItem({
      title: `[${log.serviceName}] ${log.level} — ${log.message}`,
      subtitle: `${formatWibTime(log.timestamp)}`,
      badgeText: log.level,
      badgeTone: isErr ? "rose" : log.level === "WARNING" ? "amber" : "sky",
      requestId: log.requestId,
      correlationId: log.correlationId,
      metaPairs: [
        { label: "Layanan", value: log.serviceName },
        { label: "Sumber", value: log.source },
        { label: "Endpoint", value: log.route },
        { label: "File & Baris", value: log.fileLine },
        { label: "Actor ID", value: log.actorId },
        { label: "Actor Role", value: log.actorRole },
      ],
      stackTrace: log.stackTrace,
      jsonPayload: log.context,
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold font-display text-slate-900 tracking-tight">
            Log Error Backend
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Catatan gangguan dari seluruh layanan backend secara terpusat.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold tabular-nums">
          <span className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200">
            Error: {summary.errorCount}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 border border-amber-200">
            Peringatan: {summary.warningCount}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-white text-slate-700 border border-slate-200">
            Total: {summary.totalParsed}
          </span>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-4 grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-3">
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
            Filter Layanan
          </label>
          <select
            value={serviceId}
            onChange={(e) => setServiceId(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-[#1D4ED8] focus:bg-white"
          >
            <option value="ALL">Semua Layanan</option>
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.shortName}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3">
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
            Tingkat Keparahan
          </label>
          <div className="relative">
            <Funnel
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <select
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-[#1D4ED8] focus:bg-white"
            >
              <option value="ERRORS_ONLY">Error &amp; Kritis Saja</option>
              <option value="ALL">Semua Level</option>
              <option value="ERROR">ERROR</option>
              <option value="WARNING">WARNING</option>
              <option value="INFO">INFO</option>
            </select>
          </div>
        </div>

        <div className="md:col-span-3">
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
            Request ID
          </label>
          <input
            type="text"
            value={requestId}
            onChange={(e) => setRequestId(e.target.value)}
            placeholder="req-..."
            className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1D4ED8] focus:bg-white"
          />
        </div>

        <div className="md:col-span-3">
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
            Cari Pesan / Lokasi
          </label>
          <div className="relative">
            <MagnifyingGlass
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari error, controller..."
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1D4ED8] focus:bg-white"
            />
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Waktu</th>
                <th className="py-3 px-4">Layanan</th>
                <th className="py-3 px-4">Level</th>
                <th className="py-3 px-4">Pesan Error &amp; Lokasi</th>
                <th className="py-3 px-4">Request ID</th>
                <th className="py-3 px-4 text-right">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading && entries.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    Memuat catatan error backend...
                  </td>
                </tr>
              ) : entries.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    Tidak ada catatan error yang cocok dengan filter saat ini.
                  </td>
                </tr>
              ) : (
                entries.map((log) => {
                  const isErr = ["EMERGENCY", "ALERT", "CRITICAL", "ERROR"].includes(log.level);
                  const levelCls = isErr
                    ? "bg-rose-50 text-rose-700 border-rose-200"
                    : log.level === "WARNING"
                      ? "bg-amber-50 text-amber-700 border-amber-200"
                      : "bg-blue-50 text-[#1D4ED8] border-blue-200";

                  return (
                    <tr
                      key={log.id}
                      onClick={() => openLogDrawer(log)}
                      className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-4 text-[11px] text-slate-500 whitespace-nowrap align-top tabular-nums">
                        {formatWibTime(log.timestamp)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap align-top font-semibold text-slate-900">
                        {log.serviceName}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap align-top">
                        <span
                          className={`px-2 py-0.5 text-[11px] font-semibold rounded border ${levelCls}`}
                        >
                          {log.level}
                        </span>
                      </td>
                      <td className="py-3 px-4 align-top max-w-[360px]">
                        <div className="text-slate-900 font-medium line-clamp-2 break-words">
                          {log.message}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 mt-1 flex flex-wrap gap-2">
                          {log.route && (
                            <span className="text-[#1D4ED8] break-all">{log.route}</span>
                          )}
                          {log.fileLine && (
                            <span className="break-all line-clamp-1">{log.fileLine}</span>
                          )}
                        </div>
                      </td>
                      <td
                        className="py-3 px-4 whitespace-nowrap align-top"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {log.requestId ? (
                          <Link
                            href={`/dev/tracer?q=${encodeURIComponent(log.requestId)}`}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-blue-50 hover:bg-blue-100 text-[#1D4ED8] border border-blue-200 font-mono text-[11px] font-medium"
                          >
                            <GitBranch size={11} />
                            <span>{log.requestId.slice(0, 18)}</span>
                          </Link>
                        ) : (
                          <span className="text-slate-400 text-[11px]">-</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap align-top">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openLogDrawer(log);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-[11px] font-semibold cursor-pointer"
                        >
                          <Bug size={12} className="text-rose-600" />
                          <span>Detail</span>
                        </button>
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

export default function DevLogsPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-xs text-slate-500">
          Memuat catatan error...
        </div>
      }
    >
      <DevLogsContent />
    </Suspense>
  );
}
