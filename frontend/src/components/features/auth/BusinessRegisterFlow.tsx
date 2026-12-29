"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { authApi, registrationApi, DocumentRequirement } from "@/lib/servioApi";
import { AddressCascadingForm, AddressData } from "@/components/identity/AddressCascadingForm";
import {
  ArrowRight,
  ArrowLeft,
  CheckCircle,
  WarningCircle,
  SpinnerGap,
  ShieldCheck,
} from "@phosphor-icons/react";
import {
  BusinessType,
  EMPTY_ADDRESS,
  INPUT_FIELD_CLASS,
  PRIMARY_BUTTON_CLASS,
  SECONDARY_BUTTON_CLASS,
} from "./RegisterTypes";
import {
  BusinessStep4Specialized,
  BusinessStep5Documents,
  BusinessStep6Review,
} from "./BusinessRegisterExtraSteps";

interface BusinessRegisterFlowProps {
  initialBusinessType: BusinessType;
  onChangeType: () => void;
}

export function BusinessRegisterFlow({
  initialBusinessType,
  onChangeType,
}: BusinessRegisterFlowProps) {
  const router = useRouter();
  const [businessType, setBusinessType] = useState<BusinessType>(initialBusinessType);
  const [bizStep, setBizStep] = useState<1 | 2 | 3 | 4 | 5 | 6>(1);
  const [bizEmailVerified, setBizEmailVerified] = useState(false);
  const [bizOtpSent, setBizOtpSent] = useState(false);
  const [bizOtp, setBizOtp] = useState("");
  const [bizResendTimer, setBizResendTimer] = useState(30);
  const [bizCanResend, setBizCanResend] = useState(false);
  const [bizResending, setBizResending] = useState(false);

  const [bizAccount, setBizAccount] = useState({
    fullName: "",
    email: "",
    phone: "",
    password: "",
    password_confirmation: "",
  });
  const [bizPic, setBizPic] = useState({
    fullName: "",
    nik: "",
    position: "Direktur / Pemilik",
    phone: "",
    email: "",
  });
  const [bizAddress, setBizAddress] = useState<AddressData>({ ...EMPTY_ADDRESS });
  const [bizLegal, setBizLegal] = useState({
    legalName: "",
    brandName: "",
    businessType: "PT",
    nib: "",
    npwp: "",
    email: "",
    phone: "",
    address: "",
    province: "",
    city: "",
    district: "",
    postalCode: "",
  });
  const [bizSpecialized, setBizSpecialized] = useState<Record<string, string>>({});
  const [bizAppId, setBizAppId] = useState<string | null>(null);
  const [bizRegNumber, setBizRegNumber] = useState<string | null>(null);

  const [docReqs, setDocReqs] = useState<DocumentRequirement[]>([]);
  const [uploadedFiles, setUploadedFiles] = useState<
    Record<string, { file: File; uploaded: boolean; error?: string }>
  >({});
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setBusinessType(initialBusinessType);
  }, [initialBusinessType]);

  useEffect(() => {
    try {
      const storedBiz = sessionStorage.getItem("servio_pending_biz_verification");
      if (!storedBiz) return;
      const parsedBiz = JSON.parse(storedBiz);
      const ageMs = Date.now() - (parsedBiz.timestamp || 0);
      const ONE_HOUR_MS = 60 * 60 * 1000;
      if (ageMs < ONE_HOUR_MS && parsedBiz.bizAccount?.email) {
        if (parsedBiz.businessType) setBusinessType(parsedBiz.businessType);
        setBizStep(1);
        setBizOtpSent(true);
        setBizAccount(parsedBiz.bizAccount);
        if (parsedBiz.bizAddress) setBizAddress(parsedBiz.bizAddress);
      } else {
        sessionStorage.removeItem("servio_pending_biz_verification");
      }
    } catch {
      // Ignore storage read error
    }
  }, []);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (bizOtpSent && !bizEmailVerified && bizResendTimer > 0) {
      interval = setInterval(() => {
        setBizResendTimer((prev) => {
          if (prev <= 1) {
            setBizCanResend(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [bizOtpSent, bizEmailVerified, bizResendTimer]);

  useEffect(() => {
    setLoadingDocs(true);
    registrationApi
      .getDocumentRequirements(businessType)
      .then((res) => {
        if (res.data) setDocReqs(res.data);
      })
      .catch(() => {})
      .finally(() => setLoadingDocs(false));
  }, [businessType]);

  const handleBizRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (bizAccount.password.length < 8) {
      setErrorMsg("Password minimal 8 karakter.");
      return;
    }
    if (bizAccount.password !== bizAccount.password_confirmation) {
      setErrorMsg("Konfirmasi password tidak cocok.");
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      await authApi.register({
        name: bizAccount.fullName,
        email: bizAccount.email,
        phone: bizAccount.phone,
        password: bizAccount.password,
        registration_type: "BUSINESS_APPLICANT",
      });

      setBizOtpSent(true);
      setBizResendTimer(30);
      setBizCanResend(false);
    } catch (err: unknown) {
      const error = err as Error & { message?: string; status?: number; code?: string };
      if (error.code === "IDENTITY_EMAIL_ALREADY_REGISTERED") {
        setErrorMsg(
          "Email ini sudah terdaftar sebagai akun aktif. Silakan masuk (login) untuk melanjutkan pendaftaran bisnis."
        );
      } else {
        setErrorMsg(error.message || "Gagal mengirimkan kode verifikasi OTP ke email Anda.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleBizResendOtp = async () => {
    if (!bizCanResend || loading) return;
    setBizResending(true);
    setErrorMsg(null);

    try {
      await authApi.resendOtp(bizAccount.email);
      setBizResendTimer(30);
      setBizCanResend(false);
    } catch (err: unknown) {
      const error = err as Error & { message?: string };
      setErrorMsg(error.message || "Gagal mengirim ulang kode OTP ke email.");
    } finally {
      setBizResending(false);
    }
  };

  const handleBizVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanOtp = bizOtp.replace(/\D/g, "");
    if (!cleanOtp || cleanOtp.length < 6) {
      setErrorMsg("Masukkan 6 digit kode OTP yang diterima di email.");
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      await authApi.verifyCode(cleanOtp, "ACCOUNT_VERIFICATION", bizAccount.email);
      setBizEmailVerified(true);

      try {
        await authApi.login(bizAccount.email, bizAccount.password);
      } catch (loginErr) {
        console.warn("Notice: Auto-login sesi mitra setelah OTP:", loginErr);
      }

      setBizPic((prev) => ({
        ...prev,
        fullName: prev.fullName || bizAccount.fullName,
        phone: prev.phone || bizAccount.phone,
        email: prev.email || bizAccount.email,
      }));

      setBizStep(2);
    } catch (err: unknown) {
      const error = err as Error & { message?: string };
      setErrorMsg(
        error.message || "Kode OTP tidak valid atau telah kedaluwarsa. Silakan periksa kembali."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleBizStep2 = (e: React.FormEvent) => {
    e.preventDefault();
    if (bizPic.nik && bizPic.nik.length !== 16) {
      setErrorMsg("NIK Penanggung Jawab harus 16 digit.");
      return;
    }
    setErrorMsg(null);
    setBizStep(3);
  };

  const handleBizStep3 = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bizLegal.legalName || !bizLegal.brandName || !bizLegal.nib) {
      setErrorMsg("Nama legal usaha, nama brand, dan NIB wajib diisi.");
      return;
    }
    if (
      !bizAddress.province_name ||
      !bizAddress.city_name ||
      !bizAddress.district_name ||
      !bizAddress.street_address
    ) {
      setErrorMsg(
        "Mohon lengkapi Alamat Lengkap Usaha (Provinsi, Kota/Kabupaten, Kecamatan, dan Nama Jalan/Nomor Bangunan)."
      );
      return;
    }
    setErrorMsg(null);
    setBizStep(4);
  };

  const handleBizStep4 = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);

    const fullFormattedAddress = [
      bizAddress.street_address,
      bizAddress.rt_rw ? `RT/RW ${bizAddress.rt_rw}` : null,
      bizAddress.village_name ? `Kel. ${bizAddress.village_name}` : null,
      bizAddress.district_name ? `Kec. ${bizAddress.district_name}` : null,
      bizAddress.city_name,
      bizAddress.province_name,
      bizAddress.postal_code ? `Kode Pos ${bizAddress.postal_code}` : null,
    ]
      .filter(Boolean)
      .join(", ");

    const payloadBusinessData = {
      ...bizLegal,
      address: fullFormattedAddress || bizLegal.address,
      province: bizAddress.province_name || bizLegal.province,
      city: bizAddress.city_name || bizLegal.city,
      district: bizAddress.district_name || bizLegal.district,
      postalCode: bizAddress.postal_code || bizLegal.postalCode,
      postal_code: bizAddress.postal_code || bizLegal.postalCode,
      address_json: bizAddress,
      addressData: bizAddress,
    };

    try {
      if (!bizAppId) {
        const res = await registrationApi.createApplication({
          applicantType: businessType,
          account: bizAccount,
          picData: bizPic,
          businessData: payloadBusinessData,
          specializedData: bizSpecialized,
        });
        if (res.data?.application) {
          setBizAppId(res.data.application.id);
          setBizRegNumber(res.data.application.registrationNumber);
        }
      } else {
        await registrationApi.updateApplication(bizAppId, {
          picData: bizPic,
          businessData: payloadBusinessData,
          specializedData: bizSpecialized,
        });
      }
      setBizStep(5);
    } catch (err: unknown) {
      const error = err as Error & { message?: string };
      setErrorMsg(error.message || "Gagal menyimpan draf pendaftaran.");
    } finally {
      setLoading(false);
    }
  };

  const handleFileSelect = (docType: string, file: File, maxMb = 5) => {
    const maxBytes = maxMb * 1024 * 1024;
    if (file.size > maxBytes) {
      setUploadedFiles((prev) => ({
        ...prev,
        [docType]: {
          file,
          uploaded: false,
          error: `Ukuran berkas melebihi batas maksimal (${maxMb}MB).`,
        },
      }));
      return;
    }
    setUploadedFiles((prev) => ({
      ...prev,
      [docType]: { file, uploaded: false, error: undefined },
    }));
  };

  const handleUploadSingleDoc = async (docType: string) => {
    const item = uploadedFiles[docType];
    if (!item || !bizAppId) return;
    if (item.error) {
      setErrorMsg(item.error);
      return;
    }

    try {
      await registrationApi.uploadDocument(bizAppId, docType, item.file);
      setUploadedFiles((prev) => ({
        ...prev,
        [docType]: { ...prev[docType], uploaded: true, error: undefined },
      }));
    } catch (err: unknown) {
      const error = err as Error & { message?: string };
      setUploadedFiles((prev) => ({
        ...prev,
        [docType]: { ...prev[docType], error: error.message || "Gagal upload" },
      }));
    }
  };

  const handleBizStep5 = async () => {
    const requiredDocs = docReqs.filter((d) => d.required);
    for (const req of requiredDocs) {
      const item = uploadedFiles[req.documentType];
      if (!item) {
        setErrorMsg(`Dokumen wajib "${req.label}" belum dipilih.`);
        return;
      }
    }

    for (const [docType, item] of Object.entries(uploadedFiles)) {
      if (item.error) {
        setErrorMsg(`Berkas ${docType} bermasalah: ${item.error}`);
        return;
      }
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      if (bizAppId) {
        for (const [docType, item] of Object.entries(uploadedFiles)) {
          if (!item.uploaded) {
            await registrationApi.uploadDocument(bizAppId, docType, item.file);
            setUploadedFiles((prev) => ({
              ...prev,
              [docType]: { ...prev[docType], uploaded: true },
            }));
          }
        }
      }
      setBizStep(6);
    } catch (err: unknown) {
      const error = err as Error & { message?: string };
      setErrorMsg(error.message || "Gagal mengunggah dokumen pendaftaran.");
    } finally {
      setLoading(false);
    }
  };

  const handleBizFinalSubmit = async () => {
    if (!bizAppId) return;
    setLoading(true);
    setErrorMsg(null);

    try {
      await registrationApi.submitApplication(bizAppId);
      router.push(`/registration/status?id=${bizRegNumber || bizAppId}`);
    } catch (err: unknown) {
      const error = err as Error & { message?: string };
      setErrorMsg(error.message || "Gagal mengirim pendaftaran.");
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
            onClick={onChangeType}
            className="min-h-[36px] text-xs font-semibold text-neutral-slate hover:text-neutral-dark inline-flex items-center gap-1 mb-1"
          >
            <ArrowLeft size={14} /> Ganti Jenis Mitra
          </button>
          <h1 className="type-h1 text-neutral-dark">
            Pendaftaran Mitra{" "}
            {businessType === "SERVICE_PROVIDER"
              ? "Provider Jasa"
              : businessType === "MERCHANT"
              ? "Merchant"
              : "Supplier B2B"}
          </h1>
        </div>

        <div className="text-right">
          <span className="text-xs font-bold text-primary">Langkah {bizStep} / 6</span>
          <p className="text-[11px] text-neutral-slate">
            {bizStep === 1 &&
              (!bizOtpSent
                ? "Akun"
                : !bizEmailVerified
                ? "Verifikasi OTP Brevo"
                : "Email Terverifikasi")}
            {bizStep === 2 && "Penanggung Jawab"}
            {bizStep === 3 && "Data Bisnis"}
            {bizStep === 4 &&
              (businessType === "SERVICE_PROVIDER"
                ? "Data Layanan"
                : businessType === "MERCHANT"
                ? "Data Toko"
                : "Info Pasokan")}
            {bizStep === 5 && "Dokumen Dinamis"}
            {bizStep === 6 && "Review & Submit"}
          </p>
        </div>
      </div>

      <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
        <div
          className="bg-primary h-full transition-all duration-300"
          style={{ width: `${(bizStep / 6) * 100}%` }}
        />
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
          <WarningCircle size={18} className="shrink-0 text-rose-600" weight="fill" />
          <span>{errorMsg}</span>
        </div>
      )}

      {bizStep === 1 && (
        <div>
          {!bizOtpSent && !bizEmailVerified && (
            <form onSubmit={handleBizRequestOtp} className="space-y-4">
              <div className="text-xs font-semibold text-neutral-slate flex flex-wrap items-center justify-between gap-2">
                <span>Data Akun Pengguna Utama</span>
                <span className="text-[11px] text-primary bg-sky-light px-2.5 py-0.5 rounded-md font-medium border border-sky">
                  Verifikasi OTP Brevo Wajib
                </span>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-neutral-dark">
                  Nama Lengkap Pemohon <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={bizAccount.fullName}
                  onChange={(e) => setBizAccount({ ...bizAccount, fullName: e.target.value })}
                  placeholder="Nama perwakilan / pemohon"
                  className={INPUT_FIELD_CLASS}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-neutral-dark">
                    Alamat Email Akun <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={bizAccount.email}
                    onChange={(e) => setBizAccount({ ...bizAccount, email: e.target.value })}
                    placeholder="kontak@mitra.com"
                    className={INPUT_FIELD_CLASS}
                  />
                  <p className="text-[11px] text-neutral-muted">
                    Kode OTP resmi akan dikirimkan ke email ini via Brevo.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-neutral-dark">
                    Nomor Telepon Seluler <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    value={bizAccount.phone}
                    onChange={(e) => setBizAccount({ ...bizAccount, phone: e.target.value })}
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
                    value={bizAccount.password}
                    onChange={(e) => setBizAccount({ ...bizAccount, password: e.target.value })}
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
                    value={bizAccount.password_confirmation}
                    onChange={(e) =>
                      setBizAccount({ ...bizAccount, password_confirmation: e.target.value })
                    }
                    placeholder="Ulangi kata sandi"
                    className={INPUT_FIELD_CLASS}
                  />
                </div>
              </div>

              <button type="submit" disabled={loading} className={`w-full ${PRIMARY_BUTTON_CLASS}`}>
                {loading ? (
                  <>
                    <SpinnerGap size={16} className="animate-spin" />
                    <span>Mendaftarkan & Mengirim OTP via Brevo...</span>
                  </>
                ) : (
                  <>
                    <span>Lanjut & Kirim Kode OTP Brevo</span>
                    <ArrowRight size={16} />
                  </>
                )}
              </button>
            </form>
          )}

          {bizOtpSent && !bizEmailVerified && (
            <form onSubmit={handleBizVerifyOtp} className="space-y-5">
              <div className="p-4 rounded-xl bg-sky-light border border-sky text-neutral-dark text-xs space-y-1.5">
                <div className="flex items-center gap-2 font-bold text-primary">
                  <ShieldCheck size={18} className="text-primary shrink-0" weight="fill" />
                  <span>Verifikasi Email Mitra Wajib Sebelum Melengkapi Berkas</span>
                </div>
                <p className="text-neutral-slate leading-relaxed">
                  Kode verifikasi resmi 6 digit telah dikirimkan ke email{" "}
                  <strong>{bizAccount.email}</strong> melalui sistem Brevo (berlaku selama 5 menit).
                </p>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-neutral-dark text-center">
                  6 Digit Kode Verifikasi OTP
                </label>
                <div className="flex justify-center">
                  <input
                    type="text"
                    maxLength={6}
                    required
                    autoFocus
                    value={bizOtp}
                    onChange={(e) => setBizOtp(e.target.value.replace(/\D/g, ""))}
                    placeholder="000000"
                    className="w-56 min-h-[48px] py-2.5 text-center text-2xl font-bold tracking-[8px] font-mono bg-white border border-slate-300 rounded-lg text-neutral-dark focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-colors"
                  />
                </div>
                <p className="text-[11px] text-center text-neutral-muted">
                  Periksa kotak masuk atau spam email <strong>{bizAccount.email}</strong>
                </p>
              </div>

              <button
                type="submit"
                disabled={loading || bizOtp.length < 6}
                className={`w-full ${PRIMARY_BUTTON_CLASS}`}
              >
                {loading ? (
                  <>
                    <SpinnerGap size={16} className="animate-spin" />
                    <span>Memverifikasi OTP...</span>
                  </>
                ) : (
                  <>
                    <span>Verifikasi OTP & Lanjut ke Penanggung Jawab</span>
                    <CheckCircle size={16} weight="bold" />
                  </>
                )}
              </button>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setBizOtpSent(false);
                    setErrorMsg(null);
                  }}
                  className="min-h-[36px] text-neutral-slate hover:text-neutral-dark inline-flex items-center gap-1 font-medium"
                >
                  <ArrowLeft size={14} />
                  <span>Ubah Data Akun / Email</span>
                </button>

                {bizCanResend ? (
                  <button
                    type="button"
                    onClick={handleBizResendOtp}
                    disabled={bizResending}
                    className="min-h-[36px] text-primary hover:underline font-semibold"
                  >
                    {bizResending ? "Mengirim ulang..." : "Kirim Ulang OTP"}
                  </button>
                ) : (
                  <span className="text-neutral-muted">
                    Kirim ulang dalam <strong className="text-neutral-slate">{bizResendTimer}s</strong>
                  </span>
                )}
              </div>
            </form>
          )}

          {bizEmailVerified && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center gap-2.5">
                <CheckCircle size={20} className="text-emerald-700 shrink-0" weight="fill" />
                <div>
                  <div className="font-bold">Email Akun Telah Terverifikasi Resmi</div>
                  <p className="text-neutral-slate mt-0.5">
                    Email <strong>{bizAccount.email}</strong> telah diverifikasi via Brevo. Lanjutkan melengkapi data penanggung jawab dan berkas toko.
                  </p>
                </div>
              </div>

              <button type="button" onClick={() => setBizStep(2)} className={`w-full ${PRIMARY_BUTTON_CLASS}`}>
                <span>Lanjut ke Data Penanggung Jawab</span>
                <ArrowRight size={16} />
              </button>
            </div>
          )}
        </div>
      )}

      {bizStep === 2 && (
        <form onSubmit={handleBizStep2} className="space-y-4">
          <div className="text-xs font-semibold text-neutral-slate">
            Data Penanggung Jawab (PIC Operasional)
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-neutral-dark">
                Nama PIC / Penanggung Jawab <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={bizPic.fullName}
                onChange={(e) => setBizPic({ ...bizPic, fullName: e.target.value })}
                placeholder="Nama sesuai KTP"
                className={INPUT_FIELD_CLASS}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-neutral-dark">
                Jabatan / Posisi <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={bizPic.position}
                onChange={(e) => setBizPic({ ...bizPic, position: e.target.value })}
                placeholder="Direktur / Pemilik / Manager"
                className={INPUT_FIELD_CLASS}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-neutral-dark">
              NIK Penanggung Jawab (16 Digit) <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              required
              maxLength={16}
              value={bizPic.nik}
              onChange={(e) => setBizPic({ ...bizPic, nik: e.target.value.replace(/\D/g, "") })}
              placeholder="3201xxxxxxxxxxxx"
              className={`${INPUT_FIELD_CLASS} font-mono`}
            />
          </div>

          <div className="text-base sm:text-sm grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-neutral-dark">
                Nomor HP PIC <span className="text-rose-600">*</span>
              </label>
              <input
                type="tel"
                required
                value={bizPic.phone}
                onChange={(e) => setBizPic({ ...bizPic, phone: e.target.value })}
                placeholder="+628123456789"
                className={INPUT_FIELD_CLASS}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-neutral-dark">
                Email PIC <span className="text-rose-600">*</span>
              </label>
              <input
                type="email"
                required
                value={bizPic.email}
                onChange={(e) => setBizPic({ ...bizPic, email: e.target.value })}
                placeholder="pic@mitra.com"
                className={INPUT_FIELD_CLASS}
              />
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-3 pt-2">
            <button type="button" onClick={() => setBizStep(1)} className={SECONDARY_BUTTON_CLASS}>
              Kembali
            </button>
            <button type="submit" className={`flex-1 ${PRIMARY_BUTTON_CLASS}`}>
              <span>Lanjut ke Data Bisnis</span>
              <ArrowRight size={16} />
            </button>
          </div>
        </form>
      )}

      {bizStep === 3 && (
        <form onSubmit={handleBizStep3} className="space-y-4">
          <div className="text-xs font-semibold text-neutral-slate">
            Data Bisnis & Legalitas Entitas
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-neutral-dark">
                Nama Legal Perusahaan / Badan Usaha <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={bizLegal.legalName}
                onChange={(e) => setBizLegal({ ...bizLegal, legalName: e.target.value })}
                placeholder="Contoh: PT Servio Mitra Mandiri"
                className={INPUT_FIELD_CLASS}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-neutral-dark">
                Nama Brand / Toko Komersial <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={bizLegal.brandName}
                onChange={(e) => setBizLegal({ ...bizLegal, brandName: e.target.value })}
                placeholder="Contoh: Servio AC Workshop"
                className={INPUT_FIELD_CLASS}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-neutral-dark">
                Bentuk Usaha <span className="text-rose-600">*</span>
              </label>
              <select
                value={bizLegal.businessType}
                onChange={(e) => setBizLegal({ ...bizLegal, businessType: e.target.value })}
                className={INPUT_FIELD_CLASS}
              >
                <option value="PT">PT (Perseroan Terbatas)</option>
                <option value="CV">CV (Persekutuan Komanditer)</option>
                <option value="Firma">Firma / Koperasi</option>
                <option value="Perorangan">Perorangan / Usaha Mikro</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-neutral-dark">
                NIB (Nomor Induk Berusaha) <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={bizLegal.nib}
                onChange={(e) => setBizLegal({ ...bizLegal, nib: e.target.value })}
                placeholder="Nomor NIB OSS"
                className={INPUT_FIELD_CLASS}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-neutral-dark">
                NPWP (Opsional / Kondisional)
              </label>
              <input
                type="text"
                value={bizLegal.npwp}
                onChange={(e) => setBizLegal({ ...bizLegal, npwp: e.target.value })}
                placeholder="NPWP Badan / Pemilik"
                className={INPUT_FIELD_CLASS}
              />
            </div>
          </div>

          <div className="pt-1">
            <AddressCascadingForm
              value={bizAddress}
              onChange={(newAddr) => {
                setBizAddress(newAddr);
                setBizLegal((prev) => ({
                  ...prev,
                  province: newAddr.province_name || "",
                  city: newAddr.city_name || "",
                  district: newAddr.district_name || "",
                  postalCode: newAddr.postal_code || "",
                  address: newAddr.street_address || "",
                }));
              }}
              title="Alamat Lengkap Usaha"
              subtitle="Lokasi kantor operasional, toko fisik, atau gudang utama untuk penugasan order dan verifikasi legalitas"
              required={true}
              idPrefix="biz-reg"
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-3 pt-2">
            <button type="button" onClick={() => setBizStep(2)} className={SECONDARY_BUTTON_CLASS}>
              Kembali
            </button>
            <button type="submit" className={`flex-1 ${PRIMARY_BUTTON_CLASS}`}>
              <span>Lanjut ke Detail Khusus Bisnis</span>
              <ArrowRight size={16} />
            </button>
          </div>
        </form>
      )}

      {bizStep === 4 && (
        <BusinessStep4Specialized
          businessType={businessType}
          brandName={bizLegal.brandName}
          bizSpecialized={bizSpecialized}
          setBizSpecialized={setBizSpecialized}
          loading={loading}
          onBack={() => setBizStep(3)}
          onSubmit={handleBizStep4}
        />
      )}

      {bizStep === 5 && (
        <BusinessStep5Documents
          bizRegNumber={bizRegNumber}
          loadingDocs={loadingDocs}
          docReqs={docReqs}
          uploadedFiles={uploadedFiles}
          onFileSelect={handleFileSelect}
          onUploadSingleDoc={handleUploadSingleDoc}
          loading={loading}
          onBack={() => setBizStep(4)}
          onNext={handleBizStep5}
        />
      )}

      {bizStep === 6 && (
        <BusinessStep6Review
          bizAccount={bizAccount}
          bizPic={bizPic}
          bizLegal={bizLegal}
          bizAddress={bizAddress}
          uploadedFiles={uploadedFiles}
          loading={loading}
          onBack={() => setBizStep(5)}
          onSubmit={handleBizFinalSubmit}
        />
      )}
    </div>
  );
}
