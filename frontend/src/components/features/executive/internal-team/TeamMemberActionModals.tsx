"use client";

import React from "react";
import { SpinnerGap, WarningCircle, ShieldCheck, Prohibit, CheckCircle, Briefcase, Trash, ShieldWarning } from "@phosphor-icons/react";

export interface TeamMemberActionModalsProps {
  [key: string]: any;
}

export function TeamMemberActionModals(props: TeamMemberActionModalsProps) {
  const {
    previewEmployeeId,
    handleEditEmploymentSubmit,
    handleAddStaffSubmit,
    handleConfirmDeleteStaff,
    handleConfirmStatusChange,
    handleConfirmOffboard,
    deletingId,
    deleteTarget,
    setDeleteTarget,
    statusTarget,
    setStatusTarget,
    updatingStatusId,
    offboardTarget,
    setOffboardTarget,
    offboardingId,
    offboardReason,
    setOffboardReason,
    editTarget,
    setEditTarget,
    editFormData,
    setEditFormData,
    updatingEmployment,
    showModal,
    setShowModal,
    formData,
    setFormData,
    submitting,
    errorMsg,
  } = props;

  return (
    <>
      {/* Modal: Edit Employment Metadata (Level 04 Section 53) */}
      {editTarget && (
        <div className="fixed inset-0 bg-neutral-dark/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-md w-full shadow-servio-xl space-y-4 animate-fadeIn">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold font-display text-neutral-dark">
                  Edit Konteks Pekerjaan Staf
                </h3>
                <p className="text-xs text-neutral-slate mt-0.5">
                  Ubah data departemen, posisi operasional, dan tanggal mulai staf {editTarget.fullName}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="text-xs font-semibold text-neutral-slate hover:text-neutral-dark p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleEditEmploymentSubmit} className="space-y-3">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-neutral-dark">
                  Departemen
                </label>
                <input
                  type="text"
                  required
                  value={editFormData.department}
                  onChange={(e) => setEditFormData({ ...editFormData, department: e.target.value })}
                  placeholder="Contoh: Operations, Finance, Customer Care"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm text-neutral-dark focus:outline-none focus:border-primary focus:bg-white"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-neutral-dark">
                  Posisi Operasional
                </label>
                <input
                  type="text"
                  required
                  value={editFormData.position}
                  onChange={(e) => setEditFormData({ ...editFormData, position: e.target.value })}
                  placeholder="Contoh: Operations Specialist, Verifikator"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm text-neutral-dark focus:outline-none focus:border-primary focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-neutral-dark">
                    Tipe Pekerjaan
                  </label>
                  <select
                    value={editFormData.employmentType}
                    onChange={(e) => setEditFormData({ ...editFormData, employmentType: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm text-neutral-dark focus:outline-none focus:border-primary focus:bg-white"
                  >
                    <option value="FULL_TIME">FULL_TIME</option>
                    <option value="PART_TIME">PART_TIME</option>
                    <option value="CONTRACT">CONTRACT</option>
                    <option value="INTERN">INTERN</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-neutral-dark">
                    Tanggal Mulai
                  </label>
                  <input
                    type="date"
                    required
                    value={editFormData.startDate}
                    onChange={(e) => setEditFormData({ ...editFormData, startDate: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm text-neutral-dark focus:outline-none focus:border-primary focus:bg-white"
                  />
                </div>
              </div>

              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-[11px] text-neutral-slate">
                Catatan: Employee ID (<code className="font-mono text-primary font-bold">{editTarget.employeeId}</code>) dan Status merupakan field terproteksi dan tidak diubah di sini.
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-neutral-dark hover:bg-slate-50 transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={updatingEmployment}
                  className="px-5 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary-hover disabled:opacity-60 transition flex items-center gap-1.5"
                >
                  {updatingEmployment ? (
                    <>
                      <SpinnerGap size={14} className="animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <span>Simpan Perubahan</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add Account (Section 25, 26, 51) */}
      {showModal && (
        <div className="fixed inset-0 bg-neutral-dark/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-lg w-full shadow-servio-xl space-y-4 max-h-[90vh] overflow-y-auto animate-fadeIn">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold font-display text-neutral-dark">
                  Tambah Akun Staf Internal
                </h3>
                <p className="text-xs text-neutral-slate mt-0.5">
                  Buat akun staf operasional SERVIO lengkap dengan employment context & onboarding.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-xs font-semibold text-neutral-slate hover:text-neutral-dark"
              >
                ✕
              </button>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                <WarningCircle size={16} className="shrink-0 text-rose-600" weight="fill" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleAddStaffSubmit} className="space-y-3">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-neutral-dark">
                  Nama Lengkap <span className="text-rose-500">*</span>
                </label>
                <input
                  id="input-staff-fullname"
                  type="text"
                  required
                  value={formData.fullName}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                  placeholder="Contoh: Budi Santoso"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm text-neutral-dark focus:outline-none focus:border-primary focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-neutral-dark">
                    Employee ID / NIP Staf
                  </label>
                  <div className="px-3 py-2 bg-slate-50 border border-slate-200/90 rounded-xl text-xs flex items-center justify-between">
                    <span className="font-mono text-slate-800 font-bold text-xs tracking-wide">
                      {previewEmployeeId}
                    </span>
                    <span className="text-[11px] font-bold px-2 py-0.5 bg-emerald-100 text-emerald-700 rounded-md">
                      Auto-Generate
                    </span>
                  </div>
                  <p className="text-[11px] text-neutral-slate">
                    Dibuat otomatis oleh database dari identitas role &amp; nama staf.
                  </p>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-neutral-dark">
                    Peran / Role <span className="text-rose-500">*</span>
                  </label>
                  <select
                    id="select-staff-role"
                    value={formData.role}
                    onChange={(e) => {
                      const nextRole = e.target.value as "ADMIN_OPERATIONS" | "FINANCE_PAYMENT_OPS" | "CUSTOMER_SUPPORT";
                      const defaultPos = nextRole === "ADMIN_OPERATIONS"
                        ? "Operations Administrator"
                        : nextRole === "FINANCE_PAYMENT_OPS"
                          ? "Finance Operations Staff"
                          : "Customer Care Officer";
                      const defaultDept = nextRole === "FINANCE_PAYMENT_OPS"
                        ? "Finance"
                        : nextRole === "CUSTOMER_SUPPORT"
                          ? "Customer Care"
                          : "Operations";
                      setFormData({
                        ...formData,
                        role: nextRole,
                        position: defaultPos,
                        department: defaultDept,
                      });
                    }}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm text-neutral-dark focus:outline-none focus:border-primary focus:bg-white"
                  >
                    <option value="ADMIN_OPERATIONS">ADMIN_OPERATIONS</option>
                    <option value="FINANCE_PAYMENT_OPS">FINANCE_PAYMENT_OPS</option>
                    <option value="CUSTOMER_SUPPORT">CUSTOMER_SUPPORT</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-neutral-dark">
                    Departemen <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="input-staff-department"
                    type="text"
                    required
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    placeholder="Operations"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm text-neutral-dark focus:outline-none focus:border-primary focus:bg-white"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-neutral-dark">
                    Posisi / Jabatan
                  </label>
                  <input
                    id="input-staff-position"
                    type="text"
                    value={formData.position}
                    onChange={(e) => setFormData({ ...formData, position: e.target.value })}
                    placeholder="Operations Administrator"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm text-neutral-dark focus:outline-none focus:border-primary focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-neutral-dark">
                    Email Kantor <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="input-staff-email"
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="staf@servio.id"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm text-neutral-dark focus:outline-none focus:border-primary focus:bg-white"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-neutral-dark">
                    Nomor Telepon
                  </label>
                  <input
                    id="input-staff-phone"
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="+628123456789"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm text-neutral-dark focus:outline-none focus:border-primary focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-neutral-dark">
                    Tipe Pekerjaan
                  </label>
                  <select
                    value={formData.employmentType}
                    onChange={(e) => setFormData({ ...formData, employmentType: e.target.value as any })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm text-neutral-dark focus:outline-none focus:border-primary focus:bg-white"
                  >
                    <option value="FULL_TIME">FULL_TIME</option>
                    <option value="PART_TIME">PART_TIME</option>
                    <option value="CONTRACT">CONTRACT</option>
                    <option value="INTERN">INTERN</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-neutral-dark">
                    Tanggal Mulai
                  </label>
                  <input
                    id="input-staff-startdate"
                    type="date"
                    required
                    value={formData.startDate}
                    onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm text-neutral-dark focus:outline-none focus:border-primary focus:bg-white"
                  />
                </div>
              </div>

              <div className="p-3 bg-sky-light rounded-xl border border-sky text-[11px] text-neutral-dark flex items-start gap-2">
                <ShieldCheck size={16} className="text-primary shrink-0 mt-0.5" weight="fill" />
                <span>
                  Sesuai Level 04 Section 25, CEO tidak memasukkan kata sandi staf. Tautan undangan aktivasi akan digenerate otomatis agar staf menentukan kata sandi sendiri.
                </span>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-neutral-dark hover:bg-slate-50 transition"
                >
                  Batal
                </button>
                <button
                  id="btn-staff-submit"
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary-hover disabled:opacity-60 transition flex items-center gap-1.5"
                >
                  {submitting ? (
                    <>
                      <SpinnerGap size={14} className="animate-spin" />
                      <span>Membuat...</span>
                    </>
                  ) : (
                    <span>Buat Akun & Undangan</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Konfirmasi Nonaktifkan / Aktifkan Akun Staf */}
      {statusTarget && (
        <div className="fixed inset-0 bg-neutral-dark/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-md w-full shadow-servio-xl space-y-4 animate-fadeIn">
            <div className="flex items-start gap-3.5">
              <div className={`p-3 rounded-2xl shrink-0 ${statusTarget.nextStatus === "SUSPENDED"
                ? "bg-amber-100 text-amber-600"
                : "bg-emerald-100 text-emerald-600"
                }`}>
                {statusTarget.nextStatus === "SUSPENDED" ? (
                  <Prohibit size={26} weight="fill" />
                ) : (
                  <CheckCircle size={26} weight="fill" />
                )}
              </div>
              <div className="flex-1">
                <h3 className="text-base font-bold font-display text-neutral-dark">
                  {statusTarget.nextStatus === "SUSPENDED"
                    ? "Konfirmasi Penangguhan Staf (SUSPENDED)"
                    : "Konfirmasi Aktifkan Kembali Akun Staf"}
                </h3>
                <p className="text-xs text-neutral-slate mt-0.5">
                  {statusTarget.nextStatus === "SUSPENDED"
                    ? "Penangguhan akan memblokir kesiapan operasional (Readiness = NOT_READY) dan akses operasional staff."
                    : "Tindakan ini akan mengaktifkan kembali status pekerjaan staf menjadi ACTIVE."}
                </p>
              </div>
            </div>

            {/* Staff info */}
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs space-y-1.5 text-neutral-dark">
              <div className="flex justify-between">
                <span className="text-neutral-slate">Nama Staf:</span>
                <span className="font-bold">{statusTarget.member.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-slate">Employee ID:</span>
                <span className="font-mono text-primary font-bold">{statusTarget.member.employeeId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-slate">Role:</span>
                <span className="font-semibold">{statusTarget.member.role}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-slate">Email Kantor:</span>
                <span>{statusTarget.member.email}</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={Boolean(updatingStatusId)}
                onClick={() => setStatusTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-neutral-dark hover:bg-slate-50 transition disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={Boolean(updatingStatusId)}
                onClick={handleConfirmStatusChange}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-white text-xs font-bold transition disabled:opacity-50 shadow-servio-sm ${statusTarget.nextStatus === "SUSPENDED"
                  ? "bg-amber-600 hover:bg-amber-700"
                  : "bg-emerald-600 hover:bg-emerald-700"
                  }`}
              >
                {updatingStatusId && <SpinnerGap size={14} className="animate-spin" />}
                <span>
                  {statusTarget.nextStatus === "SUSPENDED" ? "Tangguhkan Pekerjaan" : "Aktifkan Pekerjaan"}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Konfirmasi Offboard Staf (Level 04 Section 34 & 57) */}
      {offboardTarget && (
        <div className="fixed inset-0 bg-neutral-dark/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-md w-full shadow-servio-xl space-y-4 animate-fadeIn">
            <div className="flex items-start gap-3.5">
              <div className="p-3 rounded-2xl bg-sky-light text-primary shrink-0">
                <Briefcase size={26} weight="fill" />
              </div>
              <div className="flex-1">
                <h3 className="text-base font-bold font-display text-neutral-dark">
                  Konfirmasi Offboard Staf
                </h3>
                <p className="text-xs text-neutral-slate mt-0.5">
                  Mengakhiri hubungan kerja operasional staf {offboardTarget.fullName} ({offboardTarget.employeeId}).
                </p>
              </div>
            </div>

            <div className="p-3 bg-sky-light border border-sky rounded-2xl text-[11px] text-neutral-dark space-y-1">
              <p className="font-bold text-neutral-dark">Ketentuan Offboarding Level 04:</p>
              <ul className="list-disc pl-4 space-y-0.5">
                <li>Riwayat data pekerjaan dan identitas <strong>tetap tersimpan</strong> untuk kepatuhan audit.</li>
                <li>Status pekerjaan berubah menjadi <strong>OFFBOARDED</strong> (terminal state).</li>
                <li>Seluruh penugasan peran dicabut dan Operational Readiness menjadi <strong>NOT_READY</strong>.</li>
              </ul>
            </div>

            <div className="space-y-1 text-xs">
              <label className="block font-semibold text-neutral-dark">
                Alasan / Catatan Offboarding
              </label>
              <textarea
                value={offboardReason}
                onChange={(e) => setOffboardReason(e.target.value)}
                placeholder="Contoh: Pengunduran diri sukarela / Kontrak kerja berakhir"
                rows={2}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm text-neutral-dark focus:outline-none focus:border-primary focus:bg-white"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={Boolean(offboardingId)}
                onClick={() => setOffboardTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-neutral-dark hover:bg-slate-50 transition"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={Boolean(offboardingId)}
                onClick={handleConfirmOffboard}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary hover:bg-primary-dark text-white text-xs font-bold transition shadow-servio-sm"
              >
                {offboardingId && <SpinnerGap size={14} className="animate-spin" />}
                <span>Offboard Staf</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Konfirmasi Hapus Akun Staf */}
      {deleteTarget && (
        <div className="fixed inset-0 bg-neutral-dark/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-md w-full shadow-servio-xl space-y-4 animate-fadeIn">
            <div className="flex items-start gap-3.5">
              <div className="p-3 rounded-2xl bg-rose-100 text-rose-600 shrink-0">
                <Trash size={26} weight="fill" />
              </div>
              <div className="flex-1">
                <h3 className="text-base font-bold font-display text-neutral-dark">
                  Konfirmasi Hapus Akun Staf
                </h3>
                <p className="text-xs text-neutral-slate mt-0.5">
                  Apakah Anda yakin ingin menghapus akun staf operasional berikut?
                </p>
              </div>
            </div>

            {/* Staff info */}
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs space-y-1.5 text-neutral-dark">
              <div className="flex justify-between">
                <span className="text-neutral-slate">Nama Staf:</span>
                <span className="font-bold">{deleteTarget.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-slate">Employee ID:</span>
                <span className="font-mono text-primary font-bold">{deleteTarget.employeeId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-slate">Role:</span>
                <span className="font-semibold">{deleteTarget.role}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-slate">Email Kantor:</span>
                <span>{deleteTarget.email}</span>
              </div>
            </div>

            {/* Retention Notice */}
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-800 space-y-1">
              <span className="font-bold flex items-center gap-1">
                <ShieldWarning size={14} className="text-amber-600" />
                Kebijakan Retensi Data &amp; Kepatuhan:
              </span>
              <p>
                Sesuai CR-03, akun dengan riwayat onboarding, berkas identitas, NDA, atau audit tidak akan dihapus permanen (no hard delete), melainkan dinonaktifkan (deactivated) untuk integritas audit tata kelola.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={Boolean(deletingId)}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-neutral-dark hover:bg-slate-50 transition disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={Boolean(deletingId)}
                onClick={handleConfirmDeleteStaff}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition disabled:opacity-50 shadow-servio-sm"
              >
                {deletingId && <SpinnerGap size={14} className="animate-spin" />}
                <span>Hapus Akun Staf</span>
              </button>
            </div>
          </div>
        </div>
      )}

    </>
  );
}
