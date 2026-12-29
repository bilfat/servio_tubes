"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { authApi } from "@/lib/servioApi";
import { AddressCascadingForm, AddressData } from "@/components/identity/AddressCascadingForm";
import {
  ArrowRight,
  ArrowLeft,
  CheckCircle,
  WarningCircle,
  SpinnerGap,
  UploadSimple,
  IdentificationCard,
  Clock,
} from "@phosphor-icons/react";
import {
  EMPTY_ADDRESS,
  INPUT_FIELD_CLASS,
  PRIMARY_BUTTON_CLASS,
  SECONDARY_BUTTON_CLASS,
} from "./RegisterTypes";

interface CustomerRegisterFlowProps {
  onBackToSelect: () => void;
}

export function CustomerRegisterFlow({ onBackToSelect }: CustomerRegisterFlowProps) {
  const router = useRouter();
  const [custStep, setCustStep] = useState<1 | 2 | 3>(1);
  const [custData, setCustData] = useState({
    fullName: "",
    email: "",
    phone: "",
    password: "",
    password_confirmation: "",
    nik: "",
  });
  const [custKtpFile, setCustKtpFile] = useState<File | null>(null);
  const [custAddress, setCustAddress] = useState<AddressData>({ ...EMPTY_ADDRESS });
  const [custOtp, setCustOtp] = useState("");
  const [custVerificationInfo, setCustVerificationInfo] = useState<{
    id?: string;
    debugOtp?: string;
  } | null>(null);
  const [resendCountdown, setResendCountdown] = useState(30);
  const [resending, setResending] = useState(false);
  const [resendSuccess, setResendSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    try {
      const stored = sessionStorage.getItem("servio_pending_verification");
      if (!stored) return;
      const parsed = JSON.parse(stored);
      const ageMs = Date.now() - (parsed.timestamp || 0);
      const ONE_HOUR_MS = 60 * 60 * 1000;
      if (ageMs < ONE_HOUR_MS && parsed.email) {
        setCustStep(3);
        setCustData((prev) => ({
          ...prev,
          fullName: parsed.fullName || prev.fullName,
          email: parsed.email || prev.email,
          phone: parsed.phone || prev.phone,
          password: parsed.password || prev.password,
          nik: parsed.nik || prev.nik,
        }));
        if (parsed.address) setCustAddress(parsed.address);
        if (parsed.verificationInfo) setCustVerificationInfo(parsed.verificationInfo);
      } else {
        sessionStorage.removeItem("servio_pending_verification");
      }
    } catch {
      // Ignore storage read error
    }
  }, []);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (custStep === 3 && resendCountdown > 0) {
      timer = setTimeout(() => setResendCountdown((prev) => prev - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [custStep, resendCountdown]);

  const handleCustomerStep1 = (e: React.FormEvent) => {
    e.preventDefault();
    if (custData.password.length < 8) {
      setErrorMsg("Password minimal 8 karakter.");
      return;
    }
    if (custData.password !== custData.password_confirmation) {
      setErrorMsg("Konfirmasi password tidak cocok.");
      return;
    }
    setErrorMsg(null);
    setCustStep(2);
  };

  const handleCustomerStep2Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (custData.nik && custData.nik.length !== 16) {
      setErrorMsg("NIK harus berjumlah 16 digit.");
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      const formData = new FormData();
      formData.append("fullName", custData.fullName);
      formData.append("email", custData.email);
      formData.append("phone", custData.phone);
      formData.append("password", custData.password);
      formData.append("password_confirmation", custData.password_confirmation);
      if (custData.nik) formData.append("nik", custData.nik);
      if (custKtpFile) formData.append("ktpFile", custKtpFile);
      if (custAddress && (custAddress.street_address || custAddress.province_name)) {
        formData.append("address_json", JSON.stringify(custAddress));
        formData.append("address", JSON.stringify(custAddress));
      }

      const res = await authApi.registerCustomer(formData);
      if (res.data?.verification) {
        setCustVerificationInfo(res.data.verification);
      }
      try {
        sessionStorage.setItem(
          "servio_pending_verification",
          JSON.stringify({
            family: "CUSTOMER",
            email: custData.email,
            phone: custData.phone,
            fullName: custData.fullName,
            password: custData.password,
            nik: custData.nik,
            address: custAddress,
            verificationInfo: res.data?.verification,
            timestamp: Date.now(),
          })
        );
      } catch {}

      setResendCountdown(30);
      setResendSuccess(false);
      setCustStep(3);
    } catch (err: unknown) {
      const error = err as Error & { message?: string };
      if (error.message && error.message.includes("proses verifikasi OTP")) {
        setErrorMsg(error.message);
        setCustStep(3);
        try {
          sessionStorage.setItem(
            "servio_pending_verification",
            JSON.stringify({
              family: "CUSTOMER",
              email: custData.email,
              phone: custData.phone,
              fullName: custData.fullName,
              password: custData.password,
              nik: custData.nik,
              timestamp: Date.now(),
            })
          );
        } catch {}
        return;
      }
      setErrorMsg(error.message || "Gagal melakukan pendaftaran pelanggan.");
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendCountdown > 0 || resending) return;
    setResending(true);
    setErrorMsg(null);
    setResendSuccess(false);

    try {
      const res = await authApi.resendOtp(custData.email, custVerificationInfo?.id);
      if (res.data) {
        setResendSuccess(true);
        setResendCountdown(30);
        const newChallengeId = res.data.challenge_id;
        if (newChallengeId) {
          setCustVerificationInfo((prev) => ({
            ...prev,
            id: newChallengeId,
          }));
        }
      } else if (res.message) {
        setErrorMsg(res.message);
      }
    } catch (err: unknown) {
      const error = err as Error & { message?: string };
      setErrorMsg(error.message || "Gagal mengirim ulang kode OTP.");
    } finally {
      setResending(false);
    }
  };

  const handleCustomerVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!custOtp || custOtp.length < 6) {
      setErrorMsg("Masukkan 6 digit kode OTP.");
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      await authApi.verifyCode(custOtp, "ACCOUNT_VERIFICATION", custData.email);
      try {
        sessionStorage.removeItem("servio_pending_verification");
      } catch {}

      if (custData.password) {
        try {
          await authApi.login(custData.email, custData.password);
        } catch (loginErr) {
          console.warn("Auto-login sesi pelanggan setelah OTP:", loginErr);
        }
      }
      if (custData.nik && custData.nik.length === 16) {
        try {
          await authApi.submitCustomerNik(custData.nik);
        } catch (nikErr) {
          console.warn("Pemberitahuan simpan NIK customer:", nikErr);
        }
      }
      router.push("/?welcome=1");
    } catch (err: unknown) {
      const error = err as Error & { message?: string };
      setErrorMsg(error.message || "Kode OTP tidak valid atau kadaluarsa.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-8 shadow-servio-md space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <button
            type="button"
            onClick={onBackToSelect}
            className="min-h-[36px] text-xs font-semibold text-neutral-slate hover:text-neutral-dark inline-flex items-center gap-1 mb-1"
          >
            <ArrowLeft size={14} /> Ganti Pilihan
          </button>
          <h1 className="type-h1 text-neutral-dark">Pendaftaran Pelanggan</h1>
        </div>
        <div className="flex items-center gap-2 text-xs font-bold text-primary">
          <span
            className={`w-7 h-7 rounded-full flex items-center justify-center text-xs ${
              custStep >= 1 ? "bg-primary text-white" : "bg-slate-100 text-neutral-muted"
            }`}
          >
            1
          </span>
          <span className="w-4 h-0.5 bg-slate-200" />
          <span
            className={`w-7 h-7 rounded-full flex items-center justify-center text-xs ${
              custStep >= 2 ? "bg-primary text-white" : "bg-slate-100 text-neutral-muted"
            }`}
          >
            2
          </span>
          <span className="w-4 h-0.5 bg-slate-200" />
          <span
            className={`w-7 h-7 rounded-full flex items-center justify-center text-xs ${
              custStep >= 3 ? "bg-primary text-white" : "bg-slate-100 text-neutral-muted"
            }`}
          >
            3
          </span>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
          <WarningCircle size={18} className="shrink-0 text-rose-600" weight="fill" />
          <span>{errorMsg}</span>
        </div>
      )}

      {custStep === 1 && (
        <form onSubmit={handleCustomerStep1} className="space-y-4">
          <p className="text-xs text-neutral-slate">
            Langkah 1 dari 3: <strong className="text-neutral-dark">Data Akun Utama</strong>
          </p>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-neutral-dark">
              Nama Lengkap Sesuai KTP <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              required
              value={custData.fullName}
              onChange={(e) => setCustData({ ...custData, fullName: e.target.value })}
              placeholder="Contoh: Budi Santoso"
              className={INPUT_FIELD_CLASS}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-neutral-dark">
                Alamat Email <span className="text-rose-600">*</span>
              </label>
              <input
                type="email"
                required
                value={custData.email}
                onChange={(e) => setCustData({ ...custData, email: e.target.value })}
                placeholder="budi@example.com"
                className={INPUT_FIELD_CLASS}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-neutral-dark">
                Nomor Telepon (WhatsApp) <span className="text-rose-600">*</span>
              </label>
              <input
                type="tel"
                required
                value={custData.phone}
                onChange={(e) => setCustData({ ...custData, phone: e.target.value })}
                placeholder="+628123456789"
                className={INPUT_FIELD_CLASS}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-neutral-dark">
                Kata Sandi <span className="text-rose-600">*</span>
              </label>
              <input
                type="password"
                required
                value={custData.password}
                onChange={(e) => setCustData({ ...custData, password: e.target.value })}
                placeholder="Minimal 8 karakter"
                className={INPUT_FIELD_CLASS}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-neutral-dark">
                Konfirmasi Kata Sandi <span className="text-rose-600">*</span>
              </label>
              <input
                type="password"
                required
                value={custData.password_confirmation}
                onChange={(e) =>
                  setCustData({ ...custData, password_confirmation: e.target.value })
                }
                placeholder="Ulangi kata sandi"
                className={INPUT_FIELD_CLASS}
              />
            </div>
          </div>

          <button type="submit" className={`w-full mt-2 ${PRIMARY_BUTTON_CLASS}`}>
            <span>Lanjut ke Verifikasi Identitas</span>
            <ArrowRight size={16} />
          </button>

          <div className="my-3 flex items-center gap-3">
            <div className="flex-1 h-px bg-slate-200" />
            <span className="text-[11px] text-neutral-muted font-medium uppercase tracking-wider whitespace-nowrap">
              Atau daftar dengan
            </span>
            <div className="flex-1 h-px bg-slate-200" />
          </div>

          <button
            type="button"
            id="google-register-btn"
            onClick={() => {
              setErrorMsg(
                "Integrasi Google OAuth live provider memerlukan konfigurasi client secret di environment."
              );
            }}
            className={`w-full ${SECONDARY_BUTTON_CLASS}`}
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
            <span>Daftar dengan Google</span>
          </button>
        </form>
      )}

      {custStep === 2 && (
        <form onSubmit={handleCustomerStep2Submit} className="space-y-4">
          <p className="text-xs text-neutral-slate">
            Langkah 2 dari 3: <strong className="text-neutral-dark">Identitas Pelanggan (NIK & KTP)</strong>
          </p>

          <div className="p-3.5 bg-sky-light border border-sky rounded-xl text-xs text-neutral-dark flex items-start gap-2.5">
            <IdentificationCard size={22} className="text-primary shrink-0 mt-0.5" weight="duotone" />
            <p className="leading-relaxed">
              Data NIK dienkripsi secara aman dan hanya digunakan untuk validasi proteksi garansi dan pesanan terverifikasi.
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-neutral-dark">
              Nomor Induk Kependudukan (NIK 16 Digit)
            </label>
            <input
              type="text"
              maxLength={16}
              value={custData.nik}
              onChange={(e) => setCustData({ ...custData, nik: e.target.value.replace(/\D/g, "") })}
              placeholder="3201xxxxxxxxxxxx"
              className={`${INPUT_FIELD_CLASS} font-mono`}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-neutral-dark">
              Upload Foto KTP (Opsional / Dapat Diunggah Nanti)
            </label>
            <label className="border-2 border-dashed border-slate-200 hover:border-primary rounded-xl p-5 flex flex-col items-center justify-center cursor-pointer transition-colors bg-slate-50/60 hover:bg-sky-light/40">
              <UploadSimple size={24} className="text-neutral-slate mb-1" />
              <span className="text-xs font-semibold text-neutral-dark">
                {custKtpFile ? custKtpFile.name : "Pilih File Foto KTP"}
              </span>
              <span className="text-[11px] text-neutral-muted mt-0.5">
                Format JPG, PNG atau PDF (Maks. 5MB)
              </span>
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.pdf"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    if (f.size > 5 * 1024 * 1024) {
                      setErrorMsg("Ukuran berkas e-KTP maksimal 5MB.");
                      return;
                    }
                    setErrorMsg(null);
                    setCustKtpFile(f);
                  }
                }}
                className="hidden"
              />
            </label>
          </div>

          <div className="pt-1">
            <AddressCascadingForm
              value={custAddress}
              onChange={setCustAddress}
              title="Alamat Lengkap Customer"
              subtitle="Alamat domisili tempat tinggal untuk verifikasi pesanan dan profil Customer"
              required={false}
              idPrefix="cust-reg"
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => setCustStep(1)}
              className={SECONDARY_BUTTON_CLASS}
            >
              Kembali
            </button>
            <button
              type="submit"
              disabled={loading}
              className={`flex-1 ${PRIMARY_BUTTON_CLASS}`}
            >
              {loading ? (
                <>
                  <SpinnerGap size={18} className="animate-spin" />
                  <span>Mendaftarkan Akun...</span>
                </>
              ) : (
                <>
                  <span>Kirim & Minta Kode OTP</span>
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {custStep === 3 && (
        <form onSubmit={handleCustomerVerifyOtp} className="space-y-4 text-center">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
            <CheckCircle size={28} weight="duotone" />
          </div>
          <div>
            <h2 className="type-h2 text-neutral-dark">Masukkan Kode Verifikasi</h2>
            <p className="text-xs text-neutral-slate mt-1 max-w-sm mx-auto">
              Kode OTP telah dikirimkan ke <strong>{custData.email}</strong> (berlaku selama 5 menit).
            </p>
          </div>

          {custVerificationInfo?.debugOtp && (
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
              <span className="text-[11px] text-neutral-slate block mb-1">
                Mode Pengujian Lokal: Kode OTP Anda
              </span>
              <button
                type="button"
                onClick={() => setCustOtp(custVerificationInfo.debugOtp || "")}
                className="text-base font-bold font-mono tracking-widest text-primary hover:underline"
              >
                {custVerificationInfo.debugOtp} (Klik untuk Mengisi)
              </button>
            </div>
          )}

          <div className="max-w-xs mx-auto">
            <input
              type="text"
              maxLength={6}
              required
              value={custOtp}
              onChange={(e) => setCustOtp(e.target.value.replace(/\D/g, ""))}
              placeholder="000000"
              className="w-full min-h-[48px] text-center text-xl tracking-[0.5em] font-mono py-2.5 bg-white border border-slate-300 rounded-lg text-neutral-dark focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className={`w-full ${PRIMARY_BUTTON_CLASS}`}
          >
            {loading ? (
              <>
                <SpinnerGap size={18} className="animate-spin" />
                <span>Memverifikasi...</span>
              </>
            ) : (
              <>
                <span>Verifikasi & Masuk ke Ekosistem</span>
                <ArrowRight size={16} />
              </>
            )}
          </button>

          <div className="pt-3 text-center text-xs space-y-2 border-t border-slate-100">
            {resendSuccess && (
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center justify-center gap-1.5">
                <CheckCircle size={15} weight="fill" className="text-emerald-700 shrink-0" />
                <span>Kode OTP baru telah berhasil dikirimkan ke email Anda!</span>
              </div>
            )}

            <p className="text-neutral-slate">
              Tidak menerima kode verifikasi?{" "}
              {resendCountdown > 0 ? (
                <span className="font-semibold text-neutral-dark inline-flex items-center gap-1">
                  <Clock size={13} className="text-primary shrink-0" />
                  Kirim ulang dalam <strong className="text-primary font-mono">{resendCountdown}s</strong>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={resending}
                  className="font-bold text-primary hover:underline disabled:opacity-50 inline-flex items-center gap-1 ml-1"
                >
                  {resending ? (
                    <>
                      <SpinnerGap size={13} className="animate-spin" />
                      <span>Mengirim kode baru...</span>
                    </>
                  ) : (
                    <span>Kirim Ulang Kode</span>
                  )}
                </button>
              )}
            </p>

            <div className="pt-2 flex flex-col items-center gap-1.5 text-[11px] text-neutral-muted border-t border-slate-100">
              <span>Sesi pendaftaran berlaku selama 1 jam.</span>
              <button
                type="button"
                onClick={() => {
                  try {
                    sessionStorage.removeItem("servio_pending_verification");
                  } catch {}
                  setCustStep(1);
                  setCustOtp("");
                  setErrorMsg(null);
                }}
                className="min-h-[36px] text-primary hover:underline font-medium inline-flex items-center gap-1"
              >
                <ArrowLeft size={13} />
                <span>Ganti data atau daftar dari awal</span>
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
