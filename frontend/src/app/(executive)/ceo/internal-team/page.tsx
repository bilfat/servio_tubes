"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useAutoRefresh } from "@/hooks/useAutoRefresh";
import {
  internalAccountApi,
  InternalAccountSummary,
  InternalAccountDetail,
  InternalEmployment,
  opsApi,
} from "@/lib/servioApi";
import { Toast } from "@/components/feedback/Toast";
import { TeamKycDecisionModal } from "@/components/features/executive/internal-team/TeamKycDecisionModal";
import { TeamMemberActionModals } from "@/components/features/executive/internal-team/TeamMemberActionModals";
import { TeamMemberDetailModal } from "@/components/features/executive/internal-team/TeamMemberDetailModal";
import {
  Users,
  UserPlus,
  ShieldCheck,
  CheckCircle,
  Copy,
  SpinnerGap,
  WarningCircle,
  Buildings,
  EnvelopeSimple,
  Phone,
  IdentificationBadge,
  Trash,
  XCircle,
  Eye,
  EyeSlash,
  Prohibit,
  PencilSimple,
  Info,
  MagnifyingGlass,
  Funnel,
  Briefcase,
  CalendarCheck,
  Clock,
  ArrowRight,
  ShieldWarning,
  Check,
  X,
  IdentificationCard,
  User,
  Link as LinkIcon,
  FileText,
  ArrowsOutSimple,
} from "@phosphor-icons/react";

