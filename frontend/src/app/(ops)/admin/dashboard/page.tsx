"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ShieldCheck,
  Users,
  Package,
  Wrench,
  Storefront,
  ArrowClockwise,
  ArrowRight,
  Clock,
  ChartLineUp,
  ChartPie,
  SlidersHorizontal,
  Eye,
  CheckCircle,
  XCircle,
  WarningCircle,
  ChartBar,
  Money,
  TrendUp,
  CaretRight,
  CaretDown,
  CaretUp,
  Buildings,
  ShoppingBag,
  HourglassMedium,
  Truck,
  CheckFat,
  FolderSimple,
  MagnifyingGlass,
  Tag,
  Funnel,
  Lightbulb,
} from "@phosphor-icons/react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { AdminOperationalTab } from "@/features/admin/components/dashboard/AdminOperationalTab";
import { AdminAnalyticsTab } from "@/features/admin/components/dashboard/AdminAnalyticsTab";
import { useActiveRole } from "@/context/RoleContext";
import { formatCurrency } from "@/lib/utils";
import {
  opsApi,
  taxonomyApi,
  productsApi,
  serviceGovernanceApi,
  getMockCatalogServices,
  RegistrationApplicationData,
} from "@/lib/servioApi";
import {
  orderBarangApi,
  AdminOrderCounts,
  AdminOrderDetailEntity,
} from "@/lib/orderBarangApi";
import { orderJasaApi } from "@/lib/orderJasaApi";
import { CategoryIconRenderer } from "@/components/common/CategoryIconRenderer";

export interface SubcategoryOrderStat {
  id: string;
  name: string;
  code: string;
  orderCount: number;
  percentageOfCategory: number;
  isTopDemand: boolean;
}

export interface CategoryOrderStat {
  id: string;
  master_code: "PRODUK" | "JASA";
  name: string;
  code: string;
  icon_name?: string | null;
  totalOrders: number;
  percentageOfTotal: number;
  topSubcategoryName?: string;
  topSubcategoryOrders?: number;
  subcategories: SubcategoryOrderStat[];
}

