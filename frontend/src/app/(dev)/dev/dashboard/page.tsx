"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useDevAutoRefresh } from "@/components/dev/DevAutoRefreshContext";
import type { ParsedLogEntry } from "@/lib/devMonitor/logParser";
import type { ClientErrorEvent } from "@/lib/devMonitor/clientTelemetryStore";

type RoleFilter = "Semua" | "Customer" | "Provider" | "Teknisi" | "Merchant";

interface ErrorLogRow {
  id: string;
  timestamp: string;
  timeLabel: string;
  role: Exclude<RoleFilter, "Semua">;
  folder: string;
  file: string;
  line: string;
  message: string;
}

const ROLE_FILTERS: RoleFilter[] = ["Semua", "Customer", "Provider", "Teknisi", "Merchant"];

function normalizeRole(rawRole?: string | null, routeHint?: string | null): Exclude<RoleFilter, "Semua"> {
  const role = (rawRole || "").toUpperCase();
  const route = (routeHint || "").toLowerCase();

  if (role.includes("PROVIDER") || route.includes("/provider")) return "Provider";
  if (role.includes("WORKER") || role.includes("TECHNICIAN") || role.includes("TEKNISI") || route.includes("/worker")) {
    return "Teknisi";
  }
  if (role.includes("MERCHANT") || route.includes("/merchant")) return "Merchant";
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

function parseFileLocation(rawLocation?: string | null, fallbackFolder = "-"): {
  folder: string;
  file: string;
  line: string;
} {
  if (!rawLocation) {
    return { folder: fallbackFolder, file: "-", line: "-" };
  }

  const normalized = rawLocation.replace(/\\/g, "/").trim();
  const lineMatch = normalized.match(/:(\d+)$/);
  const line = lineMatch ? lineMatch[1] : "-";
  const withoutLine = lineMatch ? normalized.slice(0, lineMatch.index) : normalized;

  // Keep path relative to app/, routes/, or src/ when available
  const relMatch = withoutLine.match(/(?:^|\/)((?:app|routes|src|config|database)\/.+)$/);
  const displayPath = relMatch ? relMatch[1] : withoutLine;

  const lastSlash = displayPath.lastIndexOf("/");
  if (lastSlash === -1) {
    return { folder: fallbackFolder, file: displayPath || "-", line };
  }

  return {
    folder: displayPath.slice(0, lastSlash) || fallbackFolder,
    file: displayPath.slice(lastSlash + 1) || "-",
    line,
  };
}

export default function DevDashboardPage() {
  const { refreshTick } = useDevAutoRefresh();
  const [rows, setRows] = useState<ErrorLogRow[]>([]);
  const [activeRole, setActiveRole] = useState<RoleFilter>("Semua");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const loadErrorHistory = async () => {
      try {
        const [logsRes, clientRes] = await Promise.all([
          fetch("/api/dev/logs?level=ERRORS_ONLY&limit=200", { cache: "no-store" }),
          fetch("/api/dev/telemetry/client-error?limit=200", { cache: "no-store" }),
        ]);

        if (!active) return;

        const merged: ErrorLogRow[] = [];

        if (logsRes.ok) {
          const lJson = await logsRes.json();
          const entries: ParsedLogEntry[] = Array.isArray(lJson.entries) ? lJson.entries : [];
          for (const entry of entries) {
            const loc = parseFileLocation(entry.fileLine, entry.serviceId);
            merged.push({
              id: `be-${entry.id}`,
              timestamp: entry.timestamp,
              timeLabel: formatClock(entry.timestamp),
              role: normalizeRole(entry.actorRole, entry.route),
              folder: loc.folder,
              file: loc.file !== "-" ? loc.file : entry.serviceName,
              line: loc.line,
              message: entry.message,
            });
          }
        }

        if (clientRes.ok) {
          const cJson = await clientRes.json();
          const events: ClientErrorEvent[] = Array.isArray(cJson.events) ? cJson.events : [];
          for (const ev of events) {
            const prefix = ev.httpStatus ? `${ev.httpStatus}: ` : "";
            const loc = ev.endpoint
              ? { folder: ev.pageRoute || "frontend", file: ev.endpoint, line: "-" }
              : { folder: "frontend", file: ev.pageRoute || "/", line: "-" };
            merged.push({
              id: `fe-${ev.id}`,
              timestamp: ev.timestamp,
              timeLabel: formatClock(ev.timestamp),
              role: normalizeRole(ev.userRole, ev.pageRoute),
              folder: loc.folder,
              file: loc.file,
              line: loc.line,
              message: `${prefix}${ev.message}`,
            });
          }
        }

        merged.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
        setRows(merged);
      } catch {
        if (active) setRows([]);
      } finally {
        if (active) setLoading(false);
      }
    };

    loadErrorHistory();
    return () => {
      active = false;
    };
  }, [refreshTick]);

  const roleCounts = useMemo(() => {
    const counts: Record<RoleFilter, number> = {
      Semua: rows.length,
      Customer: 0,
      Provider: 0,
      Teknisi: 0,
      Merchant: 0,
    };
    for (const row of rows) {
      counts[row.role] += 1;
    }
    return counts;
  }, [rows]);

  const filteredRows = useMemo(() => {
    if (activeRole === "Semua") return rows;
    return rows.filter((row) => row.role === activeRole);
  }, [rows, activeRole]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold font-display text-slate-900 tracking-tight">
          Servio · Log Riwayat Error
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          {formatTodayId()} · riwayat error harian
        </p>
      </div>

      {/* Role Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {ROLE_FILTERS.map((role) => {
          const isActive = activeRole === role;
          return (
            <button
              key={role}
              type="button"
              onClick={() => setActiveRole(role)}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer tabular-nums ${
                isActive
                  ? "bg-[#1D4ED8] text-white border border-[#1D4ED8]"
                  : "bg-white text-[#1D4ED8] border border-[#93C5FD] hover:bg-blue-50"
              }`}
            >
              {role} ({roleCounts[role]})
            </button>
          );
        })}
      </div>

      {/* Clean Error History Table */}
      <div className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200/80 text-xs font-bold text-slate-900">
                <th className="py-3.5 px-5 w-20">Jam</th>
                <th className="py-3.5 px-4 w-28">Role</th>
                <th className="py-3.5 px-4">Folder</th>
                <th className="py-3.5 px-4">File</th>
                <th className="py-3.5 px-4 w-20">Baris</th>
                <th className="py-3.5 px-5">Pesan error</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs sm:text-sm text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 px-5 text-center text-slate-500">
                    Memuat riwayat error...
                  </td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 px-5 text-center text-slate-500">
                    Belum ada riwayat error untuk filter {activeRole}.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-5 tabular-nums text-slate-600 whitespace-nowrap">
                      {row.timeLabel}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">{row.role}</td>
                    <td className="py-3.5 px-4 text-slate-600">{row.folder}</td>
                    <td className="py-3.5 px-4 font-bold text-slate-900">{row.file}</td>
                    <td className="py-3.5 px-4 tabular-nums text-slate-600 whitespace-nowrap">
                      {row.line}
                    </td>
                    <td className="py-3.5 px-5 text-slate-800">{row.message}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
