"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowSquareOut,
  Broadcast,
  MapPin,
  NavigationArrow,
} from "@phosphor-icons/react";
import { OsmLocationMap, OsmMapMarker } from "@/components/maps/OsmLocationMap";
import { ServiceOrder } from "@/features/order-jasa/types";
import { orderJasaApi, BackendOrderTracking } from "@/lib/orderJasaApi";
import { ApiWorker, organizationApi, providerApi } from "@/lib/servioApi";

interface OrderLocationTrackingCardProps {
  order: ServiceOrder;
  role?: "CUSTOMER" | "WORKER" | "PROVIDER" | "ADMIN" | "FINANCE";
  matchedWorker?: ApiWorker | null;
  isLoadingWorkers?: boolean;
  headerAction?: React.ReactNode;
  mapHeightClass?: string;
}

function isValidCoord(lat: unknown, lng: unknown): lat is number {
  return (
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    (Math.abs(lat) > 0.0001 || Math.abs(lng) > 0.0001)
  );
}

function computeHaversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return 6371 * (2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)));
}

function formatTimeWib(dateStr?: string | null): string {
  if (!dateStr) return "-";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return (
    new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jakarta",
    }).format(d) + " WIB"
  );
}

export function OrderLocationTrackingCard({
  order,
  role = "PROVIDER",
  matchedWorker,
  isLoadingWorkers = false,
  headerAction,
  mapHeightClass = "h-52",
}: OrderLocationTrackingCardProps) {
  const [tracking, setTracking] = useState<BackendOrderTracking | null>(null);
  const [orgCoords, setOrgCoords] = useState<{ lat: number; lng: number } | null>(
    null
  );
  const [fallbackWorkers, setFallbackWorkers] = useState<ApiWorker[]>([]);
  const [routeStats, setRouteStats] = useState<{
    distanceKm: number;
    durationMinutes: number;
    isFallback: boolean;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadTracking = () => {
      orderJasaApi
        .getOrderTracking(order.id)
        .then((res) => {
          if (!cancelled && res.success && res.data) {
            setTracking(res.data);
          }
        })
        .catch(() => {
          // Non-fatal fallback to snapshot/worker GPS
        });
    };

    loadTracking();

    const shouldPoll =
      order.subStatus === "WORKER_OTW" || order.subStatus === "WORKER_ARRIVED";
    if (!shouldPoll) {
      return () => {
        cancelled = true;
      };
    }

    const timer = setInterval(loadTracking, 10000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [order.id, order.subStatus]);

  useEffect(() => {
    if (role !== "PROVIDER" || !order.providerId) return;
    let cancelled = false;
    organizationApi
      .getOrganization(order.providerId)
      .then((res) => {
        if (cancelled || !res.success || !res.data) return;
        const org: any = res.data;
        const rawAddr =
          org.address && typeof org.address === "object" ? org.address : {};
        const nested =
          rawAddr.address_json && typeof rawAddr.address_json === "object"
            ? rawAddr.address_json
            : {};
        const lat = Number(
          rawAddr.latitude ?? rawAddr.lat ?? nested.latitude ?? nested.lat ?? org.latitude
        );
        const lng = Number(
          rawAddr.longitude ?? rawAddr.lng ?? nested.longitude ?? nested.lng ?? org.longitude
        );
        if (isValidCoord(lat, lng)) {
          setOrgCoords({ lat, lng });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [order.providerId, role]);

  useEffect(() => {
    if (
      matchedWorker !== undefined ||
      role !== "PROVIDER" ||
      !order.assignment?.workerId
    ) {
      return;
    }
    let cancelled = false;
    providerApi
      .getWorkers()
      .then((res) => {
        if (!cancelled && res.success && Array.isArray(res.data)) {
          setFallbackWorkers(res.data);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [matchedWorker, role, order.assignment?.workerId]);

  const resolvedWorker = useMemo(() => {
    if (matchedWorker) return matchedWorker;
    if (!order.assignment) return null;
    const targetId = String(order.assignment.workerId || "").trim().toLowerCase();
    const targetName = String(order.assignment.workerName || "").trim().toLowerCase();
    return (
      fallbackWorkers.find((w) => {
        const ids = [w.id, w.workerId, w.userId, w.user_id, w.membership_id]
          .filter(Boolean)
          .map((v) => String(v).trim().toLowerCase());
        if (targetId && ids.includes(targetId)) return true;
        const name = String(w.fullName || w.name || "").trim().toLowerCase();
        return Boolean(targetName && name && name === targetName);
      }) || null
    );
  }, [matchedWorker, fallbackWorkers, order.assignment]);

  const destLat = tracking?.destination?.lat ?? order.addressSnapshot?.latitude ?? null;
  const destLng = tracking?.destination?.lng ?? order.addressSnapshot?.longitude ?? null;
  const hasDest =
    isValidCoord(destLat, destLng) && destLat !== null && destLng !== null;

  const liveWorkerLat = tracking?.worker_location?.lat ?? null;
  const liveWorkerLng = tracking?.worker_location?.lng ?? null;
  const hasLiveTrackingGps =
    isValidCoord(liveWorkerLat, liveWorkerLng) &&
    liveWorkerLat !== null &&
    liveWorkerLng !== null;

  const cachedWorkerLat = resolvedWorker?.last_gps_lat ?? null;
  const cachedWorkerLng = resolvedWorker?.last_gps_lng ?? null;
  const hasCachedWorkerGps =
    isValidCoord(cachedWorkerLat, cachedWorkerLng) &&
    cachedWorkerLat !== null &&
    cachedWorkerLng !== null;

  const originPoint = useMemo<{
    lat: number;
    lng: number;
    label: string;
    mode: "LIVE" | "WORKER_LAST" | "WORKSHOP";
  } | null>(() => {
    if (
      hasLiveTrackingGps &&
      typeof liveWorkerLat === "number" &&
      typeof liveWorkerLng === "number"
    ) {
      return {
        lat: liveWorkerLat,
        lng: liveWorkerLng,
        label: order.assignment?.workerName || "Teknisi OTW",
        mode: "LIVE",
      };
    }
    if (
      hasCachedWorkerGps &&
      typeof cachedWorkerLat === "number" &&
      typeof cachedWorkerLng === "number"
    ) {
      return {
        lat: cachedWorkerLat,
        lng: cachedWorkerLng,
        label:
          resolvedWorker?.fullName ||
          resolvedWorker?.name ||
          order.assignment?.workerName ||
          "Teknisi",
        mode: "WORKER_LAST",
      };
    }
    if (orgCoords) {
      return {
        lat: orgCoords.lat,
        lng: orgCoords.lng,
        label: order.providerName || "Bengkel Mitra",
        mode: "WORKSHOP",
      };
    }
    return null;
  }, [
    hasLiveTrackingGps,
    liveWorkerLat,
    liveWorkerLng,
    hasCachedWorkerGps,
    cachedWorkerLat,
    cachedWorkerLng,
    orgCoords,
    order.assignment?.workerName,
    order.providerName,
    resolvedWorker?.fullName,
    resolvedWorker?.name,
  ]);

  const markers = useMemo<OsmMapMarker[]>(() => {
    const list: OsmMapMarker[] = [];
    if (originPoint) {
      list.push({
        id: "origin",
        lat: originPoint.lat,
        lng: originPoint.lng,
        label: originPoint.label,
        variant: "origin",
        pulse:
          originPoint.mode === "LIVE" ||
          Boolean(hasCachedWorkerGps && resolvedWorker?.is_gps_tracking),
      });
    }
    if (hasDest && typeof destLat === "number" && typeof destLng === "number") {
      list.push({
        id: "destination",
        lat: destLat,
        lng: destLng,
        label: order.addressSnapshot?.recipientName || "Lokasi Pelanggan",
        variant: "destination",
      });
    }
    return list;
  }, [
    originPoint,
    hasCachedWorkerGps,
    resolvedWorker?.is_gps_tracking,
    hasDest,
    destLat,
    destLng,
    order.addressSnapshot?.recipientName,
  ]);

  const hasRoute = markers.length >= 2;
  const fallbackDistanceKm =
    originPoint &&
    hasDest &&
    typeof destLat === "number" &&
    typeof destLng === "number"
      ? computeHaversineKm(originPoint.lat, originPoint.lng, destLat, destLng)
      : null;

  const displayDistanceKm =
    typeof tracking?.distance_km === "number" && tracking.distance_km > 0
      ? tracking.distance_km
      : routeStats?.distanceKm ?? fallbackDistanceKm;

  const displayEtaMinutes =
    typeof tracking?.eta_minutes === "number" && tracking.eta_minutes > 0
      ? tracking.eta_minutes
      : routeStats?.durationMinutes ?? null;

  const googleMapsHref = hasRoute
    ? `https://www.google.com/maps/dir/?api=1&origin=${originPoint!.lat},${originPoint!.lng}&destination=${destLat!},${destLng!}&travelmode=driving`
    : hasDest
    ? `https://www.google.com/maps/search/?api=1&query=${destLat!},${destLng!}`
    : originPoint
    ? `https://www.google.com/maps/search/?api=1&query=${originPoint.lat},${originPoint.lng}`
    : null;

  return (
    <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-bold text-slate-900">
          <NavigationArrow size={16} weight="duotone" className="text-[#0F4C81]" />
          <span>Location Tracking &amp; Jarak</span>
        </div>
        <div className="flex items-center gap-2">
          {displayDistanceKm !== null && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-orange-50 text-orange-800 border border-orange-200 text-[11px] font-bold">
              <MapPin size={11} weight="fill" />
              <span>{displayDistanceKm.toFixed(1)} km</span>
              {displayEtaMinutes !== null && (
                <span className="text-orange-700/80">· ±{displayEtaMinutes} mnt</span>
              )}
            </span>
          )}
          {headerAction}
        </div>
      </div>

      {markers.length > 0 ? (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold border ${
                originPoint?.mode === "LIVE" ||
                Boolean(hasCachedWorkerGps && resolvedWorker?.is_gps_tracking)
                  ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                  : originPoint?.mode === "WORKER_LAST"
                  ? "bg-sky-50 text-sky-800 border-sky-200"
                  : hasRoute
                  ? "bg-indigo-50 text-indigo-800 border-indigo-200"
                  : "bg-slate-100 text-slate-600 border-slate-200"
              }`}
            >
              <Broadcast size={12} weight="bold" />
              <span>
                {originPoint?.mode === "LIVE"
                  ? "Live Tracking Teknisi Aktif"
                  : originPoint?.mode === "WORKER_LAST"
                  ? "GPS Terakhir Teknisi -> Pelanggan"
                  : hasRoute
                  ? "Rute Bengkel -> Lokasi Pelanggan"
                  : "Titik Lokasi Kunjungan"}
              </span>
            </span>

            {googleMapsHref && (
              <a
                href={googleMapsHref}
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-[#0F4C81] hover:underline inline-flex items-center gap-1"
              >
                <span>Buka Google Maps</span>
                <ArrowSquareOut size={11} />
              </a>
            )}
          </div>

          <div className={`rounded-xl overflow-hidden border border-slate-200 bg-slate-100 ${mapHeightClass}`}>
            <OsmLocationMap
              title="Peta Location Tracking"
              markers={markers}
              showRoute={hasRoute}
              distanceKmOverride={tracking?.distance_km}
              etaMinutesOverride={tracking?.eta_minutes}
              showRouteStatsBadge={hasRoute}
              onRouteResolved={setRouteStats}
              className="w-full h-full"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] bg-slate-50 border border-slate-100 rounded-xl p-2.5">
            <div className="flex items-start gap-2 min-w-0">
              <span className="mt-1 w-2.5 h-2.5 rounded-full bg-slate-900 shrink-0" />
              <div className="min-w-0">
                <span className="font-bold text-slate-700 block">
                  {originPoint
                    ? originPoint.mode === "WORKSHOP"
                      ? "Titik Bengkel"
                      : "Posisi Teknisi"
                    : "Posisi Teknisi"}
                </span>
                <span className="text-slate-600 truncate block">
                  {originPoint
                    ? `${originPoint.label}${
                        tracking?.worker_location?.updated_at
                          ? ` · ${formatTimeWib(tracking.worker_location.updated_at)}`
                          : resolvedWorker?.last_gps_updated_at
                          ? ` · ${formatTimeWib(resolvedWorker.last_gps_updated_at)}`
                          : ""
                      }`
                    : isLoadingWorkers
                    ? "Memuat GPS teknisi..."
                    : "Belum ada sinyal GPS teknisi"}
                </span>
              </div>
            </div>
            <div className="flex items-start gap-2 min-w-0">
              <span className="mt-1 w-2.5 h-2.5 rounded-full bg-orange-500 shrink-0" />
              <div className="min-w-0">
                <span className="font-bold text-slate-700 block">Tujuan Pelanggan</span>
                <span className="text-slate-600 line-clamp-2 block">
                  {order.addressSnapshot?.fullAddress &&
                  order.addressSnapshot.fullAddress !== "-"
                    ? order.addressSnapshot.fullAddress
                    : tracking?.destination?.address ||
                      (hasDest ? `${destLat!.toFixed(5)}, ${destLng!.toFixed(5)}` : "-")}
                </span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-100 rounded-xl p-3">
          {isLoadingWorkers
            ? "Memuat titik lokasi teknisi & pelanggan..."
            : "Koordinat GPS teknisi dan alamat pelanggan belum tersedia untuk pesanan ini."}
        </p>
      )}
    </div>
  );
}