export default function CeoInternalTeamPage() {
  const [stats, setStats] = useState({
    adminOperations: 0,
    financeOperations: 0,
    customerSupport: 0,
    totalStaff: 0,
    operationalReady: 0,
    onboardingActive: 0,
  });

  const [accounts, setAccounts] = useState<InternalAccountSummary[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [employmentFilter, setEmploymentFilter] = useState("ALL");
  const [readinessFilter, setReadinessFilter] = useState("ALL");

  // Deletion modal
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    name: string;
    employeeId: string;
    role: string;
    department: string;
    email: string;
  } | null>(null);

  // Staff Invitation Link Copy states
  const [copyingInviteId, setCopyingInviteId] = useState<string | null>(null);
  const [copiedInviteId, setCopiedInviteId] = useState<string | null>(null);
  const [resendingInviteId, setResendingInviteId] = useState<string | null>(null);
  const [cancellingInviteId, setCancellingInviteId] = useState<string | null>(null);
  const [staffInviteUrl, setStaffInviteUrl] = useState<Record<string, string>>({});

  // Status Deactivation/Activation Modal state
  const [statusTarget, setStatusTarget] = useState<{
    member: {
      id: string;
      name: string;
      employeeId: string;
      role: string;
      department: string;
      email: string;
      status: string;
    };
    nextStatus: "ACTIVE" | "SUSPENDED";
  } | null>(null);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);

  // Offboard Modal state
  const [offboardTarget, setOffboardTarget] = useState<InternalAccountSummary | null>(null);
  const [offboardingId, setOffboardingId] = useState<string | null>(null);
  const [offboardReason, setOffboardReason] = useState("");

  // Detail Modal state
  const [detailModalId, setDetailModalId] = useState<string | null>(null);
  const [detailData, setDetailData] = useState<InternalAccountDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Edit Employment Modal state
  const [editTarget, setEditTarget] = useState<InternalAccountSummary | null>(null);
  const [editFormData, setEditFormData] = useState({
    department: "",
    position: "",
    employmentType: "FULL_TIME",
    startDate: "",
  });
  const [updatingEmployment, setUpdatingEmployment] = useState(false);

  // Toast
  const [toast, setToast] = useState<{ message: string; type?: "success" | "error" | "warning" | "info" } | null>(null);

  // Tab State: Tim Internal vs Antrean Pengecekan Berkas (CR-03 CEO Exclusive)
  const [activeTab, setActiveTab] = useState<"TEAM" | "EMPLOYEE_KYC">("TEAM");
  const [kycQueue, setKycQueue] = useState<any[]>([]);
  const [loadingKyc, setLoadingKyc] = useState(false);
  const [selectedKycDetail, setSelectedKycDetail] = useState<any | null>(null);
  const [decisionModal, setDecisionModal] = useState<{
    id: string;
    name?: string;
    email?: string;
    action: "APPROVE" | "REQUEST_REVISION" | "REJECT";
  } | null>(null);
  const [decisionReason, setDecisionReason] = useState("");
  const [submittingDecision, setSubmittingDecision] = useState(false);

  // Lightbox state for previewing photos / KTP
  const [imageLightbox, setImageLightbox] = useState<{
    src: string;
    title: string;
    subtitle?: string;
  } | null>(null);

  const fetchKycQueue = useCallback(async (silent: unknown = false) => {
    const isSilent = silent === true;
    if (!isSilent) setLoadingKyc(true);
    try {
      const res = await opsApi.getCeoVerifications();
      if (res.data) {
        const list = Array.isArray(res.data) ? res.data : (res.data as any)?.items || [];
        setKycQueue(list);
      }
    } catch {
      // Safe fallback
    } finally {
      if (!isSilent) setLoadingKyc(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === "EMPLOYEE_KYC") {
      void fetchKycQueue(false);
    }
  }, [activeTab, fetchKycQueue]);

  const handleExecuteKycDecision = async () => {
    if (!decisionModal) return;
    if ((decisionModal.action === "REQUEST_REVISION" || decisionModal.action === "REJECT") && !decisionReason.trim()) {
      setToast({
        message: "Alasan wajib diisi saat meminta revisi atau menolak berkas staf.",
        type: "error",
      });
      return;
    }

    setSubmittingDecision(true);
    try {
      const res = await opsApi.ceoKycDecision(
        decisionModal.id,
        decisionModal.action,
        decisionReason || "Disetujui oleh CEO"
      );
      if (!res.data && res.message) {
        setToast({ message: res.message, type: "error" });
      } else {
        const actionLabel =
          decisionModal.action === "APPROVE"
            ? "disetujui"
            : decisionModal.action === "REQUEST_REVISION"
              ? "diminta revisi"
              : "ditolak";
        setToast({
          message: `Verifikasi Pengecekan Berkas ${decisionModal.name ? `untuk ${decisionModal.name}` : ""} berhasil ${actionLabel}.`,
          type: "success",
        });
        setDecisionModal(null);
        setDecisionReason("");
        await fetchKycQueue();
        await fetchAccounts();
      }
    } catch (err: unknown) {
      const error = err as Error & { message?: string };
      setToast({ message: error.message || "Gagal memproses keputusan verifikasi.", type: "error" });
    } finally {
      setSubmittingDecision(false);
    }
  };

  // Add Account Modal
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({
    fullName: "",
    employeeId: "",
    email: "",
    phone: "",
    role: "ADMIN_OPERATIONS" as "ADMIN_OPERATIONS" | "FINANCE_PAYMENT_OPS" | "CUSTOMER_SUPPORT",
    department: "Operations",
    position: "Operations Administrator",
    employmentType: "FULL_TIME" as "FULL_TIME" | "PART_TIME" | "CONTRACT" | "INTERN",
    startDate: new Date().toISOString().split("T")[0],
  });
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdInvite, setCreatedInvite] = useState<{
    token: string;
    url: string;
    name: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  // Dynamic preview for role-based auto-generated Employee ID
  // e.g. ADMIN -> ADM-BUDI-[AUTO], FINANCE -> FNC-BUDI-[AUTO], SUPPORT -> CS-BUDI-[AUTO]
  const previewEmployeeId = useMemo(() => {
    const roleUpper = formData.role.toUpperCase();
    const rolePrefix = roleUpper.includes("ADMIN")
      ? "ADM"
      : roleUpper.includes("FINANCE")
        ? "FNC"
        : roleUpper.includes("SUPPORT") || roleUpper.includes("CS")
          ? "CS"
          : "STF";

    const firstWord = formData.fullName.trim() ? formData.fullName.trim().split(/\s+/)[0] : "STAF";
    const cleanName = firstWord.replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 8) || "STAF";

    return `${rolePrefix}-${cleanName}-[AUTO]`;
  }, [formData.role, formData.fullName]);

  const fetchAccounts = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const filters: Record<string, string> = {};
      if (search.trim()) filters.search = search.trim();
      if (roleFilter !== "ALL") filters.role = roleFilter;
      if (employmentFilter !== "ALL") filters.employmentStatus = employmentFilter;
      if (readinessFilter !== "ALL") filters.readiness = readinessFilter;

      const res = await internalAccountApi.getAccounts(filters);
      if (res.data) {
        setStats({
          totalStaff: res.data.stats.totalStaff || res.data.stats.total || 0,
          adminOperations: res.data.stats.adminOperations || 0,
          financeOperations: res.data.stats.financeOperations || 0,
          customerSupport: res.data.stats.customerSupport || 0,
          operationalReady: res.data.stats.operationalReady || res.data.stats.ready || 0,
          onboardingActive: res.data.stats.onboardingActive || res.data.stats.onboarding || 0,
        });

        const rawList = res.data.accounts || (res.data as any).items || [];
        const normalized = rawList.map((acc: any) => ({
          ...acc,
          role: typeof acc.role === "object" && acc.role ? acc.role : {
            code: acc.role || acc.roleCode || "STAFF",
            name: acc.role || acc.roleCode || "STAFF",
          },
        }));
        setAccounts(normalized);
      }
    } catch {
      // Safe fallback
    } finally {
      if (!silent) setLoading(false);
    }
  }, [search, roleFilter, employmentFilter, readinessFilter]);

  useEffect(() => {
    void fetchAccounts(false);
  }, [fetchAccounts]);

  const refreshInternalTeamSilent = useCallback(() => {
    return activeTab === "EMPLOYEE_KYC" ? fetchKycQueue(true) : fetchAccounts(true);
  }, [activeTab, fetchKycQueue, fetchAccounts]);

  useAutoRefresh(refreshInternalTeamSilent, {
    enabled: true,
    intervalMs: 12000,
    minGapMs: 2500,
    paused: showModal || Boolean(decisionModal) || submitting || submittingDecision,
  });

  const handleCopyStaffInvitationLink = async (staffId: string, staffName?: string) => {
    setCopyingInviteId(staffId);
    try {
      const res = await internalAccountApi.getInvitationLink(staffId);
      const inviteUrl =
        res.data?.invitation_url ||
        (typeof window !== "undefined" && res.data?.invitation_token
          ? `${window.location.origin}/auth/invitation?token=${res.data?.invitation_token}`
          : "");

      if (inviteUrl) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(inviteUrl);
        } else if (typeof document !== "undefined") {
          const ta = document.createElement("textarea");
          ta.value = inviteUrl;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand("copy");
          document.body.removeChild(ta);
        }
        setStaffInviteUrl((prev) => ({ ...prev, [staffId]: inviteUrl }));
        setCopiedInviteId(staffId);
        setTimeout(() => setCopiedInviteId(null), 3000);
        setToast({
          message: `Tautan undangan untuk ${staffName || "staf"} berhasil disalin! Silakan berikan kepada staf terkait.`,
          type: "success",
        });
      } else {
        setToast({
          message: "Tautan undangan tidak dapat dibuat. Silakan coba kembali.",
          type: "error",
        });
      }
    } catch (err: unknown) {
      const error = err as Error & { message?: string };
      setToast({
        message: error.message || "Gagal menyalin tautan undangan staf.",
        type: "error",
      });
    } finally {
      setCopyingInviteId(null);
    }
  };

  const handleResendInvitation = async (staffId: string, staffName?: string) => {
    setResendingInviteId(staffId);
    try {
      const res = await internalAccountApi.resendInvitation(staffId);
      if (res.data) {
        setToast({
          message: `Undangan untuk ${staffName || "staf"} berhasil dikirim ulang ke ${res.data.email} via Brevo Transactional Email. Token baru aktif selama 12 jam.`,
          type: "success",
        });
        await fetchAccounts();
      }
    } catch (err: unknown) {
      const error = err as Error & { message?: string };
      setToast({
        message: error.message || "Gagal mengirim ulang undangan staf.",
        type: "error",
      });
    } finally {
      setResendingInviteId(null);
    }
  };

  const handleCancelInvitation = async (staffId: string, staffName?: string) => {
    if (!confirm(`Apakah Anda yakin ingin membatalkan undangan untuk ${staffName || "staf"} ini?`)) {
      return;
    }
    setCancellingInviteId(staffId);
    try {
      await internalAccountApi.cancelInvitation(staffId);
      setToast({
        message: `Undangan untuk ${staffName || "staf"} berhasil dibatalkan. Tautan undangan sebelumnya telah dinonaktifkan.`,
        type: "success",
      });
      await fetchAccounts();
    } catch (err: unknown) {
      const error = err as Error & { message?: string };
      setToast({
        message: error.message || "Gagal membatalkan undangan staf.",
        type: "error",
      });
    } finally {
      setCancellingInviteId(null);
    }
  };

  const handleOpenDetail = async (id: string) => {
    setDetailModalId(id);
    setLoadingDetail(true);
    try {
      const res = await internalAccountApi.getAccount(id);
      if (res.data) {
        setDetailData(res.data);
      }
      try {
        const linkRes = await internalAccountApi.getInvitationLink(id);
        const url = linkRes?.data?.invitation_url;
        if (url) {
          setStaffInviteUrl((prev) => ({ ...prev, [id]: url }));
        }
      } catch {
        // Safe ignore
      }
    } catch (err: unknown) {
      const error = err as Error & { message?: string };
      setToast({
        message: error.message || "Gagal memuat rincian akun staf.",
        type: "error",
      });
      setDetailModalId(null);
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleOpenEdit = (acc: InternalAccountSummary) => {
    setEditTarget(acc);
    setEditFormData({
      department: acc.department || "Operations",
      position: acc.position || "",
      employmentType: acc.employmentType || "FULL_TIME",
      startDate: acc.startDate ? acc.startDate.split("T")[0] : new Date().toISOString().split("T")[0],
    });
  };

  const handleEditEmploymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;

    setUpdatingEmployment(true);
    try {
      await internalAccountApi.updateEmployment(editTarget.id, editFormData);
      await fetchAccounts();
      setToast({
        message: `Konteks pekerjaan ${editTarget.fullName} berhasil diperbarui.`,
        type: "success",
      });
      setEditTarget(null);
    } catch (err: unknown) {
      const error = err as Error & { message?: string };
      setToast({
        message: error.message || "Gagal memperbarui metadata pekerjaan staf.",
        type: "error",
      });
    } finally {
      setUpdatingEmployment(false);
    }
  };

  const handleAddStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await internalAccountApi.createAccount({
        fullName: formData.fullName.trim(),
        employeeId: "", // Auto-generated in database: [Role Prefix]-[Name]-[Random]
        email: formData.email.trim(),
        phone: formData.phone.trim() || undefined,
        roleCode: formData.role,
        department: formData.department.trim(),
        position: formData.position.trim(),
        employmentType: formData.employmentType,
        startDate: formData.startDate,
      });

      const resData = (res as any)?.data || res;
      const rawToken =
        resData?.invitationToken ||
        resData?.invitation_token ||
        resData?.token ||
        "";
      const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
      const fullUrl = rawToken
        ? `${origin}/auth/invitation?token=${rawToken}`
        : resData?.invitationUrl || resData?.invitation_url || `${origin}/auth/invitation`;

      if (resData) {
        setCreatedInvite({
          token: rawToken,
          url: fullUrl,
          name: formData.fullName.trim(),
        });
        setShowModal(false);
        setFormData({
          fullName: "",
          employeeId: "",
          email: "",
          phone: "",
          role: "ADMIN_OPERATIONS",
          department: "Operations",
          position: "Operations Administrator",
          employmentType: "FULL_TIME",
          startDate: new Date().toISOString().split("T")[0],
        });
        await fetchAccounts();
      }
    } catch (err: unknown) {
      const error = err as Error & { message?: string; errors?: Record<string, string[]> };
      if (error.errors && typeof error.errors === "object") {
        const errorDetails = Object.values(error.errors).flat().join(" ");
        setErrorMsg(errorDetails || error.message || "Validasi data formulir gagal.");
      } else {
        setErrorMsg(error.message || "Gagal membuat akun staf.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyLink = () => {
    if (!createdInvite) return;
    navigator.clipboard.writeText(createdInvite.url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleConfirmDeleteStaff = async () => {
    if (!deleteTarget) return;

    setDeletingId(deleteTarget.id);
    try {
      await internalAccountApi.deleteAccount(deleteTarget.id);
      await fetchAccounts();
      setToast({
        message: `Akun staf ${deleteTarget.name} (${deleteTarget.employeeId}) berhasil dihapus permanen dari database.`,
        type: "success",
      });
      setDeleteTarget(null);
    } catch (err: unknown) {
      const error = err as Error & { message?: string };
      setToast({
        message: error.message || "Gagal menghapus akun staf.",
        type: "error",
      });
    } finally {
      setDeletingId(null);
    }
  };

  const handleConfirmStatusChange = async () => {
    if (!statusTarget) return;

    const { member, nextStatus } = statusTarget;
    setUpdatingStatusId(member.id);
    try {
      if (nextStatus === "SUSPENDED") {
        await internalAccountApi.suspendEmployment(member.id, "Ditangguhkan oleh CEO / Eksekutif");
      } else {
        await opsApi.updateStaffStatus(member.id, "ACTIVE");
      }
      await fetchAccounts();
      setToast({
        message: nextStatus === "SUSPENDED"
          ? `Akun staf ${member.name} (${member.employeeId}) berhasil dinonaktifkan sementara (SUSPENDED).`
          : `Akun staf ${member.name} (${member.employeeId}) berhasil diaktifkan kembali (ACTIVE).`,
        type: "success",
      });
      setStatusTarget(null);
    } catch (err: unknown) {
      const error = err as Error & { message?: string };
      setToast({
        message: error.message || "Gagal memperbarui status akun staf.",
        type: "error",
      });
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleConfirmOffboard = async () => {
    if (!offboardTarget) return;

    setOffboardingId(offboardTarget.id);
    try {
      await internalAccountApi.offboardEmployment(offboardTarget.id, offboardReason || "Offboarded by CEO");
      await fetchAccounts();
      setToast({
        message: `Staf ${offboardTarget.fullName} (${offboardTarget.employeeId}) berhasil dioffboard. Riwayat pekerjaan tetap tersimpan.`,
        type: "success",
      });
      setOffboardTarget(null);
      setOffboardReason("");
    } catch (err: unknown) {
      const error = err as Error & { message?: string };
      setToast({
        message: error.message || "Gagal melakukan offboard staf.",
        type: "error",
      });
    } finally {
      setOffboardingId(null);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-primary px-3 py-1 rounded-full bg-sky-light border border-sky">
            Eksekutif & Tata Kelola
          </span>
          <h1 className="text-2xl font-bold font-display text-neutral-dark mt-2">
            Internal Team & Access
          </h1>
          <p className="text-xs text-neutral-slate mt-0.5">
            Kelola akun internal, konteks pekerjaan, onboarding, dan kesiapan operasional (Operational Readiness) sesuai Level 04.
          </p>
        </div>

        <button
          id="btn-add-staff-modal"
          onClick={() => {
            setShowModal(true);
            setCreatedInvite(null);
            setErrorMsg(null);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-white text-xs font-semibold shadow-servio-sm hover:bg-primary-hover transition"
        >
          <UserPlus size={16} />
          <span>+ Add Account</span>
        </button>
      </div>

      {/* Invitation Created Banner */}
      {createdInvite && (
        <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-3 animate-fadeIn">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-emerald-900 font-bold text-xs">
              <CheckCircle size={18} className="text-emerald-600" weight="fill" />
              <span>Undangan Berhasil Dibuat untuk {createdInvite.name}</span>
            </div>
            <button
              onClick={() => setCreatedInvite(null)}
              className="text-xs font-semibold text-emerald-700 hover:underline"
            >
              Tutup
            </button>
          </div>
          <p className="text-xs text-emerald-800">
            Kirimkan token atau tautan aktivasi berikut kepada staf terkait untuk menentukan kata sandi akunnya:
          </p>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={createdInvite.url}
              className="flex-1 px-3 py-2 rounded-xl bg-white border border-emerald-300 text-base sm:text-sm font-mono text-neutral-dark"
            />
            <button
              type="button"
              onClick={handleCopyLink}
              className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition flex items-center gap-1.5 shrink-0"
            >
              {copied ? <CheckCircle size={14} /> : <Copy size={14} />}
              <span>{copied ? "Tersalin!" : "Salin Tautan"}</span>
            </button>
          </div>
        </div>
      )}

      {/* Stat Cards (Level 04 Enhanced) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-servio-sm space-y-1">
          <span className="text-[11px] font-semibold text-neutral-slate uppercase tracking-wider">
            Total Staf
          </span>
          <div className="text-xl font-bold font-display text-neutral-dark">
            {stats.totalStaff}
          </div>
          <span className="text-[11px] text-neutral-muted">Personel terdaftar</span>
        </div>

        <div className="p-3.5 rounded-2xl bg-blue-50/70 border border-blue-200 shadow-servio-sm space-y-1">
          <span className="text-[11px] font-semibold text-blue-800 uppercase tracking-wider">
            Admin Ops
          </span>
          <div className="text-xl font-bold font-display text-blue-900">
            {stats.adminOperations}
          </div>
          <span className="text-[11px] text-blue-700">Verifikasi & kepatuhan</span>
        </div>

        <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 shadow-servio-sm space-y-1">
          <span className="text-[11px] font-semibold text-emerald-800 uppercase tracking-wider">
            Finance Ops
          </span>
          <div className="text-xl font-bold font-display text-emerald-900">
            {stats.financeOperations}
          </div>
          <span className="text-[11px] text-emerald-700">Arus uang & pembayaran</span>
        </div>

        <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200 shadow-servio-sm space-y-1">
          <span className="text-[11px] font-semibold text-amber-800 uppercase tracking-wider">
            CS Support
          </span>
          <div className="text-xl font-bold font-display text-amber-900">
            {stats.customerSupport}
          </div>
          <span className="text-[11px] text-amber-700">Mediasi & tiket</span>
        </div>

        <div className="p-3.5 rounded-2xl bg-sky-light border border-sky shadow-servio-sm space-y-1">
          <span className="text-[11px] font-bold text-primary uppercase tracking-wider flex items-center gap-1">
            <CheckCircle size={12} weight="bold" />
            <span>Ready Ops</span>
          </span>
          <div className="text-xl font-bold font-display text-neutral-dark">
            {stats.operationalReady}
          </div>
          <span className="text-[11px] text-primary">Siap operasional</span>
        </div>

        <div className="p-3.5 rounded-2xl bg-sky-light border border-sky shadow-servio-sm space-y-1">
          <span className="text-[11px] font-semibold text-primary uppercase tracking-wider">
            Onboarding
          </span>
          <div className="text-xl font-bold font-display text-neutral-dark">
            {stats.onboardingActive}
          </div>
          <span className="text-[11px] text-primary">Dalam proses</span>
        </div>
      </div>

      {/* Tab Navigation: Daftar Staf vs Antrean Employee KYC */}
      <div className="flex border-b border-slate-200 gap-2">
        <button
          type="button"
          onClick={() => setActiveTab("TEAM")}
          className={`flex items-center gap-2 px-5 py-3 text-xs font-bold border-b-2 transition -mb-px ${activeTab === "TEAM"
            ? "border-primary text-primary bg-primary/5"
            : "border-transparent text-neutral-slate hover:text-neutral-dark hover:bg-slate-50"
            }`}
        >
          <Users size={16} />
          <span>Daftar Tim Internal</span>
          <span className="px-2 py-0.5 rounded-full text-[11px] bg-slate-100 text-neutral-dark font-mono">
            {accounts.length}
          </span>
        </button>

        <button
          type="button"
          id="tab-employee-kyc-queue"
          onClick={() => setActiveTab("EMPLOYEE_KYC")}
          className={`flex items-center gap-2 px-5 py-3 text-xs font-bold border-b-2 transition -mb-px ${activeTab === "EMPLOYEE_KYC"
            ? "border-primary text-primary bg-sky-light"
            : "border-transparent text-neutral-slate hover:text-neutral-dark hover:bg-slate-50"
            }`}
        >
          <IdentificationBadge size={16} />
          <span>Antrean Pengecekan Berkas</span>
          {kycQueue.filter((k) => k.status === "PENDING" || k.status === "PENDING_REVIEW").length > 0 ? (
            <span className="px-2 py-0.5 rounded-full text-[11px] bg-primary text-white font-bold animate-pulse font-mono">
              {kycQueue.filter((k) => k.status === "PENDING" || k.status === "PENDING_REVIEW").length}
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded-full text-[11px] bg-sky-light text-primary font-mono">
              {kycQueue.length}
            </span>
          )}
        </button>
      </div>

      {activeTab === "TEAM" ? (
        <>
          {/* Filter & Search Bar */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-servio-sm flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <MagnifyingGlass size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-muted" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama, Employee ID, email..."
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm text-neutral-dark focus:outline-none focus:border-primary focus:bg-white transition"
              />
            </div>

            <div className="flex items-center gap-2 flex-wrap text-xs">
              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">
                <Funnel size={14} className="text-slate-500" />
                <span className="text-neutral-slate font-medium">Role:</span>
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  className="bg-transparent font-semibold text-neutral-dark focus:outline-none text-base sm:text-sm"
                >
                  <option value="ALL">Semua</option>
                  <option value="ADMIN_OPERATIONS">Admin Ops</option>
                  <option value="FINANCE_PAYMENT_OPS">Finance Ops</option>
                  <option value="CUSTOMER_SUPPORT">Customer Support</option>
                  <option value="CEO_PRODUCT_OWNER">CEO</option>
                </select>
              </div>

              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">
                <Briefcase size={14} className="text-slate-500" />
                <span className="text-neutral-slate font-medium">Employment:</span>
                <select
                  value={employmentFilter}
                  onChange={(e) => setEmploymentFilter(e.target.value)}
                  className="bg-transparent font-semibold text-neutral-dark focus:outline-none text-base sm:text-sm"
                >
                  <option value="ALL">Semua</option>
                  <option value="ACTIVE">Active</option>
                  <option value="PENDING_START">Pending Start</option>
                  <option value="SUSPENDED">Suspended</option>
                  <option value="OFFBOARDED">Offboarded</option>
                </select>
              </div>

              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">
                <ShieldCheck size={14} className="text-slate-500" />
                <span className="text-neutral-slate font-medium">Readiness:</span>
                <select
                  value={readinessFilter}
                  onChange={(e) => setReadinessFilter(e.target.value)}
                  className="bg-transparent font-semibold text-neutral-dark focus:outline-none text-base sm:text-sm"
                >
                  <option value="ALL">Semua</option>
                  <option value="READY">Ready</option>
                  <option value="NOT_READY">Not Ready</option>
                </select>
              </div>

              {(search || roleFilter !== "ALL" || employmentFilter !== "ALL" || readinessFilter !== "ALL") && (
                <button
                  onClick={() => {
                    setSearch("");
                    setRoleFilter("ALL");
                    setEmploymentFilter("ALL");
                    setReadinessFilter("ALL");
                  }}
                  className="text-xs text-primary font-semibold hover:underline px-2 py-1"
                >
                  Reset Filter
                </button>
              )}
            </div>
          </div>

          {/* Staff Table (Section 77 & 78) */}
          <div className="bg-white rounded-xl border border-slate-200/80 shadow-servio-sm p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-sm font-bold text-neutral-dark">
                  Daftar Staf Internal & Kesiapan Operasional
                </h2>
                <p className="text-[11px] text-neutral-slate">
                  Source of truth: Level 04 Internal Employment & Onboarding.
                </p>
              </div>
              <span className="text-xs text-neutral-slate font-medium">
                {accounts.length} Akun Ditampilkan
              </span>
            </div>

            <div className="overflow-x-auto">
              <table id="table-ceo-staff-list" className="w-full text-left text-xs">
                <thead className="text-[11px] font-bold text-neutral-slate uppercase tracking-wider border-b border-slate-100">
                  <tr>
                    <th className="py-3 px-3">Nama Staf</th>
                    <th className="py-3 px-3">Employee ID</th>
                    <th className="py-3 px-3">Role & Jabatan</th>
                    <th className="py-3 px-3">Email Kantor</th>
                    <th className="py-3 px-3">Password</th>
                    <th className="py-3 px-3">Departemen</th>
                    <th className="py-3 px-3">Onboarding</th>
                    <th className="py-3 px-3">Readiness</th>
                    <th className="py-3 px-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-neutral-slate">
                        <SpinnerGap size={20} className="animate-spin mx-auto text-primary mb-1" />
                        <span>Memuat data staf internal...</span>
                      </td>
                    </tr>
                  ) : accounts.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-neutral-slate">
                        Tidak ada staf internal yang cocok dengan kriteria pencarian/filter.
                      </td>
                    </tr>
                  ) : (
                    accounts.map((member) => (
                      <tr key={member.id} className="hover:bg-slate-50/70 transition">
                        {/* Name */}
                        <td className="py-3 px-3">
                          <div className="font-bold text-neutral-dark">
                            {member.fullName}
                          </div>
                          <div className="text-[11px] text-neutral-muted">
                            Mulai: {member.startDate || "-"}
                          </div>
                        </td>

                        {/* Employee ID */}
                        <td className="py-3 px-3 font-mono text-primary font-medium">
                          {member.employeeId}
                        </td>

                        {/* Role & Position */}
                        <td className="py-3 px-3">
                          <div className="inline-block">
                            <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-lg ${(member.role?.code || (member as any).roleCode || member.role) === "CEO_PRODUCT_OWNER" ? "bg-sky-light text-primary" :
                              (member.role?.code || (member as any).roleCode || member.role) === "ADMIN_OPERATIONS" ? "bg-blue-100 text-blue-800" :
                                (member.role?.code || (member as any).roleCode || member.role) === "FINANCE_PAYMENT_OPS" ? "bg-emerald-100 text-emerald-800" :
                                  "bg-amber-100 text-amber-800"
                              }`}>
                              {member.role?.code || (member as any).roleCode || member.role || "STAFF"}
                            </span>
                          </div>
                          <div className="text-[11px] text-neutral-dark font-medium mt-0.5">
                            {member.position || "-"}
                          </div>
                        </td>

                        {/* Email */}
                        <td className="py-3 px-3 text-neutral-slate">
                          {member.email}
                        </td>

                        {/* Password: CR-03 Wajib hanya menampilkan Belum Dibuat atau Sudah Dibuat */}
                        <td className="py-3 px-3">
                          {(member.password_status === "PENDING_INVITATION" ||
                            (member.employmentStatus as string) === "PENDING" ||
                            (member.employmentStatus as string) === "PENDING_START" ||
                            (member as any).status === "PENDING" ||
                            (member.onboardingStatus as string) === "INVITED") ? (
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold" title="Kata sandi akun staf belum dibuat.">
                              <Clock size={13} className="text-amber-600 shrink-0" weight="bold" />
                              <span>Belum Dibuat</span>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-semibold" title="Kata sandi akun staf telah dibuat.">
                              <CheckCircle size={13} className="text-emerald-600 shrink-0" weight="fill" />
                              <span>Sudah Dibuat</span>
                            </div>
                          )}
                        </td>

                        {/* Department */}
                        <td className="py-3 px-3 text-neutral-slate font-medium">
                          {member.department}
                        </td>

                        {/* Onboarding Status */}
                        <td className="py-3 px-3">
                          <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1 ${member.onboardingStatus === "COMPLETED"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : member.onboardingStatus === "IN_PROGRESS"
                              ? "bg-sky-light text-primary border border-sky"
                              : member.onboardingStatus === "PENDING_REVIEW"
                                ? "bg-sky-light text-primary border border-sky"
                                : member.onboardingStatus === "REVISION_REQUIRED"
                                  ? "bg-amber-50 text-amber-700 border border-amber-200"
                                  : member.onboardingStatus === "REJECTED"
                                    ? "bg-rose-50 text-rose-700 border border-rose-200"
                                    : "bg-slate-100 text-slate-600 border border-slate-200"
                            }`}>
                            {member.onboardingStatus}
                          </span>
                        </td>

                        {/* Operational Readiness Badge */}
                        <td className="py-3 px-3">
                          {member.readiness === "READY" ? (
                            <span className="text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 inline-flex items-center gap-1 shadow-sm">
                              <CheckCircle size={13} weight="fill" className="text-emerald-600" />
                              <span>READY</span>
                            </span>
                          ) : (
                            <span
                              className="text-[11px] font-bold px-2 py-1 rounded-full bg-slate-100 text-slate-600 border border-slate-200 inline-flex items-center gap-1"
                              title={member.readinessReason || "Syarat operasional belum lengkap"}
                            >
                              <Clock size={12} weight="bold" className="text-neutral-muted" />
                              <span>NOT READY</span>
                            </span>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="py-3 px-3 text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            {/* Quick Copy, Resend, Cancel Invitation Link ONLY if status is INVITED and password not yet created */}
                            {((member.onboardingStatus === "INVITED" || member.password_status === "PENDING_INVITATION" || (member as any).status === "PENDING") && (member as any).status !== "ACTIVE" && member.password_status !== "CREATED") && (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  id={`btn-copy-invite-${member.id}`}
                                  onClick={() => handleCopyStaffInvitationLink(member.id, member.fullName)}
                                  disabled={copyingInviteId === member.id}
                                  className="px-2 py-1 rounded-lg border border-sky bg-sky-light text-primary hover:bg-sky-light text-[11px] font-semibold transition inline-flex items-center gap-1 shadow-sm disabled:opacity-50 cursor-pointer"
                                  title="Salin tautan undangan staf agar staf bisa langsung aktivasi jika link hilang"
                                >
                                  {copyingInviteId === member.id ? (
                                    <SpinnerGap size={12} className="animate-spin" />
                                  ) : copiedInviteId === member.id ? (
                                    <CheckCircle size={12} weight="fill" className="text-emerald-600" />
                                  ) : (
                                    <LinkIcon size={12} weight="bold" />
                                  )}
                                  <span>{copiedInviteId === member.id ? "Tersalin" : "Salin"}</span>
                                </button>

                                <button
                                  type="button"
                                  id={`btn-resend-invite-${member.id}`}
                                  onClick={() => handleResendInvitation(member.id, member.fullName)}
                                  disabled={resendingInviteId === member.id}
                                  className="px-2 py-1 rounded-lg border border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100 text-[11px] font-semibold transition inline-flex items-center gap-1 shadow-sm disabled:opacity-50 cursor-pointer"
                                  title="Kirim ulang undangan via email Brevo (menghasilkan token baru dan membatalkan token sebelumnya)"
                                >
                                  {resendingInviteId === member.id ? (
                                    <SpinnerGap size={12} className="animate-spin" />
                                  ) : (
                                    <EnvelopeSimple size={12} weight="bold" />
                                  )}
                                  <span>Kirim Ulang</span>
                                </button>

                                <button
                                  type="button"
                                  id={`btn-cancel-invite-${member.id}`}
                                  onClick={() => handleCancelInvitation(member.id, member.fullName)}
                                  disabled={cancellingInviteId === member.id}
                                  className="px-2 py-1 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 text-[11px] font-semibold transition inline-flex items-center gap-1 shadow-sm disabled:opacity-50 cursor-pointer"
                                  title="Batalkan undangan staf ini"
                                >
                                  {cancellingInviteId === member.id ? (
                                    <SpinnerGap size={12} className="animate-spin" />
                                  ) : (
                                    <XCircle size={12} weight="bold" />
                                  )}
                                  <span>Batalkan</span>
                                </button>
                              </div>
                            )}

                            {/* Detail Button */}
                            <button
                              id={`btn-staff-detail-${member.id}`}
                              type="button"
                              onClick={() => handleOpenDetail(member.id)}
                              className="btn-staff-detail-action px-2 py-1 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 text-[11px] font-semibold transition"
                              title="Lihat rincian lengkap staf & kesiapan operasional"
                            >
                              Detail
                            </button>

                            {member.role.code !== "CEO_PRODUCT_OWNER" && (
                              <>
                                {/* Edit Employment Button */}
                                <button
                                  type="button"
                                  onClick={() => handleOpenEdit(member)}
                                  className="p-1 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 transition"
                                  title="Edit metadata pekerjaan (Departemen, Posisi, Mulai)"
                                >
                                  <PencilSimple size={14} />
                                </button>

                                {/* Suspend / Activate Button */}
                                {member.employmentStatus === "ACTIVE" ? (
                                  <button
                                    id={`btn-staff-suspend-${member.id}`}
                                    type="button"
                                    onClick={() => setStatusTarget({
                                      member: {
                                        id: member.id,
                                        name: member.fullName,
                                        employeeId: member.employeeId,
                                        role: member.role.code,
                                        department: member.department,
                                        email: member.email,
                                        status: member.employmentStatus,
                                      },
                                      nextStatus: "SUSPENDED",
                                    })}
                                    className="btn-staff-suspend-action p-1 rounded-lg border border-amber-200 text-amber-700 hover:bg-amber-50 transition"
                                    title={`Tangguhkan (Suspend) pekerjaan ${member.fullName}`}
                                  >
                                    <Prohibit size={14} weight="bold" />
                                  </button>
                                ) : member.employmentStatus === "SUSPENDED" ? (
                                  <button
                                    type="button"
                                    onClick={() => setStatusTarget({
                                      member: {
                                        id: member.id,
                                        name: member.fullName,
                                        employeeId: member.employeeId,
                                        role: member.role.code,
                                        department: member.department,
                                        email: member.email,
                                        status: member.employmentStatus,
                                      },
                                      nextStatus: "ACTIVE",
                                    })}
                                    className="p-1 rounded-lg border border-emerald-200 text-emerald-700 hover:bg-emerald-50 transition"
                                    title={`Aktifkan kembali pekerjaan ${member.fullName}`}
                                  >
                                    <CheckCircle size={14} weight="bold" />
                                  </button>
                                ) : null}

                                {/* Offboard Button */}
                                {member.employmentStatus !== "OFFBOARDED" && (
                                  <button
                                    type="button"
                                    onClick={() => setOffboardTarget(member)}
                                    className="px-1.5 py-1 rounded-lg border border-sky text-primary hover:bg-sky-light text-[11px] font-bold transition"
                                    title="Offboard staf (mengakhiri pekerjaan dengan riwayat utuh)"
                                  >
                                    Offboard
                                  </button>
                                )}

                                {/* Delete Button */}
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget({
                                    id: member.id,
                                    name: member.fullName,
                                    employeeId: member.employeeId,
                                    role: member.role.code,
                                    department: member.department,
                                    email: member.email,
                                  })}
                                  className="p-1 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 transition"
                                  title={`Hapus permanen akun staf ${member.fullName}`}
                                >
                                  <Trash size={14} />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        /* Antrean Employee KYC Table (CR-02 CEO Exclusive V08 & V09) */
        <div className="bg-white rounded-xl border border-sky shadow-servio-sm p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-sky pb-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider bg-sky-light text-primary">
                  CEO Exclusive
                </span>
                <h2 className="text-sm font-bold text-neutral-dark">
                  Antrean Verifikasi Berkas
                </h2>
              </div>
              <p className="text-[11px] text-neutral-slate mt-0.5">
                Persetujuan KYC staf internal hanya dapat dieksekusi oleh CEO / Product Owner. Admin dilarang (403 Forbidden).
              </p>
            </div>
            <button
              onClick={fetchKycQueue}
              className="text-xs text-primary font-semibold hover:underline flex items-center gap-1"
            >
              <SpinnerGap size={14} className={loadingKyc ? "animate-spin" : ""} />
              <span>Refresh Antrean</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs" id="table-ceo-kyc-queue">
              <thead className="text-[11px] font-bold text-neutral-slate uppercase tracking-wider border-b border-slate-100">
                <tr>
                  <th className="py-3 px-3">ID Verifikasi</th>
                  <th className="py-3 px-3">Staf Pemohon</th>
                  <th className="py-3 px-3">Email & Kontak</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Waktu Pengajuan</th>
                  <th className="py-3 px-3 text-right">Keputusan CEO</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loadingKyc ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-neutral-slate">
                      <SpinnerGap size={20} className="animate-spin mx-auto text-primary mb-1" />
                      <span>Memuat antrean Pengecekan Berkas...</span>
                    </td>
                  </tr>
                ) : kycQueue.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-neutral-slate">
                      <IdentificationCard size={32} className="mx-auto text-slate-300 mb-2" />
                      <p className="font-semibold text-neutral-dark">Tidak ada antrean Pengecekan Berkas</p>
                      <p className="text-[11px] text-neutral-slate mt-0.5">
                        Semua pengajuan Pengecekan Berkas staf telah diproses atau belum ada pengajuan baru.
                      </p>
                    </td>
                  </tr>
                ) : (
                  kycQueue.map((item) => (
                    <tr key={item.id} className="hover:bg-sky-light transition">
                      <td className="py-3 px-3 font-mono text-[11px] text-neutral-slate">
                        {item.id}
                      </td>
                      <td className="py-3 px-3">
                        <div
                          onClick={() => setSelectedKycDetail(item)}
                          className="font-bold text-neutral-dark hover:text-primary-dark cursor-pointer transition flex items-center gap-1.5"
                          title="Klik untuk melihat detail lengkap pengajuan onboarding"
                        >
                          <span>{item.applicant_name || item.user?.profile?.full_name || item.user?.profile?.display_name || item.user?.email || "Staf Internal"}</span>
                        </div>
                        <div className="text-[11px] text-neutral-slate font-mono">
                          NIP: {item.applicant_employee_id || item.user?.profile?.employee_id || item.user_id}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-neutral-slate">
                        <div>{item.applicant_email || item.user?.email || "-"}</div>
                        <div className="text-[11px] text-neutral-muted">{item.applicant_phone || item.user?.phone_e164 || "-"}</div>
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${item.status === "VERIFIED"
                            ? "bg-emerald-100 text-emerald-800"
                            : item.status === "REVISION_REQUIRED"
                              ? "bg-amber-100 text-amber-800"
                              : item.status === "REJECTED"
                                ? "bg-rose-100 text-rose-800"
                                : "bg-sky-light text-primary"
                            }`}
                        >
                          {item.status === "PENDING" ? "PENDING_REVIEW" : item.status}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-neutral-slate text-[11px]">
                        {item.created_at ? new Date(item.created_at).toLocaleString("id-ID") : "-"}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="inline-flex items-center gap-1.5 justify-end">
                          <button
                            type="button"
                            id={`btn-detail-kyc-${item.id}`}
                            onClick={() => setSelectedKycDetail(item)}
                            className="px-2.5 py-1.5 rounded-xl bg-sky-light hover:bg-sky-light text-primary font-bold text-xs shadow-servio-sm transition flex items-center gap-1 cursor-pointer"
                          >
                            <Eye size={13} weight="bold" />
                            <span>Lihat Detail</span>
                          </button>
                          {(item.status === "PENDING" || item.status === "PENDING_REVIEW") ? (
                            <>
                              <button
                                type="button"
                                id={`btn-approve-kyc-${item.id}`}
                                onClick={() =>
                                  setDecisionModal({
                                    id: item.id,
                                    name: item.applicant_name || item.user?.profile?.full_name || item.user?.profile?.display_name || item.user?.email,
                                    email: item.applicant_email || item.user?.email,
                                    action: "APPROVE",
                                  })
                                }
                                className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-servio-sm transition cursor-pointer"
                              >
                                Setujui
                              </button>
                              <button
                                type="button"
                                id={`btn-revision-kyc-${item.id}`}
                                onClick={() =>
                                  setDecisionModal({
                                    id: item.id,
                                    name: item.applicant_name || item.user?.profile?.full_name || item.user?.profile?.display_name || item.user?.email,
                                    email: item.applicant_email || item.user?.email,
                                    action: "REQUEST_REVISION",
                                  })
                                }
                                className="px-2.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-servio-sm transition cursor-pointer"
                              >
                                Minta Revisi
                              </button>
                              <button
                                type="button"
                                id={`btn-reject-kyc-${item.id}`}
                                onClick={() =>
                                  setDecisionModal({
                                    id: item.id,
                                    name: item.applicant_name || item.user?.profile?.full_name || item.user?.profile?.display_name || item.user?.email,
                                    email: item.applicant_email || item.user?.email,
                                    action: "REJECT",
                                  })
                                }
                                className="px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-servio-sm transition cursor-pointer"
                              >
                                Tolak
                              </button>
                            </>
                          ) : (
                            <span className="text-[11px] text-neutral-muted italic">
                              Selesai ({item.status})
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <TeamMemberDetailModal
        handleCopyStaffInvitationLink={handleCopyStaffInvitationLink}
        copyingInviteId={copyingInviteId}
        copiedInviteId={copiedInviteId}
        staffInviteUrl={staffInviteUrl}
        detailModalId={detailModalId}
        setDetailModalId={setDetailModalId}
        detailData={detailData}
        loadingDetail={loadingDetail}
        setImageLightbox={setImageLightbox}
      />
      <TeamMemberActionModals
        previewEmployeeId={previewEmployeeId}
        handleEditEmploymentSubmit={handleEditEmploymentSubmit}
        handleAddStaffSubmit={handleAddStaffSubmit}
        handleConfirmDeleteStaff={handleConfirmDeleteStaff}
        handleConfirmStatusChange={handleConfirmStatusChange}
        handleConfirmOffboard={handleConfirmOffboard}
        deletingId={deletingId}
        deleteTarget={deleteTarget}
        setDeleteTarget={setDeleteTarget}
        statusTarget={statusTarget}
        setStatusTarget={setStatusTarget}
        updatingStatusId={updatingStatusId}
        offboardTarget={offboardTarget}
        setOffboardTarget={setOffboardTarget}
        offboardingId={offboardingId}
        offboardReason={offboardReason}
        setOffboardReason={setOffboardReason}
        editTarget={editTarget}
        setEditTarget={setEditTarget}
        editFormData={editFormData}
        setEditFormData={setEditFormData}
        updatingEmployment={updatingEmployment}
        showModal={showModal}
        setShowModal={setShowModal}
        formData={formData}
        setFormData={setFormData}
        submitting={submitting}
        errorMsg={errorMsg}
      />
      <TeamKycDecisionModal
        handleExecuteKycDecision={handleExecuteKycDecision}
        selectedKycDetail={selectedKycDetail}
        setSelectedKycDetail={setSelectedKycDetail}
        decisionModal={decisionModal}
        setDecisionModal={setDecisionModal}
        decisionReason={decisionReason}
        setDecisionReason={setDecisionReason}
        submittingDecision={submittingDecision}
        imageLightbox={imageLightbox}
        setImageLightbox={setImageLightbox}
      />
      {/* Toast Notification */}
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}
    </div>
  );
}
