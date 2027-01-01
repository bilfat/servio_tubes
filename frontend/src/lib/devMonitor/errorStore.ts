import crypto from "node:crypto";
import { getMysqlConfig, isRemoteMysqlConfigured, queryDb } from "./db";
import { appendClientError, queryClientErrors } from "./clientTelemetryStore";
import { queryAllServiceLogs } from "./logParser";

export type DevErrorSource = "BACKEND" | "FRONTEND";
export type DevErrorLevel = "CRITICAL" | "ERROR" | "WARNING" | "INFO";

export interface DevErrorRecord {
  id: string;
  eventUid: string;
  source: DevErrorSource;
  serviceId: string;
  serviceName: string;
  level: DevErrorLevel;
  kind: string;
  httpStatus: number | null;
  errorCode: string | null;
  requestId: string | null;
  correlationId: string | null;
  method: string | null;
  endpoint: string | null;
  pageRoute: string | null;
  actorId: string | null;
  actorRole: string | null;
  fileLocation: string | null;
  message: string;
  stackTrace: string | null;
  context: Record<string, unknown> | null;
  durationMs: number | null;
  resolved: boolean;
  resolvedAt: string | null;
  environment: string;
  createdAt: string;
}

export interface DevErrorStats {
  total: number;
  unresolvedCount: number;
  backendCount: number;
  frontendCount: number;
  byRole: Record<string, number>;
  byService: Record<string, number>;
  storageMode: "DATABASE" | "ARCHIVE";
}

let ensureTablePromise: Promise<boolean> | null = null;

function getDbName(): string {
  return getMysqlConfig().database || "servio_db";
}

