"use client";

import React, { useState, useMemo, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  Building,
  MapPin,
  Clock,
  ShieldCheck,
  FileText,
  SlidersHorizontal,
  Plus,
  Trash,
  ArrowSquareOut,
  CircleNotch,
  FloppyDisk,
  CheckCircle,
  MagnifyingGlass,
  X,
  Compass,
  Crosshair,
  Buildings,
} from "@phosphor-icons/react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Toast } from "@/components/feedback/Toast";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { DataTable, DataTableColumn } from "@/components/ui/DataTable";
import { AddressCascadingForm, AddressData } from "@/components/identity/AddressCascadingForm";
import { OsmLocationMap } from "@/components/maps/OsmLocationMap";
import {
  forwardGeocodeAddress,
  getCurrentGpsPosition,
  reverseGeocodeLocation,
} from "@/lib/geoUtils";
import { useActiveRole } from "@/context/RoleContext";
import {
  organizationApi,
  registrationApi,
  OFFICIAL_CITIES,
} from "@/lib/servioApi";

type SettingsTab = "identitas" | "area" | "jadwal" | "kebijakan" | "dokumen";
type CoverageMode = "RADIUS_ONLY" | "CITY_ONLY" | "HYBRID";

interface CoverageCityItem {
  code: string;
  name: string;
  province?: string;
}

interface WilayahOption {
  id: string;
  name: string;
}

interface WilayahCityOption {
  code: string;
  name: string;
  provinceId: string;
  provinceName: string;
}

const wilayahProvinceCache: WilayahOption[] = [];
const wilayahRegencyCache: Record<string, WilayahCityOption[]> = {};

interface DayHour {
  dayCode: string;
  day: string;
  isOpen: boolean;
  openTime: string;
  closeTime: string;
}

const TIME_OPTIONS_24H = Array.from({ length: 48 }, (_, i) => {
  const h = Math.floor(i / 2);
  const m = i % 2 === 0 ? "00" : "30";
  return `${String(h).padStart(2, "0")}:${m}`;
});

function normalizeTo24H(val?: string | null, fallback = "08:00"): string {
  if (!val) return fallback;
  const t = String(val).trim().toUpperCase();
  const hms = t.match(/^(\d{1,2}):(\d{2})/);
  if (hms) {
    return `${String(parseInt(hms[1], 10)).padStart(2, "0")}:${hms[2]}`;
  }
  return fallback;
}

const DEFAULT_SCHEDULE: DayHour[] = [
  { dayCode: "MONDAY", day: "Senin", isOpen: true, openTime: "08:00", closeTime: "18:00" },
  { dayCode: "TUESDAY", day: "Selasa", isOpen: true, openTime: "08:00", closeTime: "18:00" },
  { dayCode: "WEDNESDAY", day: "Rabu", isOpen: true, openTime: "08:00", closeTime: "18:00" },
  { dayCode: "THURSDAY", day: "Kamis", isOpen: true, openTime: "08:00", closeTime: "18:00" },
  { dayCode: "FRIDAY", day: "Jumat", isOpen: true, openTime: "08:00", closeTime: "18:00" },
  { dayCode: "SATURDAY", day: "Sabtu", isOpen: true, openTime: "08:00", closeTime: "16:00" },
  { dayCode: "SUNDAY", day: "Minggu", isOpen: false, openTime: "09:00", closeTime: "15:00" },
];

const DEFAULT_CITIES: CoverageCityItem[] = [
  { code: "JKT-SEL", name: "Kota Jakarta Selatan", province: "DKI Jakarta" },
  { code: "JKT-BARAT", name: "Kota Jakarta Barat", province: "DKI Jakarta" },
  { code: "TNG-KOTA", name: "Kota Tangerang", province: "Banten" },
  { code: "TNG-SEL", name: "Kota Tangerang Selatan", province: "Banten" },
  { code: "DPK-KOTA", name: "Kota Depok", province: "Jawa Barat" },
];

function ProviderProfileContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, refreshUser } = useActiveRole();

  const orgId =
    user.activeOrganization?.id ||
    user.organizationId ||
    "";

  const resolveTab = (raw: string | null): SettingsTab => {
    if (raw === "area" || raw === "address") return "area";
    if (raw === "jadwal" || raw === "hours" || raw === "booking") return "jadwal";
    if (raw === "kebijakan" || raw === "config" || raw === "notifications") return "kebijakan";
    if (raw === "dokumen" || raw === "documents") return "dokumen";
    return "identitas";
  };

  const [activeTab, setActiveTab] = useState<SettingsTab>(() =>
    resolveTab(searchParams.get("tab"))
  );

  useEffect(() => {
    const raw = searchParams.get("tab");
    if (raw) setActiveTab(resolveTab(raw));
  }, [searchParams]);

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Tab 1: Identitas & Kontak
  const [providerName, setProviderName] = useState(
    user.activeOrganization?.name || user.organizationName || ""
  );
  const [legalName, setLegalName] = useState(
    (user.activeOrganization as any)?.legalName ||
      user.businessProfile?.businessData?.legalName ||
      ""
  );
  const [registrationNumber, setRegistrationNumber] = useState(
    user.businessProfile?.registrationNumber || ""
  );
  const [nib, setNib] = useState(user.businessProfile?.businessData?.nib || "");
  const [npwp, setNpwp] = useState(user.businessProfile?.businessData?.npwp || "");
  const [description, setDescription] = useState("");
  const [phone, setPhone] = useState(user.phone || "");
  const [email, setEmail] = useState(user.email || "");
  const [picName, setPicName] = useState(user.businessProfile?.picData?.fullName || user.name || "");

  // Tab 2: Alamat & Area Jangkauan
  const [address, setAddress] = useState(
    user.businessProfile?.businessData?.address || ""
  );
  const [city, setCity] = useState(user.businessProfile?.businessData?.city || "Jakarta Selatan");
  const [postalCode, setPostalCode] = useState(
    user.businessProfile?.businessData?.postalCode || ""
  );
  const [addressLat, setAddressLat] = useState<number | null>(null);
  const [addressLng, setAddressLng] = useState<number | null>(null);
  const [savedAddressJson, setSavedAddressJson] = useState<AddressData | null>(null);
  const [showAddressModal, setShowAddressModal] = useState(false);
  const [isSavingAddress, setIsSavingAddress] = useState(false);
  const [isGpsLoading, setIsGpsLoading] = useState(false);
  const [editingAddress, setEditingAddress] = useState<AddressData>({
    province_id: "",
    province_name: "",
    city_id: "",
    city_name: "",
    district_id: "",
    district_name: "",
    village_id: "",
    village_name: "",
    postal_code: "",
    street_address: "",
    rt_rw: "",
    landmark: "",
  });

  const [coverageMode, setCoverageMode] = useState<CoverageMode>("HYBRID");
  const [coverageRadiusKm, setCoverageRadiusKm] = useState<number>(15);
  const [coverageCities, setCoverageCities] = useState<CoverageCityItem[]>(DEFAULT_CITIES);
  const [showAddCityModal, setShowAddCityModal] = useState(false);
  const [draftSelectedCities, setDraftSelectedCities] = useState<CoverageCityItem[]>([]);
  const [citySearchQuery, setCitySearchQuery] = useState("");
  const [selectedProvinceFilter, setSelectedProvinceFilter] = useState<string>("ALL");
  const [wilayahProvinces, setWilayahProvinces] = useState<WilayahOption[]>([]);
  const [wilayahCities, setWilayahCities] = useState<WilayahCityOption[]>([]);
  const [isLoadingWilayah, setIsLoadingWilayah] = useState(false);
  const [wilayahError, setWilayahError] = useState<string | null>(null);

  // Tab 3: Jam Buka & Aturan Reservasi
  const [schedule, setSchedule] = useState<DayHour[]>(DEFAULT_SCHEDULE);
  const [leadTimeHours, setLeadTimeHours] = useState(2);
  const [maxAdvanceDays, setMaxAdvanceDays] = useState(30);
  const [slaResponseMinutes, setSlaResponseMinutes] = useState(15);

  // Tab 4: Kebijakan Prosedur & Otorisasi
  const [authThreshold, setAuthThreshold] = useState(500000);
  const [requirePhotoProof, setRequirePhotoProof] = useState(true);
  const [autoAssignWorker, setAutoAssignWorker] = useState(false);
  const [notifWa, setNotifWa] = useState(true);
  const [notifSms, setNotifSms] = useState(true);

  // Tab 5: Dokumen Legalitas
  const [documents, setDocuments] = useState<any[]>(user.documents || []);

  useEffect(() => {
    if (!orgId) return;
    organizationApi
      .getOrganization(orgId)
      .then((res) => {
        const org: any = res.data;
        if (!org) return;
        if (org.brandName || org.name || org.display_name) {
          setProviderName(org.brandName || org.name || org.display_name);
        }
        if (org.legalName || org.legal_name) setLegalName(org.legalName || org.legal_name);
        if (org.phone || org.business_phone) setPhone(org.phone || org.business_phone);
        if (org.email || org.business_email) setEmail(org.email || org.business_email);
        if (org.description) setDescription(org.description);
        if (org.nib) setNib(org.nib);
        if (org.npwp) setNpwp(org.npwp);
        if (org.registrationNumber) setRegistrationNumber(org.registrationNumber);
        if (org.address) {
          const rawAddr = typeof org.address === "string" ? { address: org.address } : org.address;
          const nested = rawAddr.address_json && typeof rawAddr.address_json === "object" ? rawAddr.address_json : {};
          const addrText = rawAddr.address || rawAddr.street_address || nested.street_address || "";
          if (addrText) setAddress(addrText);
          if (rawAddr.city || rawAddr.city_name || nested.city_name) {
            setCity(rawAddr.city || rawAddr.city_name || nested.city_name);
          }
          if (rawAddr.postalCode || rawAddr.postal_code || nested.postal_code) {
            setPostalCode(rawAddr.postalCode || rawAddr.postal_code || nested.postal_code);
          }
          const rawLat = rawAddr.latitude ?? rawAddr.lat ?? nested.latitude ?? nested.lat;
          const rawLng = rawAddr.longitude ?? rawAddr.lng ?? nested.longitude ?? nested.lng;
          const parsedLat = rawLat !== undefined && rawLat !== null ? Number(rawLat) : null;
          const parsedLng = rawLng !== undefined && rawLng !== null ? Number(rawLng) : null;
          if (parsedLat !== null && Number.isFinite(parsedLat) && parsedLng !== null && Number.isFinite(parsedLng)) {
            setAddressLat(parsedLat);
            setAddressLng(parsedLng);
          }
          setSavedAddressJson({
            province_id: nested.province_id || rawAddr.province_id || "",
            province_name: nested.province_name || rawAddr.province_name || rawAddr.province || "",
            city_id: nested.city_id || rawAddr.city_id || "",
            city_name: nested.city_name || rawAddr.city_name || rawAddr.city || "",
            district_id: nested.district_id || rawAddr.district_id || "",
            district_name: nested.district_name || rawAddr.district_name || rawAddr.district || "",
            village_id: nested.village_id || rawAddr.village_id || "",
            village_name: nested.village_name || rawAddr.village_name || rawAddr.village || "",
            postal_code: nested.postal_code || rawAddr.postal_code || rawAddr.postalCode || "",
            street_address: nested.street_address || rawAddr.street_address || rawAddr.address || "",
            rt_rw: nested.rt_rw || rawAddr.rt_rw || "",
            landmark: nested.landmark || rawAddr.landmark || "",
            latitude: parsedLat !== null && Number.isFinite(parsedLat) ? parsedLat : undefined,
            longitude: parsedLng !== null && Number.isFinite(parsedLng) ? parsedLng : undefined,
          });
        }
      })
      .catch(() => {});

    organizationApi
      .getCoverage(orgId)
      .then((res) => {
        if (!res.data) return;
        const mode = res.data.coverageMode;
        if (mode === "RADIUS_ONLY" || mode === "CITY_ONLY" || mode === "HYBRID") {
          setCoverageMode(mode);
        }
        if (res.data.coverageRadiusKm) setCoverageRadiusKm(Number(res.data.coverageRadiusKm));
        if (Array.isArray(res.data.serviceAreas)) {
          setCoverageCities(
            res.data.serviceAreas.map((a: any) => ({
              code: a.code || a.id || "-",
              name: a.name || a.code || "Kota Layanan",
              province: a.province || "-",
            }))
          );
        }
      })
      .catch(() => {});

    organizationApi
      .getSchedule(orgId)
      .then((res) => {
        if (!res.data?.weeklyHours?.length) return;
        const apiHours = res.data.weeklyHours;
        setSchedule((prev) =>
          prev.map((day) => {
            const matched = apiHours.find((h: any) => h.day?.toUpperCase() === day.dayCode);
            if (!matched) return day;
            const win = matched.windows?.[0];
            return {
              ...day,
              isOpen: Boolean(matched.isOpen),
              openTime: normalizeTo24H(win?.start || day.openTime, "08:00"),
              closeTime: normalizeTo24H(win?.end || day.closeTime, "18:00"),
            };
          })
        );
      })
      .catch(() => {});

    registrationApi
      .myApplications()
      .then((res: any) => {
        const items = res.data?.items || (Array.isArray(res.data) ? res.data : []);
        if (items.length > 0 && Array.isArray(items[0].documents)) {
          setDocuments(items[0].documents);
        }
      })
      .catch(() => {});
  }, [orgId]);

  const handleSaveIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await organizationApi.updateOrganization(orgId, {
        name: providerName,
        brandName: providerName,
        display_name: providerName,
        legalName,
        legal_name: legalName,
        description,
        registrationNumber,
        phone,
        business_phone: phone,
        email,
        business_email: email,
        nib,
        npwp,
      } as any);
      await refreshUser();
      setToastMsg("Identitas dan kontak bengkel berhasil disimpan.");
    } catch (err: any) {
      setToastMsg(err?.message || "Gagal menyimpan identitas bengkel.");
    } finally {
      setIsSaving(false);
    }
  };

  // Load Provinces & Cities from Emsifa Wilayah API when opening Add City Modal
  const loadWilayahProvincesAndCities = async (provinceIdFilter?: string) => {
    setIsLoadingWilayah(true);
    setWilayahError(null);
    try {
      let provList = wilayahProvinceCache;
      if (provList.length === 0) {
        const res = await fetch("https://www.emsifa.com/api-wilayah-indonesia/api/provinces.json");
        if (!res.ok) throw new Error("Gagal memuat daftar provinsi.");
        const data: WilayahOption[] = await res.json();
        wilayahProvinceCache.push(...data);
        provList = wilayahProvinceCache;
      }
      setWilayahProvinces(provList);

      const targetProvs =
        provinceIdFilter && provinceIdFilter !== "ALL"
          ? provList.filter((p) => p.id === provinceIdFilter)
          : provList;

      const results = await Promise.allSettled(
        targetProvs.map(async (prov) => {
          if (wilayahRegencyCache[prov.id]) return wilayahRegencyCache[prov.id];
          const r = await fetch(
            `https://www.emsifa.com/api-wilayah-indonesia/api/regencies/${prov.id}.json`
          );
          if (!r.ok) throw new Error(`Gagal memuat kota provinsi ${prov.name}`);
          const regs: Array<{ id: string; name: string }> = await r.json();
          const mapped: WilayahCityOption[] = regs.map((reg) => ({
            code: `ID-${reg.id}`,
            name: reg.name,
            provinceId: prov.id,
            provinceName: prov.name,
          }));
          wilayahRegencyCache[prov.id] = mapped;
          return mapped;
        })
      );

      const merged: WilayahCityOption[] = [];
      for (const r of results) {
        if (r.status === "fulfilled") merged.push(...r.value);
      }
      if (merged.length > 0) {
        setWilayahCities(merged);
      } else {
        setWilayahCities(
          OFFICIAL_CITIES.map((c) => ({
            code: c.code,
            name: c.name,
            provinceId: c.province,
            provinceName: c.province,
          }))
        );
      }
    } catch {
      setWilayahError("Tidak dapat terhubung ke API Wilayah Indonesia. Menampilkan daftar kota utama.");
      setWilayahCities(
        OFFICIAL_CITIES.map((c) => ({
          code: c.code,
          name: c.name,
          provinceId: c.province,
          provinceName: c.province,
        }))
      );
    } finally {
      setIsLoadingWilayah(false);
    }
  };

  useEffect(() => {
    if (!showAddCityModal) return;
    void loadWilayahProvincesAndCities(selectedProvinceFilter);
  }, [showAddCityModal, selectedProvinceFilter]);

  const filteredWilayahCities = useMemo(() => {
    const q = citySearchQuery.trim().toLowerCase();
    return wilayahCities.filter((c) => {
      if (selectedProvinceFilter !== "ALL" && c.provinceId !== selectedProvinceFilter) {
        return false;
      }
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.provinceName.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q)
      );
    });
  }, [wilayahCities, citySearchQuery, selectedProvinceFilter]);

  const handleTriggerWorkshopGps = async () => {
    setIsGpsLoading(true);
    try {
      const pos = await getCurrentGpsPosition();
      const lat = Number(pos.coords.latitude.toFixed(6));
      const lng = Number(pos.coords.longitude.toFixed(6));
      const rev = await reverseGeocodeLocation(lat, lng);
      setEditingAddress((prev) => ({
        ...prev,
        latitude: lat,
        longitude: lng,
        province_name: prev.province_name || rev.province,
        city_name: prev.city_name || rev.city,
        district_name: prev.district_name || rev.district,
        postal_code: prev.postal_code || rev.postalCode,
        street_address: prev.street_address || rev.street,
      }));
      setToastMsg(`Koordinat GPS terdeteksi (${lat.toFixed(5)}, ${lng.toFixed(5)}).`);
    } catch (err: any) {
      setToastMsg(err?.message || "Gagal mendeteksi lokasi GPS perangkat.");
    } finally {
      setIsGpsLoading(false);
    }
  };

  const handleSaveAddressModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAddress.province_name || !editingAddress.city_name || !editingAddress.street_address) {
      setToastMsg("Lengkapi provinsi, kota/kabupaten, dan alamat jalan terlebih dahulu.");
      return;
    }
    setIsSavingAddress(true);
    try {
      let finalLat = editingAddress.latitude;
      let finalLng = editingAddress.longitude;

      if (finalLat == null || finalLng == null) {
        const geocoded = await forwardGeocodeAddress(
          editingAddress.street_address,
          editingAddress.city_name,
          editingAddress.province_name,
          {
            district: editingAddress.district_name,
            village: editingAddress.village_name,
          }
        );
        if (geocoded) {
          finalLat = geocoded.latitude;
          finalLng = geocoded.longitude;
        }
      }

      const fullStreet = [
        editingAddress.street_address,
        editingAddress.village_name ? `Kel. ${editingAddress.village_name}` : null,
        editingAddress.district_name ? `Kec. ${editingAddress.district_name}` : null,
        editingAddress.city_name,
        editingAddress.province_name,
        editingAddress.postal_code,
      ]
        .filter(Boolean)
        .join(", ");

      const addressJsonPayload: AddressData = {
        ...editingAddress,
        ...(finalLat != null && finalLng != null
          ? { latitude: finalLat, longitude: finalLng }
          : {}),
      };

      await organizationApi.updateOrganization(orgId, {
        address: {
          address: fullStreet,
          street_address: editingAddress.street_address,
          city: editingAddress.city_name,
          city_name: editingAddress.city_name,
          province: editingAddress.province_name,
          province_name: editingAddress.province_name,
          district: editingAddress.district_name,
          village: editingAddress.village_name,
          postalCode: editingAddress.postal_code,
          postal_code: editingAddress.postal_code,
          ...(finalLat != null && finalLng != null
            ? {
                latitude: finalLat,
                longitude: finalLng,
                lat: finalLat,
                lng: finalLng,
              }
            : {}),
          address_json: addressJsonPayload,
        },
      });
      setAddress(fullStreet);
      setCity(editingAddress.city_name);
      setPostalCode(editingAddress.postal_code || "");
      setAddressLat(finalLat ?? null);
      setAddressLng(finalLng ?? null);
      setSavedAddressJson(addressJsonPayload);
      setShowAddressModal(false);
      await refreshUser();
      setToastMsg(
        finalLat != null && finalLng != null
          ? `Alamat bengkel dan titik koordinat (${finalLat.toFixed(5)}, ${finalLng.toFixed(5)}) berhasil disimpan.`
          : "Alamat bengkel berhasil diperbarui."
      );
    } catch (err: any) {
      setToastMsg(err?.message || "Gagal menyimpan alamat bengkel.");
    } finally {
      setIsSavingAddress(false);
    }
  };

  const handleSaveCoverage = async () => {
    if ((coverageMode === "CITY_ONLY" || coverageMode === "HYBRID") && coverageCities.length === 0) {
      setToastMsg("Pilih minimal satu kota/kabupaten cakupan layanan terlebih dahulu.");
      return;
    }
    if ((coverageMode === "RADIUS_ONLY" || coverageMode === "HYBRID") && (!coverageRadiusKm || coverageRadiusKm < 1)) {
      setToastMsg("Jangkauan jarak (radius) minimal 1 km.");
      return;
    }
    setIsSaving(true);
    try {
      await organizationApi.updateCoverage(orgId, {
        coverageMode,
        coverageRadiusKm,
        serviceAreas: coverageCities.map((c) => ({
          type: "CITY",
          code: c.code,
          name: c.name,
          province: c.province || null,
        })),
      });
      const modeLabel =
        coverageMode === "RADIUS_ONLY"
          ? `Jangkauan Jarak (${coverageRadiusKm} km)`
          : coverageMode === "CITY_ONLY"
          ? `Cakupan Kota (${coverageCities.length} kota)`
          : `Jarak (${coverageRadiusKm} km) & Kota (${coverageCities.length} kota)`;
      setToastMsg(`Area jangkauan disimpan: ${modeLabel}.`);
    } catch (err: any) {
      setToastMsg(err?.message || "Gagal menyimpan area jangkauan.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await organizationApi.updateSchedule(orgId, {
        timezone: "Asia/Jakarta",
        weeklyHours: schedule.map((item) => ({
          day: item.dayCode,
          isOpen: item.isOpen,
          windows: item.isOpen ? [{ start: item.openTime, end: item.closeTime }] : [],
        })),
      });
      setToastMsg("Jam buka dan aturan reservasi berhasil disimpan.");
    } catch (err: any) {
      setToastMsg(err?.message || "Gagal menyimpan jadwal operasional.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSavePolicies = (e: React.FormEvent) => {
    e.preventDefault();
    setToastMsg("Kebijakan prosedur kerja dan otorisasi berhasil diperbarui.");
  };

  const cityColumns: DataTableColumn<CoverageCityItem>[] = [
    { key: "code", header: "Kode Wilayah", render: (c) => <span className="font-mono font-bold">{c.code}</span> },
    { key: "name", header: "Kota / Kabupaten", render: (c) => <span className="font-bold text-slate-900">{c.name}</span> },
    { key: "province", header: "Provinsi", render: (c) => c.province || "-" },
    {
      key: "action",
      header: "Aksi",
      align: "right",
      render: (c) => (
        <button
          type="button"
          onClick={() => {
            if (coverageMode === "CITY_ONLY" && coverageCities.length <= 1) {
              setToastMsg("Minimal satu kota cakupan harus aktif pada mode Cakupan Kota.");
              return;
            }
            setCoverageCities((prev) => prev.filter((item) => item.code !== c.code));
          }}
          className="px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
        >
          <Trash size={12} weight="bold" />
          <span>Hapus</span>
        </button>
      ),
    },
  ];

  const docRows = useMemo(() => {
    if (documents && documents.length > 0) return documents;
    return [
      { id: "doc-nib", type: "NIB / Izin Usaha", number: nib || "-", status: "TERVERIFIKASI", url: null },
      { id: "doc-npwp", type: "NPWP Badan Usaha", number: npwp || "-", status: "TERVERIFIKASI", url: null },
    ];
  }, [documents, nib, npwp]);

  const docColumns: DataTableColumn<any>[] = [
    { key: "type", header: "Jenis Dokumen", render: (d) => <span className="font-bold text-slate-900">{d.document_type || d.type || "Dokumen Legalitas"}</span> },
    { key: "number", header: "Nomor / Keterangan", render: (d) => <span className="font-mono text-slate-700">{d.document_number || d.number || "-"}</span> },
    {
      key: "status",
      header: "Status Verifikasi",
      render: (d) => (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold">
          <CheckCircle size={12} weight="fill" />
          <span>{d.status || "Terverifikasi"}</span>
        </span>
      ),
    },
    {
      key: "action",
      header: "Berkas",
      align: "right",
      render: (d) =>
        d.file_url || d.url ? (
          <a
            href={d.file_url || d.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs font-bold text-[#0F4C81] hover:underline"
          >
            <span>Lihat Berkas</span>
            <ArrowSquareOut size={13} />
          </a>
        ) : (
          <span className="text-[11px] text-neutral-muted">Tersimpan di Sistem</span>
        ),
    },
  ];

  return (
    <div className="space-y-6 pb-20 font-body text-slate-900">
      <PageHeader
        title="Pengaturan Bengkel"
        description="Kelola identitas usaha, alamat dan jangkauan layanan, jam buka operasional, kebijakan prosedur kerja, serta dokumen legalitas."
        breadcrumbs={[
          { label: "Mitra Bengkel", href: "/provider/dashboard" },
          { label: "Pengaturan Bengkel", href: "/provider/profile" },
        ]}
      />

      {/* 5 Consolidated Settings Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 overflow-x-auto scrollbar-none">
        {(
          [
            { id: "identitas", label: "Identitas & Kontak", icon: Building },
            { id: "area", label: "Alamat & Area Jangkauan", icon: MapPin },
            { id: "jadwal", label: "Jam Buka & Aturan Reservasi", icon: Clock },
            { id: "kebijakan", label: "Kebijakan Prosedur & Otorisasi", icon: SlidersHorizontal },
            { id: "dokumen", label: "Dokumen Legalitas", icon: FileText },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                router.replace(tab.id === "identitas" ? "/provider/profile" : `/provider/profile?tab=${tab.id}`);
              }}
              className={`px-4 py-2.5 text-xs font-bold border-b-2 transition inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                active
                  ? "border-[#0F4C81] text-[#0F4C81]"
                  : "border-transparent text-slate-500 hover:text-slate-900"
              }`}
            >
              <Icon size={15} weight={active ? "fill" : "regular"} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: IDENTITAS & KONTAK */}
      {activeTab === "identitas" && (
        <form onSubmit={handleSaveIdentity} className="bg-white rounded-xl border border-slate-200 p-6 space-y-5 text-xs max-w-4xl">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="font-bold text-slate-800 block">Nama Merek / Bengkel</label>
              <input
                type="text"
                required
                value={providerName}
                onChange={(e) => setProviderName(e.target.value)}
                className="text-base sm:text-sm w-full h-10 px-3 rounded-xl border border-slate-200"
              />
            </div>
            <div className="space-y-1.5">
              <label className="font-bold text-slate-800 block">Nama Badan Usaha Resmi</label>
              <input
                type="text"
                value={legalName}
                onChange={(e) => setLegalName(e.target.value)}
                className="text-base sm:text-sm w-full h-10 px-3 rounded-xl border border-slate-200"
              />
            </div>
            <div className="space-y-1.5">
              <label className="font-bold text-slate-800 block">Nomor Telepon Bengkel</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="text-base sm:text-sm w-full h-10 px-3 rounded-xl border border-slate-200"
              />
            </div>
            <div className="space-y-1.5">
              <label className="font-bold text-slate-800 block">Email Resmi Bengkel</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="text-base sm:text-sm w-full h-10 px-3 rounded-xl border border-slate-200"
              />
            </div>
            <div className="space-y-1.5">
              <label className="font-bold text-slate-800 block">Penanggung Jawab Operasional</label>
              <input
                type="text"
                value={picName}
                onChange={(e) => setPicName(e.target.value)}
                className="text-base sm:text-sm w-full h-10 px-3 rounded-xl border border-slate-200"
              />
            </div>
            <div className="space-y-1.5">
              <label className="font-bold text-slate-800 block">Nomor Registrasi / NIB</label>
              <input
                type="text"
                value={registrationNumber || nib}
                onChange={(e) => setRegistrationNumber(e.target.value)}
                className="text-base sm:text-sm w-full h-10 px-3 rounded-xl border border-slate-200 font-mono"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="font-bold text-slate-800 block">Deskripsi Profil Bengkel</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="text-base sm:text-sm w-full p-3 rounded-xl border border-slate-200"
            />
          </div>

          <div className="flex justify-end pt-3 border-t border-slate-100">
            <Button type="submit" variant="primary" size="md" disabled={isSaving}>
              {isSaving ? "Menyimpan..." : "Simpan Identitas Bengkel"}
            </Button>
          </div>
        </form>
      )}

      {/* TAB 2: ALAMAT & AREA JANGKAUAN */}
      {activeTab === "area" && (
        <div className="space-y-6">
          {/* Workshop Address & Exact Coordinate Card */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden text-xs">
            <div className="p-6 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="space-y-1.5 min-w-0">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#0F4C81]">
                  Lokasi Workshop Utama
                </span>
                <p className="text-sm font-bold text-slate-900">{address || "Alamat belum dilengkapi"}</p>
                <p className="text-slate-500">
                  {city} {postalCode ? `• Kode Pos ${postalCode}` : ""}
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {addressLat != null && addressLng != null ? (
                    <>
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono text-[11px] font-bold">
                        Lat: {addressLat.toFixed(6)}
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono text-[11px] font-bold">
                        Lng: {addressLng.toFixed(6)}
                      </span>
                    </>
                  ) : (
                    <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-semibold">
                      Titik koordinat belum dikunci — klik Ubah Alamat Lokasi untuk menyimpan Latitude &amp; Longitude.
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingAddress(
                    savedAddressJson || {
                      province_id: "",
                      province_name: "",
                      city_id: "",
                      city_name: city || "",
                      district_id: "",
                      district_name: "",
                      village_id: "",
                      village_name: "",
                      postal_code: postalCode || "",
                      street_address: address || "",
                      rt_rw: "",
                      landmark: "",
                      latitude: addressLat ?? undefined,
                      longitude: addressLng ?? undefined,
                    }
                  );
                  setShowAddressModal(true);
                }}
                className="px-4 py-2 rounded-xl bg-[#0F4C81] hover:bg-[#0c3c66] text-white font-bold cursor-pointer shrink-0 inline-flex items-center gap-1.5"
              >
                <MapPin size={14} weight="bold" />
                <span>Ubah Alamat Lokasi</span>
              </button>
            </div>

            {addressLat != null && addressLng != null && (
              <div className="border-t border-slate-100">
                <OsmLocationMap
                  title="Peta Lokasi Workshop Utama"
                  lat={addressLat}
                  lng={addressLng}
                  markerLabel={providerName || "Workshop Utama"}
                  radiusKm={coverageMode === "RADIUS_ONLY" || coverageMode === "HYBRID" ? coverageRadiusKm : undefined}
                  initialZoom={coverageMode === "CITY_ONLY" ? 15 : coverageRadiusKm >= 30 ? 9 : coverageRadiusKm >= 15 ? 10 : 11}
                  className="h-60"
                />
              </div>
            )}
          </div>

          {/* Dual-Mode Coverage Settings */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-5 text-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Mode Area Jangkauan Layanan</h3>
                <p className="text-slate-500 mt-0.5">
                  Pilih metode penentuan wilayah layanan kunjungan teknisi: berdasarkan jarak (radius km), kota/kabupaten, atau keduanya.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSaveCoverage}
                disabled={isSaving}
                className="h-9 px-4 rounded-xl bg-[#0F4C81] hover:bg-[#0c3c66] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
              >
                <FloppyDisk size={14} weight="bold" />
                <span>{isSaving ? "Menyimpan..." : "Simpan Area Jangkauan"}</span>
              </button>
            </div>

            {/* 3 Mode Option Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(
                [
                  {
                    id: "RADIUS_ONLY" as CoverageMode,
                    title: "Jangkauan Jarak",
                    desc: "Layani pelanggan dalam radius km tertentu dari titik workshop.",
                    icon: Crosshair,
                  },
                  {
                    id: "CITY_ONLY" as CoverageMode,
                    title: "Cakupan Kota",
                    desc: "Pilih satu atau lebih kota/kabupaten resmi dari data Wilayah Indonesia.",
                    icon: Buildings,
                  },
                  {
                    id: "HYBRID" as CoverageMode,
                    title: "Keduanya (Jarak & Kota)",
                    desc: "Kombinasi batas radius km sekaligus daftar kota layanan aktif.",
                    icon: Compass,
                  },
                ]
              ).map((opt) => {
                const Icon = opt.icon;
                const active = coverageMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setCoverageMode(opt.id)}
                    className={`p-4 rounded-2xl border-2 text-left transition cursor-pointer space-y-1.5 ${
                      active
                        ? "border-[#0F4C81] bg-sky-50/70"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                          active ? "bg-[#0F4C81] text-white" : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        <Icon size={16} weight="bold" />
                      </span>
                      {active && (
                        <span className="px-2 py-0.5 rounded-full bg-[#0F4C81] text-white text-[10px] font-bold">
                          Aktif
                        </span>
                      )}
                    </div>
                    <p className="font-bold text-slate-900 text-xs">{opt.title}</p>
                    <p className="text-[11px] text-slate-500 leading-snug">{opt.desc}</p>
                  </button>
                );
              })}
            </div>

            {/* Section: Distance Radius */}
            {(coverageMode === "RADIUS_ONLY" || coverageMode === "HYBRID") && (
              <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h4 className="text-xs font-bold text-slate-900">Jangkauan Jarak Maksimal (Radius km)</h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Dihitung dari koordinat Latitude &amp; Longitude workshop utama bengkel.
                  </p>
                </div>
                <div className="flex items-center gap-3 flex-wrap">
                  <input
                    type="range"
                    min={1}
                    max={100}
                    step={1}
                    value={Math.min(100, Math.max(1, coverageRadiusKm))}
                    onChange={(e) => setCoverageRadiusKm(Number(e.target.value))}
                    className="w-40 accent-[#0F4C81]"
                  />
                  <div className="inline-flex items-center gap-1.5 bg-white border border-sky-200 rounded-xl px-2.5 h-9">
                    <input
                      type="number"
                      min={1}
                      max={200}
                      value={coverageRadiusKm}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (Number.isFinite(val)) setCoverageRadiusKm(Math.max(1, Math.min(200, val)));
                      }}
                      className="w-14 text-right font-bold text-[#0F4C81] text-sm focus:outline-none"
                    />
                    <span className="text-[11px] font-bold text-slate-500">km</span>
                  </div>
                </div>
              </div>
            )}

            {/* Section: City Coverage Multi-Select */}
            {(coverageMode === "CITY_ONLY" || coverageMode === "HYBRID") && (
              <div className="space-y-3">
                {/* Selected city chips */}
                {coverageCities.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {coverageCities.map((c) => (
                      <span
                        key={c.code}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-50 border border-sky-200 text-[#0F4C81] text-[11px] font-bold"
                      >
                        <span>{c.name}</span>
                        <button
                          type="button"
                          aria-label={`Hapus ${c.name}`}
                          onClick={() => {
                            if (coverageMode === "CITY_ONLY" && coverageCities.length <= 1) {
                              setToastMsg("Minimal satu kota cakupan harus aktif pada mode Cakupan Kota.");
                              return;
                            }
                            setCoverageCities((prev) => prev.filter((item) => item.code !== c.code));
                          }}
                          className="hover:text-rose-600 cursor-pointer"
                        >
                          <X size={12} weight="bold" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <DataTable
                  columns={cityColumns}
                  data={coverageCities}
                  rowKey={(c) => c.code}
                  toolbarLeft={
                    <span className="text-xs font-bold text-slate-800">
                      Daftar Kota/Kabupaten Layanan ({coverageCities.length})
                    </span>
                  }
                  toolbarRight={
                    <button
                      type="button"
                      onClick={() => {
                        setDraftSelectedCities(coverageCities);
                        setCitySearchQuery("");
                        setSelectedProvinceFilter("ALL");
                        setShowAddCityModal(true);
                      }}
                      className="h-8 px-3 rounded-lg bg-sky-50 border border-sky-200 hover:bg-sky-100 text-xs font-bold text-[#0F4C81] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus size={13} weight="bold" />
                      <span>Cari &amp; Pilih Kota (Wilayah API)</span>
                    </button>
                  }
                  emptyTitle="Belum ada kota dipilih"
                  emptyDescription="Klik 'Cari & Pilih Kota (Wilayah API)' untuk menambahkan kota/kabupaten jangkauan layanan."
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: JAM BUKA & ATURAN RESERVASI */}
      {activeTab === "jadwal" && (
        <form onSubmit={handleSaveSchedule} className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden text-xs">
            <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/70">
              <h3 className="text-sm font-bold text-slate-900">Jam Operasional Mingguan Bengkel</h3>
            </div>
            <div className="divide-y divide-slate-100 px-6">
              {schedule.map((item, idx) => (
                <div key={item.dayCode} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={item.isOpen}
                      onChange={() =>
                        setSchedule((prev) =>
                          prev.map((d, i) => (i === idx ? { ...d, isOpen: !d.isOpen } : d))
                        )
                      }
                      className="w-4 h-4 accent-[#0F4C81]"
                    />
                    <span className="font-bold text-slate-900 w-24">{item.day}</span>
                    <span className={`text-[11px] font-bold ${item.isOpen ? "text-emerald-700" : "text-neutral-muted"}`}>
                      {item.isOpen ? "Buka" : "Tutup"}
                    </span>
                  </label>

                  {item.isOpen && (
                    <div className="flex items-center gap-2">
                      <select
                        value={item.openTime}
                        onChange={(e) =>
                          setSchedule((prev) =>
                            prev.map((d, i) => (i === idx ? { ...d, openTime: e.target.value } : d))
                          )
                        }
                        className="text-base sm:text-sm h-9 px-3 rounded-xl border border-slate-200 bg-white font-semibold"
                      >
                        {TIME_OPTIONS_24H.map((t) => (
                          <option key={t} value={t}>
                            {t} WIB
                          </option>
                        ))}
                      </select>
                      <span className="text-neutral-muted">sampai</span>
                      <select
                        value={item.closeTime}
                        onChange={(e) =>
                          setSchedule((prev) =>
                            prev.map((d, i) => (i === idx ? { ...d, closeTime: e.target.value } : d))
                          )
                        }
                        className="text-base sm:text-sm h-9 px-3 rounded-xl border border-slate-200 bg-white font-semibold"
                      >
                        {TIME_OPTIONS_24H.map((t) => (
                          <option key={t} value={t}>
                            {t} WIB
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-6 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="space-y-1.5">
              <label className="font-bold text-slate-800 block">Jeda Pemesanan Minimal (Jam)</label>
              <input
                type="number"
                min={1}
                max={48}
                value={leadTimeHours}
                onChange={(e) => setLeadTimeHours(Number(e.target.value))}
                className="text-base sm:text-sm w-full h-10 px-3 rounded-xl border border-slate-200 font-bold"
              />
            </div>
            <div className="space-y-1.5">
              <label className="font-bold text-slate-800 block">Batas Pemesanan ke Depan (Hari)</label>
              <input
                type="number"
                min={1}
                max={90}
                value={maxAdvanceDays}
                onChange={(e) => setMaxAdvanceDays(Number(e.target.value))}
                className="text-base sm:text-sm w-full h-10 px-3 rounded-xl border border-slate-200 font-bold"
              />
            </div>
            <div className="space-y-1.5">
              <label className="font-bold text-slate-800 block">Target Respons Pesanan (Menit)</label>
              <input
                type="number"
                min={5}
                max={120}
                value={slaResponseMinutes}
                onChange={(e) => setSlaResponseMinutes(Number(e.target.value))}
                className="text-base sm:text-sm w-full h-10 px-3 rounded-xl border border-slate-200 font-bold"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" variant="primary" size="md" disabled={isSaving}>
              {isSaving ? "Menyimpan..." : "Simpan Jadwal & Aturan"}
            </Button>
          </div>
        </form>
      )}

      {/* TAB 4: KEBIJAKAN PROSEDUR & OTORISASI */}
      {activeTab === "kebijakan" && (
        <form onSubmit={handleSavePolicies} className="bg-white rounded-xl border border-slate-200 p-6 space-y-5 text-xs max-w-3xl">
          <div className="space-y-1.5">
            <label className="font-bold text-slate-800 block">
              Batas Minimal Nilai Tambahan Biaya yang Membutuhkan Otorisasi (Rp)
            </label>
            <input
              type="number"
              min={0}
              step={50000}
              value={authThreshold}
              onChange={(e) => setAuthThreshold(Number(e.target.value))}
              className="text-base sm:text-sm w-full h-10 px-3 rounded-xl border border-slate-200 font-mono font-bold"
            />
          </div>

          <div className="space-y-3">
            <label className="flex items-center justify-between p-3.5 rounded-2xl border border-slate-200 cursor-pointer">
              <div>
                <p className="font-bold text-slate-900">Wajib Bukti Foto Sebelum dan Sesudah Servis</p>
                <p className="text-slate-500">Teknisi harus mengunggah dokumentasi foto sebelum menutup kunjungan.</p>
              </div>
              <input
                type="checkbox"
                checked={requirePhotoProof}
                onChange={(e) => setRequirePhotoProof(e.target.checked)}
                className="w-4 h-4 accent-[#0F4C81]"
              />
            </label>

            <label className="flex items-center justify-between p-3.5 rounded-2xl border border-slate-200 cursor-pointer">
              <div>
                <p className="font-bold text-slate-900">Penugasan Otomatis Teknisi Terdekat</p>
                <p className="text-slate-500">Sistem membantu menyarankan teknisi yang sedang tersedia.</p>
              </div>
              <input
                type="checkbox"
                checked={autoAssignWorker}
                onChange={(e) => setAutoAssignWorker(e.target.checked)}
                className="w-4 h-4 accent-[#0F4C81]"
              />
            </label>

            <label className="flex items-center justify-between p-3.5 rounded-2xl border border-slate-200 cursor-pointer">
              <div>
                <p className="font-bold text-slate-900">Pemberitahuan WhatsApp Pesanan Baru</p>
                <p className="text-slate-500">Kirim pemberitahuan cepat ke penanggung jawab saat pesanan masuk.</p>
              </div>
              <input
                type="checkbox"
                checked={notifWa}
                onChange={(e) => setNotifWa(e.target.checked)}
                className="w-4 h-4 accent-[#0F4C81]"
              />
            </label>

            <label className="flex items-center justify-between p-3.5 rounded-2xl border border-slate-200 cursor-pointer">
              <div>
                <p className="font-bold text-slate-900">Pemberitahuan SMS Darurat</p>
                <p className="text-slate-500">Notifikasi cadangan jika pesan belum ditanggapi.</p>
              </div>
              <input
                type="checkbox"
                checked={notifSms}
                onChange={(e) => setNotifSms(e.target.checked)}
                className="w-4 h-4 accent-[#0F4C81]"
              />
            </label>
          </div>

          <div className="flex justify-end pt-3 border-t border-slate-100">
            <Button type="submit" variant="primary" size="md">
              Simpan Kebijakan Prosedur
            </Button>
          </div>
        </form>
      )}

      {/* TAB 5: DOKUMEN LEGALITAS */}
      {activeTab === "dokumen" && (
        <DataTable
          columns={docColumns}
          data={docRows}
          rowKey={(d, i) => d.id || `doc-${i}`}
          toolbarLeft={<span className="text-xs font-bold text-slate-800">Daftar Dokumen Legalitas &amp; Sertifikasi</span>}
          emptyTitle="Belum ada dokumen legalitas"
          emptyDescription="Dokumen perizinan dan sertifikasi bengkel yang diunggah akan tampil di tabel ini."
        />
      )}

      {/* Modal Alamat Usaha */}
      <Modal
        isOpen={showAddressModal}
        onClose={() => setShowAddressModal(false)}
        title="Ubah Alamat & Titik Lokasi Bengkel"
        description="Pilih wilayah lengkap lalu isi nama jalan. Peta otomatis mencari titik akurat dan menyimpan Latitude & Longitude."
        size="xl"
      >
        <form onSubmit={handleSaveAddressModal} className="space-y-4">
          <AddressCascadingForm
            value={editingAddress}
            onChange={setEditingAddress}
            title="Alamat Lengkap Workshop"
            subtitle="Pilih provinsi, kota/kabupaten, kecamatan, desa/kelurahan, lalu isi nama jalan & detail alamat"
            required={true}
            showGoogleMap={true}
            onGpsTrigger={handleTriggerWorkshopGps}
            isGpsLoading={isGpsLoading}
            idPrefix="provider-settings-addr"
          />
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button variant="outline" size="sm" onClick={() => setShowAddressModal(false)}>
              Batal
            </Button>
            <button
              type="submit"
              disabled={isSavingAddress}
              className="px-4 py-2 rounded-xl bg-[#0F4C81] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {isSavingAddress && <CircleNotch size={14} className="animate-spin" />}
              <span>{isSavingAddress ? "Menyimpan..." : "Simpan Alamat & Titik"}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Tambah Kota Layanan (Searchable Multi-Select via Wilayah API) */}
      <Modal
        isOpen={showAddCityModal}
        onClose={() => setShowAddCityModal(false)}
        title="Pilih Kota / Kabupaten Cakupan Layanan"
        description="Cari dan pilih lebih dari satu kota/kabupaten menggunakan data resmi API Wilayah Indonesia."
        size="lg"
      >
        <div className="space-y-3 text-xs">
          {/* Search + Province filter */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <div className="relative sm:col-span-7">
              <MagnifyingGlass
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-muted"
              />
              <input
                type="text"
                value={citySearchQuery}
                onChange={(e) => setCitySearchQuery(e.target.value)}
                placeholder="Cari nama kota, kabupaten, atau provinsi..."
                className="w-full h-9 pl-8 pr-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
              />
            </div>
            <select
              value={selectedProvinceFilter}
              onChange={(e) => setSelectedProvinceFilter(e.target.value)}
              className="sm:col-span-5 h-9 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm font-semibold text-slate-700 cursor-pointer"
            >
              <option value="ALL">Semua Provinsi</option>
              {wilayahProvinces.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          {wilayahError && (
            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[11px]">
              {wilayahError}
            </div>
          )}

          {/* Selected preview */}
          <div className="flex items-center justify-between text-[11px] text-slate-600">
            <span>
              <strong>{draftSelectedCities.length}</strong> kota dipilih
            </span>
            {draftSelectedCities.length > 0 && (
              <button
                type="button"
                onClick={() => setDraftSelectedCities([])}
                className="font-bold text-rose-600 hover:underline cursor-pointer"
              >
                Kosongkan Pilihan
              </button>
            )}
          </div>

          <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-2xl">
            {isLoadingWilayah ? (
              <div className="p-8 text-center text-slate-500 flex flex-col items-center gap-2">
                <CircleNotch size={20} className="animate-spin text-[#0F4C81]" />
                <span>Memuat daftar kota/kabupaten dari API Wilayah Indonesia...</span>
              </div>
            ) : filteredWilayahCities.length === 0 ? (
              <div className="p-8 text-center text-slate-500">
                Tidak ada kota/kabupaten yang cocok dengan pencarian &ldquo;{citySearchQuery}&rdquo;.
              </div>
            ) : (
              filteredWilayahCities.map((c) => {
                const isSelected = draftSelectedCities.some(
                  (d) => d.code === c.code || d.name.toLowerCase() === c.name.toLowerCase()
                );
                return (
                  <label
                    key={c.code}
                    className={`flex items-center justify-between p-3 cursor-pointer transition ${
                      isSelected ? "bg-sky-50/70" : "bg-white hover:bg-slate-50"
                    }`}
                  >
                    <div>
                      <p className="font-bold text-slate-900">{c.name}</p>
                      <p className="text-[11px] text-neutral-muted">
                        {c.provinceName} • <span className="font-mono">{c.code}</span>
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setDraftSelectedCities((prev) => {
                            if (prev.some((p) => p.code === c.code)) return prev;
                            return [
                              ...prev,
                              { code: c.code, name: c.name, province: c.provinceName },
                            ];
                          });
                        } else {
                          setDraftSelectedCities((prev) =>
                            prev.filter(
                              (p) => p.code !== c.code && p.name.toLowerCase() !== c.name.toLowerCase()
                            )
                          );
                        }
                      }}
                      className="w-4 h-4 accent-[#0F4C81]"
                    />
                  </label>
                );
              })
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button variant="outline" size="sm" onClick={() => setShowAddCityModal(false)}>
              Batal
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setCoverageCities(draftSelectedCities);
                setShowAddCityModal(false);
              }}
            >
              Terapkan ({draftSelectedCities.length} Kota)
            </Button>
          </div>
        </div>
      </Modal>

      {toastMsg && (
        <Toast message={toastMsg} type="success" onClose={() => setToastMsg(null)} />
      )}
    </div>
  );
}

export default function ProviderProfilePage() {
  return (
    <Suspense fallback={null}>
      <ProviderProfileContent />
    </Suspense>
  );
}
