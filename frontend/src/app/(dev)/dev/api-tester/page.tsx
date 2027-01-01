"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  PaperPlaneTilt,
  MagnifyingGlass,
  Copy,
  Check,
  WarningCircle,
  Lock,
  GitBranch,
  Plus,
  Trash,
  Code,
} from "@phosphor-icons/react";

interface RouteParam {
  name: string;
  optional: boolean;
}

interface CatalogRoute {
  id: string;
  serviceId: string;
  serviceName: string;
  method: string;
  path: string;
  group: string;
  action: string;
  authRequired: boolean;
  params: RouteParam[];
}

interface CatalogService {
  id: string;
  name: string;
  routeCount: number;
  routes: CatalogRoute[];
}

interface ApiCatalogPayload {
  generatedAt: string;
  totalRoutes: number;
  services: CatalogService[];
}

interface KeyValueRow {
  id: string;
  key: string;
  value: string;
}

interface TesterResponse {
  ok: boolean;
  serviceId: string;
  serviceName: string;
  method: string;
  targetDisplay: string;
  status: number;
  statusText: string;
  durationMs: number;
  requestId: string;
  contentType: string;
  isJson: boolean;
  headers: Record<string, string>;
  body: unknown;
  sizeBytes: number;
}

const METHOD_BADGE: Record<string, string> = {
  GET: "bg-emerald-50 text-emerald-700 border-emerald-200",
  POST: "bg-blue-50 text-[#1D4ED8] border-blue-200",
  PUT: "bg-amber-50 text-amber-700 border-amber-200",
  PATCH: "bg-orange-50 text-orange-700 border-orange-200",
  DELETE: "bg-rose-50 text-rose-700 border-rose-200",
};

const WRITE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function makeRow(key = "", value = ""): KeyValueRow {
  return { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, key, value };
}

function ApiTesterContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const urlService = searchParams.get("service") || "identity";

  const [catalog, setCatalog] = useState<ApiCatalogPayload | null>(null);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [selectedServiceId, setSelectedServiceId] = useState(urlService);
  const [methodFilter, setMethodFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedRoute, setSelectedRoute] = useState<CatalogRoute | null>(null);

  // Request builder state
  const [method, setMethod] = useState("GET");
  const [customPath, setCustomPath] = useState("/up");
  const [pathParamValues, setPathParamValues] = useState<Record<string, string>>({});
  const [queryRows, setQueryRows] = useState<KeyValueRow[]>([]);
  const [headerRows, setHeaderRows] = useState<KeyValueRow[]>([]);
  const [authMode, setAuthMode] = useState<"none" | "session" | "bearer">("session");
  const [bearerToken, setBearerToken] = useState("");
  const [bodyText, setBodyText] = useState("{\n  \n}");
  const [activeTab, setActiveTab] = useState<"params" | "headers" | "body">("params");

  // Execution & response state
  const [sending, setSending] = useState(false);
  const [confirmWriteOpen, setConfirmWriteOpen] = useState(false);
  const [response, setResponse] = useState<TesterResponse | null>(null);
  const [responseTab, setResponseTab] = useState<"body" | "headers">("body");
  const [copied, setCopied] = useState(false);
  const [bodyError, setBodyError] = useState<string | null>(null);

  useEffect(() => {
    setSelectedServiceId(urlService);
  }, [urlService]);

  useEffect(() => {
    let active = true;
    const loadCatalog = async () => {
      try {
        const res = await fetch("/api/dev/api-catalog", { cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json()) as ApiCatalogPayload;
        if (!active) return;
        setCatalog(json);
      } finally {
        if (active) setLoadingCatalog(false);
      }
    };
    loadCatalog();
    return () => {
      active = false;
    };
  }, []);

  const currentService = useMemo(() => {
    if (!catalog) return null;
    return catalog.services.find((s) => s.id === selectedServiceId) || catalog.services[0] || null;
  }, [catalog, selectedServiceId]);

  const filteredRoutes = useMemo(() => {
    if (!currentService) return [];
    const q = searchQuery.trim().toLowerCase();
    return currentService.routes.filter((r) => {
      if (methodFilter !== "ALL" && r.method !== methodFilter) return false;
      if (!q) return true;
      return (
        r.path.toLowerCase().includes(q) ||
        r.group.toLowerCase().includes(q) ||
        r.action.toLowerCase().includes(q)
      );
    });
  }, [currentService, methodFilter, searchQuery]);

  // Auto-select first route when switching service
  useEffect(() => {
    if (!currentService) return;
    if (selectedRoute && selectedRoute.serviceId === currentService.id) return;
    const firstGet =
      currentService.routes.find((r) => r.method === "GET" && r.params.length === 0) ||
      currentService.routes[0] ||
      null;
    if (firstGet) {
      selectRoute(firstGet);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentService]);

  const selectRoute = (route: CatalogRoute) => {
    setSelectedRoute(route);
    setMethod(route.method);
    setCustomPath(route.path);
    const nextParams: Record<string, string> = {};
    for (const p of route.params) nextParams[p.name] = "";
    setPathParamValues(nextParams);
    setBodyError(null);
    setConfirmWriteOpen(false);
    setActiveTab(WRITE_METHODS.has(route.method) && route.method !== "DELETE" ? "body" : "params");
  };

  const resolvedPath = useMemo(() => {
    let p = customPath.trim();
    if (!p.startsWith("/")) p = "/" + p;
    for (const [k, v] of Object.entries(pathParamValues)) {
      const replacement = v.trim();
      if (replacement) {
        p = p.replace(new RegExp(`\\{${k}\\??\\}`, "g"), encodeURIComponent(replacement));
      }
    }
    return p;
  }, [customPath, pathParamValues]);

  const unresolvedParams = useMemo(() => {
    const matches = resolvedPath.match(/\{[^}]+\}/g);
    return matches || [];
  }, [resolvedPath]);

  const handleServiceChange = (id: string) => {
    setSelectedServiceId(id);
    router.replace(`/dev/api-tester?service=${encodeURIComponent(id)}`);
  };

  const handleFormatJson = () => {
    try {
      const parsed = JSON.parse(bodyText);
      setBodyText(JSON.stringify(parsed, null, 2));
      setBodyError(null);
    } catch {
      setBodyError("Format JSON belum valid.");
    }
  };

  const executeRequest = async () => {
    setConfirmWriteOpen(false);
    setBodyError(null);

    if (unresolvedParams.length > 0) {
      setBodyError(`Isi parameter path terlebih dahulu: ${unresolvedParams.join(", ")}`);
      setActiveTab("params");
      return;
    }

    let parsedBody: unknown = undefined;
    if (WRITE_METHODS.has(method) && bodyText.trim().length > 0 && bodyText.trim() !== "{}") {
      try {
        parsedBody = JSON.parse(bodyText);
      } catch {
        setBodyError("Body JSON belum valid. Periksa tanda kutip atau koma.");
        setActiveTab("body");
        return;
      }
    }

    const query: Record<string, string> = {};
    for (const row of queryRows) {
      if (row.key.trim()) query[row.key.trim()] = row.value;
    }

    const headers: Record<string, string> = {};
    for (const row of headerRows) {
      if (row.key.trim()) headers[row.key.trim()] = row.value;
    }

    setSending(true);
    try {
      const res = await fetch("/api/dev/api-tester", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceId: currentService?.id || selectedServiceId,
          method,
          path: resolvedPath,
          query,
          headers,
          authMode,
          bearerToken: authMode === "bearer" ? bearerToken : undefined,
          body: parsedBody,
        }),
      });
      const json = (await res.json()) as TesterResponse;
      setResponse(json);
      setResponseTab("body");
    } catch {
      setResponse({
        ok: false,
        serviceId: selectedServiceId,
        serviceName: currentService?.name || selectedServiceId,
        method,
        targetDisplay: `${currentService?.name || selectedServiceId} · ${method} ${resolvedPath}`,
        status: 0,
        statusText: "NETWORK_ERROR",
        durationMs: 0,
        requestId: "-",
        contentType: "text/plain",
        isJson: false,
        headers: {},
        body: "Gagal mengirim permintaan pengujian.",
        sizeBytes: 0,
      });
    } finally {
      setSending(false);
    }
  };

  const handleSendClick = () => {
    if (WRITE_METHODS.has(method)) {
      setConfirmWriteOpen(true);
      return;
    }
    executeRequest();
  };

  const handleCopyResponse = async () => {
    if (!response) return;
    const text = response.isJson
      ? JSON.stringify(response.body, null, 2)
      : String(response.body ?? "");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const statusTone = !response
    ? ""
    : response.status >= 200 && response.status < 300
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : response.status >= 400 && response.status < 500
        ? "bg-amber-50 text-amber-700 border-amber-200"
        : "bg-rose-50 text-rose-700 border-rose-200";

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold font-display text-slate-900 tracking-tight">
            Tes API
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Uji endpoint GET, POST, PUT, PATCH, dan DELETE seluruh layanan
            {catalog ? ` · ${catalog.totalRoutes} endpoint tersedia` : ""}
          </p>
        </div>

        {/* Service Switcher (compact for mobile/quick jump) */}
        <select
          value={currentService?.id || selectedServiceId}
          onChange={(e) => handleServiceChange(e.target.value)}
          className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-sm font-semibold text-slate-800 focus:outline-none focus:border-[#1D4ED8] self-start sm:self-auto"
        >
          {(catalog?.services || []).map((svc) => (
            <option key={svc.id} value={svc.id}>
              {svc.name} ({svc.routeCount})
            </option>
          ))}
        </select>
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Left: Endpoint Catalog List */}
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col max-h-[72vh]">
          <div className="p-3.5 border-b border-slate-100 space-y-2.5 shrink-0">
            <div className="relative">
              <MagnifyingGlass
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Cari endpoint di ${currentService?.name || "layanan"}...`}
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1D4ED8] focus:bg-white"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {["ALL", "GET", "POST", "PUT", "PATCH", "DELETE"].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMethodFilter(m)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                    methodFilter === m
                      ? "bg-[#1D4ED8] text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {m === "ALL" ? "Semua" : m}
                </button>
              ))}
              <span className="ml-auto text-[11px] text-slate-500 tabular-nums">
                {filteredRoutes.length} route
              </span>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 custom-scrollbar">
            {loadingCatalog ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Memuat daftar endpoint...
              </div>
            ) : filteredRoutes.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Tidak ada endpoint yang cocok.
              </div>
            ) : (
              filteredRoutes.map((route) => {
                const isSelected = selectedRoute?.id === route.id;
                const badgeCls =
                  METHOD_BADGE[route.method] || "bg-slate-100 text-slate-700 border-slate-200";
                return (
                  <button
                    key={route.id}
                    type="button"
                    onClick={() => selectRoute(route)}
                    className={`w-full text-left px-3.5 py-2.5 transition-colors cursor-pointer ${
                      isSelected ? "bg-blue-50/80" : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`shrink-0 px-1.5 py-0.5 rounded border text-[10px] font-bold font-mono ${badgeCls}`}
                      >
                        {route.method}
                      </span>
                      <span className="text-xs font-mono text-slate-900 truncate flex-1">
                        {route.path}
                      </span>
                      {route.authRequired && (
                        <Lock
                          size={12}
                          className="shrink-0 text-slate-400"
                          aria-label="Memerlukan login"
                        />
                      )}
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span className="truncate">{route.action}</span>
                      <span className="shrink-0 capitalize">{route.group}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Request Builder + Response */}
        <div className="xl:col-span-7 space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-4">
            {/* Method + Path + Send */}
            <div className="flex flex-col sm:flex-row gap-2">
              <select
                value={method}
                onChange={(e) => {
                  setMethod(e.target.value);
                  setConfirmWriteOpen(false);
                }}
                className="px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold font-mono text-slate-900 focus:outline-none focus:border-[#1D4ED8] sm:w-28"
              >
                {["GET", "POST", "PUT", "PATCH", "DELETE"].map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>

              <input
                type="text"
                value={customPath}
                onChange={(e) => setCustomPath(e.target.value)}
                placeholder="/api/v1/..."
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-900 focus:outline-none focus:border-[#1D4ED8] focus:bg-white"
              />

              <button
                type="button"
                onClick={handleSendClick}
                disabled={sending}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 shrink-0"
              >
                <PaperPlaneTilt size={15} weight="bold" />
                <span>{sending ? "Mengirim..." : "Kirim"}</span>
              </button>
            </div>

            {/* Write Confirmation Banner */}
            {confirmWriteOpen && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900">
                <div className="flex items-start gap-2">
                  <WarningCircle size={17} weight="fill" className="text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    Permintaan <strong>{method}</strong> dapat menambah, mengubah, atau menghapus data nyata pada layanan{" "}
                    <strong>{currentService?.name}</strong>. Yakin ingin melanjutkan?
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmWriteOpen(false)}
                    className="px-3 py-1.5 rounded-lg bg-white border border-amber-200 text-amber-900 font-semibold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={executeRequest}
                    className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold cursor-pointer"
                  >
                    Ya, Kirim
                  </button>
                </div>
              </div>
            )}

            {/* Auth Mode */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-1 border-t border-slate-100">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 shrink-0">
                Autentikasi
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: "session", label: "Sesi Aktif" },
                    { id: "bearer", label: "Bearer Token" },
                    { id: "none", label: "Tanpa Auth" },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setAuthMode(mode.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                      authMode === mode.id
                        ? "bg-blue-50 text-[#1D4ED8] border border-blue-200 font-semibold"
                        : "bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            {authMode === "bearer" && (
              <input
                type="password"
                value={bearerToken}
                onChange={(e) => setBearerToken(e.target.value)}
                placeholder="Tempel token autentikasi (tanpa kata Bearer)"
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1D4ED8] focus:bg-white"
              />
            )}

            {/* Sub-tabs: Params / Headers / Body */}
            <div className="flex items-center gap-4 border-b border-slate-100">
              {(
                [
                  { id: "params", label: "Parameter" },
                  { id: "headers", label: "Header" },
                  { id: "body", label: "Body JSON" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`pb-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                    activeTab === tab.id
                      ? "border-[#1D4ED8] text-[#1D4ED8]"
                      : "border-transparent text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {bodyError && (
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
                {bodyError}
              </div>
            )}

            {activeTab === "params" && (
              <div className="space-y-3">
                {selectedRoute && selectedRoute.params.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                      Parameter Path
                    </div>
                    {selectedRoute.params.map((p) => (
                      <div key={p.name} className="grid grid-cols-12 gap-2 items-center">
                        <span className="col-span-4 text-xs font-mono font-semibold text-slate-700 truncate">
                          {p.name}
                          {!p.optional && <span className="text-rose-500 ml-0.5">*</span>}
                        </span>
                        <input
                          type="text"
                          value={pathParamValues[p.name] || ""}
                          onChange={(e) =>
                            setPathParamValues((prev) => ({ ...prev, [p.name]: e.target.value }))
                          }
                          placeholder={`Nilai ${p.name}`}
                          className="col-span-8 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-900 focus:outline-none focus:border-[#1D4ED8] focus:bg-white"
                        />
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                      Query Parameter
                    </span>
                    <button
                      type="button"
                      onClick={() => setQueryRows((r) => [...r, makeRow()])}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                    >
                      <Plus size={13} />
                      <span>Tambah</span>
                    </button>
                  </div>
                  {queryRows.length === 0 ? (
                    <div className="text-xs text-slate-400">Belum ada query parameter tambahan.</div>
                  ) : (
                    queryRows.map((row) => (
                      <div key={row.id} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={row.key}
                          onChange={(e) =>
                            setQueryRows((prev) =>
                              prev.map((x) => (x.id === row.id ? { ...x, key: e.target.value } : x))
                            )
                          }
                          placeholder="Key"
                          className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono"
                        />
                        <input
                          type="text"
                          value={row.value}
                          onChange={(e) =>
                            setQueryRows((prev) =>
                              prev.map((x) =>
                                x.id === row.id ? { ...x, value: e.target.value } : x
                              )
                            )
                          }
                          placeholder="Value"
                          className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono"
                        />
                        <button
                          type="button"
                          onClick={() => setQueryRows((prev) => prev.filter((x) => x.id !== row.id))}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash size={14} />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {activeTab === "headers" && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    Header Tambahan
                  </span>
                  <button
                    type="button"
                    onClick={() => setHeaderRows((r) => [...r, makeRow()])}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                  >
                    <Plus size={13} />
                    <span>Tambah</span>
                  </button>
                </div>
                {headerRows.length === 0 ? (
                  <div className="text-xs text-slate-400">
                    Header standar sudah dikirim otomatis.
                  </div>
                ) : (
                  headerRows.map((row) => (
                    <div key={row.id} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={row.key}
                        onChange={(e) =>
                          setHeaderRows((prev) =>
                            prev.map((x) => (x.id === row.id ? { ...x, key: e.target.value } : x))
                          )
                        }
                        placeholder="Header"
                        className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono"
                      />
                      <input
                        type="text"
                        value={row.value}
                        onChange={(e) =>
                          setHeaderRows((prev) =>
                            prev.map((x) =>
                              x.id === row.id ? { ...x, value: e.target.value } : x
                            )
                          )
                        }
                        placeholder="Value"
                        className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setHeaderRows((prev) => prev.filter((x) => x.id !== row.id))}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash size={14} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}

            {activeTab === "body" && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    JSON Payload
                  </span>
                  <button
                    type="button"
                    onClick={handleFormatJson}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                  >
                    <Code size={13} />
                    <span>Rapihkan JSON</span>
                  </button>
                </div>
                <textarea
                  value={bodyText}
                  onChange={(e) => setBodyText(e.target.value)}
                  rows={8}
                  spellCheck={false}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 text-slate-100 text-xs font-mono leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/40"
                />
              </div>
            )}
          </div>

          {/* Response Viewer */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-900">Respons</span>
                {response && (
                  <>
                    <span className={`px-2 py-0.5 rounded-full border text-[11px] font-bold tabular-nums ${statusTone}`}>
                      {response.status > 0 ? `${response.status} ${response.statusText}` : response.statusText}
                    </span>
                    <span className="text-[11px] text-slate-500 tabular-nums">
                      {response.durationMs} ms
                    </span>
                    {response.sizeBytes > 0 && (
                      <span className="text-[11px] text-slate-400 tabular-nums">
                        {(response.sizeBytes / 1024).toFixed(1)} KB
                      </span>
                    )}
                  </>
                )}
              </div>

              {response && (
                <div className="flex items-center gap-2">
                  {response.requestId && response.requestId !== "-" && (
                    <Link
                      href={`/dev/tracer?q=${encodeURIComponent(response.requestId)}`}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-50 text-[#1D4ED8] border border-blue-200 text-[11px] font-semibold"
                    >
                      <GitBranch size={12} />
                      <span>Lacak</span>
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={handleCopyResponse}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    {copied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                    <span>{copied ? "Tersalin" : "Salin"}</span>
                  </button>
                </div>
              )}
            </div>

            {!response ? (
              <div className="p-10 text-center text-xs text-slate-400">
                Pilih endpoint di sebelah kiri lalu tekan <strong>Kirim</strong> untuk melihat respons.
              </div>
            ) : (
              <div>
                <div className="px-4 pt-2 flex items-center gap-4 border-b border-slate-100 text-xs">
                  <button
                    type="button"
                    onClick={() => setResponseTab("body")}
                    className={`pb-2 font-semibold border-b-2 cursor-pointer ${
                      responseTab === "body"
                        ? "border-[#1D4ED8] text-[#1D4ED8]"
                        : "border-transparent text-slate-500"
                    }`}
                  >
                    Isi Respons
                  </button>
                  <button
                    type="button"
                    onClick={() => setResponseTab("headers")}
                    className={`pb-2 font-semibold border-b-2 cursor-pointer ${
                      responseTab === "headers"
                        ? "border-[#1D4ED8] text-[#1D4ED8]"
                        : "border-transparent text-slate-500"
                    }`}
                  >
                    Header ({Object.keys(response.headers).length})
                  </button>
                </div>

                {responseTab === "body" ? (
                  <pre className="p-4 bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto max-h-[380px] leading-relaxed">
                    {response.isJson
                      ? JSON.stringify(response.body, null, 2)
                      : String(response.body ?? "")}
                  </pre>
                ) : (
                  <div className="p-4 divide-y divide-slate-100 text-xs max-h-[320px] overflow-y-auto">
                    {Object.entries(response.headers).map(([k, v]) => (
                      <div key={k} className="py-1.5 grid grid-cols-12 gap-2">
                        <span className="col-span-4 font-mono font-semibold text-slate-700 break-all">
                          {k}
                        </span>
                        <span className="col-span-8 font-mono text-slate-600 break-all">
                          {v}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function DevApiTesterPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-xs text-slate-500">
          Memuat halaman Tes API...
        </div>
      }
    >
      <ApiTesterContent />
    </Suspense>
  );
}