export async function ensureDevErrorLogsTable(): Promise<boolean> {
  if (!isRemoteMysqlConfigured()) return false;
  if (ensureTablePromise) return ensureTablePromise;

  ensureTablePromise = (async () => {
    const dbName = getDbName();
    const res = await queryDb(
      dbName,
      `CREATE TABLE IF NOT EXISTS dev_error_logs (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        event_uid VARCHAR(64) NOT NULL,
        source VARCHAR(24) NOT NULL,
        service_id VARCHAR(48) NOT NULL,
        service_name VARCHAR(64) NOT NULL,
        level VARCHAR(16) NOT NULL DEFAULT 'ERROR',
        kind VARCHAR(32) NOT NULL DEFAULT 'EXCEPTION',
        http_status SMALLINT UNSIGNED NULL,
        error_code VARCHAR(100) NULL,
        request_id VARCHAR(100) NULL,
        correlation_id VARCHAR(100) NULL,
        method VARCHAR(16) NULL,
        endpoint VARCHAR(500) NULL,
        page_route VARCHAR(255) NULL,
        actor_id VARCHAR(64) NULL,
        actor_role VARCHAR(64) NULL,
        file_location VARCHAR(500) NULL,
        message TEXT NOT NULL,
        stack_trace MEDIUMTEXT NULL,
        context_json LONGTEXT NULL,
        duration_ms INT UNSIGNED NULL,
        resolved TINYINT(1) NOT NULL DEFAULT 0,
        resolved_at TIMESTAMP NULL DEFAULT NULL,
        environment VARCHAR(32) NOT NULL DEFAULT 'production',
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uk_dev_error_logs_event_uid (event_uid),
        KEY idx_dev_error_logs_created_at (created_at),
        KEY idx_dev_error_logs_source (source),
        KEY idx_dev_error_logs_service_id (service_id),
        KEY idx_dev_error_logs_level (level),
        KEY idx_dev_error_logs_resolved (resolved),
        KEY idx_dev_error_logs_request_id (request_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
    );
    if (!res.ok) {
      ensureTablePromise = null;
      return false;
    }
    return true;
  })();

  return ensureTablePromise;
}

function redactSensitiveText(input: unknown): string {
  const str = typeof input === "string" ? input : String(input ?? "");
  return str
    .replace(/(Bearer\s+)[A-Za-z0-9._\-]+/gi, "$1[REDACTED]")
    .replace(/("(?:password|token|secret|api_key|authorization)"\s*:\s*)"[^"]*"/gi, '$1"[REDACTED]"');
}

function safeParseContext(raw: unknown): Record<string, unknown> | null {
  if (!raw) return null;
  if (typeof raw === "object" && !Array.isArray(raw)) return raw as Record<string, unknown>;
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : null;
    } catch {
      return null;
    }
  }
  return null;
}

function normalizeLevel(raw: unknown): DevErrorLevel {
  const up = String(raw || "ERROR").toUpperCase();
  if (up === "CRITICAL" || up === "EMERGENCY" || up === "ALERT") return "CRITICAL";
  if (up === "WARNING") return "WARNING";
  if (up === "INFO" || up === "NOTICE" || up === "DEBUG") return "INFO";
  return "ERROR";
}

function toIso(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (val instanceof Date) return val.toISOString();
  const d = new Date(String(val));
  return Number.isNaN(d.getTime()) ? String(val) : d.toISOString();
}

function mapDbRow(r: Record<string, unknown>): DevErrorRecord {
  const source: DevErrorSource = String(r.source || "BACKEND").toUpperCase() === "FRONTEND"
    ? "FRONTEND"
    : "BACKEND";
  return {
    id: String(r.id ?? r.event_uid),
    eventUid: String(r.event_uid ?? r.id),
    source,
    serviceId: String(r.service_id || (source === "FRONTEND" ? "frontend" : "backend")),
    serviceName: String(r.service_name || (source === "FRONTEND" ? "Frontend" : "Backend")),
    level: normalizeLevel(r.level),
    kind: String(r.kind || (source === "FRONTEND" ? "API_ERROR" : "EXCEPTION")),
    httpStatus: r.http_status !== null && r.http_status !== undefined ? Number(r.http_status) : null,
    errorCode: r.error_code ? String(r.error_code) : null,
    requestId: r.request_id ? String(r.request_id) : null,
    correlationId: r.correlation_id ? String(r.correlation_id) : null,
    method: r.method ? String(r.method) : null,
    endpoint: r.endpoint ? String(r.endpoint) : null,
    pageRoute: r.page_route ? String(r.page_route) : null,
    actorId: r.actor_id ? String(r.actor_id) : null,
    actorRole: r.actor_role ? String(r.actor_role) : null,
    fileLocation: r.file_location ? String(r.file_location) : null,
    message: String(r.message || ""),
    stackTrace: r.stack_trace ? String(r.stack_trace) : null,
    context: safeParseContext(r.context_json),
    durationMs: r.duration_ms !== null && r.duration_ms !== undefined ? Number(r.duration_ms) : null,
    resolved: Number(r.resolved || 0) === 1,
    resolvedAt: r.resolved_at ? toIso(r.resolved_at) : null,
    environment: String(r.environment || "production"),
    createdAt: toIso(r.created_at),
  };
}

export async function recordDevError(input: {
  source: DevErrorSource;
  serviceId?: string;
  serviceName?: string;
  level?: DevErrorLevel;
  kind?: string;
  httpStatus?: number | null;
  errorCode?: string | null;
  requestId?: string | null;
  correlationId?: string | null;
  method?: string | null;
  endpoint?: string | null;
  pageRoute?: string | null;
  actorId?: string | null;
  actorRole?: string | null;
  fileLocation?: string | null;
  message: string;
  stackTrace?: string | null;
  context?: Record<string, unknown> | null;
  durationMs?: number | null;
}): Promise<{ id: string; storedInDb: boolean }> {
  const eventUid = `${input.source === "FRONTEND" ? "fe" : "be"}-${crypto.randomUUID()}`;
  const cleanMsg = redactSensitiveText(input.message || "Error tidak diketahui").slice(0, 1000);
  const cleanStack = input.stackTrace ? redactSensitiveText(input.stackTrace).slice(0, 5000) : null;
  const level: DevErrorLevel = input.level
    ? input.level
    : input.httpStatus && input.httpStatus >= 500
      ? "ERROR"
      : input.kind === "REACT_RUNTIME" || input.kind === "UNHANDLED_REJECTION"
        ? "ERROR"
        : input.httpStatus && input.httpStatus >= 400
          ? "WARNING"
          : "ERROR";

  const envName = process.env.VERCEL_ENV || process.env.NODE_ENV || "production";

  const ready = await ensureDevErrorLogsTable();
  if (ready) {
    const dbName = getDbName();
    const res = await queryDb(
      dbName,
      `INSERT INTO dev_error_logs
       (event_uid, source, service_id, service_name, level, kind, http_status, error_code, request_id, correlation_id, method, endpoint, page_route, actor_id, actor_role, file_location, message, stack_trace, context_json, duration_ms, environment)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        eventUid,
        input.source,
        (input.serviceId || (input.source === "FRONTEND" ? "frontend" : "backend")).slice(0, 48),
        (input.serviceName || (input.source === "FRONTEND" ? "Frontend" : "Backend")).slice(0, 64),
        level,
        (input.kind || (input.source === "FRONTEND" ? "API_ERROR" : "EXCEPTION")).slice(0, 32),
        typeof input.httpStatus === "number" ? input.httpStatus : null,
        input.errorCode ? input.errorCode.slice(0, 100) : null,
        input.requestId ? input.requestId.slice(0, 100) : null,
        input.correlationId ? input.correlationId.slice(0, 100) : null,
        input.method ? input.method.toUpperCase().slice(0, 16) : null,
        input.endpoint ? input.endpoint.slice(0, 500) : null,
        input.pageRoute ? input.pageRoute.slice(0, 255) : null,
        input.actorId ? input.actorId.slice(0, 64) : null,
        input.actorRole ? input.actorRole.slice(0, 64) : null,
        input.fileLocation ? input.fileLocation.slice(0, 500) : null,
        cleanMsg,
        cleanStack,
        input.context ? JSON.stringify(input.context) : null,
        typeof input.durationMs === "number" ? Math.round(input.durationMs) : null,
        envName.slice(0, 32),
      ]
    );
    if (res.ok) {
      return { id: eventUid, storedInDb: true };
    }
  }

  // Fallback archive when database is unreachable (keeps app non-blocking)
  if (input.source === "FRONTEND") {
    const saved = appendClientError({
      kind:
        input.kind === "NETWORK_ERROR" ||
        input.kind === "REACT_RUNTIME" ||
        input.kind === "UNHANDLED_REJECTION"
          ? input.kind
          : "API_ERROR",
      requestId: input.requestId || null,
      pageRoute: input.pageRoute || "/",
      userRole: input.actorRole || "GUEST",
      userId: input.actorId || null,
      method: input.method || null,
      endpoint: input.endpoint || null,
      httpStatus: input.httpStatus ?? null,
      errorCode: input.errorCode || null,
      message: cleanMsg,
      stack: cleanStack,
      durationMs: input.durationMs ?? null,
    });
    return { id: saved.id, storedInDb: false };
  }

  return { id: eventUid, storedInDb: false };
}

