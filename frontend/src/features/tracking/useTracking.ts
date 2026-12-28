"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { LiveTrackingData } from "@/types/domain";
import { orderJasaApi, BackendCustomerOrder } from "@/lib/orderJasaApi";

const TERMINAL_TRACKING_STATUSES = new Set([
  "COMPLETED",
  "CANCELLED",
  "VISIT_CLOSED",
]);

function formatTimeWib(iso?: string | null): string {
  if (!iso) return "Menunggu pembaruan GPS";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return (
    new Intl.DateTimeFormat("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jakarta",
    }).format(d) + " WIB"
  );
}

function mapTrackingStatus(backendStatus?: string): LiveTrackingData["status"] {
  switch (backendStatus) {
    case "WORKER_ARRIVED":
    case "DIAGNOSIS_IN_PROGRESS":
    case "DIAGNOSIS_SUBMITTED":
    case "CONSENT_APPROVED":
    case "PRICE_APPROVED":
    case "EXECUTION_IN_PROGRESS":
    case "WORKER_FINISHED":
    case "EXECUTION_PAID":
    case "VISIT_CLOSED":
    case "AWAITING_CUSTOMER_CONFIRMATION":
    case "COMPLETED":
      return "ARRIVED";
    case "WORKER_ON_THE_WAY":
    case "WORKER_OTW":
    default:
      return "DEPARTED";
  }
}

