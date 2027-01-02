"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import {
  UserPlus,
  Star,
  CheckCircle,
  MagnifyingGlass,
  UsersThree,
  Check,
  X,
  Copy,
  CalendarBlank,
  Eye,
  ShieldCheck,
  ArrowsClockwise,
  Warning,
  Prohibit,
  ArrowCounterClockwise,
  Clock,
  MapPin,
  Broadcast,
  NavigationArrow,
  CalendarCheck,
  ArrowUpRight,
  CaretDown,
  CaretUp,
  SlidersHorizontal,
} from "@phosphor-icons/react";
import { useProviderOperations } from "@/features/provider/useProviderOperations";
import { useActiveRole } from "@/context/RoleContext";
import { useUrlQueryState } from "@/hooks/useUrlQueryState";
import {
  providerApi,
  providerAttendanceApi,
  ApiWorker,
  ProviderAttendanceRecapWorkerItem,
  ProviderAttendanceSettings,
  WorkerCheckInRecord,
} from "@/lib/servioApi";
import { afterSalesApi, WorkerRatingSummary } from "@/lib/afterSalesApi";
import { useOrderJasa } from "@/features/order-jasa/hooks/useOrderJasa";
import { TechnicianRecapItem } from "@/features/order-jasa/types";
import { formatCurrencyIdr } from "@/features/order-jasa/utils/providerMetrics";
import { DataTable, DataTableColumn } from "@/components/ui/DataTable";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Toast } from "@/components/feedback/Toast";
import { OsmLocationMap, OsmMapMarker } from "@/components/maps/OsmLocationMap";

const MONTH_OPTIONS = [
  { value: 1, label: "Januari" },
  { value: 2, label: "Februari" },
  { value: 3, label: "Maret" },
  { value: 4, label: "April" },
  { value: 5, label: "Mei" },
  { value: 6, label: "Juni" },
  { value: 7, label: "Juli" },
  { value: 8, label: "Agustus" },
  { value: 9, label: "September" },
  { value: 10, label: "Oktober" },
  { value: 11, label: "November" },
  { value: 12, label: "Desember" },
];

const YEAR_OPTIONS = [2025, 2026, 2027];

interface UnifiedTechnicianRow {
  id: string;
  userId: string;
  name: string;
  employeeCode: string;
  email: string;
  phone: string;
  status: string;
  isOnline: boolean;
  availabilityStatus: "AVAILABLE" | "UNAVAILABLE";
  availabilityUpdatedAt: string | null;
  isGpsTracking: boolean;
  lastGpsLat: number | null;
  lastGpsLng: number | null;
  lastGpsAccuracyM: number | null;
  lastGpsAddress: string | null;
  lastGpsUpdatedAt: string | null;
  todayCheckin: WorkerCheckInRecord | null;
  isSuspended: boolean;
  suspendedUntil: string | null;
  suspensionReason: string | null;
  completedJobs: number;
  customerRating: number;
  reviewCount: number;
  skills: string[];
  vehicleNumber: string;
  lastLoginAt?: string | null;
  createdAt?: string | null;
  raw: ApiWorker;
}

function formatTimeWib(dateStr?: string | null): string {
  if (!dateStr) return "-";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return (
    new Intl.DateTimeFormat("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jakarta",
    }).format(d) + " WIB"
  );
}

function formatLateDuration(totalMinutes: number): string {
  const safe = Number.isFinite(totalMinutes) && totalMinutes > 0 ? Math.floor(totalMinutes) : 0;
  if (safe < 60) {
    return `${safe} menit`;
  }
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  if (mins === 0) {
    return `${hours} jam`;
  }
  return `${hours} jam ${mins} menit`;
}

function computeEarliestCheckinTime(hhmm: string, minusMinutes = 60): string {
  const match = /^(\d{1,2}):(\d{2})$/.exec((hhmm || "").trim());
  if (!match) return "07:30";
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (!Number.isFinite(h) || !Number.isFinite(m) || h > 23 || m > 59) return "07:30";
  const total = ((h * 60 + m - minusMinutes) % 1440 + 1440) % 1440;
  const eh = String(Math.floor(total / 60)).padStart(2, "0");
  const em = String(total % 60).padStart(2, "0");
  return `${eh}:${em}`;
}

