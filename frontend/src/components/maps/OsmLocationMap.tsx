"use client";

import React, { useState, useRef, useMemo, useCallback, useEffect } from "react";
import { Plus, Minus, Crosshair, WarningCircle } from "@phosphor-icons/react";

export interface OsmMapRoutePoint {
  lat: number;
  lng: number;
}

export interface OsmMapMarker {
  id: string;
  lat: number;
  lng: number;
  label?: string;
  subtitle?: string;
  tone?: "primary" | "success" | "warning" | "danger";
  variant?: "default" | "origin" | "destination";
  pulse?: boolean;
  alwaysShowLabel?: boolean;
}

interface OsmLocationMapProps {
  /** Single pin latitude (used when `markers` is omitted) */
  lat?: number;
  /** Single pin longitude (used when `markers` is omitted) */
  lng?: number;
  /** Label displayed near single pin */
  markerLabel?: string;
  /** Pulse ring for live GPS active single pin */
  pulse?: boolean;
  /** Optional list of markers (overrides single lat/lng when provided) */
  markers?: OsmMapMarker[];
  /** Initial zoom level (3-18) */
  initialZoom?: number;
  /** Additional CSS class on container (control height here, e.g. `h-56`) */
  className?: string;
  /** Accessible title */
  title?: string;
  /** Allow clicking on the map or dragging the pin to pick exact coordinates */
  interactivePin?: boolean;
  /** Called when user picks/drags a new coordinate (requires `interactivePin`) */
  onLocationChange?: (coords: { lat: number; lng: number }) => void;
  /** Optional circular radius overlay in km drawn around single lat/lng */
  radiusKm?: number;
  /** Draw connecting route between first two markers (uses OSRM driving route + Haversine fallback) */
  showRoute?: boolean;
  /** Optional precomputed route polyline coordinates */
  routePoints?: OsmMapRoutePoint[];
  /** Optional explicit distance override (km) */
  distanceKmOverride?: number | null;
  /** Optional explicit ETA override (minutes) */
  etaMinutesOverride?: number | null;
  /** Show top-left route distance / ETA pill when route active */
  showRouteStatsBadge?: boolean;
  /** Callback when OSRM/Haversine distance and duration are resolved */
  onRouteResolved?: (stats: { distanceKm: number; durationMinutes: number; isFallback: boolean }) => void;
}

const TILE_SIZE = 256;
const MIN_ZOOM = 4;
const MAX_ZOOM = 18;

const OSM_FR_SUBDOMAINS = ["a", "b", "c"] as const;

function buildPrimaryTileUrl(z: number, x: number, y: number): string {
  const sub = OSM_FR_SUBDOMAINS[Math.abs(x + y) % OSM_FR_SUBDOMAINS.length];
  return `https://${sub}.tile.openstreetmap.fr/osmfr/${z}/${x}/${y}.png`;
}

