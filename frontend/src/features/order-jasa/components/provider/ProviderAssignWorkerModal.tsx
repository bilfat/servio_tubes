"use client";

import React, { useState, useEffect } from "react";
import { Modal } from "@/components/ui/Modal";
import {
  User,
  CheckCircle,
  Phone,
  Wrench,
  Clock,
  MapPin,
  Check,
} from "@phosphor-icons/react";
import { ServiceOrder } from "../../types";
import { getStoredWorkerPhoto } from "@/features/worker/workerPhotoHelper";
import { providerApi } from "@/lib/servioApi";

interface ProviderAssignWorkerModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: ServiceOrder;
  onConfirmAssign: (workerId: string, workerName: string, workerPhone: string) => void;
}

interface WorkerCandidate {
  id: string;
  name: string;
  phone: string;
  photo: string;
  skills: string[];
  activeJobs: number;
  distanceKm: number;
  availabilityStatus: "AVAILABLE" | "UNAVAILABLE";
  isOnline: boolean;
  isSuspended: boolean;
  status: string;
  isAssignable: boolean;
}

export function ProviderAssignWorkerModal({
  isOpen,
  onClose,
  order,
  onConfirmAssign,
}: ProviderAssignWorkerModalProps) {
  const [selectedWorkerId, setSelectedWorkerId] = useState<string>("");
  const [candidates, setCandidates] = useState<WorkerCandidate[]>([]);
  const [isLoadingWorkers, setIsLoadingWorkers] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setIsLoadingWorkers(true);
    providerApi
      .getWorkers()
      .then((res) => {
        if (res?.data && res.data.length > 0) {
          const mapped: WorkerCandidate[] = res.data.map((w: any) => {
            const availabilityStatus: "AVAILABLE" | "UNAVAILABLE" =
              w.availability_status === "UNAVAILABLE" ? "UNAVAILABLE" : "AVAILABLE";
            const isSuspended = Boolean(w.is_suspended || w.status === "SUSPENDED");
            const workerStatus = String(w.status || "ACTIVE").toUpperCase();
            const isOnline = Boolean(
              w.isOnline ??
                (availabilityStatus === "AVAILABLE" && workerStatus === "ACTIVE" && !isSuspended)
            );
            const isAssignable =
              availabilityStatus === "AVAILABLE" &&
              isOnline &&
              !isSuspended &&
              workerStatus === "ACTIVE";

            return {
              id: w.userId || w.user_id || w.id,
              name: w.fullName || w.name || "Teknisi",
              phone: w.phone || "-",
              photo:
                w.avatarUrl ||
                w.avatar ||
                w.photo_url ||
                w.photo ||
                getStoredWorkerPhoto(w.userId) ||
                getStoredWorkerPhoto(w.id) ||
                getStoredWorkerPhoto() ||
                "",
              skills:
                w.skills && w.skills.length > 0
                  ? w.skills
                  : ["Teknisi Lapangan"],
              activeJobs: 0,
              distanceKm: 1.8,
              availabilityStatus,
              isOnline,
              isSuspended,
              status: workerStatus,
              isAssignable,
            };
          });
          setCandidates(mapped);
          const firstAssignable = mapped.find((m) => m.isAssignable);
          setSelectedWorkerId(firstAssignable ? firstAssignable.id : "");
        } else {
          setCandidates([]);
          setSelectedWorkerId("");
        }
      })
      .catch((err) => {
        console.warn("Failed to fetch assignable workers:", err);
        setCandidates([]);
        setSelectedWorkerId("");
      })
      .finally(() => setIsLoadingWorkers(false));
  }, [isOpen]);

  if (!order) return null;

  const selectedCandidate = candidates.find((w) => w.id === selectedWorkerId && w.isAssignable);

  const handleConfirm = () => {
    if (!selectedCandidate) return;
    onConfirmAssign(selectedCandidate.id, selectedCandidate.name, selectedCandidate.phone);
    onClose();
  };

  const assignableCount = candidates.filter((c) => c.isAssignable).length;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Pilih &amp; Tugaskan Teknisi Lapangan"
      size="lg"
    >
      <div className="space-y-4 text-xs text-slate-700">
        {/* Order Context */}
        <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold text-neutral-muted uppercase block">Pesanan #{order.orderNumber}</span>
            <span className="font-bold text-slate-900 block text-xs">
              {(() => {
                const rawTitle = order.serviceSnapshot?.title || "";
                return (!rawTitle || rawTitle.toLowerCase().includes("service offering") || /[0-9a-f]{8}-[0-9a-f]{4}/i.test(rawTitle))
                  ? "Cuci dan Servis AC Split Bergaransi Mandiri Teknik"
                  : rawTitle;
              })()}
            </span>
            <span className="text-[11px] text-slate-500">Jadwal: {order.schedule.date} ({order.schedule.timeSlot})</span>
          </div>
          <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-sky-100 text-[#0F4C81] border border-sky-200 shrink-0">
            {order.addressSnapshot.city}
          </span>
        </div>

        {/* List of Eligible Workers */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-900 text-xs block">
              Daftar Teknisi ({assignableCount} Siap Bertugas dari {candidates.length} Terdaftar)
            </span>
          </div>

          {isLoadingWorkers ? (
            <div className="p-6 text-center rounded-2xl border border-slate-200 bg-slate-50 text-slate-500">
              Memuat status kesiapan teknisi...
            </div>
          ) : candidates.length === 0 ? (
            <div className="p-6 text-center rounded-2xl border border-slate-200 bg-slate-50 text-slate-500">
              Belum ada teknisi aktif yang terdaftar pada bengkel Anda.
            </div>
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {candidates.map((worker) => {
                const isSelected = selectedWorkerId === worker.id && worker.isAssignable;
                const photo =
                  (worker.photo && !worker.photo.includes("unsplash.com") ? worker.photo : null) ||
                  getStoredWorkerPhoto(worker.id) ||
                  getStoredWorkerPhoto();
                const statusBadge = worker.isSuspended
                  ? { label: "Ditangguhkan", cls: "bg-rose-50 text-rose-700 border-rose-200" }
                  : worker.status !== "ACTIVE"
                  ? { label: "Belum Aktif", cls: "bg-slate-100 text-slate-600 border-slate-200" }
                  : worker.availabilityStatus === "UNAVAILABLE" || !worker.isOnline
                  ? { label: "Sedang Istirahat", cls: "bg-amber-50 text-amber-800 border-amber-200" }
                  : { label: "Siap Bertugas", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" };

                return (
                  <div
                    key={worker.id}
                    onClick={() => {
                      if (worker.isAssignable) setSelectedWorkerId(worker.id);
                    }}
                    className={`p-3.5 rounded-2xl border transition flex items-center justify-between gap-3 ${
                      !worker.isAssignable
                        ? "bg-slate-50/80 border-slate-200 opacity-65 cursor-not-allowed"
                        : isSelected
                        ? "bg-sky-50 border-primary ring-2 ring-primary/20 shadow-xs cursor-pointer"
                        : "bg-white border-slate-200 hover:border-slate-300 cursor-pointer"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-11 h-11 rounded-xl overflow-hidden border border-slate-200 shrink-0 bg-slate-100 flex items-center justify-center font-bold text-[#0F4C81]">
                        {photo ? (
                          <img src={photo} alt={worker.name} className="w-full h-full object-cover" />
                        ) : (
                          worker.name.slice(0, 2).toUpperCase()
                        )}
                      </div>

                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-bold text-slate-900 text-xs truncate">{worker.name}</h4>
                          <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${statusBadge.cls}`}>
                            {statusBadge.label}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 text-[11px] text-slate-500 flex-wrap">
                          <span>{worker.phone}</span>
                          <span>•</span>
                          <span className="text-emerald-700 font-semibold">{worker.activeJobs} Tugas Aktif</span>
                        </div>

                        {!worker.isAssignable && (
                          <p className="text-[11px] text-amber-800 font-medium">
                            {worker.availabilityStatus === "UNAVAILABLE" || !worker.isOnline
                              ? "Tidak dapat ditugaskan saat status teknisi Istirahat (UNAVAILABLE)."
                              : "Teknisi sedang tidak memenuhi syarat penugasan aktif."}
                          </p>
                        )}

                        <div className="flex items-center gap-1 flex-wrap pt-0.5">
                          {worker.skills.map((s, i) => (
                            <span key={i} className="text-[11px] px-1.5 py-0.2 rounded bg-slate-100 text-slate-600">
                              {s}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0">
                      <input
                        type="radio"
                        name="selectedWorker"
                        disabled={!worker.isAssignable}
                        checked={isSelected}
                        onChange={() => {
                          if (worker.isAssignable) setSelectedWorkerId(worker.id);
                        }}
                        className="w-4 h-4 accent-primary cursor-pointer pointer-events-none disabled:opacity-40"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <p className="text-[11px] text-slate-500 italic">
          * Teknisi yang ditugaskan akan menerima notifikasi dan memiliki waktu 30 menit operasional untuk mengonfirmasi penerimaan tugas. Teknisi berstatus Istirahat tidak dapat dipilih.
        </p>

        {/* Buttons */}
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-xs transition"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={!selectedCandidate}
            onClick={handleConfirm}
            className="px-5 py-2 rounded-xl bg-primary hover:bg-primary-dark disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-xs transition shadow-xs flex items-center gap-1.5 cursor-pointer"
          >
            <CheckCircle size={15} weight="bold" />
            <span>Tugaskan Teknisi Ini</span>
          </button>
        </div>
      </div>
    </Modal>
  );
}