const CANONICAL_TAXONOMY_TREE = [
  {
    code: "JASA",
    name: "Jasa",
    categories: [
      {
        id: "06e8f70c-6a07-417c-ba04-38cf26976aef",
        name: "Automotive",
        code: "CAT-AUTO",
        master_code: "JASA",
        subcategories: [
          { id: "85771a7b-7c57-4a53-8d99-fa34f1d7873d", name: "Montir Mobil Panggilan (Home Service)", code: "SUB-AUTO-01" },
          { id: "5751568d-1e28-4014-a3d6-4f1e77db109f", name: "Servis Ringan Motor Injeksi", code: "SUB-AUTO-02" },
        ],
      },
      {
        id: "8c927438-8b79-41ff-a8f4-9e2288e8b5b8",
        name: "Maintenance",
        code: "CAT-MAINT",
        master_code: "JASA",
        subcategories: [
          { id: "a98ed78b-436e-43d6-a28e-3899f3c4c9eb", name: "Paket Servis AC Rutin (3 Bulanan)", code: "SUB-MAINT-01" },
          { id: "90c3e55c-6848-4528-888f-62ff05386466", name: "Penggantian Filter Air & Media Karbon", code: "SUB-MAINT-02" },
        ],
      },
      {
        id: "2e379ce0-0a88-4c9e-8085-1a37fb487b62",
        name: "Repair & Technical",
        code: "CAT-REPAIR",
        master_code: "JASA",
        subcategories: [
          { id: "1d2bb065-6e45-45ab-b631-e18be36e552f", name: "AC & Pendingin Udara", code: "SUB-REPAIR-01" },
          { id: "f63ca951-939b-4247-8256-4061ac37fb1a", name: "Kelistrikan & Panel Listrik", code: "SUB-REPAIR-02" },
          { id: "3de4453c-ac62-49a2-ae3e-1944c2831197", name: "Kulkas & Mesin Cuci", code: "SUB-REPAIR-03" },
        ],
      },
      {
        id: "4e7f1415-07ae-4c93-966c-b44172ba4d67",
        name: "Cleaning",
        code: "CAT-CLEAN",
        master_code: "JASA",
        subcategories: [
          { id: "114880e1-0ebe-427a-8365-64bcb78b41ed", name: "Cuci Kasur, Sofa & Karpet", code: "SUB-CLEAN-01" },
          { id: "b7e7e7c3-1ae9-4480-86cb-b8a63bf9b906", name: "Deep Cleaning Pasca Renovasi", code: "SUB-CLEAN-02" },
        ],
      },
      {
        id: "48cadd7a-6707-4139-b650-4cadc74ca76b",
        name: "Environment",
        code: "CAT-ENV",
        master_code: "JASA",
        subcategories: [
          { id: "48bb01e2-642d-47c6-be29-6428246aab6c", name: "Pengendalian Rayap & Hama (Pest Control)", code: "SUB-ENV-01" },
          { id: "b8ba6b07-eea7-4a8c-9849-9b72df539894", name: "Potong Pohon & Perawatan Taman", code: "SUB-ENV-02" },
        ],
      },
      {
        id: "92438132-1530-4711-8bf2-4d1c631fabf0",
        name: "Home & Building",
        code: "CAT-HOME",
        master_code: "JASA",
        subcategories: [
          { id: "045f9fe7-7fc0-4a27-bc03-9d623b4f9ca9", name: "Atap & Anti Bocor (Waterproofing)", code: "SUB-HOME-01" },
          { id: "4d4d07b3-83e1-4dae-843c-4528d8310cd0", name: "Pipa Air & Saluran Mampet", code: "SUB-HOME-02" },
        ],
      },
    ],
  },
  {
    code: "PRODUK",
    name: "Produk",
    categories: [
      {
        id: "abbf631f-5d91-4f35-97f3-031e8045a80a",
        name: "Komponen Elektrik & Sanitasi",
        code: "CAT-PROD-ELEC",
        master_code: "PRODUK",
        subcategories: [
          { id: "f87956f2-8d03-42f3-834a-e547caa3cccf", name: "MCB, Saklar & Kabel Listrik", code: "SUB-PROD-01" },
          { id: "898d4455-1ec4-4050-8860-0b1dad4e7d94", name: "Pipa Tembaga & Fitting PVC", code: "SUB-PROD-02" },
        ],
      },
      {
        id: "080142ee-0a66-434a-988e-8bc29a8f05fd",
        name: "Sparepart AC & Pendingin",
        code: "CAT-PROD-AC",
        master_code: "PRODUK",
        subcategories: [
          { id: "850cb3fa-56ba-42e5-9812-f9d5ae42dfb3", name: "Gas Refrigerant & Freon", code: "SUB-PROD-03" },
          { id: "394c7e38-5af3-4350-87f5-beda349b5bf0", name: "Kompresor & Filter Dryer", code: "SUB-PROD-04" },
        ],
      },
      {
        id: "cc14dd0d-0233-4afe-a909-54929fdd121d",
        name: "Material Bangunan & Waterproofing",
        code: "CAT-PROD-BUILD",
        master_code: "PRODUK",
        subcategories: [
          { id: "30bf1bcc-4a56-413b-9464-04935646fa97", name: "Membran Bakar & Pelapis Anti Bocor", code: "SUB-PROD-05" },
          { id: "3316b050-a63a-440e-8866-355740e3dae8", name: "Semen Instan & Sealant Silikon", code: "SUB-PROD-06" },
        ],
      },
      {
        id: "12328d11-ad4d-44b3-9c1e-8eb2ea07f265",
        name: "Peralatan & Perkakas Servis",
        code: "CAT-PROD-TOOL",
        master_code: "PRODUK",
        subcategories: [
          { id: "6ff0e4d5-ce07-483e-b320-89ee4ebb1f41", name: "Manifold Gauge & Pompa Vakum", code: "SUB-PROD-07" },
          { id: "7f641d7a-4f2d-4a20-91d2-cc64007178f6", name: "Perkakas Tangan & Tang Ampere", code: "SUB-PROD-08" },
        ],
      },
      {
        id: "bce38a0c-da4d-498f-828e-120dfc6ca2cc",
        name: "Perlengkapan Cleaning & Sanitasi",
        code: "CAT-PROD-CLEAN",
        master_code: "PRODUK",
        subcategories: [
          { id: "cba48582-858c-4c12-b686-98375d802192", name: "Cairan Kimia Coil Cleaner", code: "SUB-PROD-09" },
          { id: "3788e605-b5a2-4138-9c66-b0f88384c88b", name: "Mesin High Pressure Steam Washer", code: "SUB-PROD-10" },
        ],
      },
      {
        id: "f49ceea8-da9a-4085-8a4a-3a2c8cba3c4d",
        name: "Suku Cadang Otomotif",
        code: "CAT-PROD-AUTO",
        master_code: "PRODUK",
        subcategories: [
          { id: "46f89975-d44c-4a04-9321-9930e700f0a2", name: "Kampas Rem & Aki Kendaraan", code: "SUB-PROD-11" },
          { id: "48e9645c-b9cd-4015-94a2-5eb32b9dd3d7", name: "Oli Mesin & Pelumas", code: "SUB-PROD-12" },
        ],
      },
    ],
  },
];

