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
import { forwardGeocodeAddress } from "@/lib/geoUtils";
import { orderJasaApi, BackendOrderTracking } from "@/lib/orderJasaApi";
import { ApiWorker, providerApi } from "@/lib/servioApi";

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

function isLegacyDefaultJakartaCoord(lat: number, lng: number): boolean {
  return Math.abs(lat - -6.190241) < 0.0005 && Math.abs(lng - 106.816601) < 0.0005;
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
  const [geocodedDest, setGeocodedDest] = useState<{
    lat: number;
    lng: number;
    accuracy?: "EXACT" | "AREA" | "CITY";
  } | null>(null);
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

  // Verify/resolve customer destination coordinates from the authoritative DB address snapshot
  useEffect(() => {
    const addr = order.addressSnapshot;
    const street =
      addr?.streetAddress && addr.streetAddress !== "-"
        ? addr.streetAddress
        : addr?.fullAddress && addr.fullAddress !== "-"
        ? addr.fullAddress.split(",")[0]?.trim() || ""
        : "";
    const village = addr?.village && addr.village !== "-" ? addr.village : "";
    const district = addr?.district && addr.district !== "-" ? addr.district : "";
    const city = addr?.city && addr.city !== "-" ? addr.city : "";
    const province = addr?.province && addr.province !== "-" ? addr.province : "";

    if (!street && !village && !district && !city) {
      setGeocodedDest(null);
      return;
    }

    let cancelled = false;
    forwardGeocodeAddress(street, city, province, { district, village })
      .then((res) => {
        if (!cancelled && res && isValidCoord(res.latitude, res.longitude)) {
          setGeocodedDest({
            lat: res.latitude,
            lng: res.longitude,
            accuracy: res.accuracy,
          });
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [
    order.addressSnapshot?.streetAddress,
    order.addressSnapshot?.fullAddress,
    order.addressSnapshot?.village,
    order.addressSnapshot?.district,
    order.addressSnapshot?.city,
    order.addressSnapshot?.province,
  ]);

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

  const rawDestLat = tracking?.destination?.lat ?? order.addressSnapshot?.latitude ?? null;
  const rawDestLng = tracking?.destination?.lng ?? order.addressSnapshot?.longitude ?? null;
  const hasRawDest =
    isValidCoord(rawDestLat, rawDestLng) && rawDestLat !== null && rawDestLng !== null;

  const { destLat, destLng, destWasCorrected } = useMemo(() => {
    if (!hasRawDest || isLegacyDefaultJakartaCoord(rawDestLat!, rawDestLng!)) {
      if (geocodedDest) {
        return {
          destLat: geocodedDest.lat,
          destLng: geocodedDest.lng,
          destWasCorrected: true,
        };
      }
      return { destLat: null, destLng: null, destWasCorrected: false };
    }

    if (
      geocodedDest &&
      (geocodedDest.accuracy === "EXACT" || geocodedDest.accuracy === "AREA")
    ) {
      const driftKm = computeHaversineKm(
        rawDestLat!,
        rawDestLng!,
        geocodedDest.lat,
        geocodedDest.lng
      );
      // Stored DB coord drifted >4 km from the actual customer address (e.g. stale city/regency centroid)
      if (driftKm > 4) {
        return {
          destLat: geocodedDest.lat,
          destLng: geocodedDest.lng,
          destWasCorrected: true,
        };
      }
    }

    return {
      destLat: rawDestLat!,
      destLng: rawDestLng!,
      destWasCorrected: false,
    };
  }, [hasRawDest, rawDestLat, rawDestLng, geocodedDest]);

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

  const originPinTag =
    role === "WORKER"
      ? "Titik Saya"
      : role === "PROVIDER"
      ? "Titik Worker"
      : order.assignment?.workerName || "Teknisi";

  const destinationPinTag =
    role === "WORKER"
      ? "Pelanggan"
      : role === "PROVIDER"
      ? "Titik Customer"
      : role === "CUSTOMER"
      ? "Lokasi Saya"
      : "Titik Customer";

  const originPoint = useMemo<{
    lat: number;
    lng: number;
    label: string;
    workerDisplayName: string;
    mode: "LIVE" | "WORKER_LAST";
  } | null>(() => {
    if (
      hasLiveTrackingGps &&
      typeof liveWorkerLat === "number" &&
      typeof liveWorkerLng === "number"
    ) {
      return {
        lat: liveWorkerLat,
        lng: liveWorkerLng,
        label: originPinTag,
        workerDisplayName:
          order.assignment?.workerName ||
          resolvedWorker?.fullName ||
          resolvedWorker?.name ||
          "Teknisi",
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
        label: originPinTag,
        workerDisplayName:
          resolvedWorker?.fullName ||
          resolvedWorker?.name ||
          order.assignment?.workerName ||
          "Teknisi",
        mode: "WORKER_LAST",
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
    originPinTag,
    order.assignment?.workerName,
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
        alwaysShowLabel: true,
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
        label: destinationPinTag,
        variant: "destination",
        alwaysShowLabel: true,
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
    destinationPinTag,
  ]);

  const hasRoute = markers.length >= 2;
  const fallbackDistanceKm =
    originPoint &&
    hasDest &&
    typeof destLat === "number" &&
    typeof destLng === "number"
      ? computeHaversineKm(originPoint.lat, originPoint.lng, destLat, destLng)
      : null;

  const backendDistanceOverride =
    !destWasCorrected &&
    typeof tracking?.distance_km === "number" &&
    tracking.distance_km > 0
      ? tracking.distance_km
      : null;

  const backendEtaOverride =
    !destWasCorrected &&
    typeof tracking?.eta_minutes === "number" &&
    tracking.eta_minutes > 0
      ? tracking.eta_minutes
      : null;

  const displayDistanceKm =
    backendDistanceOverride ?? routeStats?.distanceKm ?? fallbackDistanceKm;

  const displayEtaMinutes =
    backendEtaOverride ?? routeStats?.durationMinutes ?? null;

  const resolvedCustomerAddress =
    order.addressSnapshot?.fullAddress && order.addressSnapshot.fullAddress !== "-"
      ? order.addressSnapshot.fullAddress
      : tracking?.destination?.address || "";

  const googleMapsHref = hasRoute
    ? `https://www.google.com/maps/dir/?api=1&origin=${originPoint!.lat},${originPoint!.lng}&destination=${destLat!},${destLng!}&travelmode=driving`
    : hasDest
    ? `https://www.google.com/maps/search/?api=1&query=${destLat!},${destLng!}`
    : resolvedCustomerAddress
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(resolvedCustomerAddress)}`
    : originPoint
    ? `https://www.google.com/maps/search/?api=1&query=${originPoint.lat},${originPoint.lng}`
    : null;

  const statusBadgeText =
    role === "WORKER"
      ? originPoint?.mode === "LIVE"
        ? "Live GPS: Titik Saya -> Pelanggan"
        : originPoint?.mode === "WORKER_LAST"
        ? "GPS Terakhir: Titik Saya -> Pelanggan"
        : "Titik Lokasi Pelanggan"
      : originPoint?.mode === "LIVE"
      ? "Live Tracking Worker -> Customer"
      : originPoint?.mode === "WORKER_LAST"
      ? "GPS Terakhir Worker -> Customer"
      : "Titik Lokasi Customer";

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
                  : "bg-slate-100 text-slate-600 border-slate-200"
              }`}
            >
              <Broadcast size={12} weight="bold" />
              <span>{statusBadgeText}</span>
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
              distanceKmOverride={backendDistanceOverride}
              etaMinutesOverride={backendEtaOverride}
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
                  {role === "WORKER" ? "Titik Saya" : "Titik Worker"}
                </span>
                <span className="text-slate-600 truncate block">
                  {originPoint
                    ? `${originPoint.workerDisplayName}${
                        tracking?.worker_location?.updated_at
                          ? ` · ${formatTimeWib(tracking.worker_location.updated_at)}`
                          : resolvedWorker?.last_gps_updated_at
                          ? ` · ${formatTimeWib(resolvedWorker.last_gps_updated_at)}`
                          : ""
                      }`
                    : isLoadingWorkers
                    ? "Memuat GPS worker..."
                    : "Belum ada sinyal GPS worker"}
                </span>
              </div>
            </div>
            <div className="flex items-start gap-2 min-w-0">
              <span className="mt-1 w-2.5 h-2.5 rounded-full bg-orange-500 shrink-0" />
              <div className="min-w-0">
                <span className="font-bold text-slate-700 block">
                  {role === "WORKER" ? "Pelanggan" : "Titik Customer"}
                </span>
                <span className="text-slate-600 line-clamp-2 block">
                  {resolvedCustomerAddress ||
                    (hasDest ? `${destLat!.toFixed(5)}, ${destLng!.toFixed(5)}` : "-")}
                </span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-100 rounded-xl p-3">
          {isLoadingWorkers
            ? "Memuat titik lokasi worker & customer..."
            : "Koordinat GPS worker dan alamat customer belum tersedia untuk pesanan ini."}
        </p>
      )}
    </div>
  );
}