export function useTracking(orderId: string = "") {
  const [tracking, setTracking] = useState<LiveTrackingData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const hasLoadedRef = useRef(false);
  const orderDetailRef = useRef<BackendCustomerOrder | null>(null);
  const orderDetailIdRef = useRef<string>("");
  const isTerminalRef = useRef(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopPolling = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const fetchTracking = useCallback(
    async (isPoll = false) => {
      if (!orderId) {
        setTracking(null);
        setIsLoading(false);
        setError("Order ID tidak ditentukan.");
        return;
      }

      if (isPoll) {
        if (typeof document !== "undefined" && document.hidden) return;
        if (isTerminalRef.current) {
          stopPolling();
          return;
        }
      }

      try {
        if (!hasLoadedRef.current) {
          setIsLoading(true);
        }

        const needOrderDetail =
          !orderDetailRef.current || orderDetailIdRef.current !== orderId;

        const [trkRes, orderRes] = await Promise.all([
          orderJasaApi.getOrderTracking(orderId).catch(() => null),
          needOrderDetail
            ? orderJasaApi.getCustomerOrder(orderId).catch(() => null)
            : Promise.resolve(null),
        ]);

        if (orderRes?.data) {
          orderDetailRef.current = orderRes.data;
          orderDetailIdRef.current = orderId;
        }

        const trk = trkRes?.data;
        const orderDetail = orderDetailRef.current ?? undefined;

        if (trk) {
          const resolvedStatus = trk.status;
          const isTerminal = TERMINAL_TRACKING_STATUSES.has(resolvedStatus);
          isTerminalRef.current = isTerminal;
          if (isTerminal) stopPolling();

          const hasWorkerLocation = Boolean(
            trk.worker_location &&
              trk.worker_location.lat != null &&
              trk.worker_location.lng != null
          );
          const hasDestinationLocation = Boolean(
            trk.destination &&
              trk.destination.lat != null &&
              trk.destination.lng != null
          );
          const fallbackAddr =
            orderDetail?.address_snapshot?.fullAddress ||
            orderDetail?.address_snapshot?.street ||
            orderDetail?.address_snapshot?.addressLine ||
            orderDetail?.address_snapshot?.city ||
            "";

          setTracking({
            orderId: trk.order_id || orderId,
            orderNo: trk.order_no || orderDetail?.order_no,
            backendStatus: resolvedStatus,
            providerId: orderDetail?.provider_org_id,
            providerName: orderDetail?.provider_name || undefined,
            serviceTitle:
              orderDetail?.service_snapshot?.title ||
              orderDetail?.service_snapshot?.name ||
              undefined,
            workerId: orderDetail?.assigned_worker?.worker_id || "assigned-worker",
            workerName:
              orderDetail?.assigned_worker?.membership_snapshot?.name || "Teknisi Mitra",
            workerPhone:
              orderDetail?.assigned_worker?.membership_snapshot?.phone || "",
            workerVehicleNumber: "",
            workerLocation: hasWorkerLocation
              ? { lat: trk.worker_location!.lat, lng: trk.worker_location!.lng }
              : { lat: 0, lng: 0 },
            destinationLocation: hasDestinationLocation
              ? { lat: trk.destination.lat!, lng: trk.destination.lng! }
              : { lat: 0, lng: 0 },
            hasWorkerLocation,
            hasDestinationLocation,
            destinationAddress: trk.destination?.address || fallbackAddr,
            estimatedArrivalMinutes: trk.eta_minutes ?? 0,
            distanceKm: trk.distance_km ?? 0,
            status: mapTrackingStatus(resolvedStatus),
            lastUpdated: formatTimeWib(
              trk.worker_location?.updated_at || trk.delay?.delayed_at
            ),
            shareableUrl: typeof window !== "undefined" ? window.location.href : "",
            delay: trk.delay
              ? {
                  minutes: trk.delay.minutes,
                  reason: trk.delay.reason,
                  delayedAt: trk.delay.delayed_at,
                }
              : null,
          });
          setError(null);
        } else if (orderDetail) {
          const isTerminal = TERMINAL_TRACKING_STATUSES.has(orderDetail.status);
          isTerminalRef.current = isTerminal;
          if (isTerminal) stopPolling();

          const visit = orderDetail.visit;
          const isActiveTransit =
            orderDetail.status === "WORKER_ON_THE_WAY" ||
            orderDetail.status === "WORKER_ARRIVED";
          const hasWorkerLocation = Boolean(
            isActiveTransit &&
              visit &&
              visit.last_worker_lat != null &&
              visit.last_worker_lng != null
          );

          setTracking({
            orderId: orderDetail.id || orderId,
            orderNo: orderDetail.order_no,
            backendStatus: orderDetail.status,
            providerId: orderDetail.provider_org_id,
            providerName: orderDetail.provider_name || undefined,
            serviceTitle:
              orderDetail.service_snapshot?.title ||
              orderDetail.service_snapshot?.name ||
              undefined,
            workerId: orderDetail.assigned_worker?.worker_id || "assigned-worker",
            workerName:
              orderDetail.assigned_worker?.membership_snapshot?.name || "Teknisi Mitra",
            workerPhone:
              orderDetail.assigned_worker?.membership_snapshot?.phone || "",
            workerVehicleNumber: "",
            workerLocation: hasWorkerLocation
              ? { lat: visit!.last_worker_lat!, lng: visit!.last_worker_lng! }
              : { lat: 0, lng: 0 },
            destinationLocation: { lat: 0, lng: 0 },
            hasWorkerLocation,
            hasDestinationLocation: false,
            destinationAddress:
              orderDetail.address_snapshot?.fullAddress ||
              orderDetail.address_snapshot?.street ||
              orderDetail.address_snapshot?.city ||
              "",
            estimatedArrivalMinutes: visit?.eta_minutes ?? 0,
            distanceKm: visit?.distance_km ?? 0,
            status: mapTrackingStatus(orderDetail.status),
            lastUpdated: formatTimeWib(
              visit?.last_location_at || visit?.delayed_at || orderDetail.updated_at
            ),
            shareableUrl: typeof window !== "undefined" ? window.location.href : "",
            delay:
              visit?.delay_minutes != null
                ? {
                    minutes: visit.delay_minutes,
                    reason: visit.delay_reason,
                    delayedAt: visit.delayed_at,
                  }
                : null,
          });
          setError(null);
        } else {
          setTracking(null);
          setError("Data pelacakan tidak ditemukan untuk pesanan ini.");
        }
      } catch (err: unknown) {
        const errMsg =
          err instanceof Error ? err.message : "Informasi pelacakan belum tersedia.";
        setTracking(null);
        setError(errMsg);
      } finally {
        hasLoadedRef.current = true;
        setIsLoading(false);
      }
    },
    [orderId, stopPolling]
  );

  useEffect(() => {
    hasLoadedRef.current = false;
    orderDetailRef.current = null;
    orderDetailIdRef.current = "";
    isTerminalRef.current = false;
    stopPolling();

    void fetchTracking(false);
    intervalRef.current = setInterval(() => {
      void fetchTracking(true);
    }, 10000);

    return () => {
      stopPolling();
    };
  }, [fetchTracking, stopPolling]);

  return {
    tracking,
    isLoading,
    error,
    refresh: () => fetchTracking(false),
  };
}