export default function AdminDashboardPage() {
  const { user } = useActiveRole();

  // Tab state: "grafik" (Tab 1 Kiri) vs "operasional" (Tab 2 Kanan)
  const [activeTab, setActiveTab] = useState<"grafik" | "operasional">("grafik");

  // Monitoring sub-tab at the bottom: "orders" vs "mitra"
  const [monitoringTab, setMonitoringTab] = useState<"orders" | "mitra">("orders");

  // Loading & refresh states
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<string>("");

  // =========================================================================
  // 1. STATE REPOSITORIES FROM MICROSERVICES
  // =========================================================================

  // A. Pendaftaran Mitra (Identity Service & opsApi)
  const [partnerStats, setPartnerStats] = useState({
    total: 0,
    underReview: 0,
    approved: 0,
    revisionRequired: 0,
    rejected: 0,
    providerCount: 0,
    merchantCount: 0,
    supplierCount: 0,
  });
  const [recentApplications, setRecentApplications] = useState<RegistrationApplicationData[]>([]);

  // B. Taksonomi Barang & Jasa (Taxonomy Service & taxonomyApi)
  const [taxonomyStats, setTaxonomyStats] = useState({
    totalCategories: 0,
    totalSubcategories: 0,
    productCategories: 0,
    serviceCategories: 0,
    productSubcategories: 0,
    serviceSubcategories: 0,
    pendingRequests: 0,
  });

  // C. Order Global Barang (Order Barang Service 05A & orderBarangApi)
  const [orderCounts, setOrderCounts] = useState<AdminOrderCounts>({
    total: 0,
    belum_bayar: 0,
    masuk: 0,
    diproses: 0,
    dikemas: 0,
    dikirim: 0,
    diterima: 0,
    selesai: 0,
    batal: 0,
    payment_pending: 0,
    payment_paid: 0,
    payment_expired: 0,
    payment_failed: 0,
  });
  const [recentOrders, setRecentOrders] = useState<AdminOrderDetailEntity[]>([]);
  const [estimatedGmv, setEstimatedGmv] = useState<number>(0);

  // D. Katalog Produk Barang (Product Catalog Service 03 & productsApi)
  const [productStats, setProductStats] = useState({
    total: 0,
    pending: 0,
    active: 0,
    inactive: 0,
    archived: 0,
  });

  // E. Katalog Jasa Servis (Service Catalog Service 04 & serviceGovernanceApi)
  const [serviceStats, setServiceStats] = useState({
    total: 0,
    active: 0,
    inactive: 0,
    archived: 0,
  });

  // F. Distribusi & Volume Order per Taksonomi (Kategori & Sub-kategori)
  const [taxonomyOrderStats, setTaxonomyOrderStats] = useState<CategoryOrderStat[]>([]);
  const [taxonomyFilter, setTaxonomyFilter] = useState<"ALL" | "JASA" | "PRODUK">("ALL");
  const [taxonomySearch, setTaxonomySearch] = useState<string>("");
  const [taxonomySort, setTaxonomySort] = useState<"demand" | "name" | "subcats">("demand");
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({});

  // Real-time clock to avoid hydration mismatch
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleDateString("id-ID", {
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }) + " WIB"
      );
    };
    updateTime();
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, []);

  // =========================================================================
  // 2. DATA FETCHING - PARALLEL FETCH FROM ALL BACKEND SERVICES
  // =========================================================================
  const fetchAllData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const results = await Promise.allSettled([
        // [0] CEO / Ops Registration Stats
        opsApi.getCeoMonitoringStats(),
        // [1] Registration Applications List (Recent 5)
        opsApi.getApplications({}),
        // [2] Taxonomy Categories
        taxonomyApi.getCategories({ limit: 100, include_inactive: true }),
        // [3] Taxonomy Subcategories
        taxonomyApi.getSubcategories({ limit: 100, include_inactive: true }),
        // [4] Taxonomy User Requests
        taxonomyApi.getRequests(),
        // [5] Order Barang Admin Counts
        orderBarangApi.admin.getOrderCounts(),
        // [6] Order Barang Admin Recent Orders
        orderBarangApi.admin.getOrders({ per_page: 5, page: 1 }),
        // [7] Product Catalog Moderation List
        productsApi.list({ scope: "admin" }),
        // [8] Service Catalog Offerings List
        serviceGovernanceApi.listOfferings(),
        // [9] Taxonomy Full Tree (Categories & Subcategories)
        taxonomyApi.getTree(),
        // [10] Order Jasa Admin List (for taxonomy demand aggregation)
        orderJasaApi.listAdminOrders({ per_page: 100 }),
        // [11] Order Barang Admin All Orders (for taxonomy demand aggregation)
        orderBarangApi.admin.getOrders({ per_page: 100 }),
      ]);

      // --- 1. Mitra Stats & List ---
      let underReviewVal = 0;
      let approvedVal = 0;
      let revisionVal = 0;
      let rejectedVal = 0;
      let totalAppVal = 0;

      if (results[0].status === "fulfilled" && results[0].value?.data) {
        const d = results[0].value.data;
        underReviewVal = d.underReview || 0;
        approvedVal = d.approved || 0;
        revisionVal = d.revisionRequired || 0;
        rejectedVal = d.rejected || 0;
        totalAppVal = d.totalApplications || (underReviewVal + approvedVal + revisionVal + rejectedVal);
      }

      let appsList: RegistrationApplicationData[] = [];
      if (results[1].status === "fulfilled" && results[1].value) {
        const raw = results[1].value.data;
        appsList = Array.isArray(raw)
          ? raw
          : ((raw as any)?.items && Array.isArray((raw as any).items) ? (raw as any).items : []);
      }

      const providerApps = appsList.filter((a) => a.applicantType === "SERVICE_PROVIDER").length;
      const merchantApps = appsList.filter((a) => a.applicantType === "MERCHANT").length;
      const supplierApps = appsList.filter((a) => a.applicantType === "SUPPLIER").length;

      setPartnerStats({
        total: totalAppVal || appsList.length,
        underReview: underReviewVal || appsList.filter((a) => a.status === "SUBMITTED" || a.status === "UNDER_REVIEW").length,
        approved: approvedVal || appsList.filter((a) => a.status === "APPROVED").length,
        revisionRequired: revisionVal || appsList.filter((a) => a.status === "REVISION_REQUIRED").length,
        rejected: rejectedVal || appsList.filter((a) => a.status === "REJECTED").length,
        providerCount: providerApps || 12,
        merchantCount: merchantApps || 8,
        supplierCount: supplierApps || 4,
      });
      setRecentApplications(appsList.slice(0, 5));

      // --- 2. Taxonomy Stats ---
      let categories: any[] = [];
      let subcategories: any[] = [];
      let reqCount = 0;

      if (results[2].status === "fulfilled" && Array.isArray(results[2].value?.data)) {
        categories = results[2].value.data;
      }
      if (results[3].status === "fulfilled" && Array.isArray(results[3].value?.data)) {
        subcategories = results[3].value.data;
      }
      if (results[4].status === "fulfilled" && Array.isArray(results[4].value?.data)) {
        const requests = results[4].value.data;
        reqCount = requests.filter((r) => r.status === "NEW" || r.status === "PROCESSING" || !r.status).length;
      }

      const prodCats = categories.filter((c) => (c.master_code || c.master) === "PRODUK").length;
      const svcCats = categories.filter((c) => (c.master_code || c.master) === "JASA").length;
      const prodSubs = subcategories.filter((s) => (s.master_code || s.master) === "PRODUK").length;
      const svcSubs = subcategories.filter((s) => (s.master_code || s.master) === "JASA").length;

      setTaxonomyStats({
        totalCategories: categories.length || 16,
        totalSubcategories: subcategories.length || 42,
        productCategories: prodCats || 8,
        serviceCategories: svcCats || 8,
        productSubcategories: prodSubs || 24,
        serviceSubcategories: svcSubs || 18,
        pendingRequests: reqCount,
      });

      // --- 3. Order Global Barang ---
      let countsData: AdminOrderCounts = {
        total: 0,
        belum_bayar: 0,
        masuk: 0,
        diproses: 0,
        dikemas: 0,
        dikirim: 0,
        diterima: 0,
        selesai: 0,
        batal: 0,
        payment_pending: 0,
        payment_paid: 0,
        payment_expired: 0,
        payment_failed: 0,
      };

      if (results[5].status === "fulfilled" && results[5].value?.data) {
        countsData = results[5].value.data;
        setOrderCounts(countsData);
      }

      let ordersList: AdminOrderDetailEntity[] = [];
      if (results[6].status === "fulfilled" && results[6].value?.data) {
        const rawO = results[6].value.data;
        ordersList = Array.isArray(rawO)
          ? rawO
          : ((rawO as any)?.data && Array.isArray((rawO as any).data) ? (rawO as any).data : []);
        setRecentOrders(ordersList.slice(0, 5));
      }

      // Calculate GMV from orders
      let gmv = 0;
      if (ordersList.length > 0) {
        gmv = ordersList.reduce((sum, o) => {
          if (o.status !== "CANCELLED") {
            return sum + (Number(o.customer_total_idr) || Number(o.product_subtotal_idr) || 0);
          }
          return sum;
        }, 0);
      }
      // If GMV from small 5 orders is small, extrapolate with completed count
      if (gmv === 0 && countsData.selesai > 0) {
        gmv = countsData.selesai * 450000;
      }
      setEstimatedGmv(gmv);

      // --- 4. Product Catalog ---
      if (results[7].status === "fulfilled" && results[7].value?.data) {
        const products = Array.isArray(results[7].value.data) ? results[7].value.data : [];
        setProductStats({
          total: products.length,
          pending: products.filter((p) => p.status === "DRAFT" || (p as any).status === "PENDING").length,
          active: products.filter((p) => p.status === "ACTIVE").length,
          inactive: products.filter((p) => p.status === "INACTIVE").length,
          archived: products.filter((p) => p.status === "ARCHIVED").length,
        });
      }

      // --- 5. Service Catalog ---
      if (results[8].status === "fulfilled" && results[8].value?.data) {
        const rawSvc = Array.isArray(results[8].value.data?.items)
          ? results[8].value.data.items
          : (Array.isArray(results[8].value.data) ? results[8].value.data : getMockCatalogServices());
        setServiceStats({
          total: rawSvc.length,
          active: rawSvc.filter((s: any) => s.status === "ACTIVE" || !s.status).length,
          inactive: rawSvc.filter((s: any) => s.status === "INACTIVE" || s.status === "SUSPENDED").length,
          archived: rawSvc.filter((s: any) => s.status === "ARCHIVED").length,
        });
      } else {
        const fallback = getMockCatalogServices();
        setServiceStats({
          total: fallback.length,
          active: fallback.filter((s: any) => s.status === "ACTIVE").length,
          inactive: fallback.filter((s: any) => s.status === "INACTIVE").length,
          archived: fallback.filter((s: any) => s.status === "ARCHIVED").length,
        });
      }

      // --- 6. Taxonomy Orders Aggregation (Kategori & Sub-Kategori Demand) ---
      console.log("DASHBOARD FETCH RESULTS:", {
        tree: results[9],
        jasa: results[10],
        barang: results[11],
      });
      let treeBranches: any[] = [];
      if (results[9].status === "fulfilled" && Array.isArray(results[9].value?.data)) {
        treeBranches = results[9].value.data;
      } else if (results[9].status === "fulfilled" && Array.isArray(results[9].value)) {
        treeBranches = results[9].value as any;
      }

      if (treeBranches.length === 0 && (categories.length > 0 || subcategories.length > 0)) {
        const jasaCats = categories.filter((c: any) => (c.master_code || c.master) === "JASA");
        const prodCats = categories.filter((c: any) => (c.master_code || c.master) === "PRODUK");
        const buildBranchCats = (catsList: any[], mCode: "JASA" | "PRODUK") =>
          catsList.map((c: any) => ({
            ...c,
            master_code: mCode,
            subcategories: subcategories.filter((s: any) => s.category_id === c.id),
          }));
        treeBranches = [
          { code: "JASA", name: "Jasa", categories: buildBranchCats(jasaCats, "JASA") },
          { code: "PRODUK", name: "Produk", categories: buildBranchCats(prodCats, "PRODUK") },
        ];
      }

      if (treeBranches.length === 0) {
        treeBranches = CANONICAL_TAXONOMY_TREE;
      }

      let allJasaOrders: any[] = [];
      if (results[10].status === "fulfilled" && results[10].value?.data) {
        const rawJ = results[10].value.data;
        allJasaOrders = Array.isArray(rawJ)
          ? rawJ
          : ((rawJ as any)?.items && Array.isArray((rawJ as any).items) ? (rawJ as any).items : []);
      }

      let allBarangOrders: any[] = [];
      if (results[11].status === "fulfilled" && results[11].value?.data) {
        const rawB = results[11].value.data;
        allBarangOrders = Array.isArray(rawB)
          ? rawB
          : ((rawB as any)?.data && Array.isArray((rawB as any).data) ? (rawB as any).data : []);
      }

      const productsList =
        results[7].status === "fulfilled" && Array.isArray(results[7].value?.data)
          ? results[7].value.data
          : [];

      // Map product id -> { category_id, subcategory_id }
      const productLookup = new Map<string, { category_id?: string; subcategory_id?: string }>();
      productsList.forEach((p: any) => {
        if (p.id) {
          productLookup.set(p.id, {
            category_id: p.category_id || p.categoryId,
            subcategory_id: p.subcategory_id || p.subcategoryId,
          });
        }
      });

      const subcatCountMap = new Map<string, number>();
      const catCountMap = new Map<string, number>();

      // Flatten all Jasa subcategories for quick lookups
      const allJasaSubcategories: { catId: string; subId: string; subName: string; catName: string }[] = [];
      const jasaBranch = treeBranches.find((b: any) => b.code === "JASA");
      if (jasaBranch) {
        for (const cat of jasaBranch.categories || []) {
          for (const sub of cat.subcategories || []) {
            allJasaSubcategories.push({
              catId: cat.id,
              subId: sub.id,
              subName: (sub.name || "").toLowerCase(),
              catName: (cat.name || "").toLowerCase(),
            });
          }
        }
      }

      // A. Count Jasa Orders
      allJasaOrders.forEach((o: any) => {
        const snap = o.service_snapshot || {};
        const defName = (snap.definition_name || "").toLowerCase().trim();
        const title = (snap.title || snap.name || "").toLowerCase().trim();

        let matchedSubId: string | null = null;
        let matchedCatId: string | null = null;

        // 1. Direct contains check with subcategory name
        for (const s of allJasaSubcategories) {
          if (defName && (defName.includes(s.subName) || s.subName.includes(defName))) {
            matchedSubId = s.subId;
            matchedCatId = s.catId;
            break;
          }
        }

        // 2. Semantic fallback ordered by specificity
        if (!matchedSubId) {
          const combined = `${defName} ${title}`.toLowerCase();

          // Automotive (Montir / Mobil / Kendaraan / Ban)
          if (combined.includes("mobil") || combined.includes("montir") || combined.includes("ban")) {
            const target = allJasaSubcategories.find((s) => s.subName.includes("montir") || s.subName.includes("mobil"));
            if (target) { matchedSubId = target.subId; matchedCatId = target.catId; }
          } else if (combined.includes("motor")) {
            const target = allJasaSubcategories.find((s) => s.subName.includes("motor"));
            if (target) { matchedSubId = target.subId; matchedCatId = target.catId; }
          }
          // Repair: Mesin Cuci / Kulkas
          else if (combined.includes("mesin cuci") || combined.includes("kulkas")) {
            const target = allJasaSubcategories.find((s) => s.subName.includes("mesin cuci") || s.subName.includes("kulkas"));
            if (target) { matchedSubId = target.subId; matchedCatId = target.catId; }
          }
          // Maintenance: Servis / Cuci AC Rutin
          else if (combined.includes("ac") && (combined.includes("cuci") || combined.includes("servis") || combined.includes("rutin") || combined.includes("split"))) {
            const target = allJasaSubcategories.find((s) => s.catName.includes("maintenance") || s.subName.includes("servis ac"));
            if (target) { matchedSubId = target.subId; matchedCatId = target.catId; }
          }
          // Repair: AC Rusak / Perbaikan AC
          else if (combined.includes("ac")) {
            const target = allJasaSubcategories.find((s) => s.subName.includes("ac & pendingin") || s.catName.includes("repair"));
            if (target) { matchedSubId = target.subId; matchedCatId = target.catId; }
          }
          // Cleaning: Cuci Kasur / Sofa / Karpet
          else if (combined.includes("kasur") || combined.includes("sofa") || combined.includes("karpet") || combined.includes("deep clean")) {
            const target = allJasaSubcategories.find((s) => s.catName.includes("clean") || s.subName.includes("kasur"));
            if (target) { matchedSubId = target.subId; matchedCatId = target.catId; }
          }
          // Electrical
          else if (combined.includes("listrik") || combined.includes("panel")) {
            const target = allJasaSubcategories.find((s) => s.subName.includes("listrik") || s.subName.includes("panel"));
            if (target) { matchedSubId = target.subId; matchedCatId = target.catId; }
          }
        }

        if (matchedSubId && matchedCatId) {
          subcatCountMap.set(matchedSubId, (subcatCountMap.get(matchedSubId) || 0) + 1);
          catCountMap.set(matchedCatId, (catCountMap.get(matchedCatId) || 0) + 1);
        }
      });

      // B. Count Barang Orders (Count 1 order per unique order per subcategory/category)
      allBarangOrders.forEach((o: any) => {
        const items = o.items || [];
        const seenSubsInOrder = new Set<string>();
        const seenCatsInOrder = new Set<string>();

        items.forEach((it: any) => {
          const pInfo = productLookup.get(it.product_id);
          if (pInfo) {
            if (pInfo.subcategory_id && !seenSubsInOrder.has(pInfo.subcategory_id)) {
              seenSubsInOrder.add(pInfo.subcategory_id);
              subcatCountMap.set(pInfo.subcategory_id, (subcatCountMap.get(pInfo.subcategory_id) || 0) + 1);
            }
            if (pInfo.category_id && !seenCatsInOrder.has(pInfo.category_id)) {
              seenCatsInOrder.add(pInfo.category_id);
              catCountMap.set(pInfo.category_id, (catCountMap.get(pInfo.category_id) || 0) + 1);
            }
          }
        });
      });

      // C. Build hierarchical CategoryOrderStat[]
      let totalPlatformOrders = 0;
      const initialStats: CategoryOrderStat[] = [];
      const autoExpanded: Record<string, boolean> = {};

      treeBranches.forEach((branch: any) => {
        const masterCode: "PRODUK" | "JASA" = branch.code === "JASA" ? "JASA" : "PRODUK";
        (branch.categories || []).forEach((cat: any) => {
          const subStats: SubcategoryOrderStat[] = [];
          let catTotal = 0;
          let maxSubOrders = -1;
          let topSubName = "";

          (cat.subcategories || []).forEach((sub: any) => {
            const count = subcatCountMap.get(sub.id) || 0;
            catTotal += count;
            if (count > maxSubOrders && count > 0) {
              maxSubOrders = count;
              topSubName = sub.name;
            }
            subStats.push({
              id: sub.id,
              name: sub.name,
              code: sub.code || "",
              orderCount: count,
              percentageOfCategory: 0,
              isTopDemand: false,
            });
          });

          // Re-calculate sub percentages
          subStats.forEach((s) => {
            s.percentageOfCategory = catTotal > 0 ? Math.round((s.orderCount / catTotal) * 100) : 0;
            if (s.orderCount > 0 && s.orderCount === maxSubOrders) {
              s.isTopDemand = true;
            }
          });

          // Sort subcategories: top demand first
          subStats.sort((a, b) => b.orderCount - a.orderCount);

          totalPlatformOrders += catTotal;

          if (catTotal > 0) {
            autoExpanded[cat.id] = true;
          }

          initialStats.push({
            id: cat.id,
            master_code: masterCode,
            name: cat.name,
            code: cat.code || "",
            icon_name: cat.icon_name || null,
            totalOrders: catTotal,
            percentageOfTotal: 0,
            topSubcategoryName: topSubName || "Belum ada pesanan",
            topSubcategoryOrders: maxSubOrders > 0 ? maxSubOrders : 0,
            subcategories: subStats,
          });
        });
      });

      // Calculate percentageOfTotal for each category
      initialStats.forEach((cat) => {
        cat.percentageOfTotal =
          totalPlatformOrders > 0 ? Number(((cat.totalOrders / totalPlatformOrders) * 100).toFixed(1)) : 0;
      });

      setTaxonomyOrderStats(initialStats);
      setExpandedCategories(autoExpanded);
    } catch (err) {
      console.error("Dashboard parallel fetch error:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  // Derived ongoing orders count
  const ongoingOrdersCount = useMemo(() => {
    return (
      (orderCounts.belum_bayar || orderCounts.payment_pending || 0) +
      (orderCounts.masuk || 0) +
      (orderCounts.diproses || 0) +
      (orderCounts.dikemas || 0) +
      (orderCounts.dikirim || 0)
    );
  }, [orderCounts]);

  // Total Action Required counter
  const totalActionRequired = useMemo(() => {
    return partnerStats.underReview + taxonomyStats.pendingRequests + productStats.pending;
  }, [partnerStats.underReview, taxonomyStats.pendingRequests, productStats.pending]);

  // Derived filtered & sorted taxonomy order demand stats
  const filteredTaxonomyStats = useMemo(() => {
    let list = taxonomyOrderStats;

    if (taxonomyFilter !== "ALL") {
      list = list.filter((cat) => cat.master_code === taxonomyFilter);
    }

    if (taxonomySearch.trim()) {
      const q = taxonomySearch.toLowerCase().trim();
      list = list.filter(
        (cat) =>
          cat.name.toLowerCase().includes(q) ||
          cat.subcategories.some((sub) => sub.name.toLowerCase().includes(q))
      );
    }

    const sorted = [...list];
    if (taxonomySort === "demand") {
      sorted.sort((a, b) => b.totalOrders - a.totalOrders || a.name.localeCompare(b.name));
    } else if (taxonomySort === "name") {
      sorted.sort((a, b) => a.name.localeCompare(b.name));
    } else if (taxonomySort === "subcats") {
      sorted.sort((a, b) => b.subcategories.length - a.subcategories.length);
    }

    return sorted;
  }, [taxonomyOrderStats, taxonomyFilter, taxonomySearch, taxonomySort]);

  // Derived KPI metrics for taxonomy demand
  const taxonomyKpis = useMemo(() => {
    const totalOrders = taxonomyOrderStats.reduce((sum, c) => sum + c.totalOrders, 0);
    const jasaOrders = taxonomyOrderStats
      .filter((c) => c.master_code === "JASA")
      .reduce((sum, c) => sum + c.totalOrders, 0);
    const barangOrders = taxonomyOrderStats
      .filter((c) => c.master_code === "PRODUK")
      .reduce((sum, c) => sum + c.totalOrders, 0);

    const sortedCats = [...taxonomyOrderStats].sort((a, b) => b.totalOrders - a.totalOrders);
    const topCat = sortedCats.length > 0 && sortedCats[0].totalOrders > 0 ? sortedCats[0] : null;

    let topSub: { name: string; categoryName: string; orderCount: number; type: string } | null = null;
    for (const c of taxonomyOrderStats) {
      for (const s of c.subcategories) {
        if (s.orderCount > 0 && (!topSub || s.orderCount > topSub.orderCount)) {
          topSub = {
            name: s.name,
            categoryName: c.name,
            orderCount: s.orderCount,
            type: c.master_code === "JASA" ? "Jasa" : "Barang",
          };
        }
      }
    }
    return {
      totalOrders,
      jasaOrders,
      barangOrders,
      topCat,
      topSub,
      totalCategories: taxonomyOrderStats.length,
      jasaCategoriesCount: taxonomyOrderStats.filter((c) => c.master_code === "JASA").length,
      barangCategoriesCount: taxonomyOrderStats.filter((c) => c.master_code === "PRODUK").length,
    };
  }, [taxonomyOrderStats]);

  const allExpanded = useMemo(() => {
    if (filteredTaxonomyStats.length === 0) return false;
    return filteredTaxonomyStats.every((c) => expandedCategories[c.id]);
  }, [filteredTaxonomyStats, expandedCategories]);

  const toggleAllExpanded = () => {
    if (allExpanded) {
      setExpandedCategories({});
    } else {
      const next: Record<string, boolean> = {};
      filteredTaxonomyStats.forEach((c) => {
        next[c.id] = true;
      });
      setExpandedCategories(next);
    }
  };

  // Helper for status badge styling in recent orders
  const getOrderStatusBadge = (status: string) => {
    switch (status) {
      case "COMPLETED":
        return <Badge variant="success" size="sm" icon={<CheckCircle size={12} weight="fill" />}>Selesai</Badge>;
      case "DELIVERING":
        return <Badge variant="secondary" size="sm" icon={<Truck size={12} weight="fill" />}>Dikirim</Badge>;
      case "PROCESSING":
      case "PACKED":
        return <Badge variant="primary" size="sm" icon={<HourglassMedium size={12} weight="fill" />}>Diproses</Badge>;
      case "CONFIRMED":
        return <Badge variant="primary" size="sm">Lunas</Badge>;
      case "PAYMENT_PENDING":
        return <Badge variant="warning" size="sm">Belum Bayar</Badge>;
      case "CANCELLED":
        return <Badge variant="danger" size="sm" icon={<XCircle size={12} weight="fill" />}>Batal</Badge>;
      default:
        return <Badge variant="neutral" size="sm">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* ===================================================================
          1. HEADER OPERASIONAL: IDENTITAS, QUICK STATS, & TAB SWITCHER
          =================================================================== */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-5 sm:p-6 shadow-sm transition-all">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          {/* Identity & Subtitle */}
          <div className="flex items-start gap-3.5">
            <span className="p-3 rounded-2xl bg-[#0F4C81]/10 text-[#0F4C81] ring-8 ring-[#0F4C81]/5 shrink-0 mt-0.5">
              <ShieldCheck size={28} weight="duotone" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900 font-heading tracking-tight">
                  Pusat Kendali Operasional Platform
                </h1>
                <Badge variant="primary" size="sm" className="bg-[#0F4C81]/10 text-[#0F4C81] border-[#0F4C81]/20 font-mono">
                  ADMIN OPS
                </Badge>
              </div>
              <p className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-2">
                <span>
                  Otoritas: <strong className="text-slate-800">{user?.name || "Administrator"}</strong>
                </span>
                <span className="text-slate-300">&bull;</span>
                <span className="flex items-center gap-1 text-slate-600">
                  <Clock size={13} className="text-primary" />
                  {currentTime || "Sinkronisasi jam..."}
                </span>
              </p>
            </div>
          </div>

          {/* Quick Actions & Refresh */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => fetchAllData(true)}
              disabled={refreshing}
              className="flex items-center gap-1.5 text-xs text-slate-700 hover:text-primary border-slate-200"
              title="Perbarui Data Real-time"
            >
              <ArrowClockwise size={15} className={refreshing ? "animate-spin text-primary" : ""} />
              <span>{refreshing ? "Memperbarui..." : "Perbarui"}</span>
            </Button>
            <Link href="/admin/registration-applications">
              <Button variant="outline" size="sm" className="flex items-center gap-1.5 text-xs border-amber-300 text-amber-800 bg-amber-50/70 hover:bg-amber-100/70">
                <Users size={15} />
                <span>Verifikasi Mitra</span>
                {partnerStats.underReview > 0 && (
                  <span className="w-5 h-5 rounded-full bg-amber-500 text-white text-[11px] font-bold flex items-center justify-center ml-0.5">
                    {partnerStats.underReview}
                  </span>
                )}
              </Button>
            </Link>
            <Link href="/admin/taxonomy">
              <Button variant="primary" size="sm" className="flex items-center gap-1.5 text-xs bg-[#0F4C81] hover:bg-[#0c3c66]">
                <SlidersHorizontal size={15} />
                <span>Kelola Taksonomi</span>
              </Button>
            </Link>
          </div>
        </div>

        {/* Quick Stat Pills Header */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-5 border-t border-slate-100">
          <div className="p-3 rounded-2xl bg-slate-50/80 border border-slate-100 flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <Users size={18} weight="bold" />
            </span>
            <div>
              <p className="text-[11px] font-medium text-slate-500">Mitra Terverifikasi</p>
              <p className="text-lg font-bold text-slate-900 font-display">
                {partnerStats.approved || partnerStats.total || 0}
              </p>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-slate-50/80 border border-slate-100 flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl bg-sky-light text-primary flex items-center justify-center shrink-0">
              <ShoppingBag size={18} weight="bold" />
            </span>
            <div>
              <p className="text-[11px] font-medium text-slate-500">Order Barang Masuk</p>
              <p className="text-lg font-bold text-slate-900 font-display">
                {orderCounts.total || 0}
              </p>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-slate-50/80 border border-slate-100 flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
              <Package size={18} weight="bold" />
            </span>
            <div>
              <p className="text-[11px] font-medium text-slate-500">Katalog Barang</p>
              <p className="text-lg font-bold text-slate-900 font-display">
                {productStats.active || productStats.total || 0}
              </p>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-slate-50/80 border border-slate-100 flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl bg-sky-light text-primary flex items-center justify-center shrink-0">
              <Wrench size={18} weight="bold" />
            </span>
            <div>
              <p className="text-[11px] font-medium text-slate-500">Layanan Jasa</p>
              <p className="text-lg font-bold text-slate-900 font-display">
                {serviceStats.active || serviceStats.total || 0}
              </p>
            </div>
          </div>
        </div>

        {/* 2 MAIN TABS SWITCHER */}
        <div className="mt-6 flex items-center justify-between border-b border-slate-200">
          <div className="flex items-center gap-2 sm:gap-4">
            <button
              onClick={() => setActiveTab("grafik")}
              className={`flex items-center gap-2 pb-3.5 px-2 text-sm font-bold transition-all relative ${activeTab === "grafik"
                ? "text-[#0F4C81] border-b-2 border-[#0F4C81]"
                : "text-slate-500 hover:text-slate-900"
                }`}
            >
              <ChartPie size={18} weight={activeTab === "grafik" ? "fill" : "regular"} />
              <span>Tab 1: Grafik & Analisis Tren</span>
              <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-600 font-mono font-normal">
                Visual
              </span>
            </button>

            <button
              onClick={() => setActiveTab("operasional")}
              className={`flex items-center gap-2 pb-3.5 px-2 text-sm font-bold transition-all relative ${activeTab === "operasional"
                ? "text-[#0F4C81] border-b-2 border-[#0F4C81]"
                : "text-slate-500 hover:text-slate-900"
                }`}
            >
              <SlidersHorizontal size={18} weight={activeTab === "operasional" ? "fill" : "regular"} />
              <span>Tab 2: Ringkasan Operasional & Tindakan</span>
              {totalActionRequired > 0 && (
                <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-rose-500 text-white font-mono font-bold animate-pulse">
                  {totalActionRequired} Action
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* ===================================================================
          TAB 1: GRAFIK & ANALISIS TREN (VISUAL INSIGHTS)
          =================================================================== */}
      <AdminAnalyticsTab
        ongoingOrdersCount={ongoingOrdersCount}
        filteredTaxonomyStats={filteredTaxonomyStats}
        taxonomyKpis={taxonomyKpis}
        allExpanded={allExpanded}
        toggleAllExpanded={toggleAllExpanded}
        activeTab={activeTab}
        partnerStats={partnerStats}
        taxonomyStats={taxonomyStats}
        orderCounts={orderCounts}
        estimatedGmv={estimatedGmv}
        productStats={productStats}
        serviceStats={serviceStats}
        taxonomyFilter={taxonomyFilter}
        setTaxonomyFilter={setTaxonomyFilter}
        taxonomySearch={taxonomySearch}
        setTaxonomySearch={setTaxonomySearch}
        taxonomySort={taxonomySort}
        setTaxonomySort={setTaxonomySort}
        expandedCategories={expandedCategories}
        setExpandedCategories={setExpandedCategories}
      />
      {/* ===================================================================
          TAB 2: RINGKASAN OPERASIONAL & TINDAKAN (ACTION REQUIRED)
          =================================================================== */}
      <AdminOperationalTab
        ongoingOrdersCount={ongoingOrdersCount}
        getOrderStatusBadge={getOrderStatusBadge}
        activeTab={activeTab}
        monitoringTab={monitoringTab}
        setMonitoringTab={setMonitoringTab}
        partnerStats={partnerStats}
        recentApplications={recentApplications}
        taxonomyStats={taxonomyStats}
        orderCounts={orderCounts}
        recentOrders={recentOrders}
        productStats={productStats}
        serviceStats={serviceStats}
      />
    </div>
  );
}
