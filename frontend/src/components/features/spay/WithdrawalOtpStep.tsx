"use client";

import React, { useState } from "react";
import { ShieldCheck, EnvelopeSimple, CircleNotch } from "@phosphor-icons/react";
import { financeServiceApi, type WithdrawalStepUpOtpChallenge } from "@/lib/financeServiceApi";

interface WithdrawalOtpStepProps {
  quoteId: string;
  onVerified: (stepUpReference: string) => void;
  onCancel?: () => void;
  disabled?: boolean;
}

export function WithdrawalOtpStep({
  quoteId,
  onVerified,
  onCancel,
  disabled = false,
}: WithdrawalOtpStepProps) {
  const [challenge, setChallenge] = useState<WithdrawalStepUpOtpChallenge | null>(null);
  const [otp, setOtp] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRequestOtp = async () => {
    setError(null);
    setIsSending(true);
    try {
      const res = await financeServiceApi.banking.requestWithdrawalStepUpOtp(quoteId);
      if (res?.data?.challenge_id) {
        setChallenge(res.data);
        setOtp("");
      } else {
        setError(res?.message || "Gagal mengirim kode OTP.");
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Gagal mengirim kode OTP ke email Anda.");
    } finally {
      setIsSending(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!challenge || otp.trim().length !== 6) {
      setError("Masukkan 6 digit kode OTP yang dikirim ke email Anda.");
      return;
    }
    setError(null);
    setIsVerifying(true);
    try {
      const res = await financeServiceApi.banking.verifyWithdrawalStepUpOtp({
        quote_id: quoteId,
        challenge_id: challenge.challenge_id,
        otp: otp.trim(),
      });
      if (res?.data?.step_up_reference) {
        onVerified(res.data.step_up_reference);
      } else {
        setError(res?.message || "Verifikasi OTP gagal.");
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Kode OTP tidak valid atau sudah kedaluwarsa.");
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5 space-y-3 text-xs">
      <div className="flex items-center gap-2 font-bold text-emerald-900">
        <ShieldCheck size={17} weight="fill" className="text-emerald-600 shrink-0" />
        <span>Verifikasi Keamanan Email (OTP)</span>
      </div>

      {!challenge ? (
        <div className="space-y-2.5">
          <p className="text-[11px] text-slate-700 leading-relaxed">
            Untuk melindungi saldo Anda, kami akan mengirimkan kode OTP 6 digit ke email akun terdaftar sebelum mengunci dana penarikan.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={disabled || isSending}
              onClick={() => void handleRequestOtp()}
              className="flex-1 py-2.5 px-3 rounded-lg bg-[#0F4C81] hover:bg-[#0c3c66] text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-60 cursor-pointer"
            >
              {isSending ? <CircleNotch size={14} className="animate-spin" /> : <EnvelopeSimple size={15} weight="bold" />}
              <span>{isSending ? "Mengirim OTP..." : "Kirim Kode OTP ke Email"}</span>
            </button>
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="py-2.5 px-3 rounded-lg border border-slate-300 bg-white text-slate-700 font-semibold text-xs cursor-pointer"
              >
                Batal
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          <p className="text-[11px] text-slate-700 leading-relaxed">
            Kode OTP telah dikirim ke <strong className="text-slate-900">{challenge.masked_email}</strong>. Berlaku selama 5 menit.
          </p>
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
            placeholder="Masukkan 6 digit OTP"
            className="w-full px-3 py-2.5 rounded-lg border border-slate-300 bg-white font-mono text-sm tracking-[0.25em] text-center focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={disabled || isVerifying || otp.length !== 6}
              onClick={() => void handleVerifyOtp()}
              className="flex-1 py-2.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-60 cursor-pointer"
            >
              {isVerifying && <CircleNotch size={14} className="animate-spin" />}
              <span>{isVerifying ? "Memverifikasi..." : "Verifikasi & Ajukan Penarikan"}</span>
            </button>
            <button
              type="button"
              disabled={isSending || isVerifying}
              onClick={() => void handleRequestOtp()}
              className="py-2.5 px-3 rounded-lg border border-slate-300 bg-white text-slate-700 font-semibold text-xs cursor-pointer"
            >
              Kirim Ulang
            </button>
          </div>
        </div>
      )}

      {error && (
        <p className="text-[11px] text-rose-700 font-medium">{error}</p>
      )}
    </div>
  );
}
