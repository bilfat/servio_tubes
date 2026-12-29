"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useActiveRole } from "@/context/RoleContext";
import { Modal } from "@/components/ui/Modal";
import { Toast } from "@/components/feedback/Toast";
import { profileApi } from "@/lib/servioApi";
import {
  ArrowLeft,
  Envelope,
  Phone,
  ShieldCheck,
  CheckCircle,
  User,
  Calendar,
  PencilSimple,
  IdentificationCard,
  Eye,
} from "@phosphor-icons/react";

export default function CustomerPersonalProfilePage() {
  const { user, activeRole, refreshUser } = useActiveRole();
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState({
    displayName: "",
    phone: "",
    bio: "",
    gender: "",
    dateOfBirth: "",
  });

  const handleOpenEdit = () => {
    setFormData({
      displayName: user.personalProfile?.displayName || user.name || "",
      phone: user.phone || "",
      bio: user.personalProfile?.bio || "",
      gender: user.personalProfile?.gender || "",
      dateOfBirth: user.personalProfile?.dateOfBirth
        ? String(user.personalProfile.dateOfBirth).split("T")[0]
        : "",
    });
    setIsEditing(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await profileApi.updateProfile({
        name: formData.displayName.trim(),
        phone: formData.phone.trim(),
        bio: formData.bio.trim(),
        gender: formData.gender || undefined,
        dateOfBirth: formData.dateOfBirth || undefined,
      } as Parameters<typeof profileApi.updateProfile>[0]);
      await refreshUser?.();
      setIsEditing(false);
      setToastMessage("Data diri berhasil diperbarui.");
    } catch (err: unknown) {
      setToastMessage(err instanceof Error ? err.message : "Gagal menyimpan perubahan data diri.");
    } finally {
      setIsSaving(false);
    }
  };

  const displayName = user.personalProfile?.displayName || user.name || "Pelanggan";
  const genderLabel =
    user.personalProfile?.gender === "MALE"
      ? "Laki-laki"
      : user.personalProfile?.gender === "FEMALE"
        ? "Perempuan"
        : user.personalProfile?.gender || "-";

  return (
    <div className="max-w-3xl mx-auto px-3 sm:px-6 py-4 sm:py-6 pb-20 space-y-4">
      {/* Simple Back Header */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href="/profile"
            aria-label="Kembali ke Profil"
            className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 transition shrink-0"
          >
            <ArrowLeft size={17} weight="bold" />
          </Link>
          <h1 className="text-base sm:text-lg font-bold font-display text-slate-900 truncate">
            Data Diri Saya
          </h1>
        </div>

        <button
          type="button"
          onClick={handleOpenEdit}
          className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-dark transition shrink-0 cursor-pointer"
        >
          <PencilSimple size={14} weight="bold" />
          <span>Ubah</span>
        </button>
      </div>

      {/* Avatar Summary */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3.5">
        <div className="w-14 h-14 rounded-2xl bg-primary text-white flex items-center justify-center font-display font-bold text-xl overflow-hidden shrink-0">
          {user.avatar || user.personalProfile?.avatar || (user.avatarUrl && user.avatarUrl !== "/brand/logo.png") ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={user.avatar || user.personalProfile?.avatar || user.avatarUrl}
              alt={displayName}
              className="w-full h-full object-cover"
            />
          ) : (
            displayName.charAt(0).toUpperCase()
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-sm sm:text-base font-bold text-neutral-dark truncate">
              {displayName}
            </h2>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 inline-flex items-center gap-1 shrink-0">
              <ShieldCheck size={12} weight="fill" />
              <span>Terverifikasi</span>
            </span>
          </div>
          <p className="text-xs text-neutral-slate capitalize mt-0.5">
            {activeRole.toLowerCase().replace(/_/g, " ")}
          </p>
          {user.personalProfile?.bio && (
            <p className="text-xs text-slate-600 mt-1 italic">&ldquo;{user.personalProfile.bio}&rdquo;</p>
          )}
        </div>
      </div>

      {/* Identity Fields */}
      <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100 text-xs sm:text-sm overflow-hidden">
        <div className="p-3.5 flex items-center gap-3">
          <Envelope size={18} className="text-primary shrink-0" weight="duotone" />
          <div className="min-w-0 flex-1">
            <span className="text-[11px] text-neutral-muted block">Email</span>
            <span className="font-semibold text-neutral-dark truncate block">{user.email || "-"}</span>
          </div>
        </div>

        <div className="p-3.5 flex items-center gap-3">
          <Phone size={18} className="text-secondary shrink-0" weight="duotone" />
          <div className="min-w-0 flex-1">
            <span className="text-[11px] text-neutral-muted block">Nomor Handphone</span>
            <span className="font-semibold text-neutral-dark block">{user.phone || "-"}</span>
          </div>
        </div>

        <div className="p-3.5 flex items-center gap-3">
          <User size={18} className="text-primary shrink-0" weight="duotone" />
          <div className="min-w-0 flex-1">
            <span className="text-[11px] text-neutral-muted block">Jenis Kelamin</span>
            <span className="font-semibold text-neutral-dark block">{genderLabel}</span>
          </div>
        </div>

        <div className="p-3.5 flex items-center gap-3">
          <Calendar size={18} className="text-primary shrink-0" weight="duotone" />
          <div className="min-w-0 flex-1">
            <span className="text-[11px] text-neutral-muted block">Tanggal Lahir</span>
            <span className="font-semibold text-neutral-dark block">
              {user.personalProfile?.dateOfBirth
                ? String(user.personalProfile.dateOfBirth).split("T")[0]
                : "-"}
            </span>
          </div>
        </div>

        <div className="p-3.5 flex items-center gap-3">
          <CheckCircle size={18} className="text-emerald-600 shrink-0" weight="duotone" />
          <div className="min-w-0 flex-1">
            <span className="text-[11px] text-neutral-muted block">Status Identitas</span>
            <span className="font-semibold text-neutral-dark block">
              {user.ktpFilePath ? "KTP telah diunggah" : "Akun aktif"}
            </span>
          </div>
        </div>

        {user.emergencyContact && (
          <div className="p-3.5 flex items-center gap-3">
            <Phone size={18} className="text-rose-600 shrink-0" weight="duotone" />
            <div className="min-w-0 flex-1">
              <span className="text-[11px] text-neutral-muted block">Kontak Darurat</span>
              <span className="font-semibold text-neutral-dark block">
                {user.emergencyContact.name} ({user.emergencyContact.phone})
              </span>
            </div>
          </div>
        )}
      </div>

      {user.ktpFilePath && (
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-neutral-dark flex items-center gap-1.5">
              <IdentificationCard size={17} className="text-primary" weight="bold" />
              <span>Dokumen e-KTP</span>
            </span>
            <a
              href={user.ktpFilePath}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1"
            >
              <Eye size={14} />
              <span>Lihat</span>
            </a>
          </div>
          <div className="rounded-lg overflow-hidden border border-slate-200 bg-white max-w-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={user.ktpFilePath} alt="e-KTP" className="w-full h-40 object-contain bg-slate-50" />
          </div>
        </div>
      )}

      {/* Edit Modal */}
      <Modal
        isOpen={isEditing}
        onClose={() => setIsEditing(false)}
        title="Ubah Data Diri"
        maxWidth="md"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="px-4 py-2 min-h-[40px] rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              form="personal-edit-form"
              disabled={isSaving}
              className="px-4 py-2 min-h-[40px] rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-dark disabled:opacity-50 cursor-pointer"
            >
              {isSaving ? "Menyimpan..." : "Simpan"}
            </button>
          </div>
        }
      >
        <form id="personal-edit-form" onSubmit={handleSave} className="space-y-3 text-xs">
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Nama Lengkap</label>
            <input
              type="text"
              required
              value={formData.displayName}
              onChange={(e) => setFormData((p) => ({ ...p, displayName: e.target.value }))}
              className="w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-slate-300 text-base sm:text-sm focus:outline-none focus:border-primary"
            />
          </div>
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Nomor Handphone</label>
            <input
              type="tel"
              value={formData.phone}
              onChange={(e) => setFormData((p) => ({ ...p, phone: e.target.value }))}
              className="w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-slate-300 text-base sm:text-sm focus:outline-none focus:border-primary"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Jenis Kelamin</label>
              <select
                value={formData.gender}
                onChange={(e) => setFormData((p) => ({ ...p, gender: e.target.value }))}
                className="w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-slate-300 text-base sm:text-sm bg-white focus:outline-none focus:border-primary"
              >
                <option value="">Pilih</option>
                <option value="MALE">Laki-laki</option>
                <option value="FEMALE">Perempuan</option>
              </select>
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Tanggal Lahir</label>
              <input
                type="date"
                value={formData.dateOfBirth}
                onChange={(e) => setFormData((p) => ({ ...p, dateOfBirth: e.target.value }))}
                className="w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-slate-300 text-base sm:text-sm focus:outline-none focus:border-primary"
              />
            </div>
          </div>
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Bio Singkat</label>
            <textarea
              rows={2}
              value={formData.bio}
              onChange={(e) => setFormData((p) => ({ ...p, bio: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-base sm:text-sm focus:outline-none focus:border-primary"
            />
          </div>
        </form>
      </Modal>

      {toastMessage && (
        <Toast message={toastMessage} type="success" onClose={() => setToastMessage(null)} />
      )}
    </div>
  );
}
