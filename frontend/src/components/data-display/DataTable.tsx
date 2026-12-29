"use client";

import React, { useState, useMemo } from "react";
import {
  CaretUp,
  CaretDown,
  CaretUpDown,
  MagnifyingGlass,
} from "@phosphor-icons/react";
import { DataTable as UnifiedDataTable, type DataTableColumn } from "@/components/ui/DataTable";

export interface ColumnDef<T> {
  key: keyof T | string;
  header: string;
  sortable?: boolean;
  render?: (row: T, index: number) => React.ReactNode;
  width?: string;
  align?: "left" | "center" | "right";
}

export interface DataTableProps<T extends Record<string, unknown>> {
  data: T[];
  columns: ColumnDef<T>[];
  searchPlaceholder?: string;
  searchKey?: keyof T;
  pageSize?: number;
  emptyMessage?: string;
  onRowClick?: (row: T) => void;
  className?: string;
}

export function DataTable<T extends Record<string, unknown>>({
  data,
  columns,
  searchPlaceholder = "Cari data...",
  searchKey,
  pageSize = 5,
  emptyMessage = "Tidak ada data yang ditemukan",
  onRowClick,
  className = "",
}: DataTableProps<T>) {
  const [searchQuery, setSearchQuery] = useState("");
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");

  const filteredData = useMemo(() => {
    if (!searchQuery) return data;
    const query = searchQuery.toLowerCase();
    return data.filter((item) => {
      if (searchKey) {
        const val = item[searchKey];
        return String(val ?? "").toLowerCase().includes(query);
      }
      return Object.values(item).some((val) =>
        String(val ?? "").toLowerCase().includes(query)
      );
    });
  }, [data, searchQuery, searchKey]);

  const sortedData = useMemo(() => {
    if (!sortKey) return filteredData;
    return [...filteredData].sort((a, b) => {
      const valA = a[sortKey];
      const valB = b[sortKey];
      if (valA === valB) return 0;
      if (valA === undefined || valA === null) return 1;
      if (valB === undefined || valB === null) return -1;
      if (typeof valA === "number" && typeof valB === "number") {
        return sortOrder === "asc" ? valA - valB : valB - valA;
      }
      return sortOrder === "asc"
        ? String(valA).localeCompare(String(valB))
        : String(valB).localeCompare(String(valA));
    });
  }, [filteredData, sortKey, sortOrder]);

  const handleSort = (key: string) => {
    if (sortKey === key) {
      if (sortOrder === "asc") {
        setSortOrder("desc");
      } else {
        setSortKey(null);
        setSortOrder("asc");
      }
    } else {
      setSortKey(key);
      setSortOrder("asc");
    }
  };

  const mappedColumns: DataTableColumn<T>[] = useMemo(
    () =>
      columns.map((col) => {
        const keyStr = String(col.key);
        const isSorted = sortKey === keyStr;
        return {
          key: keyStr,
          align: col.align,
          header: col.sortable ? (
            <button
              type="button"
              onClick={() => handleSort(keyStr)}
              className="inline-flex items-center gap-1.5 text-left font-semibold uppercase tracking-wider text-xs text-neutral-slate hover:text-neutral-dark cursor-pointer"
            >
              <span>{col.header}</span>
              <span className="text-neutral-muted">
                {isSorted ? (
                  sortOrder === "asc" ? (
                    <CaretUp size={14} weight="bold" className="text-primary" />
                  ) : (
                    <CaretDown size={14} weight="bold" className="text-primary" />
                  )
                ) : (
                  <CaretUpDown size={14} />
                )}
              </span>
            </button>
          ) : (
            col.header
          ),
          render: (row, index) =>
            col.render ? col.render(row, index) : String(row[col.key as keyof T] ?? "-"),
        };
      }),
    [columns, sortKey, sortOrder]
  );

  return (
    <div className={className}>
      <UnifiedDataTable
        columns={mappedColumns}
        data={sortedData}
        rowKey={(row, idx) => String(row.id ?? row.key ?? idx)}
        defaultPageSize={pageSize}
        pageSizeOptions={[5, 10, 25]}
        emptyTitle="Tidak ada data"
        emptyDescription={emptyMessage}
        onRowClick={onRowClick}
        toolbarLeft={
          <div className="relative w-full sm:w-64">
            <MagnifyingGlass
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-muted pointer-events-none"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full pl-9 pr-3 py-2 min-h-[40px] text-base sm:text-xs rounded-lg bg-white border border-slate-300 text-neutral-dark placeholder:text-neutral-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
            />
          </div>
        }
        toolbarRight={
          <span className="text-xs text-neutral-slate tabular-nums">
            Total: <strong className="text-neutral-dark">{sortedData.length}</strong> entri
          </span>
        }
      />
    </div>
  );
}