function buildFallbackTileUrl(z: number, x: number, y: number): string {
  return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/${z}/${y}/${x}`;
}

function latLngToWorldPx(lat: number, lng: number, zoom: number): { x: number; y: number } {
  const clampedLat = Math.max(-85.05112878, Math.min(85.05112878, lat));
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const x = ((lng + 180) / 360) * scale;
  const sinLat = Math.sin((clampedLat * Math.PI) / 180);
  const y = (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale;
  return { x, y };
}

function worldPxToLatLng(px: number, py: number, zoom: number): { lat: number; lng: number } {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const lng = (px / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * py) / scale;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return { lat, lng };
}

function isValidCoord(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function haversineKm(a: OsmMapRoutePoint, b: OsmMapRoutePoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 6371 * (2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)));
}

function computeInitialView(
  pins: OsmMapMarker[],
  fallbackZoom: number,
  viewport?: { width: number; height: number }
): { lat: number; lng: number; zoom: number } {
  if (pins.length === 0) {
    return { lat: -6.2088, lng: 106.8456, zoom: 12 };
  }
  if (pins.length === 1) {
    return { lat: pins[0].lat, lng: pins[0].lng, zoom: fallbackZoom };
  }

  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;
  for (const p of pins) {
    if (p.lat < minLat) minLat = p.lat;
    if (p.lat > maxLat) maxLat = p.lat;
    if (p.lng < minLng) minLng = p.lng;
    if (p.lng > maxLng) maxLng = p.lng;
  }

  const centerLat = (minLat + maxLat) / 2;
  const centerLng = (minLng + maxLng) / 2;

  const vw = Math.max(160, (viewport?.width ?? 480) - 96);
  const vh = Math.max(110, (viewport?.height ?? 220) - 88);
  const maxAllowedZoom = Math.min(15, fallbackZoom);

  let bestZoom = MIN_ZOOM;
  for (let z = maxAllowedZoom; z >= MIN_ZOOM; z--) {
    const sw = latLngToWorldPx(minLat, minLng, z);
    const ne = latLngToWorldPx(maxLat, maxLng, z);
    const spanX = Math.abs(ne.x - sw.x);
    const spanY = Math.abs(sw.y - ne.y);
    if (spanX <= vw && spanY <= vh) {
      bestZoom = z;
      break;
    }
  }

  return { lat: centerLat, lng: centerLng, zoom: bestZoom };
}

const TONE_CLASSES: Record<
  NonNullable<OsmMapMarker["tone"]>,
  { pin: string; badge: string; ring: string }
> = {
  primary: {
    pin: "bg-[#0F4C81] border-white text-white",
    badge: "bg-[#0F4C81] text-white",
    ring: "bg-[#0F4C81]/30",
  },
  success: {
    pin: "bg-emerald-600 border-white text-white",
    badge: "bg-emerald-700 text-white",
    ring: "bg-emerald-500/35",
  },
  warning: {
    pin: "bg-amber-500 border-white text-white",
    badge: "bg-amber-700 text-white",
    ring: "bg-amber-500/35",
  },
  danger: {
    pin: "bg-rose-600 border-white text-white",
    badge: "bg-rose-700 text-white",
    ring: "bg-rose-500/35",
  },
};

export function OsmLocationMap({
  lat,
  lng,
  markerLabel,
  pulse = false,
  markers,
  initialZoom = 16,
  className = "h-56",
  title = "Peta Lokasi OpenStreetMap",
  interactivePin = false,
  onLocationChange,
  radiusKm,
  showRoute = false,
  routePoints,
  distanceKmOverride,
  etaMinutesOverride,
  showRouteStatsBadge = false,
  onRouteResolved,
}: OsmLocationMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 480, height: 240 });

  const resolvedMarkers = useMemo<OsmMapMarker[]>(() => {
    if (markers && markers.length > 0) {
      return markers.filter((m) => isValidCoord(m.lat, m.lng));
    }
    if (typeof lat === "number" && typeof lng === "number" && isValidCoord(lat, lng)) {
      return [
        {
          id: "single",
          lat,
          lng,
          label: markerLabel,
          tone: pulse ? "success" : "primary",
          pulse,
        },
      ];
    }
    return [];
  }, [markers, lat, lng, markerLabel, pulse]);

  const initialView = useMemo(
    () => computeInitialView(resolvedMarkers, initialZoom, size),
    [resolvedMarkers, initialZoom, size]
  );

  const [center, setCenter] = useState({ lat: initialView.lat, lng: initialView.lng });
  const [zoom, setZoom] = useState(initialView.zoom);
  const [failedPrimary, setFailedPrimary] = useState<Set<string>>(() => new Set());
  const [failedAll, setFailedAll] = useState<Set<string>>(() => new Set());
  const [activeMarkerId, setActiveMarkerId] = useState<string | null>(null);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    startWorldX: number;
    startWorldY: number;
    moved: boolean;
  } | null>(null);
  const pinDragRef = useRef<boolean>(false);

  useEffect(() => {
    if (pinDragRef.current) return;
    setCenter({ lat: initialView.lat, lng: initialView.lng });
    setZoom(initialView.zoom);
  }, [initialView.lat, initialView.lng, initialView.zoom]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSize({ width: rect.width, height: rect.height });
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const centerWorld = useMemo(
    () => latLngToWorldPx(center.lat, center.lng, zoom),
    [center.lat, center.lng, zoom]
  );

  const tiles = useMemo(() => {
    const halfW = size.width / 2;
    const halfH = size.height / 2;
    const minX = Math.floor((centerWorld.x - halfW) / TILE_SIZE);
    const maxX = Math.floor((centerWorld.x + halfW) / TILE_SIZE);
    const minY = Math.floor((centerWorld.y - halfH) / TILE_SIZE);
    const maxY = Math.floor((centerWorld.y + halfH) / TILE_SIZE);
    const maxIndex = Math.pow(2, zoom);

    const list: Array<{
      key: string;
      z: number;
      x: number;
      y: number;
      left: number;
      top: number;
    }> = [];

    for (let tx = minX; tx <= maxX; tx++) {
      for (let ty = minY; ty <= maxY; ty++) {
        if (ty < 0 || ty >= maxIndex) continue;
        const wrappedX = ((tx % maxIndex) + maxIndex) % maxIndex;
        list.push({
          key: `${zoom}-${wrappedX}-${ty}-${tx}`,
          z: zoom,
          x: wrappedX,
          y: ty,
          left: tx * TILE_SIZE - (centerWorld.x - halfW),
          top: ty * TILE_SIZE - (centerWorld.y - halfH),
        });
      }
    }
    return list;
  }, [centerWorld.x, centerWorld.y, size.width, size.height, zoom]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if ((e.target as HTMLElement).closest("button, a")) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      dragRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        startWorldX: centerWorld.x,
        startWorldY: centerWorld.y,
        moved: false,
      };
    },
    [centerWorld.x, centerWorld.y]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (pinDragRef.current && interactivePin && onLocationChange && containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const worldX = centerWorld.x - size.width / 2 + (e.clientX - rect.left);
        const worldY = centerWorld.y - size.height / 2 + (e.clientY - rect.top);
        const next = worldPxToLatLng(worldX, worldY, zoom);
        onLocationChange({
          lat: Number(next.lat.toFixed(6)),
          lng: Number(next.lng.toFixed(6)),
        });
        return;
      }
      if (!dragRef.current) return;
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
        dragRef.current.moved = true;
      }
      const next = worldPxToLatLng(
        dragRef.current.startWorldX - dx,
        dragRef.current.startWorldY - dy,
        zoom
      );
      setCenter(next);
    },
    [zoom, interactivePin, onLocationChange, centerWorld.x, centerWorld.y, size.width, size.height]
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (pinDragRef.current) {
        pinDragRef.current = false;
        return;
      }
      const drag = dragRef.current;
      dragRef.current = null;
      if (drag && !drag.moved && interactivePin && onLocationChange && containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const worldX = centerWorld.x - size.width / 2 + (e.clientX - rect.left);
        const worldY = centerWorld.y - size.height / 2 + (e.clientY - rect.top);
        const next = worldPxToLatLng(worldX, worldY, zoom);
        onLocationChange({
          lat: Number(next.lat.toFixed(6)),
          lng: Number(next.lng.toFixed(6)),
        });
      }
    },
    [interactivePin, onLocationChange, centerWorld.x, centerWorld.y, size.width, size.height, zoom]
  );

  // Route resolution between first two markers when `showRoute` is active
  const [resolvedRoute, setResolvedRoute] = useState<{
    points: OsmMapRoutePoint[];
    distanceKm: number;
    durationMinutes: number;
    isFallback: boolean;
  } | null>(null);

  const originMarker = resolvedMarkers.length >= 2 ? resolvedMarkers[0] : null;
  const destMarker = resolvedMarkers.length >= 2 ? resolvedMarkers[1] : null;
  const originLat = originMarker?.lat;
  const originLng = originMarker?.lng;
  const destLat = destMarker?.lat;
  const destLng = destMarker?.lng;

  useEffect(() => {
    if (!showRoute || originLat === undefined || originLng === undefined || destLat === undefined || destLng === undefined) {
      setResolvedRoute(null);
      return;
    }

    const originPt = { lat: originLat, lng: originLng };
    const destPt = { lat: destLat, lng: destLng };
    const straightKm = haversineKm(originPt, destPt);
    const estMinutes = Math.max(1, Math.round((straightKm / 28) * 60));

    if (routePoints && routePoints.length >= 2) {
      const explicitStats = {
        points: routePoints,
        distanceKm: distanceKmOverride ?? straightKm,
        durationMinutes: etaMinutesOverride ?? estMinutes,
        isFallback: false,
      };
      setResolvedRoute(explicitStats);
      onRouteResolved?.({
        distanceKm: explicitStats.distanceKm,
        durationMinutes: explicitStats.durationMinutes,
        isFallback: false,
      });
      return;
    }

    // Seed immediately with straight line, then upgrade with OSRM road route
    setResolvedRoute({
      points: [originPt, destPt],
      distanceKm: straightKm,
      durationMinutes: estMinutes,
      isFallback: true,
    });
    onRouteResolved?.({
      distanceKm: straightKm,
      durationMinutes: estMinutes,
      isFallback: true,
    });

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const url = `https://router.project-osrm.org/route/v1/driving/${originLng},${originLat};${destLng},${destLat}?overview=full&geometries=geojson`;

    fetch(url, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        const route = json?.routes?.[0];
        const coords: unknown = route?.geometry?.coordinates;
        if (!Array.isArray(coords) || coords.length < 2) return;
        const pts: OsmMapRoutePoint[] = [];
        for (const item of coords) {
          if (Array.isArray(item) && item.length >= 2) {
            const pLng = Number(item[0]);
            const pLat = Number(item[1]);
            if (isValidCoord(pLat, pLng)) {
              pts.push({ lat: pLat, lng: pLng });
            }
          }
        }
        if (pts.length < 2) return;
        const km = typeof route.distance === "number" ? route.distance / 1000 : straightKm;
        const mins = typeof route.duration === "number" ? Math.max(1, Math.round(route.duration / 60)) : estMinutes;
        setResolvedRoute({
          points: pts,
          distanceKm: km,
          durationMinutes: mins,
          isFallback: false,
        });
        onRouteResolved?.({
          distanceKm: km,
          durationMinutes: mins,
          isFallback: false,
        });
      })
      .catch(() => {
        // Keep straight-line Haversine fallback cleanly
      })
      .finally(() => {
        clearTimeout(timer);
      });

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [showRoute, originLat, originLng, destLat, destLng, routePoints, distanceKmOverride, etaMinutesOverride]);

  const svgPolylinePoints = useMemo(() => {
    const pts = routePoints && routePoints.length >= 2 ? routePoints : resolvedRoute?.points;
    if (!showRoute || !pts || pts.length < 2) return "";
    return pts
      .map((p) => {
        const worldPt = latLngToWorldPx(p.lat, p.lng, zoom);
        const x = worldPt.x - (centerWorld.x - size.width / 2);
        const y = worldPt.y - (centerWorld.y - size.height / 2);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
  }, [showRoute, routePoints, resolvedRoute, zoom, centerWorld.x, centerWorld.y, size.width, size.height]);

  const displayDistanceKm =
    typeof distanceKmOverride === "number" && distanceKmOverride > 0
      ? distanceKmOverride
      : resolvedRoute?.distanceKm ?? null;
  const displayEtaMinutes =
    typeof etaMinutesOverride === "number" && etaMinutesOverride > 0
      ? etaMinutesOverride
      : resolvedRoute?.durationMinutes ?? null;

  // Compute radius circle pixel diameter for single-point coverage preview
  const radiusCircle = useMemo(() => {
    if (!radiusKm || radiusKm <= 0 || resolvedMarkers.length !== 1) return null;
    const anchor = resolvedMarkers[0];
    const metersPerPixel =
      (156543.03392 * Math.cos((anchor.lat * Math.PI) / 180)) / Math.pow(2, zoom);
    if (!Number.isFinite(metersPerPixel) || metersPerPixel <= 0) return null;
    const pxRadius = (radiusKm * 1000) / metersPerPixel;
    const pt = latLngToWorldPx(anchor.lat, anchor.lng, zoom);
    return {
      left: pt.x - (centerWorld.x - size.width / 2),
      top: pt.y - (centerWorld.y - size.height / 2),
      radius: Math.max(8, pxRadius),
    };
  }, [radiusKm, resolvedMarkers, zoom, centerWorld.x, centerWorld.y, size.width, size.height]);

  const handleTileError = useCallback((tileId: string, usedFallback: boolean) => {
    if (!usedFallback) {
      setFailedPrimary((prev) => {
        if (prev.has(tileId)) return prev;
        const next = new Set(prev);
        next.add(tileId);
        return next;
      });
    } else {
      setFailedAll((prev) => {
        if (prev.has(tileId)) return prev;
        const next = new Set(prev);
        next.add(tileId);
        return next;
      });
    }
  }, []);

  if (resolvedMarkers.length === 0) {
    return (
      <div
        className={`w-full bg-slate-100 flex flex-col items-center justify-center gap-1.5 text-slate-500 text-xs ${className}`}
        role="img"
        aria-label={title}
      >
        <WarningCircle size={20} className="text-slate-400" />
        <span>Koordinat lokasi belum tersedia.</span>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label={title}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={`relative w-full overflow-hidden select-none bg-[#e8ecf0] cursor-grab active:cursor-grabbing touch-none ${className}`}
    >
      {/* Map Tiles */}
      <div className="absolute inset-0 pointer-events-none">
        {tiles.map((t) => {
          const tileId = `${t.z}/${t.x}/${t.y}`;
          if (failedAll.has(tileId)) {
            return (
              <div
                key={t.key}
                style={{
                  position: "absolute",
                  left: Math.round(t.left),
                  top: Math.round(t.top),
                  width: TILE_SIZE,
                  height: TILE_SIZE,
                }}
                className="bg-slate-100 border border-slate-200/60"
              />
            );
          }
          const useFallback = failedPrimary.has(tileId);
          const src = useFallback
            ? buildFallbackTileUrl(t.z, t.x, t.y)
            : buildPrimaryTileUrl(t.z, t.x, t.y);
          return (
            <img
              key={`${t.key}-${useFallback ? "fb" : "osm"}`}
              src={src}
              alt=""
              width={TILE_SIZE}
              height={TILE_SIZE}
              draggable={false}
              onError={() => handleTileError(tileId, useFallback)}
              style={{
                position: "absolute",
                left: Math.round(t.left),
                top: Math.round(t.top),
                width: TILE_SIZE,
                height: TILE_SIZE,
                maxWidth: "none",
              }}
            />
          );
        })}
      </div>

      {/* Optional Radius Circle Overlay */}
      {radiusCircle && (
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            left: Math.round(radiusCircle.left - radiusCircle.radius),
            top: Math.round(radiusCircle.top - radiusCircle.radius),
            width: Math.round(radiusCircle.radius * 2),
            height: Math.round(radiusCircle.radius * 2),
          }}
          className="pointer-events-none rounded-full border-2 border-[#0F4C81] bg-[#0F4C81]/15 z-[5]"
        />
      )}

      {/* Route Polyline SVG Overlay */}
      {svgPolylinePoints && (
        <svg
          aria-hidden="true"
          width={size.width}
          height={size.height}
          className="absolute inset-0 pointer-events-none z-[6]"
        >
          <polyline
            points={svgPolylinePoints}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth={6}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeOpacity={0.88}
          />
          <polyline
            points={svgPolylinePoints}
            fill="none"
            stroke="#1E293B"
            strokeWidth={3.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}

      {/* Optional Route Stats Badge */}
      {showRouteStatsBadge && showRoute && displayDistanceKm !== null && (
        <div className="absolute top-2.5 left-2.5 z-20 px-2.5 py-1 rounded-full bg-white/95 border border-slate-200 shadow-xs flex items-center gap-1.5 text-[11px] font-bold text-slate-800 pointer-events-none">
          <span className="w-2 h-2 rounded-full bg-orange-500" />
          <span>{displayDistanceKm.toFixed(1)} km</span>
          {displayEtaMinutes !== null && (
            <span className="text-slate-500 font-semibold">· ±{displayEtaMinutes} mnt</span>
          )}
        </div>
      )}

      {/* Markers */}
      {resolvedMarkers.map((m) => {
        const pt = latLngToWorldPx(m.lat, m.lng, zoom);
        const left = pt.x - (centerWorld.x - size.width / 2);
        const top = pt.y - (centerWorld.y - size.height / 2);
        const tone = TONE_CLASSES[m.tone || "primary"];
        const markerVariant = m.variant || "default";
        const showLabel =
          Boolean(m.label) &&
          (m.alwaysShowLabel ||
            markerVariant === "origin" ||
            markerVariant === "destination" ||
            resolvedMarkers.length === 1 ||
            activeMarkerId === m.id);

        return (
          <div
            key={m.id}
            style={{
              position: "absolute",
              left: Math.round(left),
              top: Math.round(top),
              transform:
                markerVariant === "default" ? "translate(-50%, -100%)" : "translate(-50%, -50%)",
            }}
            className="z-10 flex flex-col items-center pointer-events-auto"
          >
            {showLabel && (
              <div
                className={`mb-1 px-2 py-0.5 rounded-md shadow-sm text-[10px] font-bold whitespace-nowrap max-w-[180px] truncate ${
                  markerVariant === "origin"
                    ? "bg-slate-900 text-white"
                    : markerVariant === "destination"
                    ? "bg-orange-600 text-white"
                    : tone.badge
                }`}
              >
                {m.label}
              </div>
            )}
            <button
              type="button"
              aria-label={m.label || `Pin lokasi ${m.lat.toFixed(4)}, ${m.lng.toFixed(4)}`}
              onPointerDown={(e) => {
                if (interactivePin && resolvedMarkers.length === 1) {
                  e.stopPropagation();
                  pinDragRef.current = true;
                  containerRef.current?.setPointerCapture(e.pointerId);
                }
              }}
              onClick={() =>
                setActiveMarkerId((prev) => (prev === m.id ? null : m.id))
              }
              className={`relative flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F4C81] rounded-full ${
                interactivePin ? "cursor-move" : "cursor-pointer"
              }`}
            >
              {m.pulse && (
                <span
                  className={`absolute w-9 h-9 rounded-full animate-ping ${
                    markerVariant === "origin"
                      ? "bg-slate-900/25"
                      : markerVariant === "destination"
                      ? "bg-orange-500/35"
                      : tone.ring
                  }`}
                />
              )}
              {markerVariant === "origin" ? (
                <span className="relative w-7 h-7 rounded-full bg-slate-900 border-2 border-white shadow-md flex items-center justify-center text-white">
                  <svg
                    viewBox="0 0 24 24"
                    className="w-3.5 h-3.5"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d="M12 2L4.5 20.29l.71.71L12 18l6.79 3 .71-.71z" />
                  </svg>
                </span>
              ) : markerVariant === "destination" ? (
                <span className="relative w-6 h-6 rounded-full bg-orange-500 border-2 border-white ring-4 ring-orange-500/30 shadow-md flex items-center justify-center">
                  <span className="w-2 h-2 rounded-full bg-white" />
                </span>
              ) : (
                <span
                  className={`relative w-6 h-6 rounded-full border-2 shadow-md flex items-center justify-center ${tone.pin}`}
                >
                  <span className="w-2 h-2 rounded-full bg-white" />
                </span>
              )}
            </button>
          </div>
        );
      })}

      {/* Zoom & Recenter Controls */}
      <div className="absolute top-2.5 right-2.5 z-20 flex flex-col gap-1">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(MAX_ZOOM, z + 1))}
          disabled={zoom >= MAX_ZOOM}
          title="Perbesar peta"
          aria-label="Perbesar peta"
          className="w-7 h-7 rounded-lg bg-white/95 hover:bg-white border border-slate-200 shadow-xs flex items-center justify-center text-slate-700 disabled:opacity-40 cursor-pointer"
        >
          <Plus size={14} weight="bold" />
        </button>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(MIN_ZOOM, z - 1))}
          disabled={zoom <= MIN_ZOOM}
          title="Perkecil peta"
          aria-label="Perkecil peta"
          className="w-7 h-7 rounded-lg bg-white/95 hover:bg-white border border-slate-200 shadow-xs flex items-center justify-center text-slate-700 disabled:opacity-40 cursor-pointer"
        >
          <Minus size={14} weight="bold" />
        </button>
        <button
          type="button"
          onClick={() => {
            setCenter({ lat: initialView.lat, lng: initialView.lng });
            setZoom(initialView.zoom);
          }}
          title="Pusatkan ulang ke lokasi"
          aria-label="Pusatkan ulang ke lokasi"
          className="w-7 h-7 rounded-lg bg-white/95 hover:bg-white border border-slate-200 shadow-xs flex items-center justify-center text-[#0F4C81] cursor-pointer"
        >
          <Crosshair size={14} weight="bold" />
        </button>
      </div>

      {/* Interactive Hint */}
      {interactivePin && (
        <div className="absolute top-2.5 left-2.5 z-20 px-2.5 py-1 rounded-lg bg-white/95 border border-slate-200 shadow-xs text-[10px] font-semibold text-slate-700 pointer-events-none">
          Klik peta atau geser pin untuk mengunci titik
        </div>
      )}

      {/* OSM Attribution */}
      <div className="absolute bottom-1.5 left-1.5 z-20 px-1.5 py-0.5 rounded bg-white/85 text-[10px] text-slate-600 pointer-events-auto">
        &copy;{" "}
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noopener noreferrer"
          className="underline hover:text-slate-900"
        >
          OpenStreetMap
        </a>{" "}
        contributors
      </div>
    </div>
  );
}