function buildOsmLink(lat: number, lng: number): string {
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`;
}

function formatDateTimeId(dateStr?: string | null): string {
  if (!dateStr) return "-";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return (
    new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jakarta",
    }).format(d) + " WIB"
  );
}

export default function ProviderWorkersPage() {
  const { user } = useActiveRole();
  const { addWorker, updateWorkerStatus } = useProviderOperations();

  const currentProviderId = user?.activeOrganization?.id || user?.organizationId || user?.id || "";
  const providerName = user?.activeOrganization?.name || user?.organizationName || user?.name || "";

  const [rawTab, setRawTab] = useUrlQueryState<"DIRECTORY" | "ATTENDANCE" | "RADAR" | "RECAP">(
    "tab",
    "DIRECTORY"
  );
  const activeTab: "DIRECTORY" | "ATTENDANCE" | "RADAR" | "RECAP" =
    rawTab === "ATTENDANCE" || rawTab === "RADAR" || rawTab === "RECAP" ? rawTab : "DIRECTORY";
  const setActiveTab = (tab: "DIRECTORY" | "ATTENDANCE" | "RADAR" | "RECAP") => setRawTab(tab);

  // Technicians & Rating States
  const [apiWorkers, setApiWorkers] = useState<ApiWorker[]>([]);
  const [workerRatingMap, setWorkerRatingMap] = useState<Map<string, WorkerRatingSummary>>(new Map());
  const [isLoadingWorkers, setIsLoadingWorkers] = useState(true);
  const [workersError, setWorkersError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "SUSPENDED" | "DEACTIVATED">("ALL");

  // Detail Drawer & Action Modals
  const [selectedWorker, setSelectedWorker] = useState<UnifiedTechnicianRow | null>(null);
  const [suspendTarget, setSuspendTarget] = useState<UnifiedTechnicianRow | null>(null);
  const [suspendDurationMode, setSuspendDurationMode] = useState<"3" | "7" | "14" | "30" | "CUSTOM">("7");
  const [suspendCustomDate, setSuspendCustomDate] = useState("");
  const [suspendReason, setSuspendReason] = useState("");
  const [isSubmittingSuspend, setIsSubmittingSuspend] = useState(false);

  // Add Worker Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [workerName, setWorkerName] = useState("");
  const [workerPhone, setWorkerPhone] = useState("");
  const [workerEmail, setWorkerEmail] = useState("");
  const [workerEmployeeId, setWorkerEmployeeId] = useState("");
  const [step1Error, setStep1Error] = useState<string | null>(null);
  const [isSubmittingWorker, setIsSubmittingWorker] = useState(false);

  const [invitationModalData, setInvitationModalData] = useState<{
    workerName: string;
    workerEmail: string;
    invitationUrl: string;
    invitationPath: string;
    copied?: boolean;
  } | null>(null);

  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);

  // Recap Tab State
  const {
    technicianRecap,
    isRecapLoading,
    recapError,
    fetchTechnicianRecap,
  } = useOrderJasa();
  const [selectedMonth, setSelectedMonth] = useState<number>(() => new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(() => new Date().getFullYear());
  const [recapSearch, setRecapSearch] = useState("");
  const [selectedRecapTechnician, setSelectedRecapTechnician] = useState<TechnicianRecapItem | null>(null);

  // Attendance Settings & Recap States (:8001)
  const [attendanceSettings, setAttendanceSettings] = useState<ProviderAttendanceSettings>({
    worker_checkin_time: "08:30",
    worker_checkin_grace_minutes: 15,
    worker_checkin_timezone: "Asia/Jakarta",
  });
  const [showAttendanceSettingsModal, setShowAttendanceSettingsModal] = useState(false);
  const [checkinTimeInput, setCheckinTimeInput] = useState("08:30");
  const [graceMinutesInput, setGraceMinutesInput] = useState(15);
  const [isSavingAttendanceSettings, setIsSavingAttendanceSettings] = useState(false);

  const [attendanceMonth, setAttendanceMonth] = useState<number>(() => new Date().getMonth() + 1);
  const [attendanceYear, setAttendanceYear] = useState<number>(() => new Date().getFullYear());
  const [attendanceRecapItems, setAttendanceRecapItems] = useState<ProviderAttendanceRecapWorkerItem[]>([]);
  const [isLoadingAttendanceRecap, setIsLoadingAttendanceRecap] = useState(false);
  const [attendanceRecapError, setAttendanceRecapError] = useState<string | null>(null);
  const [expandedAttendanceWorkerIds, setExpandedAttendanceWorkerIds] = useState<Record<string, boolean>>({});
  const [mapPreviewTarget, setMapPreviewTarget] = useState<{
    title: string;
    subtitle: string;
    lat: number;
    lng: number;
    pulse?: boolean;
  } | null>(null);

  const showToast = (msg: string, type: "success" | "error" = "success") => {
    setToast({ msg, type });
  };

  const loadDirectoryData = useCallback(async () => {
    setIsLoadingWorkers(true);
    setWorkersError(null);
    try {
      const [workersRes, reviewsRes] = await Promise.allSettled([
        providerApi.getWorkers(),
        afterSalesApi.business.getReviews({ per_page: 50 }),
      ]);

      if (workersRes.status === "fulfilled" && Array.isArray(workersRes.value?.data)) {
        setApiWorkers(workersRes.value.data);
      } else if (workersRes.status === "rejected") {
        setWorkersError(workersRes.reason?.message || "Gagal memuat data teknisi.");
      }

      if (reviewsRes.status === "fulfilled" && reviewsRes.value?.success) {
        const list = (reviewsRes.value as any)?.meta?.summary?.worker_ratings;
        if (Array.isArray(list)) {
          const map = new Map<string, WorkerRatingSummary>();
          for (const item of list) {
            map.set(item.worker_id, item);
          }
          setWorkerRatingMap(map);
        }
      }
    } finally {
      setIsLoadingWorkers(false);
    }
  }, []);

  const loadAttendanceSettings = useCallback(async () => {
    try {
      const res = await providerAttendanceApi.getSettings();
      if (res?.data) {
        setAttendanceSettings(res.data);
        setCheckinTimeInput(res.data.worker_checkin_time || "08:30");
        setGraceMinutesInput(Number(res.data.worker_checkin_grace_minutes ?? 15));
      }
    } catch {
      // ignore initial settings load error
    }
  }, []);

  const loadAttendanceRecap = useCallback(async (month: number, year: number) => {
    setIsLoadingAttendanceRecap(true);
    setAttendanceRecapError(null);
    try {
      const res = await providerAttendanceApi.getAttendanceRecap({ month, year });
      if (res?.data?.schedule_rule) {
        setAttendanceSettings({
          worker_checkin_time: res.data.schedule_rule.expected_time,
          worker_checkin_grace_minutes: res.data.schedule_rule.grace_minutes,
          worker_checkin_timezone: res.data.schedule_rule.timezone,
          worker_checkin_earliest_time: res.data.schedule_rule.earliest_time,
          worker_checkin_window_before_minutes: res.data.schedule_rule.window_before_minutes,
        });
      }
      setAttendanceRecapItems(Array.isArray(res?.data?.items) ? res.data.items : []);
    } catch (err: any) {
      setAttendanceRecapError(err?.message || "Gagal memuat rekap kehadiran teknisi.");
    } finally {
      setIsLoadingAttendanceRecap(false);
    }
  }, []);

  useEffect(() => {
    void loadDirectoryData();
    void loadAttendanceSettings();
  }, [loadDirectoryData, loadAttendanceSettings]);

  useEffect(() => {
    if (activeTab === "RECAP") {
      void fetchTechnicianRecap(selectedMonth, selectedYear, recapSearch);
    } else if (activeTab === "ATTENDANCE") {
      void loadAttendanceRecap(attendanceMonth, attendanceYear);
    }
  }, [
    activeTab,
    selectedMonth,
    selectedYear,
    recapSearch,
    fetchTechnicianRecap,
    attendanceMonth,
    attendanceYear,
    loadAttendanceRecap,
  ]);

  const refreshRadarWorkers = useCallback(async () => {
    try {
      const workersRes = await providerApi.getWorkers();
      if (Array.isArray(workersRes?.data)) {
        setApiWorkers(workersRes.data);
      }
    } catch {
      // keep last known radar state on transient polling failure
    }
  }, []);

  useEffect(() => {
    if (activeTab !== "RADAR") return;
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      void refreshRadarWorkers();
    }, 20000);
    return () => clearInterval(interval);
  }, [activeTab, refreshRadarWorkers]);

  const rows: UnifiedTechnicianRow[] = useMemo(() => {
    return (apiWorkers || []).map((aw) => {
      const uid = aw.userId || aw.user_id || aw.id;
      const ratingStat = workerRatingMap.get(uid) || workerRatingMap.get(aw.id);
      const isSuspended = Boolean(aw.is_suspended || aw.status === "SUSPENDED");
      const availabilityStatus: "AVAILABLE" | "UNAVAILABLE" =
        aw.availability_status === "UNAVAILABLE" ? "UNAVAILABLE" : "AVAILABLE";

      return {
        id: aw.id,
        userId: uid,
        name: aw.fullName || aw.name || "Teknisi",
        employeeCode: aw.employeeId || aw.workerCode || "-",
        email: aw.email || "-",
        phone: aw.phone || "-",
        status: isSuspended ? "SUSPENDED" : aw.status || "ACTIVE",
        isOnline: Boolean(aw.isOnline ?? (availabilityStatus === "AVAILABLE" && aw.status === "ACTIVE" && !isSuspended)),
        availabilityStatus,
        availabilityUpdatedAt: aw.availability_updated_at ?? null,
        isGpsTracking: Boolean(aw.is_gps_tracking),
        lastGpsLat: aw.last_gps_lat ?? null,
        lastGpsLng: aw.last_gps_lng ?? null,
        lastGpsAccuracyM: aw.last_gps_accuracy_m ?? null,
        lastGpsAddress: aw.last_gps_address ?? null,
        lastGpsUpdatedAt: aw.last_gps_updated_at ?? null,
        todayCheckin: aw.today_checkin ?? null,
        isSuspended,
        suspendedUntil: aw.suspended_until ?? null,
        suspensionReason: aw.suspension_reason ?? null,
        completedJobs: Number(aw.completedJobs || 0),
        customerRating: ratingStat ? Number(ratingStat.average_rating) : Number(aw.rating || 0),
        reviewCount: ratingStat ? Number(ratingStat.total_reviews) : 0,
        skills: aw.skills && aw.skills.length > 0 ? aw.skills : [aw.position || "Teknisi Lapangan"],
        vehicleNumber: aw.vehicleNumber || "-",
        lastLoginAt: aw.lastLoginAt,
        createdAt: aw.createdAt,
        raw: aw,
      };
    });
  }, [apiWorkers, workerRatingMap]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((row) => {
      if (statusFilter === "SUSPENDED" && !row.isSuspended) return false;
      if (statusFilter === "DEACTIVATED" && row.status !== "DEACTIVATED") return false;
      if (statusFilter === "ACTIVE" && (row.isSuspended || row.status !== "ACTIVE")) return false;
      if (!q) return true;
      return (
        row.name.toLowerCase().includes(q) ||
        row.employeeCode.toLowerCase().includes(q) ||
        row.email.toLowerCase().includes(q) ||
        row.phone.toLowerCase().includes(q)
      );
    });
  }, [rows, statusFilter, searchQuery]);

  const counts = useMemo(() => {
    const suspended = rows.filter((r) => r.isSuspended).length;
    const deactivated = rows.filter((r) => r.status === "DEACTIVATED").length;
    const active = rows.filter((r) => !r.isSuspended && r.status === "ACTIVE").length;
    const lowRated = rows.filter((r) => r.reviewCount > 0 && r.customerRating < 3.0).length;
    const availableCount = rows.filter(
      (r) => !r.isSuspended && r.status === "ACTIVE" && r.availabilityStatus === "AVAILABLE"
    ).length;
    const gpsActiveCount = rows.filter(
      (r) =>
        (r.lastGpsLat !== null && r.lastGpsLng !== null) ||
        (r.todayCheckin !== null &&
          Number.isFinite(r.todayCheckin.latitude) &&
          Number.isFinite(r.todayCheckin.longitude))
    ).length;
    return {
      total: rows.length,
      active,
      suspended,
      deactivated,
      lowRated,
      availableCount,
      gpsActiveCount,
    };
  }, [rows]);

  const gpsActiveWorkers = useMemo(
    () =>
      rows
        .map((r) => {
          const hasLiveGps = r.lastGpsLat !== null && r.lastGpsLng !== null;
          const hasCheckinGps =
            r.todayCheckin !== null &&
            Number.isFinite(r.todayCheckin.latitude) &&
            Number.isFinite(r.todayCheckin.longitude);
          if (!hasLiveGps && !hasCheckinGps) return null;
          return {
            worker: r,
            lat: hasLiveGps ? r.lastGpsLat! : r.todayCheckin!.latitude,
            lng: hasLiveGps ? r.lastGpsLng! : r.todayCheckin!.longitude,
            address: hasLiveGps
              ? r.lastGpsAddress || "Lokasi GPS Terverifikasi"
              : r.todayCheckin!.location_label || "Lokasi Check-In Hari Ini",
            accuracyM: hasLiveGps ? r.lastGpsAccuracyM : r.todayCheckin!.accuracy_m,
            updatedAt: hasLiveGps ? r.lastGpsUpdatedAt : r.todayCheckin!.checked_in_at,
            isLiveTracking: Boolean(r.isGpsTracking && hasLiveGps),
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null),
    [rows]
  );

  const radarOverviewMarkers: OsmMapMarker[] = useMemo(
    () =>
      gpsActiveWorkers.map(({ worker, lat, lng, isLiveTracking }) => ({
        id: worker.id,
        lat,
        lng,
        label: worker.name,
        tone: isLiveTracking ? "success" : "primary",
        pulse: isLiveTracking,
      })),
    [gpsActiveWorkers]
  );

  const earliestCheckinTime =
    attendanceSettings.worker_checkin_earliest_time ||
    computeEarliestCheckinTime(attendanceSettings.worker_checkin_time || "08:30", 60);
  const previewModalEarliestTime = computeEarliestCheckinTime(checkinTimeInput || "08:30", 60);

  const handleSaveAttendanceSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingAttendanceSettings(true);
    try {
      const res = await providerAttendanceApi.updateSettings({
        worker_checkin_time: checkinTimeInput,
        worker_checkin_grace_minutes: Number(graceMinutesInput) || 0,
      });
      if (res?.data) {
        setAttendanceSettings(res.data);
      }
      setShowAttendanceSettingsModal(false);
      const savedEarliest =
        res?.data?.worker_checkin_earliest_time ||
        computeEarliestCheckinTime(checkinTimeInput, 60);
      showToast(
        `Batas jam check-in teknisi disimpan (${checkinTimeInput} WIB, buka mulai ${savedEarliest} WIB, toleransi ${graceMinutesInput} menit).`
      );
      if (activeTab === "ATTENDANCE") {
        void loadAttendanceRecap(attendanceMonth, attendanceYear);
      }
    } catch (err: any) {
      showToast(err?.message || "Gagal menyimpan batas jam check-in.", "error");
    } finally {
      setIsSavingAttendanceSettings(false);
    }
  };

  const handleOpenSuspend = (worker: UnifiedTechnicianRow) => {
    setSuspendTarget(worker);
    setSuspendDurationMode("7");
    setSuspendCustomDate("");
    setSuspendReason(
      worker.reviewCount > 0 && worker.customerRating < 3.0
        ? `Evaluasi kinerja: rata-rata rating pelanggan ${worker.customerRating.toFixed(1)} bintang.`
        : ""
    );
  };

  const handleConfirmSuspend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!suspendTarget) return;
    if (suspendReason.trim().length < 5) {
      showToast("Alasan penangguhan minimal 5 karakter.", "error");
      return;
    }
    if (suspendDurationMode === "CUSTOM" && !suspendCustomDate) {
      showToast("Pilih tanggal berakhir penangguhan.", "error");
      return;
    }

    setIsSubmittingSuspend(true);
    try {
      const payload =
        suspendDurationMode === "CUSTOM"
          ? {
              suspended_until: new Date(`${suspendCustomDate}T23:59:59`).toISOString(),
              reason: suspendReason.trim(),
            }
          : {
              duration_days: Number(suspendDurationMode),
              reason: suspendReason.trim(),
            };

      await providerApi.suspendWorker(suspendTarget.id, payload);
      showToast(`Akun teknisi ${suspendTarget.name} berhasil ditangguhkan.`);
      setSuspendTarget(null);
      setSelectedWorker(null);
      await loadDirectoryData();
    } catch (err: any) {
      showToast(err?.message || "Gagal menangguhkan akun teknisi.", "error");
    } finally {
      setIsSubmittingSuspend(false);
    }
  };

  const handleReactivateWorker = async (worker: UnifiedTechnicianRow) => {
    try {
      await providerApi.reactivateWorker(worker.id, {
        reason: "Akses teknisi dipulihkan oleh pemilik bengkel.",
      });
      showToast(`Akses teknisi ${worker.name} berhasil dipulihkan.`);
      setSelectedWorker(null);
      await loadDirectoryData();
    } catch (err: any) {
      showToast(err?.message || "Gagal memulihkan akses teknisi.", "error");
    }
  };

  const handleDeactivateWorker = async (worker: UnifiedTechnicianRow) => {
    if (!confirm(`Nonaktifkan permanen teknisi ${worker.name}?`)) return;
    try {
      await providerApi.deactivateWorker(worker.id);
      showToast(`Teknisi ${worker.name} telah dinonaktifkan.`);
      setSelectedWorker(null);
      await loadDirectoryData();
    } catch (err: any) {
      showToast(err?.message || "Gagal menonaktifkan teknisi.", "error");
    }
  };

  const handleCreateWorker = async (e: React.FormEvent) => {
    e.preventDefault();
    setStep1Error(null);
    if (!workerName.trim() || !workerPhone.trim() || !workerEmail.trim()) {
      setStep1Error("Harap lengkapi nama lengkap, nomor telepon, dan alamat email teknisi.");
      return;
    }
    setIsSubmittingWorker(true);
    try {
      const res = await providerApi.createWorker({
        fullName: workerName.trim(),
        email: workerEmail.trim(),
        phone: workerPhone.trim(),
        employeeId: workerEmployeeId.trim() || undefined,
        position: "Teknisi Lapangan",
        skills: ["Teknisi Lapangan"],
        specialization: ["Teknisi Lapangan"],
      });

      addWorker({
        providerId: currentProviderId,
        providerName,
        name: workerName.trim(),
        phone: workerPhone.trim(),
        email: workerEmail.trim(),
        rating: 5.0,
        completedJobs: 0,
        skills: ["Teknisi Lapangan"],
        isOnline: true,
        currentLocation: { lat: -6.2, lng: 106.8, address: "Bengkel Pusat" },
        vehicleNumber: "Operasional",
      });

      const resData = (res as any)?.data || res;
      const rawToken =
        resData?.invite_token ||
        resData?.invitation_token ||
        resData?.invitationToken ||
        "";
      const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
      setInvitationModalData({
        workerName: workerName.trim(),
        workerEmail: workerEmail.trim(),
        invitationUrl: rawToken ? `${origin}/auth/invitation?token=${rawToken}` : `${origin}/auth/invitation`,
        invitationPath: `/auth/invitation?token=${rawToken}`,
      });

      setShowAddModal(false);
      setWorkerName("");
      setWorkerPhone("");
      setWorkerEmail("");
      setWorkerEmployeeId("");
      showToast(`Undangan akun teknisi ${workerName.trim()} berhasil dikirim.`);
      await loadDirectoryData();
    } catch (err: any) {
      setStep1Error(err?.message || "Gagal mengundang teknisi baru.");
    } finally {
      setIsSubmittingWorker(false);
    }
  };

  const directoryColumns: DataTableColumn<UnifiedTechnicianRow>[] = [
    {
      key: "name",
      header: "Nama & Kode Teknisi",
      render: (w) => (
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-full bg-[#0F4C81]/10 text-[#0F4C81] font-black text-xs flex items-center justify-center shrink-0">
            {w.name.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="font-bold text-slate-900 truncate">{w.name}</p>
            <p className="font-mono text-[11px] text-slate-500">{w.employeeCode}</p>
          </div>
        </div>
      ),
    },
    {
      key: "contact",
      header: "Kontak",
      render: (w) => (
        <div className="space-y-0.5">
          <p className="font-medium text-slate-800">{w.phone}</p>
          <p className="text-[11px] text-neutral-muted truncate max-w-[160px]">{w.email}</p>
        </div>
      ),
    },
    {
      key: "rating",
      header: "Rating Pelanggan",
      render: (w) => {
        const isLow = w.reviewCount > 0 && w.customerRating < 3.0;
        return (
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5">
              {w.reviewCount > 0 ? (
                <>
                  <Star size={14} weight="fill" className="text-amber-500" aria-hidden="true" />
                  <span className="font-semibold text-neutral-dark tabular-nums">
                    {w.customerRating.toFixed(1)}
                  </span>
                  <span className="text-xs text-neutral-muted">({w.reviewCount} ulasan)</span>
                </>
              ) : (
                <span className="text-xs text-neutral-muted">Belum ada penilaian</span>
              )}
            </div>
            {isLow && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-bold">
                <Warning size={11} weight="fill" />
                <span>Di Bawah Standar</span>
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: "readiness",
      header: "Kesiapan & GPS",
      render: (w) => {
        if (w.status !== "ACTIVE" || w.isSuspended) {
          return <span className="text-[11px] text-neutral-muted">-</span>;
        }
        const isReady = w.availabilityStatus === "AVAILABLE";
        return (
          <div className="space-y-1">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                isReady
                  ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                  : "bg-amber-50 text-amber-800 border-amber-200"
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${isReady ? "bg-emerald-500 animate-pulse" : "bg-amber-500"}`} />
              <span>{isReady ? "Siap Bertugas" : "Istirahat"}</span>
            </span>
            {w.availabilityUpdatedAt && (
              <p className="text-[11px] text-neutral-muted">
                Ubah: {formatTimeWib(w.availabilityUpdatedAt)}
              </p>
            )}
            {w.isGpsTracking && (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0F4C81]">
                <Broadcast size={11} weight="fill" />
                <span>GPS Aktif</span>
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: "status",
      header: "Status Akun",
      render: (w) => {
        if (w.isSuspended) {
          return (
            <div className="space-y-0.5">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200 text-[11px] font-bold">
                <Prohibit size={12} weight="fill" />
                <span>Ditangguhkan</span>
              </span>
              {w.suspendedUntil && (
                <p className="text-[11px] text-rose-600 font-medium">
                  Hingga {formatDateTimeId(w.suspendedUntil)}
                </p>
              )}
            </div>
          );
        }
        if (w.status === "DEACTIVATED") {
          return (
            <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 text-[11px] font-bold">
              Nonaktif
            </span>
          );
        }
        if (w.status === "INVITED" || w.status === "PENDING_ACTIVATION") {
          return (
            <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold">
              Menunggu Aktivasi
            </span>
          );
        }
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold">
            <CheckCircle size={12} weight="fill" />
            <span>Aktif</span>
          </span>
        );
      },
    },
    {
      key: "actions",
      header: "Aksi",
      align: "right",
      render: (w) => (
        <div className="inline-flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          {w.isSuspended ? (
            <button
              type="button"
              onClick={() => handleReactivateWorker(w)}
              className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <ArrowCounterClockwise size={13} weight="bold" />
              <span>Pulihkan</span>
            </button>
          ) : w.status === "ACTIVE" ? (
            <button
              type="button"
              onClick={() => handleOpenSuspend(w)}
              className="px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Prohibit size={13} weight="bold" />
              <span>Tangguhkan</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => setSelectedWorker(w)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Eye size={13} weight="bold" />
            <span>Detail</span>
          </button>
        </div>
      ),
    },
  ];

  const filteredRecap = useMemo(() => {
    const list = technicianRecap?.technicians ?? [];
    const q = recapSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        (t.employee_id && t.employee_id.toLowerCase().includes(q))
    );
  }, [technicianRecap, recapSearch]);

  const recapColumns: DataTableColumn<TechnicianRecapItem>[] = [
    {
      key: "name",
      header: "Nama Teknisi",
      render: (t) => (
        <div>
          <p className="font-bold text-slate-900">{t.name}</p>
          <p className="font-mono text-[11px] text-neutral-muted">{t.employee_id || "-"}</p>
        </div>
      ),
    },
    {
      key: "completed",
      header: "Pengerjaan Selesai",
      align: "center",
      render: (t) => (
        <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 font-bold text-[11px]">
          {t.completed_count}
        </span>
      ),
    },
    {
      key: "diagOnly",
      header: "Hanya Diagnosis",
      align: "center",
      render: (t) => (
        <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 font-bold text-[11px]">
          {t.diagnosis_only_count}
        </span>
      ),
    },
    {
      key: "totalActivities",
      header: "Total Aktivitas",
      align: "center",
      render: (t) => <span className="font-bold text-slate-900">{t.total_activities}</span>,
    },
    {
      key: "workValue",
      header: "Nilai Pekerjaan",
      align: "right",
      render: (t) => (
        <span className="font-bold text-[#0F4C81]">{formatCurrencyIdr(t.total_work_value)}</span>
      ),
    },
    {
      key: "detail",
      header: "Aksi",
      align: "right",
      render: (t) => (
        <button
          type="button"
          onClick={() => setSelectedRecapTechnician(t)}
          className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
        >
          <Eye size={13} weight="bold" />
          <span>Rincian</span>
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6 pb-20 font-body text-slate-900">
      {/* Header & Main Action */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-5 sm:p-6 shadow-servio-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-[#0F4C81] text-white flex items-center justify-center shrink-0">
            <UsersThree size={22} weight="duotone" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold font-heading text-slate-900">
              Manajemen Teknisi
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Pantau daftar teknisi bengkel, penilaian pelanggan, penangguhan akun sementara, dan rekap pekerjaan bulanan.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setCheckinTimeInput(attendanceSettings.worker_checkin_time || "08:30");
              setGraceMinutesInput(Number(attendanceSettings.worker_checkin_grace_minutes ?? 15));
              setShowAttendanceSettingsModal(true);
            }}
            className="h-9 px-3.5 rounded-xl border border-sky-200 bg-sky-50 hover:bg-sky-100 text-xs font-bold text-[#0F4C81] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <SlidersHorizontal size={15} weight="bold" />
            <span>Batas Jam Check-In ({attendanceSettings.worker_checkin_time} WIB)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              void loadDirectoryData();
              if (activeTab === "ATTENDANCE") void loadAttendanceRecap(attendanceMonth, attendanceYear);
            }}
            className="h-9 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowsClockwise size={15} className={isLoadingWorkers ? "animate-spin" : ""} />
            <span>Segarkan</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="h-9 px-4 rounded-xl bg-[#0F4C81] hover:bg-[#0c3c66] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <UserPlus size={15} weight="bold" />
            <span>Undang Teknisi</span>
          </button>
        </div>
      </div>

      {/* 4 Summary Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <span className="text-[11px] font-bold text-slate-500 uppercase">Total Teknisi</span>
          <p className="text-2xl font-black text-slate-900 mt-1">{counts.total}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-servio-sm">
          <span className="text-[11px] font-bold text-emerald-700 uppercase">Teknisi Aktif</span>
          <p className="text-2xl font-black text-emerald-900 mt-1">{counts.active}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-servio-sm">
          <span className="text-[11px] font-bold text-amber-800 uppercase">Rating &lt; 3,0</span>
          <p className="text-2xl font-black text-amber-900 mt-1">{counts.lowRated}</p>
        </div>
        <div className="bg-white rounded-2xl border border-rose-200 bg-rose-50/40 p-4">
          <span className="text-[11px] font-bold text-rose-700 uppercase">Sedang Ditangguhkan</span>
          <p className="text-2xl font-black text-rose-900 mt-1">{counts.suspended}</p>
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 overflow-x-auto scrollbar-none">
        <button
          type="button"
          onClick={() => setActiveTab("DIRECTORY")}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 transition cursor-pointer shrink-0 ${
            activeTab === "DIRECTORY"
              ? "border-[#0F4C81] text-[#0F4C81]"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          Daftar Teknisi ({counts.total})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("ATTENDANCE")}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 transition cursor-pointer shrink-0 inline-flex items-center gap-1.5 ${
            activeTab === "ATTENDANCE"
              ? "border-[#0F4C81] text-[#0F4C81]"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          <CalendarCheck size={14} weight="bold" />
          <span>Kehadiran &amp; Ketepatan Waktu</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("RADAR")}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 transition cursor-pointer shrink-0 inline-flex items-center gap-1.5 ${
            activeTab === "RADAR"
              ? "border-[#0F4C81] text-[#0F4C81]"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          <Broadcast size={14} weight="bold" />
          <span>Radar Lokasi Teknisi</span>
          {counts.gpsActiveCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-black">
              {counts.gpsActiveCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("RECAP")}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 transition cursor-pointer shrink-0 ${
            activeTab === "RECAP"
              ? "border-[#0F4C81] text-[#0F4C81]"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          Rekap Pekerjaan Bulanan
        </button>
      </div>

      {activeTab === "DIRECTORY" ? (
        <DataTable
          columns={directoryColumns}
          data={filteredRows}
          rowKey={(r) => r.id}
          isLoading={isLoadingWorkers && rows.length === 0}
          error={workersError}
          onRetry={loadDirectoryData}
          onRowClick={(r) => setSelectedWorker(r)}
          toolbarLeft={
            <div className="flex items-center gap-2 flex-wrap">
              <div className="relative w-64">
                <MagnifyingGlass
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-muted"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama, kode, atau nomor teknisi..."
                  className="w-full h-9 pl-8 pr-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm font-semibold text-slate-700 cursor-pointer"
              >
                <option value="ALL">Semua Status ({counts.total})</option>
                <option value="ACTIVE">Aktif ({counts.active})</option>
                <option value="SUSPENDED">Ditangguhkan ({counts.suspended})</option>
                <option value="DEACTIVATED">Nonaktif ({counts.deactivated})</option>
              </select>
            </div>
          }
          emptyTitle="Belum ada teknisi terdaftar"
          emptyDescription="Tambahkan dan undang teknisi bengkel Anda agar dapat ditugaskan ke pesanan pelanggan."
        />
      ) : activeTab === "ATTENDANCE" ? (
        <div className="space-y-4">
          {/* Attendance Rule & Period Controls */}
          <div className="bg-white rounded-xl border border-slate-200/90 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-slate-900">Batas Jam Check-In Shift Bengkel:</span>
                <span className="px-2.5 py-0.5 rounded-full bg-sky-50 text-[#0F4C81] border border-sky-200 text-[11px] font-bold">
                  Batas Check-In {attendanceSettings.worker_checkin_time} WIB
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold">
                  Buka {earliestCheckinTime} WIB (H-1 jam)
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-semibold">
                  Toleransi {attendanceSettings.worker_checkin_grace_minutes} menit
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                Teknisi baru dapat check-in mulai 1 jam sebelum batas check-in dengan GPS aktif. Lokasi tercatat otomatis di peta.
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <select
                value={attendanceMonth}
                onChange={(e) => setAttendanceMonth(Number(e.target.value))}
                className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm font-bold text-slate-800 cursor-pointer"
              >
                {MONTH_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
              <select
                value={attendanceYear}
                onChange={(e) => setAttendanceYear(Number(e.target.value))}
                className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm font-bold text-slate-800 cursor-pointer"
              >
                {YEAR_OPTIONS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  setCheckinTimeInput(attendanceSettings.worker_checkin_time || "08:30");
                  setGraceMinutesInput(Number(attendanceSettings.worker_checkin_grace_minutes ?? 15));
                  setShowAttendanceSettingsModal(true);
                }}
                className="h-9 px-3.5 rounded-xl bg-[#0F4C81] hover:bg-[#0c3c66] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <SlidersHorizontal size={14} weight="bold" />
                <span>Ubah Batas Check-In</span>
              </button>
            </div>
          </div>

          {attendanceRecapError && (
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between">
              <span>{attendanceRecapError}</span>
              <button
                type="button"
                onClick={() => loadAttendanceRecap(attendanceMonth, attendanceYear)}
                className="px-3 py-1 rounded-lg bg-white border border-rose-200 font-bold cursor-pointer"
              >
                Coba Lagi
              </button>
            </div>
          )}

          {isLoadingAttendanceRecap ? (
            <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-xs text-slate-500">
              Memuat rekap kehadiran teknisi...
            </div>
          ) : attendanceRecapItems.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-xs text-slate-500">
              Belum ada teknisi aktif atau catatan check-in pada periode ini.
            </div>
          ) : (
            <div className="space-y-3">
              {attendanceRecapItems.map((item) => {
                const isExpanded = Boolean(expandedAttendanceWorkerIds[item.worker_user_id]);
                const isReady = item.availability_status !== "UNAVAILABLE";
                const today = item.today_checkin;

                return (
                  <div
                    key={item.worker_user_id}
                    className="bg-white rounded-xl border border-slate-200/90 p-5 space-y-4 shadow-3xs"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm font-bold text-slate-900">{item.name}</h3>
                          {item.employee_id && (
                            <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                              {item.employee_id}
                            </span>
                          )}
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                              isReady
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-amber-50 text-amber-800 border-amber-200"
                            }`}
                          >
                            {isReady ? "Siap Bertugas" : "Istirahat"}
                          </span>
                        </div>

                        {/* Today check-in */}
                        {today ? (
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 pt-0.5">
                            <span
                              className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                                today.status === "ON_TIME"
                                  ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                  : "bg-amber-50 text-amber-800 border-amber-200"
                              }`}
                            >
                              Hari Ini: {today.status === "ON_TIME" ? "Tepat Waktu" : `Terlambat ${formatLateDuration(today.late_minutes)}`} ({formatTimeWib(today.checked_in_at)})
                            </span>
                            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                              <MapPin size={13} className="text-rose-500 shrink-0" />
                              <span>{today.location_label || `${today.latitude.toFixed(5)}, ${today.longitude.toFixed(5)}`}</span>
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setMapPreviewTarget({
                                  title: `Lokasi Check-In: ${item.name}`,
                                  subtitle: `${today.work_date} • ${formatTimeWib(today.checked_in_at)} • ${
                                    today.location_label || "GPS Terverifikasi"
                                  }`,
                                  lat: today.latitude,
                                  lng: today.longitude,
                                  pulse: true,
                                })
                              }
                              className="text-[11px] font-bold text-[#0F4C81] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                            >
                              <span>Lihat Peta</span>
                              <ArrowUpRight size={11} />
                            </button>
                          </div>
                        ) : (
                          <p className="text-[11px] text-neutral-muted">Belum check-in shift hari ini.</p>
                        )}
                      </div>

                      {/* Accumulated Metrics */}
                      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                        <div className="px-3 py-2 rounded-2xl bg-slate-50 border border-slate-200 text-center min-w-[78px]">
                          <span className="text-[11px] text-slate-500 block">Total Hadir</span>
                          <span className="text-sm font-black text-slate-900">{item.total_check_ins}</span>
                        </div>
                        <div className="px-3 py-2 rounded-2xl bg-emerald-50 border border-emerald-200 text-center min-w-[82px]">
                          <span className="text-[11px] text-emerald-700 block">Tepat Waktu</span>
                          <span className="text-sm font-black text-emerald-900">{item.on_time_count}</span>
                        </div>
                        <div className="px-3 py-2 rounded-2xl bg-amber-50 border border-amber-200 text-center min-w-[78px]">
                          <span className="text-[11px] text-amber-700 block">Terlambat</span>
                          <span className="text-sm font-black text-amber-900">{item.late_count}</span>
                        </div>
                        <div className="px-3 py-2 rounded-2xl bg-sky-50 border border-sky-200 text-center min-w-[90px]">
                          <span className="text-[11px] text-[#0F4C81] block">Ketepatan</span>
                          <span className="text-sm font-black text-[#0F4C81]">{item.punctuality_rate_percent}%</span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedAttendanceWorkerIds((prev) => ({
                              ...prev,
                              [item.worker_user_id]: !prev[item.worker_user_id],
                            }))
                          }
                          className="h-10 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <span>Riwayat ({item.items.length})</span>
                          {isExpanded ? <CaretUp size={13} /> : <CaretDown size={13} />}
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="pt-3 border-t border-slate-100">
                        {item.items.length === 0 ? (
                          <p className="text-xs text-neutral-muted py-2">Tidak ada riwayat check-in pada bulan ini.</p>
                        ) : (
                          <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden">
                            {item.items.map((log) => (
                              <div
                                key={log.id}
                                className="p-3 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                              >
                                <div className="flex items-center gap-2.5 flex-wrap">
                                  <span className="font-mono font-bold text-slate-800">{log.work_date}</span>
                                  <span className="text-slate-600">{formatTimeWib(log.checked_in_at)}</span>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                                      log.status === "ON_TIME"
                                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                        : "bg-amber-50 text-amber-800 border-amber-200"
                                    }`}
                                  >
                                    {log.status === "ON_TIME"
                                      ? "Tepat Waktu"
                                      : `Terlambat ${formatLateDuration(log.late_minutes)}`}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2 text-[11px] text-slate-600">
                                  <MapPin size={13} className="text-rose-500 shrink-0" />
                                  <span>
                                    {log.location_label || "GPS Terverifikasi"} ({log.latitude.toFixed(5)},{" "}
                                    {log.longitude.toFixed(5)})
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setMapPreviewTarget({
                                        title: `Lokasi Check-In: ${item.name}`,
                                        subtitle: `${log.work_date} • ${formatTimeWib(log.checked_in_at)} • ${
                                          log.location_label || "GPS Terverifikasi"
                                        }`,
                                        lat: log.latitude,
                                        lng: log.longitude,
                                      })
                                    }
                                    className="font-bold text-[#0F4C81] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                                  >
                                    <span>Peta</span>
                                    <ArrowUpRight size={11} />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : activeTab === "RADAR" ? (
        <div className="space-y-5">
          <div className="bg-white rounded-xl border border-slate-200/90 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Broadcast size={18} className="text-[#0F4C81]" weight="duotone" />
                <span>Radar Lokasi GPS Teknisi Aktif ({gpsActiveWorkers.length} / {rows.length})</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Menampilkan posisi GPS real-time teknisi yang mengaktifkan berbagi lokasi atau sedang dalam perjalanan OTW.
              </p>
            </div>
            <button
              type="button"
              onClick={refreshRadarWorkers}
              className="h-9 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
            >
              <ArrowsClockwise size={14} className={isLoadingWorkers ? "animate-spin" : ""} />
              <span>Muat Ulang Radar</span>
            </button>
          </div>

          {gpsActiveWorkers.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-10 text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
                <NavigationArrow size={24} />
              </div>
              <h3 className="text-sm font-bold text-slate-900">Belum Ada Teknisi yang Membagikan Lokasi GPS</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Koordinat akan muncul otomatis saat teknisi melakukan check-in shift dengan GPS aktif atau memulai perjalanan menuju pelanggan (OTW).
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {gpsActiveWorkers.length > 0 && (
                <div className="bg-white rounded-xl border border-slate-200/90 overflow-hidden shadow-xs">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900">
                      Peta Sebaran Semua Teknisi ({gpsActiveWorkers.length})
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Klik pin atau geser peta untuk melihat posisi teknisi
                    </span>
                  </div>
                  <OsmLocationMap
                    title="Peta sebaran lokasi semua teknisi"
                    markers={radarOverviewMarkers}
                    className="h-72"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {gpsActiveWorkers.map(({ worker: w, lat, lng, address, accuracyM, updatedAt, isLiveTracking }) => {
                  const isReady = w.availabilityStatus === "AVAILABLE";
                  return (
                    <div
                      key={w.id}
                      className="bg-white rounded-xl border border-slate-200/90 overflow-hidden shadow-xs flex flex-col"
                    >
                      <div className="p-4 border-b border-slate-100 flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-sm font-bold text-slate-900">{w.name}</h3>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                                isReady
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : "bg-amber-50 text-amber-800 border-amber-200"
                              }`}
                            >
                              {isReady ? "Siap Bertugas" : "Istirahat"}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                                isLiveTracking
                                  ? "bg-sky-50 text-[#0F4C81] border-sky-200"
                                  : "bg-slate-100 text-slate-700 border-slate-200"
                              }`}
                            >
                              {isLiveTracking ? "Live GPS" : "Lokasi Check-In"}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">{address}</p>
                          <p className="font-mono text-[11px] text-neutral-muted mt-0.5">
                            {lat.toFixed(6)}, {lng.toFixed(6)}
                            {accuracyM ? ` • ±${accuracyM} m` : ""}
                            {updatedAt ? ` • Diperbarui ${formatTimeWib(updatedAt)}` : ""}
                          </p>
                        </div>
                        <a
                          href={buildOsmLink(lat, lng)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-xl bg-sky-50 text-[#0F4C81] border border-sky-200 hover:bg-sky-100 text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
                        >
                          <span>Buka OSM</span>
                          <ArrowUpRight size={12} weight="bold" />
                        </a>
                      </div>

                      <OsmLocationMap
                        title={`Peta lokasi ${w.name}`}
                        lat={lat}
                        lng={lng}
                        markerLabel={w.name}
                        pulse={isLiveTracking}
                        className="h-56"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Inactive GPS Technicians */}
          {rows.filter((r) => !gpsActiveWorkers.some((g) => g.worker.id === r.id)).length > 0 && (
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Teknisi Belum Memiliki Titik Lokasi GPS
              </h4>
              <div className="flex flex-wrap gap-2">
                {rows
                  .filter((r) => !gpsActiveWorkers.some((g) => g.worker.id === r.id))
                  .map((w) => (
                    <span
                      key={w.id}
                      className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 inline-flex items-center gap-2"
                    >
                      <span className="font-bold text-slate-800">{w.name}</span>
                      <span className="text-[11px] px-1.5 py-0.2 rounded bg-slate-200 text-slate-600">
                        {w.availabilityStatus === "UNAVAILABLE" ? "Istirahat" : "Belum Ada GPS"}
                      </span>
                    </span>
                  ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <DataTable
          columns={recapColumns}
          data={filteredRecap}
          rowKey={(t) => t.worker_id}
          isLoading={isRecapLoading}
          error={recapError}
          onRetry={() => fetchTechnicianRecap(selectedMonth, selectedYear, recapSearch)}
          onRowClick={(t) => setSelectedRecapTechnician(t)}
          toolbarLeft={
            <div className="flex items-center gap-2 flex-wrap">
              <div className="relative w-56">
                <MagnifyingGlass
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-muted"
                />
                <input
                  type="text"
                  value={recapSearch}
                  onChange={(e) => setRecapSearch(e.target.value)}
                  placeholder="Cari nama teknisi..."
                  className="w-full h-9 pl-8 pr-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm"
                />
              </div>
              <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl px-2.5 h-9">
                <CalendarBlank size={14} className="text-neutral-muted" />
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(Number(e.target.value))}
                  className="text-base sm:text-sm font-bold text-slate-800 bg-transparent focus:outline-none cursor-pointer"
                >
                  {MONTH_OPTIONS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm font-bold text-slate-800 cursor-pointer"
              >
                {YEAR_OPTIONS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          }
          emptyTitle="Belum ada catatan pekerjaan di periode ini"
          emptyDescription="Aktivitas teknisi yang telah selesai atau mencapai diagnosis akan muncul pada rekap bulanan."
        />
      )}

      {/* Centered Pop-up Modal: Technician Detail & Controls */}
      <Modal
        isOpen={Boolean(selectedWorker)}
        onClose={() => setSelectedWorker(null)}
        size="lg"
        title={selectedWorker?.name || "Detail Teknisi"}
        description={selectedWorker ? `Kode Teknisi: ${selectedWorker.employeeCode}` : ""}
        footer={
          selectedWorker && (
            <div className="w-full flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setSelectedWorker(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
              >
                Tutup
              </button>
              <div className="flex flex-wrap items-center gap-2">
                {selectedWorker.isSuspended ? (
                  <button
                    type="button"
                    onClick={() => handleReactivateWorker(selectedWorker)}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Pulihkan Akses Login
                  </button>
                ) : selectedWorker.status !== "DEACTIVATED" ? (
                  <button
                    type="button"
                    onClick={() => handleOpenSuspend(selectedWorker)}
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Tangguhkan Akun
                  </button>
                ) : null}

                {selectedWorker.status !== "DEACTIVATED" && (
                  <button
                    type="button"
                    onClick={() => handleDeactivateWorker(selectedWorker)}
                    className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-700 text-xs font-bold text-slate-700 cursor-pointer"
                  >
                    Nonaktifkan Permanen
                  </button>
                )}
              </div>
            </div>
          )
        }
      >
        {selectedWorker && (
          <div className="space-y-4 text-xs">
            {selectedWorker.isSuspended && (
              <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 space-y-1.5 text-rose-900">
                <p className="font-bold flex items-center gap-1.5">
                  <Prohibit size={16} weight="fill" />
                  <span>Akun Teknisi Sedang Ditangguhkan</span>
                </p>
                <p>Berakhir pada: {formatDateTimeId(selectedWorker.suspendedUntil)}</p>
                <p>Alasan: {selectedWorker.suspensionReason || "-"}</p>
              </div>
            )}

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Rating Pelanggan</span>
                <span className="font-bold text-slate-900 inline-flex items-center gap-1">
                  <Star size={14} weight="fill" className="text-amber-400" />
                  {selectedWorker.reviewCount > 0
                    ? `${selectedWorker.customerRating.toFixed(1)} (${selectedWorker.reviewCount} ulasan)`
                    : "Belum ada ulasan"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Nomor Telepon</span>
                <span className="font-bold text-slate-900">{selectedWorker.phone}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Email Akun</span>
                <span className="font-bold text-slate-900">{selectedWorker.email}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Status Kesiapan</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                    selectedWorker.availabilityStatus === "AVAILABLE"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-amber-50 text-amber-800 border-amber-200"
                  }`}
                >
                  {selectedWorker.availabilityStatus === "AVAILABLE" ? "Siap Bertugas" : "Sedang Istirahat"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Check-In Shift Hari Ini</span>
                <span className="font-semibold text-slate-800">
                  {selectedWorker.todayCheckin
                    ? `${formatTimeWib(selectedWorker.todayCheckin.checked_in_at)} (${
                        selectedWorker.todayCheckin.status === "ON_TIME"
                          ? "Tepat Waktu"
                          : `Terlambat ${formatLateDuration(selectedWorker.todayCheckin.late_minutes)}`
                      })`
                    : "Belum Check-In"}
                </span>
              </div>
              {((selectedWorker.lastGpsLat !== null && selectedWorker.lastGpsLng !== null) ||
                selectedWorker.todayCheckin !== null) && (() => {
                const detailLat =
                  selectedWorker.lastGpsLat !== null
                    ? selectedWorker.lastGpsLat
                    : selectedWorker.todayCheckin!.latitude;
                const detailLng =
                  selectedWorker.lastGpsLng !== null
                    ? selectedWorker.lastGpsLng
                    : selectedWorker.todayCheckin!.longitude;
                const detailAddr =
                  selectedWorker.lastGpsAddress ||
                  selectedWorker.todayCheckin?.location_label ||
                  `${detailLat.toFixed(5)}, ${detailLng.toFixed(5)}`;
                return (
                  <div className="space-y-2 pt-2 border-t border-slate-200">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500 font-semibold">Lokasi GPS Teknisi</span>
                      <a
                        href={buildOsmLink(detailLat, detailLng)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-bold text-[#0F4C81] hover:underline inline-flex items-center gap-1"
                      >
                        <span>{detailAddr}</span>
                        <ArrowUpRight size={12} />
                      </a>
                    </div>
                    <div className="rounded-xl overflow-hidden border border-slate-200">
                      <OsmLocationMap
                        title={`Peta lokasi ${selectedWorker.name}`}
                        lat={detailLat}
                        lng={detailLng}
                        markerLabel={selectedWorker.name}
                        pulse={selectedWorker.isGpsTracking}
                        className="h-44"
                      />
                    </div>
                  </div>
                );
              })()}
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Terakhir Masuk</span>
                <span className="font-semibold text-slate-700">
                  {formatDateTimeId(selectedWorker.lastLoginAt)}
                </span>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Centered Pop-up Modal: Monthly Recap Details */}
      <Modal
        isOpen={Boolean(selectedRecapTechnician)}
        onClose={() => setSelectedRecapTechnician(null)}
        size="xl"
        title={selectedRecapTechnician ? `Rincian Kerja ${selectedRecapTechnician.name}` : "Rincian"}
        description={`${MONTH_OPTIONS.find((m) => m.value === selectedMonth)?.label || ""} ${selectedYear}`}
        footer={
          <div className="w-full flex justify-end">
            <button
              type="button"
              onClick={() => setSelectedRecapTechnician(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
            >
              Tutup
            </button>
          </div>
        }
      >
        {selectedRecapTechnician && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                <span className="text-[11px] text-emerald-700 block">Selesai Tuntas</span>
                <span className="text-lg font-black text-emerald-900">
                  {selectedRecapTechnician.completed_count}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                <span className="text-[11px] text-amber-700 block">Hanya Diagnosis</span>
                <span className="text-lg font-black text-amber-900">
                  {selectedRecapTechnician.diagnosis_only_count}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-sky-50 border border-sky-200">
                <span className="text-[11px] text-[#0F4C81] block">Nilai Layanan</span>
                <span className="text-sm font-black text-slate-900">
                  {formatCurrencyIdr(selectedRecapTechnician.total_work_value)}
                </span>
              </div>
            </div>

            <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden">
              {(selectedRecapTechnician.orders || []).length === 0 ? (
                <p className="p-6 text-center text-slate-500">Belum ada riwayat pesanan pada periode ini.</p>
              ) : (
                selectedRecapTechnician.orders.map((ord) => (
                  <div key={ord.order_id} className="p-3.5 bg-white flex items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-slate-900">
                        #{ord.order_no} • {ord.service_title}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {ord.activity_label} • {ord.completion_date}
                      </p>
                    </div>
                    <span className="font-bold text-slate-900 shrink-0">
                      {formatCurrencyIdr(ord.order_value)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Timed Manual Suspension Modal */}
      <Modal
        isOpen={Boolean(suspendTarget)}
        onClose={() => setSuspendTarget(null)}
        title={`Tangguhkan Akun Teknisi${suspendTarget ? `: ${suspendTarget.name}` : ""}`}
        size="md"
      >
        {suspendTarget && (
          <form onSubmit={handleConfirmSuspend} className="space-y-4 text-xs">
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900">
              Selama masa penangguhan aktif, teknisi tidak dapat masuk ke akun maupun menerima penugasan servis baru.
            </div>

            <div className="space-y-1.5">
              <label className="font-bold text-slate-800 block">Durasi Penangguhan</label>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                {(
                  [
                    { id: "3", label: "3 Hari" },
                    { id: "7", label: "7 Hari" },
                    { id: "14", label: "14 Hari" },
                    { id: "30", label: "30 Hari" },
                    { id: "CUSTOM", label: "Tanggal" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSuspendDurationMode(opt.id)}
                    className={`py-2 px-2 rounded-xl border font-bold transition cursor-pointer ${
                      suspendDurationMode === opt.id
                        ? "bg-rose-600 text-white border-rose-600"
                        : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {suspendDurationMode === "CUSTOM" && (
              <div className="space-y-1.5">
                <label className="font-bold text-slate-800 block">
                  Berakhir Pada Tanggal <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  required
                  min={new Date().toISOString().split("T")[0]}
                  value={suspendCustomDate}
                  onChange={(e) => setSuspendCustomDate(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-base sm:text-sm font-semibold"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="font-bold text-slate-800 block">
                Alasan Penangguhan <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={3}
                required
                value={suspendReason}
                onChange={(e) => setSuspendReason(e.target.value)}
                placeholder="Contoh: Rating pelanggan di bawah batas standar bengkel, perlu pembinaan ulang."
                className="text-base sm:text-sm w-full p-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <Button variant="outline" size="sm" onClick={() => setSuspendTarget(null)}>
                Batal
              </Button>
              <button
                type="submit"
                disabled={isSubmittingSuspend}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold cursor-pointer"
              >
                {isSubmittingSuspend ? "Memproses..." : "Konfirmasi Penangguhan"}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Invite Worker Modal */}
      <Modal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Undang Teknisi Baru"
        size="md"
      >
        <form onSubmit={handleCreateWorker} className="space-y-4 text-xs">
          {step1Error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold flex items-center gap-2">
              <X size={14} weight="bold" />
              <span>{step1Error}</span>
            </div>
          )}
          <div className="space-y-1.5">
            <label className="font-bold text-slate-800 block">
              Nama Lengkap Teknisi <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={workerName}
              onChange={(e) => setWorkerName(e.target.value)}
              required
              placeholder="Contoh: Budi Santoso"
              className="text-base sm:text-sm w-full h-10 px-3 rounded-xl border border-slate-200"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="font-bold text-slate-800 block">
                Nomor Telepon <span className="text-rose-500">*</span>
              </label>
              <input
                type="tel"
                value={workerPhone}
                onChange={(e) => setWorkerPhone(e.target.value)}
                required
                placeholder="0812-xxxx-xxxx"
                className="text-base sm:text-sm w-full h-10 px-3 rounded-xl border border-slate-200"
              />
            </div>
            <div className="space-y-1.5">
              <label className="font-bold text-slate-800 block">
                Email Teknisi <span className="text-rose-500">*</span>
              </label>
              <input
                type="email"
                value={workerEmail}
                onChange={(e) => setWorkerEmail(e.target.value)}
                required
                placeholder="teknisi@servio.id"
                className="text-base sm:text-sm w-full h-10 px-3 rounded-xl border border-slate-200"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="font-bold text-slate-800 block">Kode Karyawan (Opsional)</label>
            <input
              type="text"
              value={workerEmployeeId}
              onChange={(e) => setWorkerEmployeeId(e.target.value)}
              placeholder="Otomatis jika dikosongkan"
              className="text-base sm:text-sm w-full h-10 px-3 rounded-xl border border-slate-200"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button variant="outline" size="sm" onClick={() => setShowAddModal(false)}>
              Batal
            </Button>
            <button
              type="submit"
              disabled={isSubmittingWorker}
              className="px-4 py-2 rounded-xl bg-[#0F4C81] hover:bg-[#0c3c66] text-white font-bold cursor-pointer disabled:opacity-50"
            >
              {isSubmittingWorker ? "Mengirim..." : "Kirim Undangan"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Invitation Link Modal */}
      <Modal
        isOpen={Boolean(invitationModalData)}
        onClose={() => setInvitationModalData(null)}
        title="Tautan Undangan Teknisi Siap"
        size="md"
      >
        {invitationModalData && (
          <div className="space-y-4 text-xs">
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900">
              Undangan aktivasi untuk <strong>{invitationModalData.workerName}</strong> (
              {invitationModalData.workerEmail}) telah dibuat.
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 font-mono text-[11px] break-all">
              <span>{invitationModalData.invitationUrl}</span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(invitationModalData.invitationUrl);
                  setInvitationModalData((p) => (p ? { ...p, copied: true } : null));
                }}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-bold shrink-0 inline-flex items-center gap-1 cursor-pointer"
              >
                {invitationModalData.copied ? (
                  <Check size={13} className="text-emerald-600" />
                ) : (
                  <Copy size={13} />
                )}
                <span>{invitationModalData.copied ? "Disalin" : "Salin"}</span>
              </button>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-amber-800 bg-amber-50 p-3 rounded-xl border border-amber-200">
              <ShieldCheck size={16} weight="fill" className="shrink-0" />
              <span>Teknisi menetapkan kata sandi mandiri melalui tautan aktivasi tersebut.</span>
            </div>
          </div>
        )}
      </Modal>

      {/* Attendance Settings Modal */}
      <Modal
        isOpen={showAttendanceSettingsModal}
        onClose={() => setShowAttendanceSettingsModal(false)}
        title="Batas Jam Check-In Teknisi"
        description="Tentukan batas jam check-in harian dan toleransi keterlambatan (WIB). Teknisi baru dapat check-in mulai 1 jam sebelumnya."
        size="sm"
      >
        <form onSubmit={handleSaveAttendanceSettings} className="space-y-4 text-xs">
          <div className="space-y-1.5">
            <label className="font-bold text-slate-800 block">
              Batas Jam Check-In (WIB) <span className="text-rose-500">*</span>
            </label>
            <input
              type="time"
              required
              value={checkinTimeInput}
              onChange={(e) => setCheckinTimeInput(e.target.value)}
              className="text-base sm:text-sm w-full h-10 px-3 rounded-xl border border-slate-200 font-semibold"
            />
            <p className="text-[11px] text-emerald-700 font-medium bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">
              Check-in dibuka mulai pukul <strong>{previewModalEarliestTime} WIB</strong> (H-1 jam sebelum batas check-in) dan wajib menyalakan GPS.
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="font-bold text-slate-800 block">
              Toleransi Keterlambatan (Menit, 0–120) <span className="text-rose-500">*</span>
            </label>
            <input
              type="number"
              min={0}
              max={120}
              required
              value={graceMinutesInput}
              onChange={(e) => setGraceMinutesInput(Number(e.target.value))}
              className="text-base sm:text-sm w-full h-10 px-3 rounded-xl border border-slate-200 font-semibold"
            />
            <p className="text-[11px] text-slate-500">
              Teknisi yang check-in setelah batas jam check-in + toleransi akan otomatis tercatat sebagai Terlambat.
            </p>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowAttendanceSettingsModal(false)}
            >
              Batal
            </Button>
            <button
              type="submit"
              disabled={isSavingAttendanceSettings}
              className="px-4 py-2 rounded-xl bg-[#0F4C81] hover:bg-[#0c3c66] text-white font-bold cursor-pointer disabled:opacity-50"
            >
              {isSavingAttendanceSettings ? "Menyimpan..." : "Simpan Batas Check-In"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Inline Map Preview Modal for Attendance Check-In Locations */}
      <Modal
        isOpen={Boolean(mapPreviewTarget)}
        onClose={() => setMapPreviewTarget(null)}
        title={mapPreviewTarget?.title || "Peta Lokasi Teknisi"}
        description={mapPreviewTarget?.subtitle || ""}
        size="lg"
        footer={
          mapPreviewTarget && (
            <div className="w-full flex items-center justify-between gap-2">
              <a
                href={buildOsmLink(mapPreviewTarget.lat, mapPreviewTarget.lng)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-bold text-[#0F4C81] hover:underline inline-flex items-center gap-1"
              >
                <span>Buka di OpenStreetMap</span>
                <ArrowUpRight size={13} />
              </a>
              <button
                type="button"
                onClick={() => setMapPreviewTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          )
        }
      >
        {mapPreviewTarget && (
          <div className="space-y-2">
            <div className="rounded-xl overflow-hidden border border-slate-200">
              <OsmLocationMap
                title={mapPreviewTarget.title}
                lat={mapPreviewTarget.lat}
                lng={mapPreviewTarget.lng}
                markerLabel={mapPreviewTarget.title.replace("Lokasi Check-In: ", "")}
                pulse={mapPreviewTarget.pulse}
                className="h-80"
              />
            </div>
            <p className="font-mono text-[11px] text-slate-500">
              Koordinat GPS: {mapPreviewTarget.lat.toFixed(6)}, {mapPreviewTarget.lng.toFixed(6)}
            </p>
          </div>
        )}
      </Modal>

      {toast && (
        <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />
      )}
    </div>
  );
}
