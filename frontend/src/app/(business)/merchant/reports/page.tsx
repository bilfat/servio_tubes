"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import { useAutoRefresh } from "@/hooks/useAutoRefresh";
import {
  FileText,
  DownloadSimple,
  ArrowsClockwise,
  CurrencyCircleDollar,
  ShoppingBag,
  TrendUp,
  Package,
} from "@phosphor-icons/react";
import { DataTable, DataTableColumn } from "@/components/ui/DataTable";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/layout/PageHeader";
import { MetricTile, OperationalTabs, SectionCard } from "@/components/business/BusinessUi";
import { formatIdr } from "@/components/business/BusinessDomainLabels";
import { useOrderBarang } from "@/features/order-barang/hooks/useOrderBarang";
import { financeServiceApi, HeldFundEntity } from "@/lib/financeServiceApi";
import { merchantStockApi, MerchantStockSummaryRow } from "@/lib/servioApi";

type ReportTab = "DAILY" | "MONTHLY" | "PRODUCT";

interface DailyReportRow {
  dateKey: string;
  dateLabel: string;
  orderCount: number;
  unitSold: number;
  grossSales: number;
  shippingTotal: number;
  platformFee: number;
  netRevenue: number;
}

interface MonthlyReportRow {
  monthKey: string;
  monthLabel: string;
  orderCount: number;
  unitSold: number;
  grossSales: number;
  cancelledCount: number;
  netRevenue: number;
}

interface ProductPerformanceRow {
  productId: string;
  title: string;
  unitSoldFromOrders: number;
  totalSoldAllTime: number;
  stockRemaining: number;
  grossRevenue: number;
  orderFrequency: number;
}

const MONTH_NAMES = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

function formatRupiah(amount: number): string {
  return `Rp ${Math.round(amount).toLocaleString("id-ID")}`;
}

