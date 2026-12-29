"use client";

import React from "react";
import { CheckCircle, WarningCircle, XCircle, SpinnerGap, X, User, ArrowsOutSimple, IdentificationCard, FileText, Eye, ShieldCheck } from "@phosphor-icons/react";

export interface TeamKycDecisionModalProps {
  [key: string]: any;
}

export function TeamKycDecisionModal(props: TeamKycDecisionModalProps) {
  const {
    handleExecuteKycDecision,
    selectedKycDetail,
    setSelectedKycDetail,
    decisionModal,
    setDecisionModal,
    decisionReason,
    setDecisionReason,
    submittingDecision,
    imageLightbox,
    setImageLightbox,
  } = props;

  return (
    <>
      {/* Modal: Keputusan Employee KYC (CR-02 CEO Exclusive V09) */}
      {decisionModal && (
        <div className="fixed inset-0 bg-neutral-dark/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-md w-full shadow-servio-xl space-y-4 animate-fadeIn">
            <div className="flex items-start gap-3.5">
              <div
                className={`p-3 rounded-2xl shrink-0 ${decisionModal.action === "APPROVE"
                  ? "bg-emerald-100 text-emerald-700"
                  : decisionModal.action === "REQUEST_REVISION"
                    ? "bg-amber-100 text-amber-700"
                    : "bg-rose-100 text-rose-700"
                  }`}
              >
                {decisionModal.action === "APPROVE" ? (
                  <CheckCircle size={26} weight="fill" />
                ) : decisionModal.action === "REQUEST_REVISION" ? (
                  <WarningCircle size={26} weight="fill" />
                ) : (
                  <XCircle size={26} weight="fill" />
                )}
              </div>
              <div className="flex-1">
                <h3 className="text-base font-bold font-display text-neutral-dark">
                  {decisionModal.action === "APPROVE"
                    ? "Setujui Onboarding Staf"
                    : decisionModal.action === "REQUEST_REVISION"
                      ? "Minta Revisi Berkas Onboarding"
                      : "Tolak Onboarding Staf"}
                </h3>
                <p className="text-xs text-neutral-slate mt-0.5">
                  {decisionModal.action === "APPROVE"
                    ? "Akun staf akan otomatis berstatus OPERATIONAL_READY dan dashboard operasional terbuka."
                    : decisionModal.action === "REQUEST_REVISION"
                      ? "Kirim catatan perbaikan agar staf dapat mengunggah ulang data atau berkas yang diminta."
                      : "Tolak pengajuan staf jika tidak memenuhi kualifikasi resmi."}
                </p>
              </div>
            </div>

            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-neutral-slate">Staf:</span>
                <span className="font-bold text-neutral-dark">{decisionModal.name || "-"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-slate">ID Pengajuan:</span>
                <span className="font-mono text-primary font-bold">{decisionModal.id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-slate">Keputusan:</span>
                <span
                  className={`font-bold ${decisionModal.action === "APPROVE"
                    ? "text-emerald-700"
                    : decisionModal.action === "REQUEST_REVISION"
                      ? "text-amber-700"
                      : "text-rose-700"
                    }`}
                >
                  {decisionModal.action === "APPROVE"
                    ? "DISETUJUI (APPROVE)"
                    : decisionModal.action === "REQUEST_REVISION"
                      ? "MINTA REVISI (REQUEST_REVISION)"
                      : "DITOLAK (REJECT)"}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-neutral-dark">
                Alasan / Catatan Keputusan: {decisionModal.action !== "APPROVE" && <span className="text-rose-500">*</span>}
              </label>
              <textarea
                value={decisionReason}
                onChange={(e) => setDecisionReason(e.target.value)}
                rows={3}
                placeholder={
                  decisionModal.action === "APPROVE"
                    ? "Contoh: Dokumen KTP valid dan terverifikasi sesuai standar perusahaan."
                    : decisionModal.action === "REQUEST_REVISION"
                      ? "Contoh: Foto kartu e-KTP buram atau NIK tidak sesuai. Mohon unggah ulang foto fisik yang jelas."
                      : "Contoh: Berkas tidak memenuhi kriteria verifikasi resmi perusahaan."
                }
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm text-neutral-dark focus:outline-none focus:border-primary focus:bg-white transition"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={submittingDecision}
                onClick={() => setDecisionModal(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-neutral-dark hover:bg-slate-50 transition disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                id="btn-confirm-kyc-decision"
                disabled={submittingDecision}
                onClick={handleExecuteKycDecision}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-white text-xs font-bold transition disabled:opacity-50 shadow-servio-sm cursor-pointer ${decisionModal.action === "APPROVE"
                  ? "bg-emerald-600 hover:bg-emerald-700"
                  : decisionModal.action === "REQUEST_REVISION"
                    ? "bg-amber-600 hover:bg-amber-700"
                    : "bg-rose-600 hover:bg-rose-700"
                  }`}
              >
                {submittingDecision && <SpinnerGap size={14} className="animate-spin" />}
                <span>
                  {decisionModal.action === "APPROVE"
                    ? "Konfirmasi Setujui"
                    : decisionModal.action === "REQUEST_REVISION"
                      ? "Kirim Permintaan Revisi"
                      : "Konfirmasi Tolak"}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Detail Pengajuan Onboarding Staf Modal (CR-03 CEO Exclusive Detail View) */}
      {selectedKycDetail && (
        <div className="fixed inset-0 bg-neutral-dark/60 flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200/80 space-y-5 my-8 max-h-[90vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-start justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3.5">
                <div
                  onClick={() => {
                    const photoSrc = selectedKycDetail.applicant_photo || selectedKycDetail.user?.profile?.photo_path;
                    if (photoSrc) {
                      setImageLightbox({
                        src: photoSrc,
                        title: "Foto Profil Staf",
                        subtitle: selectedKycDetail.applicant_name || selectedKycDetail.user?.profile?.full_name || "Staf Internal",
                      });
                    }
                  }}
                  className={`w-12 h-12 rounded-2xl bg-primary text-white flex items-center justify-center font-bold text-lg shrink-0 overflow-hidden shadow-sm ${
                    (selectedKycDetail.applicant_photo || selectedKycDetail.user?.profile?.photo_path)
                      ? "cursor-pointer hover:opacity-90 hover:ring-2 hover:ring-primary/20 transition"
                      : ""
                  }`}
                  title={(selectedKycDetail.applicant_photo || selectedKycDetail.user?.profile?.photo_path) ? "Klik untuk melihat foto profil ukuran penuh" : undefined}
                >
                  {selectedKycDetail.applicant_photo || selectedKycDetail.user?.profile?.photo_path ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={selectedKycDetail.applicant_photo || selectedKycDetail.user?.profile?.photo_path}
                      alt={selectedKycDetail.applicant_name || "Staf"}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    (selectedKycDetail.applicant_name || selectedKycDetail.user?.profile?.full_name || "S").charAt(0).toUpperCase()
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-primary px-2 py-0.5 rounded-full bg-sky-light border border-sky">
                      ONBOARDING STAF INTERNAL (CR-03)
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${selectedKycDetail.status === "VERIFIED"
                        ? "bg-emerald-100 text-emerald-800"
                        : selectedKycDetail.status === "REVISION_REQUIRED"
                          ? "bg-amber-100 text-amber-800"
                          : selectedKycDetail.status === "REJECTED"
                            ? "bg-rose-100 text-rose-800"
                            : "bg-sky-light text-primary"
                        }`}
                    >
                      {selectedKycDetail.status === "PENDING" ? "PENDING_REVIEW" : selectedKycDetail.status}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold font-display text-neutral-dark mt-1">
                    {selectedKycDetail.applicant_name || selectedKycDetail.user?.profile?.full_name || selectedKycDetail.user?.profile?.display_name || "Staf Internal"}
                  </h3>
                  <p className="text-xs text-neutral-slate">
                    ID Verifikasi: <span className="font-mono text-primary font-bold">{selectedKycDetail.id}</span> • NIP: <span className="font-mono text-neutral-dark font-bold">{selectedKycDetail.applicant_employee_id || selectedKycDetail.user?.profile?.employee_id || "-"}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedKycDetail(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-700 flex items-center justify-center transition cursor-pointer"
              >
                <X size={16} weight="bold" />
              </button>
            </div>

            {/* 4 Point Onboarding Overview */}
            <div className="space-y-4">
              {/* Point 1: Profil Pribadi & Kontak */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-neutral-dark uppercase tracking-wider flex items-center gap-1.5">
                    <User size={15} className="text-primary" />
                    Tahap 1: Profil Pribadi &amp; Kontak Staf
                  </span>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1">
                    <CheckCircle size={12} weight="fill" />
                    Telah Diisi Staf
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-neutral-muted text-[11px] block">Nama Lengkap Staf:</span>
                    <span className="font-semibold text-neutral-dark">
                      {selectedKycDetail.applicant_name || selectedKycDetail.user?.profile?.full_name || "-"}
                    </span>
                  </div>
                  <div>
                    <span className="text-neutral-muted text-[11px] block">Nama Sesuai KTP (Legal Name):</span>
                    <span className="font-semibold text-neutral-dark">
                      {selectedKycDetail.applicant_legal_name || selectedKycDetail.user?.profile?.legal_name || selectedKycDetail.applicant_name || "-"}
                    </span>
                  </div>
                  <div>
                    <span className="text-neutral-muted text-[11px] block">Email Resmi Kantor:</span>
                    <span className="font-mono text-neutral-dark">
                      {selectedKycDetail.applicant_email || selectedKycDetail.user?.email || "-"}
                    </span>
                  </div>
                  <div>
                    <span className="text-neutral-muted text-[11px] block">Nomor HP / WhatsApp Aktif:</span>
                    <span className="text-neutral-dark font-medium">
                      {selectedKycDetail.applicant_phone || selectedKycDetail.user?.phone_e164 || "-"}
                    </span>
                  </div>
                  <div>
                    <span className="text-neutral-muted text-[11px] block">Jenis Kelamin:</span>
                    <span className="font-semibold text-neutral-dark">
                      {selectedKycDetail.applicant_gender || selectedKycDetail.onboarding_data?.profile?.gender || (selectedKycDetail.user?.profile as any)?.gender || "-"}
                    </span>
                  </div>
                  <div>
                    <span className="text-neutral-muted text-[11px] block">Tanggal Lahir:</span>
                    <span className="font-semibold text-neutral-dark">
                      {selectedKycDetail.applicant_birth_date ? String(selectedKycDetail.applicant_birth_date).split("T")[0] : selectedKycDetail.onboarding_data?.profile?.birth_date ? String(selectedKycDetail.onboarding_data.profile.birth_date).split("T")[0] : "-"}
                    </span>
                  </div>
                </div>

                {/* Foto Profil Preview Tahap 1 */}
                {(selectedKycDetail.applicant_photo || selectedKycDetail.user?.profile?.photo_path || selectedKycDetail.onboarding_data?.profile?.photo_path) && (
                  <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div
                        onClick={() => {
                          const src = selectedKycDetail.applicant_photo || selectedKycDetail.user?.profile?.photo_path || selectedKycDetail.onboarding_data?.profile?.photo_path;
                          setImageLightbox({
                            src,
                            title: "Foto Profil Staf",
                            subtitle: selectedKycDetail.applicant_name || selectedKycDetail.user?.profile?.full_name || "Staf Internal",
                          });
                        }}
                        className="w-10 h-10 rounded-xl overflow-hidden border border-slate-200 bg-white shrink-0 cursor-pointer hover:opacity-90 transition"
                        title="Klik untuk memperbesar"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={selectedKycDetail.applicant_photo || selectedKycDetail.user?.profile?.photo_path || selectedKycDetail.onboarding_data?.profile?.photo_path}
                          alt="Foto Profil"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div>
                        <span className="text-[11px] font-bold text-neutral-dark block">Foto Profil Staf</span>
                        <span className="text-[11px] text-neutral-muted">Diunggah saat pengisian profil tahap 1</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const src = selectedKycDetail.applicant_photo || selectedKycDetail.user?.profile?.photo_path || selectedKycDetail.onboarding_data?.profile?.photo_path;
                        setImageLightbox({
                          src,
                          title: "Foto Profil Staf",
                          subtitle: selectedKycDetail.applicant_name || selectedKycDetail.user?.profile?.full_name || "Staf Internal",
                        });
                      }}
                      className="px-3 py-1.5 rounded-xl bg-sky-light text-primary hover:bg-sky-light text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                    >
                      <ArrowsOutSimple size={13} weight="bold" />
                      <span>Buka Foto Profil</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Point 2: Pengecekan Berkas (NIK & e-KTP) */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-neutral-dark uppercase tracking-wider flex items-center gap-1.5">
                    <IdentificationCard size={15} className="text-primary" />
                    Tahap 2: Pengecekan Berkas (NIK &amp; e-KTP)
                  </span>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1">
                    <CheckCircle size={12} weight="fill" />
                    Telah Diunggah
                  </span>
                </div>
                <div className="space-y-3 text-xs">
                  <div>
                    <span className="text-neutral-muted text-[11px] block">Nomor Induk Kependudukan (NIK):</span>
                    <span className="font-mono font-bold text-neutral-dark text-sm tracking-wider">
                      {selectedKycDetail.nik_masked || selectedKycDetail.onboarding_data?.berkas?.nik_masked || "3171************"}
                    </span>
                    <span className="text-[11px] text-neutral-muted block mt-0.5">Terenkripsi server-side AES-256</span>
                  </div>

                  {/* Documents List & Preview */}
                  {selectedKycDetail.documents && selectedKycDetail.documents.length > 0 ? (
                    <div className="space-y-2 pt-2 border-t border-slate-200">
                      <span className="text-[11px] font-bold text-slate-700 block">
                        Berkas Fisik e-KTP Terunggah ({selectedKycDetail.documents.length} dokumen):
                      </span>
                      {selectedKycDetail.documents.map((doc: any) => (
                        <div key={doc.id} className="p-3 bg-white rounded-xl border border-slate-200 space-y-2">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <FileText size={18} className="text-primary shrink-0" />
                              <div>
                                <span className="font-bold text-neutral-dark block">{doc.type || "KTP Staf"}</span>
                                <span className="text-[11px] text-neutral-muted font-mono">
                                  {doc.mime || "image/jpeg"} • {doc.size_bytes ? `${Math.round(doc.size_bytes / 1024)} KB` : "Dokumen"}
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setImageLightbox({
                                    src: `${doc.download_url}?inline=true`,
                                    title: doc.type || "Dokumen Asli e-KTP",
                                    subtitle: `ID Verifikasi: ${selectedKycDetail.id} • ${selectedKycDetail.applicant_name || "Staf"}`,
                                  })
                                }
                                className="px-2.5 py-1.5 rounded-xl bg-sky-light text-primary hover:bg-sky-light text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                              >
                                <ArrowsOutSimple size={12} weight="bold" />
                                <span>Perbesar</span>
                              </button>
                              <a
                                href={doc.download_url}
                                target="_blank"
                                rel="noreferrer"
                                className="px-2.5 py-1.5 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 text-xs font-bold transition flex items-center gap-1"
                              >
                                <Eye size={12} />
                                <span>Buka / Unduh</span>
                              </a>
                            </div>
                          </div>

                          {/* Image preview */}
                          {doc.download_url && (
                            <div
                              onClick={() =>
                                setImageLightbox({
                                  src: `${doc.download_url}?inline=true`,
                                  title: doc.type || "Dokumen Asli e-KTP",
                                  subtitle: `ID Verifikasi: ${selectedKycDetail.id} • ${selectedKycDetail.applicant_name || "Staf"}`,
                                })
                              }
                              className="mt-2 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 p-1 flex justify-center cursor-pointer hover:border-primary hover:shadow-sm transition"
                              title="Klik untuk memperbesar dokumen e-KTP"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={`${doc.download_url}?inline=true`}
                                alt="Pratinjau e-KTP"
                                className="max-h-52 object-contain rounded-lg bg-white"
                              />
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-3 bg-white rounded-xl border border-slate-200 text-[11px] text-slate-500 italic">
                      Dokumen e-KTP tersimpan dalam berkas verifikasi identitas resmi.
                    </div>
                  )}
                </div>
              </div>

              {/* Point 3: Perjanjian Kerahasiaan (NDA) */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-neutral-dark uppercase tracking-wider flex items-center gap-1.5">
                    <FileText size={15} className="text-primary" />
                    Tahap 3: Perjanjian Kerahasiaan Informasi (NDA)
                  </span>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1">
                    <CheckCircle size={12} weight="fill" />
                    Disetujui Digital
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <div>
                    <span className="text-neutral-muted text-[11px] block">Versi Dokumen:</span>
                    <span className="font-mono font-bold text-neutral-dark">
                      {selectedKycDetail.onboarding_data?.nda?.version || "NDA-SERVIO-v2026.1"}
                    </span>
                  </div>
                  <div>
                    <span className="text-neutral-muted text-[11px] block">Status Penandatanganan:</span>
                    <span className="text-emerald-700 font-bold">
                      Telah Disetujui Secara Mengikat
                    </span>
                  </div>
                </div>
                <p className="text-[11px] text-slate-500 pt-1 border-t border-slate-200">
                  Staf menyetujui kewajiban perlindungan rahasia data pengguna, mitra, transaksi, dan algoritma sistem SERVIO sesuai UU PDP dan UU ITE.
                </p>
              </div>

              {/* Point 4: Konfirmasi Hak Akses Sistem */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-neutral-dark uppercase tracking-wider flex items-center gap-1.5">
                    <ShieldCheck size={15} className="text-primary" />
                    Tahap 4: Konfirmasi Hak Akses Sistem
                  </span>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1">
                    <CheckCircle size={12} weight="fill" />
                    Dikonfirmasi Staf
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                  <div>
                    <span className="text-neutral-muted text-[11px] block">Role &amp; Otoritas:</span>
                    <span className="font-bold text-primary">
                      {selectedKycDetail.applicant_role_name || selectedKycDetail.applicant_role || "ADMIN_OPERATIONS"}
                    </span>
                  </div>
                  <div>
                    <span className="text-neutral-muted text-[11px] block">Departemen:</span>
                    <span className="font-semibold text-neutral-dark">
                      {selectedKycDetail.applicant_department || "Operasional"}
                    </span>
                  </div>
                  <div>
                    <span className="text-neutral-muted text-[11px] block">Prinsip Akses:</span>
                    <span className="text-slate-700 font-medium">Least-Privilege Scoped</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer Decisions */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setSelectedKycDetail(null)}
                className="w-full sm:w-auto px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-neutral-dark hover:bg-slate-50 transition cursor-pointer"
              >
                Tutup Detail
              </button>

              {(selectedKycDetail.status === "PENDING" || selectedKycDetail.status === "PENDING_REVIEW") && (
                <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      const item = selectedKycDetail;
                      setSelectedKycDetail(null);
                      setDecisionModal({
                        id: item.id,
                        name: item.applicant_name || item.user?.profile?.full_name || item.user?.email,
                        email: item.applicant_email || item.user?.email,
                        action: "REQUEST_REVISION",
                      });
                    }}
                    className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-servio-sm transition cursor-pointer"
                  >
                    Minta Revisi
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const item = selectedKycDetail;
                      setSelectedKycDetail(null);
                      setDecisionModal({
                        id: item.id,
                        name: item.applicant_name || item.user?.profile?.full_name || item.user?.email,
                        email: item.applicant_email || item.user?.email,
                        action: "REJECT",
                      });
                    }}
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-servio-sm transition cursor-pointer"
                  >
                    Tolak
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const item = selectedKycDetail;
                      setSelectedKycDetail(null);
                      setDecisionModal({
                        id: item.id,
                        name: item.applicant_name || item.user?.profile?.full_name || item.user?.email,
                        email: item.applicant_email || item.user?.email,
                        action: "APPROVE",
                      });
                    }}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-servio-sm transition cursor-pointer"
                  >
                    Setujui Pengajuan
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Lightbox Preview Modal for Photos and KTP */}
      {imageLightbox && (
        <div
          className="fixed inset-0 bg-neutral-dark/80 z-[9999] flex flex-col items-center justify-center p-4 animate-fadeIn"
          onClick={() => setImageLightbox(null)}
        >
          <div
            className="bg-white rounded-xl max-w-3xl w-full p-5 shadow-2xl border border-slate-200/80 space-y-4 max-h-[92vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Lightbox Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold font-display text-neutral-dark">
                  {imageLightbox.title}
                </h3>
                {imageLightbox.subtitle && (
                  <p className="text-xs text-neutral-slate mt-0.5">
                    {imageLightbox.subtitle}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={imageLightbox.src}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 rounded-xl bg-sky-light hover:bg-sky-light text-primary text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                  title="Buka gambar di tab baru"
                >
                  <Eye size={14} weight="bold" />
                  <span>Tab Baru</span>
                </a>
                <button
                  type="button"
                  onClick={() => setImageLightbox(null)}
                  className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition cursor-pointer"
                >
                  <X size={16} weight="bold" />
                </button>
              </div>
            </div>

            {/* Lightbox Image View */}
            <div className="flex-1 min-h-0 flex items-center justify-center bg-slate-950/5 rounded-2xl p-2 border border-slate-200 overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imageLightbox.src}
                alt={imageLightbox.title}
                className="max-h-[65vh] max-w-full object-contain rounded-xl shadow-sm"
              />
            </div>

            {/* Lightbox Footer */}
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
              <span className="text-[11px] text-neutral-muted">
                Dokumen resmi terverifikasi sistem SERVIO
              </span>
              <button
                type="button"
                onClick={() => setImageLightbox(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-neutral-dark font-semibold transition cursor-pointer"
              >
                Tutup Pratinjau
              </button>
            </div>
          </div>
        </div>
      )}

    </>
  );
}
