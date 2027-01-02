"use client";

import React, { useState, useRef, useMemo, useCallback, useEffect } from "react";
import { Plus, Minus, Crosshair, WarningCircle } from "@phosphor-icons/react";

export interface OsmMapMarker {
  id: string;
  lat: number;
  lng: number;
  label?: string;
  subtitle?: string;
  tone?: "primary" | "success" | "warning" | "danger";
  pulse?: boolean;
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

function computeInitialView(
  pins: OsmMapMarker[],
  fallbackZoom: number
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
  const span = Math.max(maxLat - minLat, maxLng - minLng);

  let zoom = fallbackZoom;
  if (span > 2) zoom = 7;
  else if (span > 0.8) zoom = 9;
  else if (span > 0.3) zoom = 11;
  else if (span > 0.1) zoom = 12;
  else if (span > 0.04) zoom = 13;
  else if (span > 0.015) zoom = 14;
  else zoom = Math.min(15, fallbackZoom);

  return { lat: centerLat, lng: centerLng, zoom };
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
    () => computeInitialView(resolvedMarkers, initialZoom),
    [resolvedMarkers, initialZoom]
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

      {/* Markers */}
      {resolvedMarkers.map((m) => {
        const pt = latLngToWorldPx(m.lat, m.lng, zoom);
        const left = pt.x - (centerWorld.x - size.width / 2);
        const top = pt.y - (centerWorld.y - size.height / 2);
        const tone = TONE_CLASSES[m.tone || "primary"];
        const showLabel =
          Boolean(m.label) && (resolvedMarkers.length === 1 || activeMarkerId === m.id);

        return (
          <div
            key={m.id}
            style={{
              position: "absolute",
              left: Math.round(left),
              top: Math.round(top),
              transform: "translate(-50%, -100%)",
            }}
            className="z-10 flex flex-col items-center pointer-events-auto"
          >
            {showLabel && (
              <div
                className={`mb-1 px-2 py-0.5 rounded-md shadow-sm text-[10px] font-bold whitespace-nowrap max-w-[180px] truncate ${tone.badge}`}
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
                  className={`absolute w-8 h-8 rounded-full animate-ping ${tone.ring}`}
                  style={{ bottom: -4 }}
                />
              )}
              <span
                className={`relative w-6 h-6 rounded-full border-2 shadow-md flex items-center justify-center ${tone.pin}`}
              >
                <span className="w-2 h-2 rounded-full bg-white" />
              </span>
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