function normalizeRoleBucket(rawRole?: string | null, routeHint?: string | null): string {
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

function cleanFileLocation(raw?: string | null): string | null {
  if (!raw) return null;
  const normalized = raw.replace(/\\/g, "/").trim();
  const relMatch = normalized.match(/(?:^|\/)((?:app|routes|src|config|database|bootstrap)\/.+)$/);
  return relMatch ? relMatch[1] : normalized.split("/").slice(-2).join("/");
}

export async function queryUnifiedDevErrors(options?: {
  source?: string | null;
  serviceId?: string | null;
  level?: string | null;
  role?: string | null;
  resolved?: string | null;
  q?: string | null;
  requestId?: string | null;
  limit?: number;
}): Promise<{
  items: DevErrorRecord[];
  stats: DevErrorStats;
}> {
  const limit = Math.min(Math.max(options?.limit || 150, 1), 300);
  const ready = await ensureDevErrorLogsTable();

  let allItems: DevErrorRecord[] = [];
  let storageMode: "DATABASE" | "ARCHIVE" = "ARCHIVE";

  if (ready) {
    const dbName = getDbName();
    const res = await queryDb<Record<string, unknown>>(
      dbName,
      `SELECT * FROM dev_error_logs ORDER BY created_at DESC LIMIT 400`
    );
    if (res.ok) {
      allItems = res.rows.map(mapDbRow);
      storageMode = "DATABASE";
    }
  }

  // Fallback to archive logs only if database is unavailable
  if (storageMode === "ARCHIVE") {
    const be = queryAllServiceLogs({ limit: 120 });
    const fe = queryClientErrors({ limit: 120 });

    const beRecords: DevErrorRecord[] = be.entries.map((entry) => ({
      id: `be-${entry.id}`,
      eventUid: `be-${entry.id}`,
      source: "BACKEND",
      serviceId: entry.serviceId,
      serviceName: entry.serviceName,
      level: normalizeLevel(entry.level),
      kind: "EXCEPTION",
      httpStatus: 500,
      errorCode: null,
      requestId: entry.requestId,
      correlationId: entry.correlationId,
      method: null,
      endpoint: entry.route,
      pageRoute: null,
      actorId: entry.actorId,
      actorRole: entry.actorRole,
      fileLocation: cleanFileLocation(entry.fileLine),
      message: entry.message,
      stackTrace: entry.stackTrace,
      context: entry.context,
      durationMs: null,
      resolved: false,
      resolvedAt: null,
      environment: entry.env || "production",
      createdAt: entry.timestamp,
    }));

    const feRecords: DevErrorRecord[] = fe.events.map((ev) => ({
      id: `fe-${ev.id}`,
      eventUid: `fe-${ev.id}`,
      source: "FRONTEND",
      serviceId: "frontend",
      serviceName: "Frontend",
      level: ev.httpStatus && ev.httpStatus < 500 ? "WARNING" : "ERROR",
      kind: ev.kind,
      httpStatus: ev.httpStatus ?? null,
      errorCode: ev.errorCode ?? null,
      requestId: ev.requestId ?? null,
      correlationId: null,
      method: ev.method ?? null,
      endpoint: ev.endpoint ?? null,
      pageRoute: ev.pageRoute ?? "/",
      actorId: ev.userId ?? null,
      actorRole: ev.userRole ?? "GUEST",
      fileLocation: ev.endpoint || ev.pageRoute || null,
      message: ev.message,
      stackTrace: ev.stack ?? null,
      context: null,
      durationMs: ev.durationMs ?? null,
      resolved: false,
      resolvedAt: null,
      environment: "production",
      createdAt: ev.timestamp,
    }));

    allItems = [...beRecords, ...feRecords].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  // Stats across fetched dataset
  const byRole: Record<string, number> = {
    Customer: 0,
    Provider: 0,
    Teknisi: 0,
    Merchant: 0,
    Internal: 0,
  };
  const byService: Record<string, number> = {};
  let backendCount = 0;
  let frontendCount = 0;
  let unresolvedCount = 0;

  for (const item of allItems) {
    if (item.source === "BACKEND") backendCount += 1;
    else frontendCount += 1;
    if (!item.resolved) unresolvedCount += 1;

    const bucket = normalizeRoleBucket(item.actorRole, item.pageRoute || item.endpoint);
    byRole[bucket] = (byRole[bucket] || 0) + 1;
    byService[item.serviceId] = (byService[item.serviceId] || 0) + 1;
  }

  let filtered = allItems;

  const sourceFilter = options?.source ? options.source.toUpperCase() : "";
  if (sourceFilter && sourceFilter !== "ALL") {
    filtered = filtered.filter((i) => i.source === sourceFilter);
  }
  if (options?.serviceId && options.serviceId !== "ALL") {
    filtered = filtered.filter((i) => i.serviceId === options.serviceId);
  }
  const levelFilter = options?.level ? options.level.toUpperCase() : "";
  if (levelFilter && levelFilter !== "ALL") {
    if (levelFilter === "ERRORS_ONLY") {
      filtered = filtered.filter((i) => i.level === "CRITICAL" || i.level === "ERROR");
    } else {
      filtered = filtered.filter((i) => i.level === levelFilter);
    }
  }
  if (options?.role && options.role !== "ALL" && options.role !== "Semua") {
    filtered = filtered.filter(
      (i) => normalizeRoleBucket(i.actorRole, i.pageRoute || i.endpoint) === options.role
    );
  }
  if (options?.resolved === "OPEN") {
    filtered = filtered.filter((i) => !i.resolved);
  } else if (options?.resolved === "RESOLVED") {
    filtered = filtered.filter((i) => i.resolved);
  }
  if (options?.requestId && options.requestId.trim()) {
    const rid = options.requestId.trim().toLowerCase();
    filtered = filtered.filter(
      (i) =>
        (i.requestId && i.requestId.toLowerCase().includes(rid)) ||
        (i.correlationId && i.correlationId.toLowerCase().includes(rid))
    );
  }
  if (options?.q && options.q.trim()) {
    const q = options.q.trim().toLowerCase();
    filtered = filtered.filter(
      (i) =>
        i.message.toLowerCase().includes(q) ||
        i.serviceName.toLowerCase().includes(q) ||
        (i.endpoint && i.endpoint.toLowerCase().includes(q)) ||
        (i.fileLocation && i.fileLocation.toLowerCase().includes(q)) ||
        (i.requestId && i.requestId.toLowerCase().includes(q)) ||
        (i.errorCode && i.errorCode.toLowerCase().includes(q))
    );
  }

  return {
    items: filtered.slice(0, limit),
    stats: {
      total: allItems.length,
      unresolvedCount,
      backendCount,
      frontendCount,
      byRole,
      byService,
      storageMode,
    },
  };
}

export async function setDevErrorResolved(eventUid: string, resolved: boolean): Promise<boolean> {
  const ready = await ensureDevErrorLogsTable();
  if (!ready) return false;
  const dbName = getDbName();
  const res = await queryDb(
    dbName,
    `UPDATE dev_error_logs SET resolved = ?, resolved_at = ${resolved ? "NOW()" : "NULL"} WHERE event_uid = ?`,
    [resolved ? 1 : 0, eventUid]
  );
  return res.ok;
}
