"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  User,
  Phone,
  EnvelopeSimple,
  Car,
  Star,
  Clock,
  Broadcast,
  MapPin,
  ShieldCheck,
  ArrowsClockwise,
  Warning,
  ArrowLeft,
  Briefcase,
  Buildings,
  NavigationArrow,
  CalendarCheck,
  Camera,
  Trash,
} from "@phosphor-icons/react";
import { useWorkerOperations } from "@/features/worker/useWorkerOperations";
import { useActiveRole } from "@/context/RoleContext";
import { Toast } from "@/components/feedback/Toast";
import { Button } from "@/components/ui/Button";
import { workerApi, profileApi } from "@/lib/servioApi";
import {
  useWorkerPhoto,
  saveStoredWorkerPhoto,
  removeStoredWorkerPhoto,
} from "@/features/worker/workerPhotoHelper";

export default function WorkerProfilePage() {
  const { user, refreshUser } = useActiveRole();
  const {
    worker,
    trackingSession,
    startTracking,
    stopTracking,
    setTrackingStatus,
  } = useWorkerOperations();

  const [isOnline, setIsOnline] = useState(worker.isOnline);
  const [operationalStatus, setOperationalStatus] = useState<"AVAILABLE" | "UNAVAILABLE">("AVAILABLE");
  const [availabilityUpdatedAt, setAvailabilityUpdatedAt] = useState<string | null>(null);
  const [isUpdatingAvailability, setIsUpdatingAvailability] = useState(false);
  const [remoteGpsState, setRemoteGpsState] = useState<{
    is_tracking: boolean;
    latitude: number | null;
    longitude: number | null;
    accuracy_m: number | null;
    address: string | null;
    updated_at: string | null;
  } | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const currentPhoto = useWorkerPhoto(worker.id, user.avatar || user.personalProfile?.avatar || undefined);

  React.useEffect(() => {
    const backendAvatar = user.avatar || user.personalProfile?.avatar || user.avatarUrl;
    if (backendAvatar && backendAvatar !== "/brand/logo.png") {
      saveStoredWorkerPhoto(backendAvatar, worker.id);
    }
  }, [user, worker.id]);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setToastMessage("Harap pilih berkas gambar yang valid (JPG/PNG/WEBP).");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setToastMessage("Ukuran foto maksimal 5MB.");
      return;
    }

    try {
      setIsUploadingPhoto(true);
      const reader = new FileReader();
      reader.onload = async () => {
        const base64 = reader.result as string;
        saveStoredWorkerPhoto(base64, worker.id);
        setToastMessage("Foto profil teknisi berhasil diperbarui!");
      };
      reader.readAsDataURL(file);

      try {
        const apiRes = await profileApi.uploadAvatar(file);
        if (apiRes?.data?.photo_url) {
          saveStoredWorkerPhoto(apiRes.data.photo_url, worker.id);
          await refreshUser();
        }
      } catch (apiErr) {
        console.warn("Background API avatar upload fallback:", apiErr);
      }
    } catch (err: any) {
      setToastMessage(err?.message || "Gagal mengunggah foto profil.");
    } finally {
      setIsUploadingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleRemovePhoto = async () => {
    removeStoredWorkerPhoto(worker.id);
    try {
      await profileApi.updateProfile({ photo_path: "" } as any);
      await refreshUser();
    } catch {}
    setToastMessage("Foto profil teknisi berhasil dihapus.");
  };

  // Workshop standard schedule set by the Provider
  const [workshopSchedule] = useState<{ days: string; hours: string }>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("servio_workshop_schedule");
        if (saved) return JSON.parse(saved);
      } catch {}
    }
    return { days: "Senin - Sabtu", hours: "08:30 - 17:00 WIB" };
  });

  React.useEffect(() => {
    workerApi
      .getAvailability()
      .then((res) => {
        if (res.data?.status) {
          setOperationalStatus(res.data.status);
          setIsOnline(res.data.status === "AVAILABLE");
          setAvailabilityUpdatedAt(res.data.updated_at || res.data.updatedAt || null);
          if (typeof window !== "undefined") {
            localStorage.setItem("servio_worker_readiness", String(res.data.status === "AVAILABLE"));
          }
        }
      })
      .catch(() => {
        // Fallback default
      });

    workerApi
      .getLocation()
      .then((res) => {
        if (res.data) {
          setRemoteGpsState(res.data);
          if (res.data.is_tracking && res.data.latitude != null && res.data.longitude != null) {
            startTracking({
              lat: res.data.latitude,
              lng: res.data.longitude,
              accuracy: res.data.accuracy_m ?? 12,
              address: res.data.address || "Lokasi GPS Terverifikasi",
            });
          }
        }
      })
      .catch(() => {
        // ignore
      });
  }, []);

  const handleSetAvailability = async (status: "AVAILABLE" | "UNAVAILABLE") => {
    if (isUpdatingAvailability || operationalStatus === status) return;
    setIsUpdatingAvailability(true);
    try {
      const res = await workerApi.updateAvailability(status);
      const nextStatus = res.data?.status || status;
      setOperationalStatus(nextStatus);
      const online = nextStatus === "AVAILABLE";
      setIsOnline(online);
      setAvailabilityUpdatedAt(res.data?.updated_at || res.data?.updatedAt || new Date().toISOString());
      if (typeof window !== "undefined") {
        localStorage.setItem("servio_worker_readiness", String(online));
      }
      setToastMessage(
        online
          ? "Status kesiapan diperbarui: Siap Bertugas (Notifikasi dikirim ke Provider)."
          : "Status kesiapan diperbarui: Sedang Istirahat (Penugasan order baru dijeda)."
      );
    } catch (err: any) {
      setToastMessage(err?.message || "Gagal memperbarui status ketersediaan.");
    } finally {
      setIsUpdatingAvailability(false);
    }
  };

  const displayName = user.name && user.activeRole === "WORKER_TECHNICIAN" ? user.name : worker.name;
  const displayEmail = user.email && user.activeRole === "WORKER_TECHNICIAN" ? user.email : worker.email;
  const displayPhone = user.phone && user.activeRole === "WORKER_TECHNICIAN" ? user.phone : worker.phone;
  const displayProvider = user.organizationName || worker.providerName || "PT Servio Mandiri Teknik";
  const displayEmployeeId = (worker as any).employeeId || (user as any).employeeId || "WRK-001";

  // Tracking Action Handlers
  const handleToggleTracking = async () => {
    if (trackingSession && trackingSession.status === "TRACKING_ACTIVE") {
      stopTracking();
      try {
        const res = await workerApi.updateLocation({
          is_tracking: false,
          latitude: trackingSession.lastLatitude ?? remoteGpsState?.latitude ?? -6.2,
          longitude: trackingSession.lastLongitude ?? remoteGpsState?.longitude ?? 106.8,
          accuracy_m: trackingSession.lastAccuracyMeters ?? remoteGpsState?.accuracy_m ?? 12,
          address: trackingSession.lastAddress ?? remoteGpsState?.address ?? "Lokasi Nonaktif",
        });
        if (res.data) setRemoteGpsState(res.data);
      } catch {}
      setToastMessage("Pelacakan lokasi berhasil dihentikan. Lokasi Anda tidak lagi dibagikan ke Radar Provider.");
    } else {
      const activateWithCoords = async (lat: number, lng: number, accuracy: number, address: string) => {
        startTracking({ lat, lng, accuracy, address });
        try {
          const res = await workerApi.updateLocation({
            is_tracking: true,
            latitude: lat,
            longitude: lng,
            accuracy_m: accuracy,
            address,
          });
          if (res.data) setRemoteGpsState(res.data);
        } catch {}
        setToastMessage("Pelacakan lokasi aktif! Koordinat real-time dibagikan ke Radar Bengkel Provider.");
      };

      if ("geolocation" in navigator) {
        setTrackingStatus("TRACKING_PENDING_PERMISSION");
        navigator.geolocation.getCurrentPosition(
          (position) => {
            void activateWithCoords(
              position.coords.latitude,
              position.coords.longitude,
              Math.round(position.coords.accuracy),
              "GPS Browser Terverifikasi"
            );
          },
          (error) => {
            if (error.code === error.PERMISSION_DENIED) {
              setTrackingStatus("TRACKING_PERMISSION_DENIED");
              setToastMessage("Izin akses lokasi ditolak oleh browser. Pelacakan tidak dapat diaktifkan.");
            } else {
              setTrackingStatus("TRACKING_LOCATION_UNAVAILABLE");
              setToastMessage("Sinyal GPS tidak tersedia saat ini.");
            }
          },
          { timeout: 5000, enableHighAccuracy: true }
        );
      } else {
        void activateWithCoords(-6.2301, 106.8502, 12, "Jl. Gatot Subroto No. 45, Jakarta Selatan");
      }
    }
  };

  const isTrackingActive = trackingSession?.status === "TRACKING_ACTIVE" || Boolean(remoteGpsState?.is_tracking);

  return (
    <div className="space-y-6 max-w-4xl mx-auto font-body text-left pb-24">
      {/* Toast Notification */}
      {toastMessage && (
        <Toast
          message={toastMessage}
          type="info"
          onClose={() => setToastMessage(null)}
        />
      )}

      {/* Top Header Navigation */}
      <div className="flex items-center gap-3">
        <Link
          href="/worker/dashboard"
          className="w-10 h-10 rounded-2xl bg-white hover:bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700 shadow-xs transition"
        >
          <ArrowLeft size={18} weight="bold" />
        </Link>
        <div>
          <h1 className="text-xl font-bold font-display text-slate-900">
            Profil &amp; Portofolio Teknisi
          </h1>
          <p className="text-xs text-slate-500">
            Kelola data diri, status kesiapan bertugas, serta izin pelacakan lokasi operasional.
          </p>
        </div>
      </div>

      {/* Section 15.1: Identitas & 15.2: Operational Card */}
      <div className="bg-white rounded-xl p-6 border border-slate-200 shadow-servio-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div className="flex items-center gap-4">
            <div className="relative group shrink-0">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-tr from-[#0F4C81] to-sky-500 text-white flex items-center justify-center font-bold text-2xl font-display shadow-sm overflow-hidden border border-slate-200">
                {currentPhoto ? (
                  <img src={currentPhoto} alt={displayName} className="w-full h-full object-cover" />
                ) : (
                  displayName.charAt(0)
                )}
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploadingPhoto}
                className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-white border border-slate-200 text-[#0F4C81] hover:bg-sky-50 flex items-center justify-center shadow-md transition cursor-pointer"
                title="Ubah Foto Profil Teknisi"
              >
                <Camera size={14} weight="bold" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handlePhotoChange}
              />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold font-display text-slate-900">{displayName}</h2>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  Akun Terverifikasi
                </span>
                <span className="px-2.5 py-0.5 rounded-md font-mono text-[11px] font-bold bg-sky-100 text-[#0F4C81] border border-sky-200">
                  ID: {displayEmployeeId}
                </span>
              </div>
              <div className="flex items-center gap-2 mt-1">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-[11px] font-bold text-[#0F4C81] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <Camera size={12} weight="bold" />
                  <span>{currentPhoto ? "Ganti Foto" : "Unggah Foto Profil"}</span>
                </button>
                {currentPhoto && (
                  <>
                    <span className="text-slate-300">•</span>
                    <button
                      type="button"
                      onClick={handleRemovePhoto}
                      className="text-[11px] font-semibold text-rose-600 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Trash size={12} />
                      <span>Hapus Foto</span>
                    </button>
                  </>
                )}
              </div>
              <p className="text-xs text-slate-600 flex items-center gap-1.5 mt-1">
                <Buildings size={15} className="text-[#0F4C81]" weight="duotone" />
                <span className="font-medium text-slate-500">Mitra / Bengkel Induk:</span>
                <span className="font-bold text-[#0F4C81]">{displayProvider}</span>
              </p>
            </div>
          </div>

          {/* Level 08: Operational Availability Toggle (AVAILABLE / UNAVAILABLE) */}
          <div className="flex flex-col items-start sm:items-end gap-1 self-start sm:self-auto">
            <div className="flex items-center gap-2 bg-slate-50 p-1.5 rounded-2xl border border-slate-200">
              <button
                type="button"
                disabled={isUpdatingAvailability}
                onClick={() => handleSetAvailability("AVAILABLE")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-60 ${
                  operationalStatus === "AVAILABLE"
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                ● Siap Bertugas
              </button>
              <button
                type="button"
                disabled={isUpdatingAvailability}
                onClick={() => handleSetAvailability("UNAVAILABLE")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-60 ${
                  operationalStatus === "UNAVAILABLE"
                    ? "bg-amber-600 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                ○ Istirahat
              </button>
            </div>
            {availabilityUpdatedAt && (
              <span className="text-[11px] text-neutral-muted px-1">
                Sinkron: {new Date(availabilityUpdatedAt).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })} WIB
              </span>
            )}
          </div>
        </div>

        {/* Operational Grid Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
          <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200/80">
            <span className="text-[11px] text-slate-500 flex items-center gap-1 font-medium">
              <Buildings size={14} className="text-[#0F4C81]" />
              Bengkel / Workshop
            </span>
            <p className="font-bold text-slate-800 mt-1 truncate">{displayProvider}</p>
          </div>

          <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200/80">
            <span className="text-[11px] text-slate-500 flex items-center gap-1 font-medium">
              <CalendarCheck size={14} className="text-[#0F4C81]" />
              Jadwal Kerja Bengkel
            </span>
            <p className="font-bold text-slate-800 mt-1 truncate">{workshopSchedule.days}</p>
            <p className="text-[11px] text-slate-500 font-medium">{workshopSchedule.hours}</p>
          </div>

          <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200/80">
            <span className="text-[11px] text-slate-500 flex items-center gap-1 font-medium">
              <Phone size={14} className="text-emerald-600" />
              Kontak WhatsApp
            </span>
            <p className="font-bold text-slate-800 mt-1">{displayPhone}</p>
            <p className="text-[11px] text-slate-500 truncate">{displayEmail}</p>
          </div>

          <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200/80">
            <span className="text-[11px] text-slate-500 flex items-center gap-1 font-medium">
              <ShieldCheck size={14} className="text-emerald-600" weight="fill" />
              Status Kehadiran Hari Ini
            </span>
            <p className={`font-bold mt-1 flex items-center gap-1 ${
              operationalStatus === "AVAILABLE" ? "text-emerald-700" : "text-amber-700"
            }`}>
              <span className={`w-2 h-2 rounded-full ${operationalStatus === "AVAILABLE" ? "bg-emerald-500 animate-pulse" : "bg-amber-500"}`} />
              <span>{operationalStatus === "AVAILABLE" ? "Siap Bertugas" : "Sedang Istirahat"}</span>
            </p>
          </div>
        </div>
      </div>

      {/* Section 15.4: Pelacakan Lokasi (Worker Location Sharing Telemetry) */}
      <div className="bg-white rounded-xl p-6 border border-slate-200 shadow-servio-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div>
            <h3 className="font-bold text-sm font-display text-slate-900 flex items-center gap-1.5">
              <Broadcast size={18} weight="duotone" className="text-[#0F4C81]" />
              PELACAKAN LOKASI
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Kendali izin pembagian lokasi GPS secara eksplisit kepada Radar Dispatch Provider.
            </p>
          </div>

          <span
            className={`px-3 py-1 rounded-full text-xs font-bold border flex items-center gap-1.5 self-start sm:self-auto ${
              isTrackingActive
                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                : "bg-slate-100 text-slate-600 border-slate-200"
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                isTrackingActive ? "bg-emerald-500 animate-pulse" : "bg-neutral-muted"
              }`}
            />
            <span>{isTrackingActive ? "● Sedang Aktif" : "○ Tidak Aktif"}</span>
          </span>
        </div>

        {/* Informative Context */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
            <p className="font-bold text-slate-800">Tujuan Berbagi Lokasi:</p>
            <ul className="space-y-1 text-slate-600 list-disc list-inside">
              <li>Pemantauan perjalanan teknisi saat menuju lokasi order</li>
              <li>Estimasi kedatangan real-time ke pelanggan tanpa tebak-tebakan</li>
              <li>Tampil di Radar Pelacakan Provider ({worker.providerName || "PT Servio Mandiri Teknik"})</li>
            </ul>
          </div>

          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
            <p className="font-bold text-slate-800">Status Telemetri Saat Ini:</p>
            <div className="space-y-1 text-slate-600">
              <p>
                <strong>Provider:</strong> {worker.providerName || "PT Servio Mandiri Teknik"}
              </p>
              <p>
                <strong>Lokasi Terakhir:</strong> {trackingSession?.lastAddress || "Jakarta Selatan"}
              </p>
              <p>
                <strong>Akurasi GPS:</strong> ± {trackingSession?.lastAccuracyMeters || 12} meter
              </p>
              <p>
                <strong>Status Sesi:</strong>{" "}
                <span className="font-bold text-slate-800">
                  {trackingSession?.status || "TRACKING_OFF"}
                </span>
              </p>
            </div>
          </div>
        </div>

        {/* Action Button: Start / Stop Tracking */}
        <div className="pt-2 flex items-center justify-between">
          <span className="text-[11px] text-slate-500">
            * Anda memegang kendali penuh kapan lokasi dibagikan. Lokasi tidak pernah dipaksa saat istirahat.
          </span>

          <Button
            variant={isTrackingActive ? "outline" : "primary"}
            size="sm"
            onClick={handleToggleTracking}
            className={`flex items-center gap-2 font-bold ${
              isTrackingActive
                ? "border-rose-300 text-rose-700 hover:bg-rose-50"
                : "bg-[#0F4C81] hover:bg-sky-900 text-white"
            }`}
          >
            <NavigationArrow size={16} weight={isTrackingActive ? "bold" : "fill"} />
            <span>{isTrackingActive ? "Hentikan Pelacakan" : "Aktifkan Pelacakan"}</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