export default function MerchantSalesReportPage() {
  const { merchantOrders, syncBackendOrders, isLoadingBackend } = useOrderBarang();
  const [stockSummary, setStockSummary] = useState<MerchantStockSummaryRow[]>([]);
  const [heldFundsByOrderId, setHeldFundsByOrderId] = useState<Map<string, HeldFundEntity>>(() => new Map());
  const [financeSynced, setFinanceSynced] = useState<boolean>(false);

  const now = useMemo(() => new Date(), []);
  const [activeTab, setActiveTab] = useState<ReportTab>("DAILY");
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1); // 1-12
  const [statusScope, setStatusScope] = useState<"COMPLETED_ONLY" | "ALL_PAID">("ALL_PAID");

  const loadSupportingData = useCallback(async () => {
    try {
      const [_, stockRes, heldRes] = await Promise.allSettled([
        syncBackendOrders(),
        merchantStockApi.summary(),
        financeServiceApi.merchant.getHeldFunds(undefined, { per_page: 200 }),
      ]);
      if (stockRes.status === "fulfilled" && Array.isArray(stockRes.value?.data)) {
        setStockSummary(stockRes.value.data);
      }
      if (heldRes.status === "fulfilled" && heldRes.value?.data) {
        const raw = heldRes.value.data;
        const rows = Array.isArray(raw) ? raw : Array.isArray(raw.data) ? raw.data : [];
        const byOrder = new Map<string, HeldFundEntity>();
        rows.forEach((hf) => {
          const orderId = hf.allocation?.merchant_order_id || hf.merchant_order_id;
          if (orderId) byOrder.set(orderId, hf);
        });
        setHeldFundsByOrderId(byOrder);
        setFinanceSynced(true);
      } else {
        setFinanceSynced(false);
      }
    } catch {
      setFinanceSynced(false);
    }
  }, [syncBackendOrders]);

  useEffect(() => {
    loadSupportingData();
  }, [loadSupportingData]);

  useAutoRefresh(loadSupportingData, {
    enabled: true,
    intervalMs: 20000,
    minGapMs: 3000,
  });

  // Orders participating in sales calculation
  const eligibleOrders = useMemo(() => {
    return merchantOrders.filter((o) => {
      if (o.status === "CANCELLED" || o.paymentStatus === "PENDING" || o.paymentStatus === "FAILED" || o.paymentStatus === "EXPIRED") return false;
      if (statusScope === "COMPLETED_ONLY" && o.status !== "COMPLETED") return false;
      return true;
    });
  }, [merchantOrders, statusScope]);

  // Available years present in dataset + current year
  const availableYears = useMemo(() => {
    const set = new Set<number>([now.getFullYear(), 2026]);
    merchantOrders.forEach((o) => {
      const d = new Date(o.createdAt);
      if (!Number.isNaN(d.getTime())) set.add(d.getFullYear());
    });
    return Array.from(set).sort((a, b) => b - a);
  }, [merchantOrders, now]);

  const computeOrderFinancials = useCallback(
    (order: (typeof merchantOrders)[number]) => {
      const shipping = Number(order.shippingFee ?? order.pricing?.shippingFee ?? 0);
      const fallbackGross = Math.max(0, Number(order.totalAmount || 0) - shipping);
      const held = heldFundsByOrderId.get(order.id);
      const alloc = held?.allocation as
        | {
            product_subtotal_idr?: number;
            merchant_gross_subtotal_idr?: number;
            discount_allocated_idr?: number;
            merchant_commission_idr?: number;
            merchant_commission_fee_idr?: number;
          }
        | undefined;
      const grossItems = Number(
        alloc?.product_subtotal_idr ?? alloc?.merchant_gross_subtotal_idr ?? fallbackGross
      );
      const discount = Number(alloc?.discount_allocated_idr ?? 0);
      const fee = Number(
        alloc?.merchant_commission_idr ?? alloc?.merchant_commission_fee_idr ?? 0
      );
      const net = Math.max(0, grossItems - discount - fee);
      return { shipping, grossItems, fee, net };
    },
    [heldFundsByOrderId]
  );

  // Daily breakdown for selectedYear + selectedMonth
  const dailyRows: DailyReportRow[] = useMemo(() => {
    const map = new Map<string, DailyReportRow>();
    eligibleOrders.forEach((o) => {
      const d = new Date(o.createdAt);
      if (Number.isNaN(d.getTime())) return;
      if (d.getFullYear() !== selectedYear || d.getMonth() + 1 !== selectedMonth) return;

      const day = String(d.getDate()).padStart(2, "0");
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const key = `${d.getFullYear()}-${m}-${day}`;
      const label = d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });

      const units = (o.items || []).reduce((acc, it) => acc + (Number(it.quantity) || 1), 0);
      const { shipping, grossItems, fee, net } = computeOrderFinancials(o);

      const cur = map.get(key) || {
        dateKey: key,
        dateLabel: label,
        orderCount: 0,
        unitSold: 0,
        grossSales: 0,
        shippingTotal: 0,
        platformFee: 0,
        netRevenue: 0,
      };
      cur.orderCount += 1;
      cur.unitSold += units;
      cur.grossSales += grossItems;
      cur.shippingTotal += shipping;
      cur.platformFee += fee;
      cur.netRevenue += net;
      map.set(key, cur);
    });

    return Array.from(map.values()).sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  }, [eligibleOrders, selectedYear, selectedMonth, computeOrderFinancials]);

  // Monthly breakdown for selectedYear (Jan-Dec)
  const monthlyRows: MonthlyReportRow[] = useMemo(() => {
    const base: MonthlyReportRow[] = MONTH_NAMES.map((name, idx) => ({
      monthKey: `${selectedYear}-${String(idx + 1).padStart(2, "0")}`,
      monthLabel: `${name} ${selectedYear}`,
      orderCount: 0,
      unitSold: 0,
      grossSales: 0,
      cancelledCount: 0,
      netRevenue: 0,
    }));

    merchantOrders.forEach((o) => {
      const d = new Date(o.createdAt);
      if (Number.isNaN(d.getTime()) || d.getFullYear() !== selectedYear) return;
      const idx = d.getMonth();
      if (!base[idx]) return;

      if (o.status === "CANCELLED") {
        base[idx].cancelledCount += 1;
        return;
      }
      if (o.paymentStatus === "PENDING" || o.paymentStatus === "FAILED" || o.paymentStatus === "EXPIRED") return;
      if (statusScope === "COMPLETED_ONLY" && o.status !== "COMPLETED") return;

      const units = (o.items || []).reduce((acc, it) => acc + (Number(it.quantity) || 1), 0);
      const { grossItems, net } = computeOrderFinancials(o);

      base[idx].orderCount += 1;
      base[idx].unitSold += units;
      base[idx].grossSales += grossItems;
      base[idx].netRevenue += net;
    });

    return base;
  }, [merchantOrders, selectedYear, statusScope, computeOrderFinancials]);

  // Product breakdown combining live order sales & authoritative FIFO sold counts
  const productRows: ProductPerformanceRow[] = useMemo(() => {
    const stockByProd = new Map<string, { title: string; sold: number; remaining: number }>();
    stockSummary.forEach((s) => {
      const cur = stockByProd.get(s.product_id) || {
        title: s.product_name,
        sold: 0,
        remaining: 0,
      };
      cur.sold += s.sold_qty || 0;
      cur.remaining += s.available_qty || 0;
      stockByProd.set(s.product_id, cur);
    });

    const prodMap = new Map<string, ProductPerformanceRow>();
    stockByProd.forEach((val, prodId) => {
      prodMap.set(prodId, {
        productId: prodId,
        title: val.title,
        unitSoldFromOrders: 0,
        totalSoldAllTime: val.sold,
        stockRemaining: val.remaining,
        grossRevenue: 0,
        orderFrequency: 0,
      });
    });

    eligibleOrders.forEach((o) => {
      const d = new Date(o.createdAt);
      if (!Number.isNaN(d.getTime()) && d.getFullYear() !== selectedYear) return;

      const seenOrderProd = new Set<string>();
      (o.items || []).forEach((it) => {
        const key = it.productId || it.title;
        const cur = prodMap.get(key) || {
          productId: key,
          title: it.title,
          unitSoldFromOrders: 0,
          totalSoldAllTime: stockByProd.get(key)?.sold || 0,
          stockRemaining: stockByProd.get(key)?.remaining || 0,
          grossRevenue: 0,
          orderFrequency: 0,
        };
        const qty = Number(it.quantity) || 1;
        cur.unitSoldFromOrders += qty;
        cur.grossRevenue += Number(it.subtotal || (it.unitPrice || 0) * qty);
        if (!seenOrderProd.has(key)) {
          cur.orderFrequency += 1;
          seenOrderProd.add(key);
        }
        prodMap.set(key, cur);
      });
    });

    return Array.from(prodMap.values()).sort((a, b) => b.grossRevenue - a.grossRevenue || b.totalSoldAllTime - a.totalSoldAllTime);
  }, [eligibleOrders, stockSummary, selectedYear]);

  // Period KPI totals
  const summaryMetrics = useMemo(() => {
    const activeSet = activeTab === "DAILY" ? dailyRows : monthlyRows;
    const totalGross = activeSet.reduce((s, r) => s + r.grossSales, 0);
    const totalNet = activeSet.reduce((s, r) => s + r.netRevenue, 0);
    const totalOrders = activeSet.reduce((s, r) => s + r.orderCount, 0);
    const totalUnits = activeSet.reduce((s, r) => s + r.unitSold, 0);
    return { totalGross, totalNet, totalOrders, totalUnits };
  }, [activeTab, dailyRows, monthlyRows]);

  const maxChartValue = useMemo(() => {
    if (activeTab === "MONTHLY") {
      return Math.max(1, ...monthlyRows.map((m) => m.grossSales));
    }
    return Math.max(1, ...dailyRows.map((d) => d.grossSales));
  }, [activeTab, dailyRows, monthlyRows]);

  const handleExportCsv = () => {
    let csv = "";
    if (activeTab === "DAILY") {
      csv = "Tanggal,Jumlah Pesanan,Unit Terjual,Penjualan Kotor,Ongkos Kirim,Biaya Layanan,Pendapatan Bersih\n";
      dailyRows.forEach((r) => {
        csv += `"${r.dateLabel}",${r.orderCount},${r.unitSold},${r.grossSales},${r.shippingTotal},${r.platformFee},${r.netRevenue}\n`;
      });
    } else if (activeTab === "MONTHLY") {
      csv = "Bulan,Jumlah Pesanan,Unit Terjual,Penjualan Kotor,Pesanan Batal,Pendapatan Bersih\n";
      monthlyRows.forEach((r) => {
        csv += `"${r.monthLabel}",${r.orderCount},${r.unitSold},${r.grossSales},${r.cancelledCount},${r.netRevenue}\n`;
      });
    } else {
      csv = "Produk,Frekuensi Pesanan,Terjual Periode,Total Terjual Sepanjang Waktu,Sisa Stok,Omzet Produk\n";
      productRows.forEach((r) => {
        csv += `"${r.title.replace(/"/g, '""')}",${r.orderFrequency},${r.unitSoldFromOrders},${r.totalSoldAllTime},${r.stockRemaining},${r.grossRevenue}\n`;
      });
    }

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `laporan-penjualan-${activeTab.toLowerCase()}-${selectedYear}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const dailyColumns: DataTableColumn<DailyReportRow>[] = [
    { key: "date", header: "Tanggal", render: (r) => <span className="font-semibold text-neutral-dark">{r.dateLabel}</span> },
    { key: "orders", header: "Pesanan", align: "center", render: (r) => <span className="tabular-nums font-semibold">{r.orderCount}</span> },
    { key: "units", header: "Unit", align: "center", render: (r) => <span className="tabular-nums font-semibold text-primary">{r.unitSold} unit</span> },
    { key: "gross", header: "Penjualan Kotor", align: "right", render: (r) => <span className="tabular-nums text-neutral-dark">{formatIdr(r.grossSales)}</span> },
    { key: "shipping", header: "Ongkos Kirim", align: "right", render: (r) => <span className="tabular-nums text-neutral-slate">{formatIdr(r.shippingTotal)}</span> },
    { key: "fee", header: "Biaya Platform", align: "right", render: (r) => <span className="tabular-nums text-rose-700">{financeSynced ? (r.platformFee > 0 ? `- ${formatIdr(r.platformFee)}` : "Rp 0") : "Belum sinkron"}</span> },
    { key: "net", header: "Pendapatan Bersih", align: "right", render: (r) => <span className="tabular-nums font-semibold text-emerald-700">{financeSynced ? formatIdr(r.netRevenue) : "Belum sinkron"}</span> },
  ];

  const monthlyColumns: DataTableColumn<MonthlyReportRow>[] = [
    { key: "month", header: "Bulan", render: (r) => <span className="font-semibold text-neutral-dark">{r.monthLabel}</span> },
    { key: "orders", header: "Pesanan", align: "center", render: (r) => <span className="tabular-nums font-semibold">{r.orderCount}</span> },
    { key: "units", header: "Unit", align: "center", render: (r) => <span className="tabular-nums font-semibold text-primary">{r.unitSold} unit</span> },
    { key: "cancel", header: "Batal", align: "center", render: (r) => <span className="tabular-nums text-rose-700">{r.cancelledCount}</span> },
    { key: "gross", header: "Omzet Kotor", align: "right", render: (r) => <span className="tabular-nums text-neutral-dark">{formatIdr(r.grossSales)}</span> },
    { key: "net", header: "Pendapatan Bersih", align: "right", render: (r) => <span className="tabular-nums font-semibold text-emerald-700">{financeSynced ? formatIdr(r.netRevenue) : "Belum sinkron"}</span> },
  ];

  const productColumns: DataTableColumn<ProductPerformanceRow>[] = [
    { key: "title", header: "Nama Produk", render: (r) => <span className="font-semibold text-neutral-dark">{r.title}</span> },
    { key: "freq", header: "Transaksi", align: "center", render: (r) => <span className="tabular-nums">{r.orderFrequency}</span> },
    { key: "periodSold", header: `Terjual (${selectedYear})`, align: "center", render: (r) => <span className="tabular-nums font-semibold text-primary">{r.unitSoldFromOrders} unit</span> },
    { key: "allSold", header: "Total Terjual", align: "center", render: (r) => <span className="tabular-nums text-neutral-slate">{r.totalSoldAllTime} unit</span> },
    {
      key: "stock",
      header: "Sisa Stok",
      align: "center",
      render: (r) => (
        <span className={`tabular-nums font-semibold ${r.stockRemaining <= 5 ? "text-amber-700" : "text-emerald-700"}`}>
          {r.stockRemaining} unit
        </span>
      ),
    },
    { key: "rev", header: "Omzet Produk", align: "right", render: (r) => <span className="tabular-nums font-semibold text-neutral-dark">{formatIdr(r.grossRevenue)}</span> },
  ];

  return (
    <div className="space-y-5 font-body pb-12">
      <PageHeader
        title="Laporan Penjualan"
        description={
          financeSynced
            ? "Rekapitulasi penjualan harian, bulanan, dan per produk dengan potongan platform aktual dari Keuangan. Omzet tidak sama dengan saldo siap tarik."
            : "Rekapitulasi penjualan harian, bulanan, dan per produk. Data potongan platform sedang disinkronkan sehingga pendapatan bersih belum ditampilkan."
        }
        actions={
          <>
            <select
              value={selectedMonth}
              aria-label="Pilih bulan laporan"
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              disabled={activeTab === "MONTHLY"}
              className="min-h-[38px] px-3 rounded-lg border border-slate-300 bg-white text-base sm:text-xs font-semibold text-neutral-dark disabled:bg-slate-100 disabled:text-neutral-muted cursor-pointer"
            >
              {MONTH_NAMES.map((mName, idx) => (
                <option key={mName} value={idx + 1}>{mName}</option>
              ))}
            </select>

            <select
              value={selectedYear}
              aria-label="Pilih tahun laporan"
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="min-h-[38px] px-3 rounded-lg border border-slate-300 bg-white text-base sm:text-xs font-semibold text-neutral-dark cursor-pointer"
            >
              {availableYears.map((yr) => (
                <option key={yr} value={yr}>{yr}</option>
              ))}
            </select>

            <select
              value={statusScope}
              aria-label="Cakupan status pesanan"
              onChange={(e) => setStatusScope(e.target.value as "COMPLETED_ONLY" | "ALL_PAID")}
              className="min-h-[38px] px-3 rounded-lg border border-slate-300 bg-white text-base sm:text-xs font-semibold text-neutral-dark cursor-pointer"
            >
              <option value="ALL_PAID">Semua Pesanan Lunas</option>
              <option value="COMPLETED_ONLY">Hanya Pesanan Selesai</option>
            </select>

            <Button
              variant="outline"
              size="sm"
              onClick={loadSupportingData}
              leftIcon={<ArrowsClockwise size={14} weight="bold" className={isLoadingBackend ? "animate-spin" : ""} />}
            >
              Muat Ulang
            </Button>

            <Button
              variant="primary"
              size="sm"
              onClick={handleExportCsv}
              leftIcon={<DownloadSimple size={14} weight="bold" />}
            >
              Unduh CSV
            </Button>
          </>
        }
      />

      {/* 4 Defined Metric Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <MetricTile
          label="Omzet Penjualan Kotor"
          value={formatIdr(summaryMetrics.totalGross)}
          helper={statusScope === "COMPLETED_ONLY" ? "Hanya selesai" : "Semua pesanan lunas"}
          isLoading={isLoadingBackend}
        />
        <MetricTile
          label="Pendapatan Bersih"
          value={financeSynced ? formatIdr(summaryMetrics.totalNet) : null}
          helper={financeSynced ? "Setelah potongan platform" : "Menunggu sinkronisasi Keuangan"}
          isLoading={isLoadingBackend}
          tone="success"
        />
        <MetricTile
          label="Jumlah Transaksi"
          value={summaryMetrics.totalOrders}
          helper="Pesanan pada periode ini"
          isLoading={isLoadingBackend}
        />
        <MetricTile
          label="Unit Terjual"
          value={summaryMetrics.totalUnits}
          helper="Total kuantitas barang"
          isLoading={isLoadingBackend}
        />
      </div>

      {/* Report Tabs */}
      <OperationalTabs
        activeTab={activeTab}
        onChange={setActiveTab}
        ariaLabel="Jenis laporan penjualan"
        tabs={[
          { id: "DAILY", label: "Laporan Harian", count: dailyRows.length },
          { id: "MONTHLY", label: "Laporan Bulanan", count: monthlyRows.length },
          { id: "PRODUCT", label: "Per Produk", count: productRows.length },
        ]}
      />

      {/* Visual Chart Section */}
      {activeTab !== "PRODUCT" && (
        <SectionCard
          title={
            activeTab === "DAILY"
              ? `Tren Harian (${MONTH_NAMES[selectedMonth - 1]} ${selectedYear})`
              : `Perbandingan Bulanan (${selectedYear})`
          }
          description="Omzet penjualan kotor dalam Rupiah (IDR)."
        >
          {activeTab === "MONTHLY" ? (
            <div className="h-44 flex items-end justify-between gap-2 pt-4 pb-1 px-1 border-b border-slate-100">
              {monthlyRows.map((m, idx) => {
                const heightPct = Math.max(4, Math.round((m.grossSales / maxChartValue) * 100));
                return (
                  <div key={m.monthKey} className="flex-1 flex flex-col items-center justify-end h-full gap-1.5 group">
                    <span className="opacity-0 group-hover:opacity-100 text-[11px] font-semibold text-primary whitespace-nowrap transition-opacity tabular-nums">
                      {formatIdr(m.grossSales)}
                    </span>
                    <div
                      style={{ height: `${m.grossSales > 0 ? heightPct : 3}%` }}
                      className={`w-full max-w-[36px] rounded-t-md transition-colors ${
                        m.grossSales > 0 ? "bg-primary hover:bg-primary-dark" : "bg-slate-200"
                      }`}
                    />
                    <span className="text-[11px] font-medium text-neutral-slate">{MONTH_NAMES[idx].slice(0, 3)}</span>
                  </div>
                );
              })}
            </div>
          ) : dailyRows.length === 0 ? (
            <div className="py-10 text-center text-sm text-neutral-slate">
              Belum ada transaksi pada bulan {MONTH_NAMES[selectedMonth - 1]} {selectedYear}.
            </div>
          ) : (
            <div className="h-44 flex items-end justify-start gap-2 overflow-x-auto pt-4 pb-1 px-1 border-b border-slate-100">
              {[...dailyRows].reverse().map((d) => {
                const heightPct = Math.max(8, Math.round((d.grossSales / maxChartValue) * 100));
                return (
                  <div key={d.dateKey} className="min-w-[38px] flex-1 max-w-[54px] flex flex-col items-center justify-end h-full gap-1.5 group">
                    <span className="opacity-0 group-hover:opacity-100 text-[11px] font-semibold text-primary whitespace-nowrap transition-opacity tabular-nums">
                      {formatIdr(d.grossSales)}
                    </span>
                    <div
                      style={{ height: `${heightPct}%` }}
                      className="w-full max-w-[32px] rounded-t-md bg-primary hover:bg-primary-dark transition-colors"
                    />
                    <span className="text-[11px] font-medium text-neutral-slate tabular-nums">{d.dateKey.slice(8)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </SectionCard>
      )}

      {/* Report DataTable */}
      {activeTab === "DAILY" && (
        <DataTable
          columns={dailyColumns}
          data={dailyRows}
          rowKey={(r) => r.dateKey}
          isLoading={isLoadingBackend}
          emptyTitle="Belum Ada Penjualan pada Bulan Ini"
          emptyDescription={`Belum terdapat pesanan pada periode ${MONTH_NAMES[selectedMonth - 1]} ${selectedYear}.`}
        />
      )}

      {activeTab === "MONTHLY" && (
        <DataTable
          columns={monthlyColumns}
          data={monthlyRows}
          rowKey={(r) => r.monthKey}
          defaultPageSize={12}
          pageSizeOptions={[12, 24]}
          isLoading={isLoadingBackend}
        />
      )}

      {activeTab === "PRODUCT" && (
        <DataTable
          columns={productColumns}
          data={productRows}
          rowKey={(r) => r.productId}
          isLoading={isLoadingBackend}
          emptyTitle="Belum Ada Data Penjualan Produk"
          emptyDescription="Data penjualan per produk akan tampil setelah ada produk dan transaksi."
        />
      )}
    </div>
  );
}
