"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Package,
  Truck,
  ClipboardText,
  CurrencyCircleDollar,
  Users,
  Warehouse,
  CheckCircle,
  ArrowRight,
  TrendUp,
  Buildings,
  Cube,
  PaperPlaneTilt,
} from "@phosphor-icons/react";
import { useSupplierOperations } from "@/features/supplier/useSupplierOperations";
import { SupplierOrderStatus, B2BPurchaseOrder, B2BPurchaseOrderStatus, CANONICAL_B2B_PO_STATUS_MAP } from "@/types/domain";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { Toast } from "@/components/feedback/Toast";
import { PageHeader } from "@/components/layout/PageHeader";
import { KpiCard } from "@/components/data-display/KpiCard";
import { SPayBalanceCard } from "@/components/features/spay/SPayBalanceCard";
import { useSPay } from "@/features/spay/spay.frontend-provider";

function SupplierDashboardContent() {
  const { summary: spaySummary, isBalanceVisible, toggleBalanceVisibility } = useSPay();
  const {
    products,
    orders,
    updateOrderStatus,
    fulfillments,
    shipments,
    b2bPurchaseOrders,
    updateB2BPurchaseOrderStatus,
  } = useSupplierOperations();

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [poSourceTab, setPoSourceTab] = useState<"B2B_MERCHANT" | "REGULAR">("B2B_MERCHANT");

  const [selectedB2BShipmentPO, setSelectedB2BShipmentPO] = useState<B2BPurchaseOrder | null>(null);
  const [carrierInput, setCarrierInput] = useState("Kargo Logistik Prima");
  const [awbInput, setAwbInput] = useState("");
  const [isShipModalOpen, setIsShipModalOpen] = useState(false);

  // Computed metrics strictly from live repository/API state
  const activeOrders = orders.filter((o) => o.status !== "DELIVERED");
  const inTransitShipments = shipments.filter((s) => s.status === "IN_TRANSIT");
  const deliveredShipments = shipments.filter((s) => s.status === "DELIVERED");
  const totalRevenueAllOrders =
    orders.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0) +
    b2bPurchaseOrders.reduce((sum, po) => sum + (Number(po.totalAmount) || 0), 0);
  const activePoTotalAmount =
    activeOrders.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0) +
    b2bPurchaseOrders
      .filter((po) => !["COMPLETED", "REJECTED", "CANCELLED"].includes(po.status))
      .reduce((sum, po) => sum + (Number(po.totalAmount) || 0), 0);
  const uniqueB2BPartnersCount = new Set([
    ...orders.map((o) => o.buyerName).filter(Boolean),
    ...b2bPurchaseOrders.map((po) => po.merchantName).filter(Boolean),
  ]).size;
  const newIncomingPoCount =
    orders.filter((o) => o.status === "PO_RECEIVED").length +
    b2bPurchaseOrders.filter((po) => po.status === "SUBMITTED").length;

  const handleConfirmPO = (poId: string, poNumber: string) => {
    updateOrderStatus(poId, "CONFIRMED");
    setToastMessage(`Purchase Order ${poNumber} berhasil dikonfirmasi dan masuk jadwal penyiapan gudang!`);
  };

  const handleAcceptB2BPO = (poId: string, poNumber: string) => {
    const res = updateB2BPurchaseOrderStatus(poId, "ACCEPTED");
    if (!res.success) {
      setToastMessage(`Gagal menyetujui PO: ${res.error}`);
      return;
    }
    setToastMessage(`Purchase Order B2B ${poNumber} disetujui! Status diteruskan ke persiapan gudang.`);
  };

  const handleRejectB2BPO = (poId: string, poNumber: string) => {
    const res = updateB2BPurchaseOrderStatus(poId, "REJECTED", {
      rejectionReason: "Kapasitas produksi / stok B2B saat ini tidak mencukupi.",
    });
    if (!res.success) {
      setToastMessage(`Gagal menolak PO: ${res.error}`);
      return;
    }
    setToastMessage(`Purchase Order B2B ${poNumber} telah ditolak.`);
  };

  const handleStartProcessB2BPO = (poId: string, poNumber: string) => {
    const res = updateB2BPurchaseOrderStatus(poId, "PROCESSING");
    if (!res.success) {
      setToastMessage(`Gagal memproses PO: ${res.error}`);
      return;
    }
    setToastMessage(`Purchase Order B2B ${poNumber} dipindahkan ke status penyiapan fisik gudang.`);
  };

  const handleOpenShipModal = (po: B2BPurchaseOrder) => {
    setSelectedB2BShipmentPO(po);
    setCarrierInput(po.shipmentCarrier || "Kargo Logistik Prima");
    setAwbInput(po.shipmentAwb || `KGO-JKT-${Date.now().toString().slice(-6)}`);
    setIsShipModalOpen(true);
  };

  const handleConfirmShipB2BPO = () => {
    if (!selectedB2BShipmentPO) return;
    const res = updateB2BPurchaseOrderStatus(selectedB2BShipmentPO.id, "SHIPPED", {
      shipmentCarrier: carrierInput,
      shipmentAwb: awbInput,
    });
    if (!res.success) {
      setToastMessage(`Gagal memberangkatkan kargo: ${res.error}`);
      return;
    }
    setIsShipModalOpen(false);
    setToastMessage(
      `Kargo pesanan ${selectedB2BShipmentPO.poNumber} berhasil diberangkatkan via ${carrierInput} (Resi: ${awbInput})!`
    );
  };

  const getOrderStatusBadge = (status: SupplierOrderStatus) => {
    switch (status) {
      case "PO_RECEIVED":
        return <Badge variant="danger" size="sm">PO Baru Masuk</Badge>;
      case "CONFIRMED":
        return <Badge variant="warning" size="sm">Terkonfirmasi</Badge>;
      case "PREPARING":
        return <Badge variant="primary" size="sm">Palletizing</Badge>;
      case "PACKED":
        return <Badge variant="primary" size="sm">Siap Kargo</Badge>;
      case "IN_TRANSIT":
        return <Badge variant="neutral" size="sm">Dalam Kargo</Badge>;
      case "DELIVERED":
        return <Badge variant="success" size="sm">Tiba di Buyer</Badge>;
      default:
        return <Badge variant="neutral" size="sm">{status}</Badge>;
    }
  };

  const getB2BStatusBadge = (status: B2BPurchaseOrderStatus) => {
    const meta = CANONICAL_B2B_PO_STATUS_MAP[status];
    if (!meta) {
      return <Badge variant="neutral" size="sm">{status}</Badge>;
    }
    return (
      <Badge variant={meta.badgeVariant} size="sm">
        {meta.label}
      </Badge>
    );
  };

  return (
    <div className="min-h-[100dvh] bg-white pb-12 space-y-6 font-body">
      <div className="max-w-7xl mx-auto space-y-6">
        <PageHeader
          title="PT Indotama Distribusi HVAC"
          description="Pusat Pasokan Grosir Komponen HVAC, Pipa Tembaga, dan Gas Refrigerant Nasional."
          badge={
            <Badge variant="primary" size="sm">
              Principal Supplier B2B
            </Badge>
          }
          actions={
            <Link href="/supplier/products">
              <Button variant="primary" size="md" leftIcon={<Package size={16} weight="bold" />}>
                <span>Katalog Grosir B2B</span>
              </Button>
            </Link>
          }
        />

        {/* S-PAY BALANCE CARD (B2B PRINCIPAL SUPPLIER SETTLEMENT) */}
        <div>
          <SPayBalanceCard
            balance={Number(spaySummary?.withdrawableBalance ?? 0)}
            ownerType="MERCHANT"
            organizationName="PT Indotama Distribusi HVAC (B2B Principal)"
            subtitle="Settlement Pasokan Grosir B2B"
            detailHref="/supplier/orders"
            isBalanceVisible={isBalanceVisible}
            onToggleVisibility={toggleBalanceVisibility}
          />
        </div>

        {/* KPI Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            label="Total Nilai Order Tercatat"
            value={`Rp ${totalRevenueAllOrders.toLocaleString("id-ID")}`}
            subValue={`${orders.length + b2bPurchaseOrders.length} total Purchase Order`}
            icon={<CurrencyCircleDollar size={20} weight="bold" />}
            iconBg="bg-emerald-50"
            iconColor="text-success"
          />

          <KpiCard
            label="Purchase Order (PO) Aktif"
            value={`${activeOrders.length + b2bPurchaseOrders.filter((po) => !["COMPLETED", "REJECTED", "CANCELLED"].includes(po.status)).length} PO`}
            subValue={`Nilai aktif: Rp ${activePoTotalAmount.toLocaleString("id-ID")} (${newIncomingPoCount} baru)`}
            icon={<ClipboardText size={20} weight="bold" />}
            iconBg="bg-sky-light"
            iconColor="text-primary"
          />

          <KpiCard
            label="Mitra B2B Aktif"
            value={`${uniqueB2BPartnersCount} Mitra`}
            subValue={`${b2bPurchaseOrders.length} PO Toko & ${orders.length} PO Reguler`}
            icon={<Users size={20} weight="bold" />}
            iconBg="bg-sky-light"
            iconColor="text-primary"
          />

          <KpiCard
            label="Armada Kargo Berjalan"
            value={`${inTransitShipments.length} Manifest`}
            subValue={`${deliveredShipments.length} pengiriman telah tiba`}
            icon={<Truck size={20} weight="bold" />}
            iconBg="bg-amber-50"
            iconColor="text-warning"
          />
        </div>

        {/* Quick Operations Shortcuts */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Link
            href="/supplier/products"
            className="p-4 bg-white rounded-xl border border-slate-200 hover:border-slate-300 hover:shadow-servio-sm transition-all flex items-center justify-between group"
          >
            <div className="flex items-center gap-3">
              <span className="p-2 rounded-lg bg-sky-light text-primary">
                <Package size={18} weight="bold" />
              </span>
              <div>
                <div className="text-xs font-bold text-neutral-dark">Katalog Grosir</div>
                <div className="text-xs text-neutral-slate">{products.length} Produk Pasokan</div>
              </div>
            </div>
            <ArrowRight size={14} className="text-neutral-muted group-hover:text-primary transition-colors" />
          </Link>

          <Link
            href="/supplier/inventory"
            className="p-4 bg-white rounded-xl border border-slate-200 hover:border-slate-300 hover:shadow-servio-sm transition-all flex items-center justify-between group"
          >
            <div className="flex items-center gap-3">
              <span className="p-2 rounded-lg bg-amber-50 text-warning">
                <Warehouse size={18} weight="bold" />
              </span>
              <div>
                <div className="text-xs font-bold text-neutral-dark">Gudang Besar</div>
                <div className="text-xs text-neutral-slate">Stok Palet &amp; Peti</div>
              </div>
            </div>
            <ArrowRight size={14} className="text-neutral-muted group-hover:text-primary transition-colors" />
          </Link>

          <Link
            href="/supplier/fulfillment"
            className="p-4 bg-white rounded-xl border border-slate-200 hover:border-slate-300 hover:shadow-servio-sm transition-all flex items-center justify-between group"
          >
            <div className="flex items-center gap-3">
              <span className="p-2 rounded-lg bg-sky-light text-info">
                <Cube size={18} weight="bold" />
              </span>
              <div>
                <div className="text-xs font-bold text-neutral-dark">Fulfillment Kargo</div>
                <div className="text-xs text-neutral-slate">{fulfillments.length} Antrean QC</div>
              </div>
            </div>
            <ArrowRight size={14} className="text-neutral-muted group-hover:text-primary transition-colors" />
          </Link>

          <Link
            href="/supplier/shipping"
            className="p-4 bg-white rounded-xl border border-slate-200 hover:border-slate-300 hover:shadow-servio-sm transition-all flex items-center justify-between group"
          >
            <div className="flex items-center gap-3">
              <span className="p-2 rounded-lg bg-sky-light text-primary">
                <Truck size={18} weight="bold" />
              </span>
              <div>
                <div className="text-xs font-bold text-neutral-dark">Manifest Ekspedisi</div>
                <div className="text-xs text-neutral-slate">{shipments.length} Pengiriman</div>
              </div>
            </div>
            <ArrowRight size={14} className="text-neutral-muted group-hover:text-primary transition-colors" />
          </Link>
        </div>

        {/* Active Purchase Orders Table */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-sky-light text-primary">
                <ClipboardText size={20} weight="bold" />
              </div>
              <div>
                <h2 className="type-h3 font-display text-neutral-dark">
                  Antrean Purchase Order (PO) Grosir Masuk
                </h2>
                <p className="text-xs text-neutral-slate">
                  Pesanan pasokan volume besar dari toko suku cadang mitra dan bengkel servis
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link href="/supplier/orders">
                <Button variant="outline" size="sm" className="flex items-center gap-1.5 text-xs text-primary border-sky-200">
                  <ClipboardText size={14} weight="bold" />
                  <span>Workspace Pesanan B2B</span>
                  <ArrowRight size={12} weight="bold" />
                </Button>
              </Link>

              {/* Source Tab Toggle */}
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg text-xs">
                <button
                  type="button"
                  onClick={() => setPoSourceTab("B2B_MERCHANT")}
                  className={`px-3 py-1.5 rounded-md font-semibold transition-colors min-h-[36px] ${
                    poSourceTab === "B2B_MERCHANT"
                      ? "bg-white text-primary shadow-servio-sm"
                      : "text-neutral-slate hover:text-neutral-dark"
                  }`}
                >
                  PO Toko Merchant ({b2bPurchaseOrders.length})
                </button>
                <button
                  type="button"
                  onClick={() => setPoSourceTab("REGULAR")}
                  className={`px-3 py-1.5 rounded-md font-semibold transition-colors min-h-[36px] ${
                    poSourceTab === "REGULAR"
                      ? "bg-white text-primary shadow-servio-sm"
                      : "text-neutral-slate hover:text-neutral-dark"
                  }`}
                >
                  PO Reguler Lainnya ({orders.length})
                </button>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            {poSourceTab === "B2B_MERCHANT" ? (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    <th className="py-3 px-4">No. PO & Tanggal</th>
                    <th className="py-3 px-4">Toko Merchant Pembeli</th>
                    <th className="py-3 px-4">Barang Suku Cadang</th>
                    <th className="py-3 px-4 text-right">Nilai Tagihan (+PPN)</th>
                    <th className="py-3 px-4">Gudang Tujuan</th>
                    <th className="py-3 px-4 text-center">Status PO</th>
                    <th className="py-3 px-4 text-right">Aksi Supplier</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {b2bPurchaseOrders.map((po) => {
                    const item = po.items[0];
                    return (
                      <tr key={po.id} className="hover:bg-slate-50/60 transition-colors group">
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="font-mono font-bold text-slate-900 group-hover:text-primary transition-colors">
                            {po.poNumber}
                          </div>
                          <div className="text-[11px] text-neutral-muted mt-0.5">{po.issuedDate}</div>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-900 line-clamp-1">
                            {po.merchantName}
                          </div>
                          <div className="text-[11px] text-neutral-muted mt-0.5">Term: {po.paymentTerms}</div>
                        </td>

                        <td className="py-3.5 px-4">
                          {item && (
                            <div>
                              <div className="font-medium text-slate-800 line-clamp-1">{item.title}</div>
                              <div className="font-mono text-[11px] text-neutral-muted">
                                {item.quantity} {item.unit} &bull; Kode: {item.sku}
                              </div>
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                          Rp {po.totalAmount.toLocaleString("id-ID")}
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="text-slate-800 font-medium">{po.warehouseName}</div>
                          <div className="text-[11px] text-neutral-muted truncate max-w-xs">{po.destinationAddress}</div>
                        </td>

                        <td className="py-3.5 px-4 text-center whitespace-nowrap">
                          {getB2BStatusBadge(po.status)}
                        </td>

                        <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-1.5">
                          {po.status === "SUBMITTED" && (
                            <>
                              <Button
                                variant="primary"
                                size="sm"
                                onClick={() => handleAcceptB2BPO(po.id, po.poNumber)}
                                className="text-xs bg-emerald-600 hover:bg-emerald-700"
                              >
                                Terima PO
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleRejectB2BPO(po.id, po.poNumber)}
                                className="text-xs text-rose-600 border-rose-200 hover:bg-rose-50"
                              >
                                Tolak
                              </Button>
                            </>
                          )}

                          {po.status === "ACCEPTED" && (
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => handleStartProcessB2BPO(po.id, po.poNumber)}
                              className="text-xs"
                            >
                              Proses Gudang
                            </Button>
                          )}

                          {po.status === "PROCESSING" && (
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => handleOpenShipModal(po)}
                              className="text-xs inline-flex items-center gap-1 bg-primary hover:bg-primary-dark"
                            >
                              <Truck size={14} weight="bold" />
                              <span>Kirim Kargo</span>
                            </Button>
                          )}

                          {po.status === "SHIPPED" && (
                            <div className="text-[11px] text-slate-500 font-mono">
                              AWB: {po.shipmentAwb || "-"}
                            </div>
                          )}

                          {["COMPLETED", "PARTIALLY_RECEIVED"].includes(po.status) && (
                            <div className="text-[11px] text-emerald-600 font-medium">
                              Sudah Diterima Merchant
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    <th className="py-3 px-4">No. PO / Tanggal</th>
                    <th className="py-3 px-4">Pembeli B2B / Kategori</th>
                    <th className="py-3 px-4">Pesanan Barang</th>
                    <th className="py-3 px-4 text-right">Nilai Tagihan (+PPN)</th>
                    <th className="py-3 px-4 text-center">Term Pembayaran</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orders.map((po) => (
                    <tr key={po.id} className="hover:bg-slate-50/60 transition-colors group">
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="font-mono font-bold text-slate-900 group-hover:text-primary transition-colors">
                          {po.poNumber}
                        </div>
                        <div className="text-[11px] text-neutral-muted mt-0.5">{po.issuedDate}</div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900 line-clamp-1">
                          {po.buyerName}
                        </div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                          <span className="px-1.5 py-0.2 rounded bg-slate-100 font-mono text-[11px]">
                            {po.buyerType}
                          </span>
                          <span>• Contact: {po.buyerContact}</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="space-y-0.5 max-w-xs">
                          {po.items.map((it, idx) => (
                            <div key={idx} className="text-slate-700 truncate">
                              <span className="font-semibold">{it.quantity}x</span> {it.title}
                            </div>
                          ))}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                        Rp {po.totalAmount.toLocaleString("id-ID")}
                      </td>

                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 font-mono text-[11px] font-semibold text-slate-700">
                          {po.paymentTerms}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        {getOrderStatusBadge(po.status)}
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        {po.status === "PO_RECEIVED" ? (
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => handleConfirmPO(po.id, po.poNumber)}
                            className="flex items-center gap-1 text-xs"
                          >
                            <CheckCircle size={14} weight="bold" />
                            <span>Konfirmasi PO</span>
                          </Button>
                        ) : (
                          <Link href="/supplier/fulfillment">
                            <Button variant="outline" size="sm" className="text-xs">
                              Cek Logistik
                            </Button>
                          </Link>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Top Selling Wholesale Products */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 font-heading">
                Produk Pasokan Grosir Paling Laris
              </h2>
              <p className="text-xs text-slate-500">
                Stok palet dan tiering diskon minimum order quantity (MOQ)
              </p>
            </div>
            <Link href="/supplier/products">
              <span className="text-xs font-semibold text-primary hover:underline flex items-center gap-1">
                Kelola Semua Produk <ArrowRight size={12} />
              </span>
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {products.slice(0, 3).map((prod) => (
              <div
                key={prod.id}
                className="p-4 rounded-xl border border-slate-200/80 bg-slate-50/50 hover:bg-white hover:border-primary/40 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-mono text-[11px] text-neutral-muted bg-white px-1.5 py-0.5 rounded border border-slate-200">
                      Kode: {prod.sku}
                    </span>
                    <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                      Stok: {prod.stock} {prod.unit}
                    </span>
                  </div>
                  <h3 className="font-bold text-slate-900 text-xs line-clamp-2">{prod.title}</h3>
                </div>

                <div className="mt-3 pt-3 border-t border-slate-200/60 text-xs">
                  <div className="text-[11px] text-slate-500">
                    MOQ: <strong className="text-slate-800">{prod.moq} {prod.unit}</strong>
                  </div>
                  <div className="font-mono font-bold text-primary mt-0.5">
                    Mulai Rp {prod.tiers[0]?.pricePerUnit.toLocaleString("id-ID")} / {prod.unit}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Modal Dispatch Kargo B2B */}
      <Modal
        isOpen={isShipModalOpen}
        onClose={() => setIsShipModalOpen(false)}
        title="Keberangkatan Pengiriman Kargo B2B"
        maxWidth="md"
      >
        {selectedB2BShipmentPO && (
          <div className="space-y-4 text-xs">
            <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-xl space-y-1">
              <div className="font-bold text-blue-950 font-mono">{selectedB2BShipmentPO.poNumber}</div>
              <div className="text-slate-800">Tujuan: {selectedB2BShipmentPO.warehouseName}</div>
              <div className="text-[11px] text-slate-500">{selectedB2BShipmentPO.destinationAddress}</div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Nama Ekspedisi / Armada Kargo <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={carrierInput}
                onChange={(e) => setCarrierInput(e.target.value)}
                className="w-full px-3 py-2 text-base sm:text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                placeholder="Contoh: Kargo Logistik Prima, Truk CDD Mandiri..."
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Nomor Resi / Manifest Kargo (AWB) <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={awbInput}
                onChange={(e) => setAwbInput(e.target.value)}
                className="w-full px-3 py-2 text-base sm:text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary font-mono"
                placeholder="Contoh: KGO-JKT-882910"
              />
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
              <Button
                variant="outline"
                size="md"
                onClick={() => setIsShipModalOpen(false)}
              >
                Batal
              </Button>
              <Button
                variant="primary"
                size="md"
                onClick={handleConfirmShipB2BPO}
                disabled={!carrierInput.trim() || !awbInput.trim()}
                className="flex items-center gap-1.5"
              >
                <PaperPlaneTilt size={14} weight="bold" />
                <span>Konfirmasi Berangkat</span>
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {toastMessage && (
        <Toast
          message={toastMessage}
          type="success"
          onClose={() => setToastMessage(null)}
        />
      )}
    </div>
  );
}

export default function SupplierDashboardPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-neutral-muted">Memuat Dashboard Suplai...</div>}>
      <SupplierDashboardContent />
    </Suspense>
  );
}
