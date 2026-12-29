"use client";

import React from "react";
import { SpinnerGap, CheckCircle, ShieldWarning, Check, X, ArrowsOutSimple, IdentificationCard, Clock, Link as LinkIcon, Copy } from "@phosphor-icons/react";

export interface TeamMemberDetailModalProps {
  [key: string]: any;
}

export function TeamMemberDetailModal(props: TeamMemberDetailModalProps) {
  const {
    handleCopyStaffInvitationLink,
    copyingInviteId,
    copiedInviteId,
    staffInviteUrl,
    detailModalId,
    setDetailModalId,
    detailData,
    loadingDetail,
    setImageLightbox,
  } = props;

  return (
    <>
      {/* Modal: Rincian Staf & Kesiapan Operasional (Level 04 Section 79) */}
      {detailModalId && (
        <div className="fixed inset-0 bg-neutral-dark/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-2xl w-full shadow-servio-xl space-y-4 max-h-[90vh] overflow-y-auto animate-fadeIn">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold font-display text-neutral-dark">
                  Rincian Staf & Kesiapan Operasional
                </h3>
                <p className="text-xs text-neutral-slate mt-0.5">
                  Audit canonical untuk Profil, Employment, Onboarding, dan Readiness.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailModalId(null)}
                className="text-xs font-semibold text-neutral-slate hover:text-neutral-dark p-1"
              >
                ✕
              </button>
            </div>

            {loadingDetail ? (
              <div className="py-12 text-center text-neutral-slate">
                <SpinnerGap size={24} className="animate-spin mx-auto text-primary mb-2" />
                <span>Memuat data detail staf...</span>
              </div>
            ) : detailData ? (
              <div className="space-y-4 text-xs">
                {/* Readiness Summary Banner */}
                <div className={`p-4 rounded-2xl border ${detailData.readiness.ready
                  ? "bg-emerald-50 border-emerald-200 text-emerald-950"
                  : "bg-amber-50 border-amber-200 text-amber-950"
                  }`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {detailData.readiness.ready ? (
                        <CheckCircle size={22} weight="fill" className="text-emerald-600" />
                      ) : (
                        <ShieldWarning size={22} weight="fill" className="text-amber-600" />
                      )}
                      <div>
                        <div className="font-extrabold text-sm uppercase tracking-wide">
                          Operational Readiness: {detailData.readiness.status}
                        </div>
                        <div className="text-[11px] text-neutral-slate">
                          {detailData.readiness.reason}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 5 Mandatory Checks */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3 pt-3 border-t border-slate-200/60 text-[11px]">
                    <div className="flex items-center gap-1.5">
                      {detailData.readiness.checks.accountActive ? (
                        <Check size={14} weight="bold" className="text-emerald-600" />
                      ) : (
                        <X size={14} weight="bold" className="text-rose-500" />
                      )}
                      <span>Akun User Aktif: <strong>{detailData.identity.status}</strong></span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {detailData.readiness.checks.membershipActive ? (
                        <Check size={14} weight="bold" className="text-emerald-600" />
                      ) : (
                        <X size={14} weight="bold" className="text-rose-500" />
                      )}
                      <span>Membership SERVIO: <strong>{detailData.membership?.status || "NONE"}</strong></span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {detailData.readiness.checks.roleAssignmentValid ? (
                        <Check size={14} weight="bold" className="text-emerald-600" />
                      ) : (
                        <X size={14} weight="bold" className="text-rose-500" />
                      )}
                      <span>Role Assignment: <strong>{detailData.role.assignmentStatus || "PENDING"}</strong></span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {detailData.readiness.checks.employmentActive ? (
                        <Check size={14} weight="bold" className="text-emerald-600" />
                      ) : (
                        <X size={14} weight="bold" className="text-rose-500" />
                      )}
                      <span>Status Pekerjaan: <strong>{detailData.employment?.status || "NONE"}</strong></span>
                    </div>

                    <div className="flex items-center gap-1.5 col-span-full">
                      {detailData.readiness.checks.onboardingCompleted ? (
                        <Check size={14} weight="bold" className="text-emerald-600" />
                      ) : (
                        <X size={14} weight="bold" className="text-rose-500" />
                      )}
                      <span>Onboarding Selesai: <strong>{detailData.onboarding?.status || "NONE"} ({detailData.onboarding?.progress || 0}%)</strong></span>
                    </div>
                  </div>
                </div>

                {/* Identity & Profile Header (Avatar, Display Name, Bio) */}
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div
                      onClick={() =>
                        detailData.profile?.avatar &&
                        setImageLightbox({
                          src: detailData.profile.avatar,
                          title: "Foto Profil Staf",
                          subtitle: detailData.identity.fullName,
                        })
                      }
                      className={`w-16 h-16 rounded-2xl bg-primary text-white flex items-center justify-center font-bold text-2xl overflow-hidden shrink-0 shadow-sm border border-slate-200 ${
                        detailData.profile?.avatar ? "cursor-pointer hover:opacity-90 hover:ring-2 hover:ring-primary/40 transition" : ""
                      }`}
                      title={detailData.profile?.avatar ? "Klik untuk melihat foto profil ukuran penuh" : undefined}
                    >
                      {detailData.profile?.avatar ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={detailData.profile.avatar}
                          alt={detailData.identity.fullName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        detailData.identity.fullName.charAt(0)
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-neutral-dark text-base">
                          {detailData.profile?.displayName || detailData.identity.fullName}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-primary/10 text-primary border border-primary/20">
                          {detailData.role.code}
                        </span>
                      </div>
                      <div className="text-xs text-neutral-slate mt-0.5">
                        {detailData.identity.fullName !== detailData.profile?.displayName && (
                          <span>Nama Resmi: <strong>{detailData.identity.fullName}</strong> • </span>
                        )}
                        <span>{detailData.identity.email}</span>
                        {detailData.identity.phone && <span> • {detailData.identity.phone}</span>}
                      </div>
                      {detailData.profile?.bio && (
                        <p className="text-xs text-slate-600 italic mt-1">&ldquo;{detailData.profile.bio}&rdquo;</p>
                      )}
                    </div>
                  </div>

                  <div className="text-right sm:self-center shrink-0">
                    <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${detailData.identity.status === "ACTIVE"
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-amber-100 text-amber-800"
                      }`}>
                      Status Akun: {detailData.identity.status}
                    </span>
                  </div>
                </div>

                {/* Data Identitas & Dokumen KTP (Data Yang Diinputkan Staf) */}
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
                  <span className="text-[11px] uppercase font-bold text-neutral-slate block">
                    Verifikasi Dokumen & Identitas (Data Hasil Input Staf)
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div>
                      <span className="text-neutral-slate text-[11px] block">NIK Kependudukan</span>
                      <span className="font-mono font-bold text-neutral-dark text-sm tracking-wider">
                        {detailData.identity.nik || "-"}
                      </span>
                    </div>
                    <div>
                      <span className="text-neutral-slate text-[11px] block">Jenis Kelamin</span>
                      <span className="font-semibold text-neutral-dark">
                        {detailData.profile?.gender === "MALE"
                          ? "Laki-laki"
                          : detailData.profile?.gender === "FEMALE"
                            ? "Perempuan"
                            : detailData.profile?.gender || "-"}
                      </span>
                    </div>
                    <div>
                      <span className="text-neutral-slate text-[11px] block">Tanggal Lahir</span>
                      <span className="font-semibold text-neutral-dark">
                        {detailData.profile?.dateOfBirth ? String(detailData.profile.dateOfBirth).split("T")[0] : "-"}
                      </span>
                    </div>
                  </div>

                  {/* Kontak Darurat */}
                  <div className="pt-2 border-t border-slate-200/60 flex items-center justify-between text-xs">
                    <span className="text-neutral-slate text-[11px]">Kontak Darurat (Emergency Contact):</span>
                    <span className="font-bold text-neutral-dark">
                      {detailData.identity.emergencyContact?.name
                        ? `${detailData.identity.emergencyContact.name} (${detailData.identity.emergencyContact.phone})`
                        : "-"}
                    </span>
                  </div>

                  {/* Foto Profil Preview Tahap Onboarding */}
                  {detailData.profile?.avatar && (
                    <div className="pt-2 border-t border-slate-200/60 flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div
                          onClick={() =>
                            setImageLightbox({
                              src: detailData.profile!.avatar!,
                              title: "Foto Profil Staf",
                              subtitle: detailData.identity.fullName,
                            })
                          }
                          className="w-10 h-10 rounded-xl overflow-hidden border border-slate-200 bg-white shrink-0 cursor-pointer hover:opacity-90 transition"
                          title="Klik untuk memperbesar"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={detailData.profile.avatar}
                            alt="Foto Profil"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div>
                          <span className="text-[11px] font-bold text-neutral-dark block">Foto Profil Staf</span>
                          <span className="text-[11px] text-neutral-muted">Hasil unggahan dari formulir onboarding</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setImageLightbox({
                            src: detailData.profile!.avatar!,
                            title: "Foto Profil Staf",
                            subtitle: detailData.identity.fullName,
                          })
                        }
                        className="px-3 py-1.5 rounded-xl bg-sky-light text-primary hover:bg-sky-light text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                      >
                        <ArrowsOutSimple size={13} weight="bold" />
                        <span>Buka Foto Profil</span>
                      </button>
                    </div>
                  )}

                  {/* Preview Foto e-KTP Asli */}
                  {detailData.identity.ktpFilePath ? (
                    <div className="pt-2 border-t border-slate-200/60 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-neutral-dark flex items-center gap-1.5">
                          <IdentificationCard size={16} weight="bold" className="text-primary" />
                          Foto e-KTP Asli Terunggah:
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                            Telah Diunggah Staf
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setImageLightbox({
                                src: detailData.identity.ktpFilePath!,
                                title: "Dokumen Fisik e-KTP Asli",
                                subtitle: `NIK: ${detailData.identity.nik || "-"} • ${detailData.identity.fullName}`,
                              })
                            }
                            className="px-2.5 py-1 rounded-xl bg-sky-light text-primary hover:bg-sky-light text-[11px] font-bold transition flex items-center gap-1 cursor-pointer"
                          >
                            <ArrowsOutSimple size={12} weight="bold" />
                            <span>Buka / Perbesar</span>
                          </button>
                        </div>
                      </div>
                      <div
                        onClick={() =>
                          setImageLightbox({
                            src: detailData.identity.ktpFilePath!,
                            title: "Dokumen Fisik e-KTP Asli",
                            subtitle: `NIK: ${detailData.identity.nik || "-"} • ${detailData.identity.fullName}`,
                          })
                        }
                        className="rounded-2xl overflow-hidden border border-slate-200 bg-white max-w-sm p-1 cursor-pointer hover:shadow-md hover:border-primary transition"
                        title="Klik untuk memperbesar dokumen e-KTP"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={detailData.identity.ktpFilePath}
                          alt="Foto e-KTP Staf"
                          className="w-full h-44 object-contain rounded-xl bg-slate-50"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="pt-2 border-t border-slate-200/60 text-[11px] text-neutral-slate italic">
                      Foto KTP belum diunggah oleh staf (menunggu penyelesaian task verifikasi).
                    </div>
                  )}
                </div>

                {/* Employment Context */}
                {detailData.employment && (
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] uppercase font-bold text-neutral-slate">
                        Konteks Pekerjaan (Internal Employment)
                      </span>
                      {detailData.identity.status === "PENDING" || (detailData.identity as any).employmentStatus === "PENDING" || (detailData.identity as any).onboardingStatus === "INVITED" ? (
                        <div className="flex items-center gap-1.5 text-xs">
                          <span className="text-[11px] text-neutral-slate">Kata Sandi:</span>
                          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 inline-flex items-center gap-1">
                            <Clock size={11} className="text-amber-600" />
                            Belum dibuat (Menunggu aktivasi undangan)
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5 text-xs">
                          <span className="text-[11px] text-neutral-slate">Kata Sandi:</span>
                          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 inline-flex items-center gap-1">
                            <CheckCircle size={11} weight="fill" className="text-emerald-600" />
                            Sudah Dibuat (Tersimpan aman &amp; terenkripsi)
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                      <div>
                        <span className="text-neutral-slate text-[11px]">Employee ID</span>
                        <div className="font-mono font-bold text-primary">{detailData.employment.employeeId}</div>
                      </div>
                      <div>
                        <span className="text-neutral-slate text-[11px]">Departemen</span>
                        <div className="font-semibold text-neutral-dark">{detailData.employment.department}</div>
                      </div>
                      <div>
                        <span className="text-neutral-slate text-[11px]">Posisi / Jabatan</span>
                        <div className="font-semibold text-neutral-dark">{detailData.employment.position}</div>
                      </div>
                      <div>
                        <span className="text-neutral-slate text-[11px]">Tipe Kontrak</span>
                        <div className="font-semibold text-neutral-dark">{detailData.employment.employmentType}</div>
                      </div>
                      <div>
                        <span className="text-neutral-slate text-[11px]">Tanggal Mulai</span>
                        <div className="text-neutral-dark">{detailData.employment.startDate || "-"}</div>
                      </div>
                      <div>
                        <span className="text-neutral-slate text-[11px]">Status Pekerjaan</span>
                        <div className="font-bold text-neutral-dark">{detailData.employment.status}</div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Tautan Undangan & Aktivasi Akun Staf */}
                <div className="p-4 bg-gradient-to-r from-primary to-primary-light border border-sky rounded-2xl space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-primary text-white flex items-center justify-center font-bold shadow-sm">
                        <LinkIcon size={16} weight="bold" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-neutral-dark">
                          Tautan Undangan & Aktivasi Akun Staf
                        </h4>
                        <p className="text-[11px] text-neutral-slate">
                          Kirimkan tautan ini ke staf agar dapat melengkapi profil dan membuat kata sandi tanpa harus membuat ulang akun.
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      id="btn-copy-staff-invitation-modal"
                      onClick={() => handleCopyStaffInvitationLink(detailData.identity.id, detailData.identity.fullName)}
                      disabled={copyingInviteId === detailData.identity.id}
                      className="px-3.5 py-1.5 rounded-xl bg-primary hover:bg-primary-dark text-white text-xs font-bold transition flex items-center gap-1.5 shadow-sm disabled:opacity-50"
                    >
                      {copyingInviteId === detailData.identity.id ? (
                        <>
                          <SpinnerGap size={14} className="animate-spin" />
                          <span>Memproses...</span>
                        </>
                      ) : copiedInviteId === detailData.identity.id ? (
                        <>
                          <CheckCircle size={14} weight="fill" className="text-emerald-300" />
                          <span>Tautan Tersalin!</span>
                        </>
                      ) : (
                        <>
                          <Copy size={14} weight="bold" />
                          <span>Salin Tautan Undangan</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="flex items-center gap-2 bg-white border border-sky rounded-xl px-3 py-2">
                    <input
                      type="text"
                      readOnly
                      value={
                        staffInviteUrl[detailData.identity.id] ||
                        (typeof window !== "undefined"
                          ? `${window.location.origin}/auth/invitation?token=...`
                          : "https://servio.id/auth/invitation?token=...")
                      }
                      className="bg-transparent text-base sm:text-sm font-mono text-neutral-dark w-full outline-none select-all"
                    />
                    <button
                      type="button"
                      onClick={() => handleCopyStaffInvitationLink(detailData.identity.id, detailData.identity.fullName)}
                      className="text-xs font-semibold text-primary hover:text-primary-dark shrink-0 px-2 py-0.5 rounded hover:bg-sky-light transition"
                      title="Salin ke clipboard"
                    >
                      {copiedInviteId === detailData.identity.id ? "Tersalin ✓" : "Salin"}
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-neutral-slate">
                    <span>Masa berlaku token: 12 jam sejak dibuat/disalin.</span>
                    <button
                      type="button"
                      onClick={() => handleCopyStaffInvitationLink(detailData.identity.id, detailData.identity.fullName)}
                      className="text-primary hover:underline font-semibold"
                    >
                      Perbarui Token Undangan Baru
                    </button>
                  </div>
                </div>

                {/* Onboarding Tasks Checklist */}
                {detailData.onboarding && (
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] uppercase font-bold text-neutral-slate">
                        Onboarding Tasks Checklist ({detailData.onboarding.progress}% Selesai)
                      </span>
                      <span className="text-[11px] font-bold text-primary">
                        Status: {detailData.onboarding.status}
                      </span>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full bg-slate-200 rounded-full h-2">
                      <div
                        className="bg-primary h-2 rounded-full transition-all duration-300"
                        style={{ width: `${detailData.onboarding.progress}%` }}
                      />
                    </div>

                    <div className="space-y-1.5 pt-2">
                      {detailData.onboarding.tasks.map((task: any) => (
                        <div
                          key={task.id}
                          className="flex items-center justify-between p-2 rounded-xl bg-white border border-slate-200 text-xs"
                        >
                          <div className="flex items-center gap-2">
                            {task.status === "COMPLETED" ? (
                              <CheckCircle size={16} weight="fill" className="text-emerald-600 shrink-0" />
                            ) : task.status === "IN_PROGRESS" ? (
                              <Clock size={16} weight="bold" className="text-primary shrink-0" />
                            ) : (
                              <div className="w-4 h-4 rounded-full border-2 border-slate-300 shrink-0" />
                            )}
                            <div>
                              <div className="font-semibold text-neutral-dark">{task.title}</div>
                              <div className="text-[11px] text-neutral-slate">{task.description}</div>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${task.status === "COMPLETED"
                              ? "bg-emerald-50 text-emerald-700"
                              : task.status === "IN_PROGRESS"
                                ? "bg-sky-light text-primary"
                                : "bg-slate-100 text-slate-600"
                              }`}>
                              {task.status}
                            </span>
                            {task.required && (
                              <span className="block text-[11px] text-rose-500 font-bold uppercase mt-0.5">Wajib</span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : null}

            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              {detailData && (
                <button
                  type="button"
                  id="btn-footer-copy-invite"
                  onClick={() => handleCopyStaffInvitationLink(detailData.identity.id, detailData.identity.fullName)}
                  disabled={copyingInviteId === detailData.identity.id}
                  className="px-3.5 py-2 rounded-xl bg-sky-light border border-sky hover:bg-sky-light text-xs font-bold text-primary transition flex items-center gap-1.5 disabled:opacity-50"
                  title="Salin tautan undangan staf agar staf bisa langsung aktivasi"
                >
                  {copiedInviteId === detailData.identity.id ? (
                    <>
                      <CheckCircle size={15} weight="fill" className="text-emerald-600" />
                      <span>Tautan Undangan Tersalin!</span>
                    </>
                  ) : (
                    <>
                      <LinkIcon size={15} weight="bold" />
                      <span>Salin Tautan Undangan</span>
                    </>
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => setDetailModalId(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-neutral-dark transition"
              >
                Tutup Rincian
              </button>
            </div>
          </div>
        </div>
      )}

    </>
  );
}
