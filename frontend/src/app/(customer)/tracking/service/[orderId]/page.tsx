"use client";

import React, { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useTracking } from "@/features/tracking/useTracking";
import { StatusBadge } from "@/components/data-display/StatusBadge";
import {
  NavigationArrow,
  MapPin,
  Clock,
  ShareNetwork,
  ArrowsClockwise,
  WarningCircle,
  ArrowLeft,
  ArrowUpRight,
  Phone,
  Warning,
} from "@phosphor-icons/react";
import { OsmLocationMap, OsmMapMarker } from "@/components/maps/OsmLocationMap";

function buildOsmPinUrl(lat: number, lng: number): string {
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`;
}

function getStatusBadgeMeta(backendStatus?: string, fallbackStatus?: string): {
  status: "info" | "success" | "neutral" | "warning";
  label: string;
} {
  switch (backendStatus) {
    case "WORKER_ON_THE_WAY":
    case "WORKER_OTW":
      return { status: "info", label: "Teknisi Menuju Lokasi (OTW)" };
    case "WORKER_ARRIVED":
      return { status: "success", label: "Teknisi Telah Tiba" };
    case "DIAGNOSIS_IN_PROGRESS":
    case "DIAGNOSIS_SUBMITTED":
    case "CONSENT_APPROVED":
    case "PRICE_APPROVED":
    case "EXECUTION_IN_PROGRESS":
      return { status: "success", label: "Teknisi Sedang Bertugas" };
    case "COMPLETED":
    case "VISIT_CLOSED":
      return { status: "success", label: "Kunjungan Selesai" };
    case "WORKER_ACCEPTED":
      return { status: "neutral", label: "Siap Berangkat" };
    default:
      if (fallbackStatus === "ARRIVED") return { status: "success", label: "Teknisi Telah Tiba" };
      if (fallbackStatus === "DEPARTED") return { status: "info", label: "Menunggu Keberangkatan" };
      return { status: "neutral", label: "Menunggu Penugasan" };
  }
}

export default function ServiceTrackingPage() {
  const params = useParams();
  const router = useRouter();
  const orderId = params?.orderId as string;

  const { tracking, isLoading, error, refresh } = useTracking(orderId);
  const [copiedLink, setCopiedLink] = useState(false);

  const handleShare = () => {
    if (typeof window !== "undefined") {
      navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const badgeMeta = getStatusBadgeMeta(tracking?.backendStatus, tracking?.status);
  const hasWorkerCoords = Boolean(tracking?.hasWorkerLocation);
  const hasDestCoords = Boolean(tracking?.hasDestinationLocation);
  const mapCenterLat = hasWorkerCoords
    ? tracking!.workerLocation.lat
    : hasDestCoords
    ? tracking!.destinationLocation.lat
    : null;
  const mapCenterLng = hasWorkerCoords
    ? tracking!.workerLocation.lng
    : hasDestCoords
    ? tracking!.destinationLocation.lng
    : null;

  const routeDirectionsUrl =
    hasWorkerCoords && hasDestCoords
      ? `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${tracking!.workerLocation.lat}%2C${tracking!.workerLocation.lng}%3B${tracking!.destinationLocation.lat}%2C${tracking!.destinationLocation.lng}`
      : mapCenterLat !== null && mapCenterLng !== null
      ? buildOsmPinUrl(mapCenterLat, mapCenterLng)
      : null;

  const mapMarkers: OsmMapMarker[] = [];
  if (hasWorkerCoords && tracking) {
    mapMarkers.push({
      id: "worker",
      lat: tracking.workerLocation.lat,
      lng: tracking.workerLocation.lng,
      label: tracking.workerName || "Teknisi",
      tone: "success",
      pulse: true,
    });
  }
  if (hasDestCoords && tracking) {
    mapMarkers.push({
      id: "destination",
      lat: tracking.destinationLocation.lat,
      lng: tracking.destinationLocation.lng,
      label: "Lokasi Tujuan",
      tone: "danger",
    });
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-20">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono text-xs font-bold text-neutral-muted">
              {tracking?.orderNo ? `#${tracking.orderNo}` : `ID: ${orderId}`}
            </span>
            <StatusBadge status={badgeMeta.status} label={badgeMeta.label} />
          </div>
          <h1 className="text-2xl font-display font-extrabold text-neutral-dark mt-1">
            Live Tracking Teknisi
          </h1>
          <p className="text-xs text-neutral-slate mt-0.5">
            Pantau posisi perjalanan teknisi, estimasi waktu tiba, dan info keterlambatan secara langsung.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleShare}
            className="px-3.5 py-2 rounded-xl border border-slate-200 text-neutral-dark text-xs font-bold hover:bg-slate-50 transition-colors flex items-center gap-1.5 shadow-servio-sm cursor-pointer"
          >
            <ShareNetwork size={16} />
            <span>{copiedLink ? "Link Tersalin!" : "Bagikan Rute"}</span>
          </button>
          <Link
            href={`/orders/${orderId}`}
            className="px-4 py-2 rounded-xl bg-slate-100 text-neutral-dark text-xs font-bold hover:bg-slate-200 transition-colors"
          >
            Detail Order
          </Link>
        </div>
      </div>

      {/* Loading State */}
      {isLoading && (
        <div className="p-12 rounded-xl border border-slate-200 bg-white shadow-servio-sm text-center space-y-3">
          <div className="w-10 h-10 border-3 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-bold text-neutral-dark">Memuat Data Pelacakan...</p>
          <p className="text-xs text-neutral-slate">Mengambil status posisi terkini dari sistem backend SERVIO.</p>
        </div>
      )}

      {/* Error / Empty State */}
      {!isLoading && (error || !tracking) && (
        <div className="p-8 sm:p-12 rounded-xl border border-amber-200 bg-amber-50/60 shadow-servio-sm text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center mx-auto">
            <WarningCircle size={28} weight="fill" />
          </div>
          <div>
            <h3 className="text-base font-display font-extrabold text-neutral-dark">
              Informasi Pelacakan Belum Tersedia
            </h3>
            <p className="text-xs text-neutral-slate max-w-md mx-auto mt-1">
              {error || "Teknisi belum mengaktifkan pelacakan langsung untuk pesanan ini atau pesanan belum dalam status penugasan aktif."}
            </p>
          </div>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={refresh}
              className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-neutral-dark hover:bg-slate-50 shadow-servio-sm flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowsClockwise size={14} />
              <span>Coba Muat Ulang</span>
            </button>
            <button
              type="button"
              onClick={() => router.push("/orders")}
              className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-dark shadow-servio-sm flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft size={14} />
              <span>Kembali ke Pesanan</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Live Tracking Content */}
      {!isLoading && tracking && (
        <>
          {/* Active Delay Alert Banner */}
          {tracking.delay && tracking.delay.minutes > 0 && (
            <div className="p-4 sm:p-5 rounded-xl border border-amber-300 bg-amber-50 shadow-servio-sm flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                <Warning size={22} weight="fill" />
              </div>
              <div className="space-y-1 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-amber-950">
                    Pemberitahuan Keterlambatan (+{tracking.delay.minutes} Menit)
                  </h3>
                  {tracking.delay.delayedAt && (
                    <span className="text-[11px] font-medium text-amber-800">
                      Dilaporkan pukul{" "}
                      {new Date(tracking.delay.delayedAt).toLocaleTimeString("id-ID", {
                        hour: "2-digit",
                        minute: "2-digit",
                        timeZone: "Asia/Jakarta",
                      })}{" "}
                      WIB
                    </span>
                  )}
                </div>
                <p className="text-xs text-amber-900">
                  <strong>Alasan:</strong>{" "}
                  {tracking.delay.reason || "Kendala perjalanan di lapangan."}
                </p>
              </div>
            </div>
          )}

          {/* Live Map or Privacy-Protected Waiting Card */}
          <div className="rounded-xl overflow-hidden border border-slate-200 shadow-servio-md bg-white">
            {mapCenterLat !== null && mapCenterLng !== null ? (
              <div className="relative h-96 sm:h-[420px] bg-slate-100">
                <OsmLocationMap
                  title="Peta Lokasi Teknisi & Tujuan"
                  markers={mapMarkers}
                  className="w-full h-full"
                />

                {/* Top Floating ETA Card */}
                <div className="absolute top-4 left-4 z-10 p-3.5 rounded-2xl border border-sky-200/80 bg-white/95 shadow-servio-sm flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center font-bold">
                    <Clock size={20} weight="fill" />
                  </div>
                  <div>
                    <span className="text-[11px] uppercase font-bold text-neutral-muted block">
                      Estimasi Tiba (ETA)
                    </span>
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-display font-extrabold text-lg text-primary">
                        {tracking.estimatedArrivalMinutes > 0
                          ? `${tracking.estimatedArrivalMinutes} Menit`
                          : tracking.status === "ARRIVED"
                          ? "Sudah Tiba"
                          : "Menuju Lokasi"}
                      </span>
                      {tracking.distanceKm > 0 && (
                        <span className="text-xs text-neutral-slate">
                          ({tracking.distanceKm.toFixed(1)} km)
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Bottom Signal Status */}
                <div className="absolute bottom-4 right-4 z-10 flex items-center gap-2 bg-white/95 px-3 py-1.5 rounded-xl border border-slate-200 text-[11px] text-neutral-slate shadow-xs">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      hasWorkerCoords ? "bg-emerald-500 animate-pulse" : "bg-amber-400"
                    }`}
                  />
                  <span>
                    {hasWorkerCoords ? "GPS Live" : "Pin Tujuan"} • {tracking.lastUpdated}
                  </span>
                  <button
                    type="button"
                    onClick={refresh}
                    title="Sinkronkan posisi"
                    className="cursor-pointer"
                  >
                    <ArrowsClockwise size={13} className="hover:rotate-180 transition-transform text-primary" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-8 sm:p-10 text-center space-y-3 bg-slate-50">
                <div className="w-12 h-12 rounded-2xl bg-sky-100 text-[#0F4C81] flex items-center justify-center mx-auto">
                  <NavigationArrow size={24} weight="duotone" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">
                  {badgeMeta.label}
                </h3>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Demi privasi teknisi, lokasi GPS langsung hanya ditampilkan saat teknisi berstatus{" "}
                  <strong>Menuju Lokasi (OTW)</strong> atau <strong>Tiba di Lokasi</strong> dan telah mengirim pembaruan koordinat.
                </p>
                <button
                  type="button"
                  onClick={refresh}
                  className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-neutral-dark hover:bg-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowsClockwise size={14} />
                  <span>Perbarui Status</span>
                </button>
              </div>
            )}

            {/* Real Coordinates & Address Details Bar */}
            <div className="p-4 sm:p-5 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-white">
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                <span className="text-[11px] font-bold uppercase text-neutral-muted block">
                  Posisi Teknisi Saat Ini
                </span>
                {hasWorkerCoords ? (
                  <>
                    <p className="font-mono font-bold text-slate-800">
                      {tracking.workerLocation.lat.toFixed(6)}, {tracking.workerLocation.lng.toFixed(6)}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Diperbarui: {tracking.lastUpdated}
                    </p>
                  </>
                ) : (
                  <p className="text-slate-600 font-medium">
                    Belum ada koordinat aktif (Status: {tracking.backendStatus || tracking.status})
                  </p>
                )}
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1 flex flex-col justify-between">
                <div>
                  <span className="text-[11px] font-bold uppercase text-neutral-muted block">
                    Alamat Tujuan Layanan
                  </span>
                  <p className="font-medium text-slate-800 flex items-start gap-1.5 mt-0.5">
                    <MapPin size={14} weight="fill" className="text-rose-500 shrink-0 mt-0.5" />
                    <span>{tracking.destinationAddress || "Alamat pelanggan terverifikasi"}</span>
                  </p>
                </div>
                {routeDirectionsUrl && (
                  <a
                    href={routeDirectionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0F4C81] hover:underline pt-1"
                  >
                    <span>
                      {hasWorkerCoords && hasDestCoords
                        ? "Lihat Rute di OpenStreetMap"
                        : "Buka Peta di OpenStreetMap"}
                    </span>
                    <ArrowUpRight size={12} weight="bold" />
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Technician Contact Bottom Card */}
          <div className="bg-white border border-slate-200 shadow-servio-sm p-5 sm:p-6 rounded-xl border border-slate-200/80 bg-white shadow-servio-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-800 font-display font-extrabold flex items-center justify-center text-base shrink-0">
                {tracking.workerName?.charAt(0) || "T"}
              </div>
              <div>
                <h3 className="font-display font-bold text-sm text-neutral-dark">
                  {tracking.workerName || "Teknisi Mitra"}
                </h3>
                <p className="text-xs text-neutral-slate">
                  {tracking.workerPhone ? tracking.workerPhone : "Mitra Teknisi SERVIO Terverifikasi"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              {tracking.workerPhone && (
                <a
                  href={`tel:${tracking.workerPhone}`}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-neutral-dark text-xs font-bold hover:bg-slate-50 transition-all flex items-center justify-center gap-1.5"
                >
                  <Phone size={15} weight="bold" />
                  <span>Telepon</span>
                </a>
              )}
              <Link
                href={(() => {
                  const ctxId = tracking.orderId || orderId;
                  const title = tracking.serviceTitle || "Pesanan Jasa";
                  const ctxUrl = `/orders/${ctxId}`;
                  if (tracking.workerId && tracking.workerId !== "assigned-worker") {
                    return `/chat?partner_id=${encodeURIComponent(tracking.workerId)}&partner_type=worker&partner_name=${encodeURIComponent(tracking.workerName || "Teknisi Mitra")}&provider_name=${encodeURIComponent(tracking.providerName || "Mitra SERVIO")}&ctx_type=order_jasa&ctx_id=${encodeURIComponent(ctxId)}&ctx_title=${encodeURIComponent(title)}&ctx_url=${encodeURIComponent(ctxUrl)}`;
                  }
                  if (tracking.providerId) {
                    return `/chat?partner_id=${encodeURIComponent(tracking.providerId)}&partner_type=provider&partner_name=${encodeURIComponent(tracking.providerName || "Mitra SERVIO")}&ctx_type=order_jasa&ctx_id=${encodeURIComponent(ctxId)}&ctx_title=${encodeURIComponent(title)}&ctx_url=${encodeURIComponent(ctxUrl)}`;
                  }
                  return `/chat?ctx_type=order_jasa&ctx_id=${encodeURIComponent(ctxId)}&ctx_title=${encodeURIComponent(title)}&ctx_url=${encodeURIComponent(ctxUrl)}`;
                })()}
                className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-dark transition-all flex items-center justify-center gap-1.5 shadow-servio-sm"
              >
                <span>Buka Chat Order</span>
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
