"use client";

import React from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { CategoryIconPicker } from "@/components/common/CategoryIconPicker";
import { Trash, XCircle, Image as ImageIcon } from "@phosphor-icons/react";

export interface TaxonomyCrudModalsProps {
  [key: string]: any;
}

export function TaxonomyCrudModals(props: TaxonomyCrudModalsProps) {
  const {
    closeDeleteCategory,
    closeDeleteSubcategory,
    jasaCategories,
    produkCategories,
    handleCreateJasaCategory,
    handleCreateJasaSubcategory,
    handleCreateProdukCategory,
    handleCreateProdukSubcategory,
    handleUpdateCategory,
    handleUpdateSubcategory,
    handleChangeCategoryStatus,
    handleChangeSubcategoryStatus,
    handleDeleteCategory,
    handleDeleteSubcategory,
    handleExecuteRequestReview,
    handleCreateBrand,
    handleUpdateBrand,
    handleDeleteBrand,
    isAddBrandOpen,
    setIsAddBrandOpen,
    editingBrand,
    setEditingBrand,
    deleteBrandTarget,
    setDeleteBrandTarget,
    brandFormName,
    setBrandFormName,
    brandFormLogo,
    setBrandFormLogo,
    brandFormDesc,
    setBrandFormDesc,
    brandFormStatus,
    setBrandFormStatus,
    isAddJasaCategoryOpen,
    setIsAddJasaCategoryOpen,
    newJasaCatName,
    setNewJasaCatName,
    newJasaCatIcon,
    setNewJasaCatIcon,
    isAddJasaSubOpen,
    setIsAddJasaSubOpen,
    newJasaSubCatId,
    setNewJasaSubCatId,
    newJasaSubName,
    setNewJasaSubName,
    isAddProdukCategoryOpen,
    setIsAddProdukCategoryOpen,
    newProdukCatName,
    setNewProdukCatName,
    newProdukCatIcon,
    setNewProdukCatIcon,
    isAddProdukSubOpen,
    setIsAddProdukSubOpen,
    newProdukSubCatId,
    setNewProdukSubCatId,
    newProdukSubName,
    setNewProdukSubName,
    editingCategory,
    setEditingCategory,
    editCatName,
    setEditCatName,
    editCatIcon,
    setEditCatIcon,
    editingSub,
    setEditingSub,
    editSubName,
    setEditSubName,
    statusCategoryModal,
    setStatusCategoryModal,
    statusSubcategoryModal,
    setStatusSubcategoryModal,
    deleteCategoryTarget,
    deleteCategoryReason,
    setDeleteCategoryReason,
    deleteCategoryConfirmName,
    setDeleteCategoryConfirmName,
    deleteCategoryError,
    setDeleteCategoryError,
    deleteSubcategoryTarget,
    deleteSubcategoryReason,
    setDeleteSubcategoryReason,
    deleteSubcategoryConfirmName,
    setDeleteSubcategoryConfirmName,
    deleteSubcategoryError,
    setDeleteSubcategoryError,
    selectedReq,
    setSelectedReq,
    reviewAction,
    setReviewAction,
    reviewReason,
    setReviewReason,
    isSubmitting,
  } = props;

  return (
    <>
      {/* MODAL 1: Tambah Kategori Jasa (Nama + Icon Picker)                        */}
      {/* ========================================================================= */}
      {isAddJasaCategoryOpen && (
        <Modal
          isOpen={isAddJasaCategoryOpen}
          onClose={() => setIsAddJasaCategoryOpen(false)}
          title="Tambah Kategori Jasa Baru"
        >
          <form onSubmit={handleCreateJasaCategory} className="space-y-4 text-xs font-body">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Nama Kategori Jasa</label>
              <input
                type="text"
                required
                placeholder="Contoh: Repair & Technical"
                value={newJasaCatName}
                onChange={(e) => setNewJasaCatName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-medium text-base sm:text-sm focus:ring-2 focus:ring-[#0F4C81]/20"
              />
            </div>

            {/* Visual Icon Picker & Custom Upload */}
            <CategoryIconPicker
              value={newJasaCatIcon}
              onChange={setNewJasaCatIcon}
              masterCode="JASA"
            />

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
              <Button variant="secondary" size="sm" type="button" onClick={() => setIsAddJasaCategoryOpen(false)}>
                Batal
              </Button>
              <Button variant="primary" size="sm" type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Menyimpan..." : "Simpan Kategori Jasa"}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: Tambah Sub Kategori Jasa (Kategori Induk + Nama)                  */}
      {/* ========================================================================= */}
      {isAddJasaSubOpen && (
        <Modal
          isOpen={isAddJasaSubOpen}
          onClose={() => setIsAddJasaSubOpen(false)}
          title="Tambah Sub Kategori Jasa"
        >
          <form onSubmit={handleCreateJasaSubcategory} className="space-y-4 text-xs font-body">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Pilih Kategori Jasa Induk</label>
              <select
                value={newJasaSubCatId}
                onChange={(e) => setNewJasaSubCatId(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-medium text-base sm:text-sm focus:ring-2 focus:ring-[#0F4C81]/20"
              >
                {jasaCategories.map((c: any) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Nama Sub Kategori Jasa</label>
              <input
                type="text"
                required
                placeholder="Contoh: AC & Pendingin Udara"
                value={newJasaSubName}
                onChange={(e) => setNewJasaSubName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-medium text-base sm:text-sm focus:ring-2 focus:ring-[#0F4C81]/20"
              />
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
              <Button variant="secondary" size="sm" type="button" onClick={() => setIsAddJasaSubOpen(false)}>
                Batal
              </Button>
              <Button variant="primary" size="sm" type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Menyimpan..." : "Simpan Sub Kategori"}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: Tambah Kategori Barang (Nama + Ikon/Foto)                        */}
      {/* ========================================================================= */}
      {isAddProdukCategoryOpen && (
        <Modal
          isOpen={isAddProdukCategoryOpen}
          onClose={() => setIsAddProdukCategoryOpen(false)}
          title="Tambah Kategori Barang Baru"
        >
          <form onSubmit={handleCreateProdukCategory} className="space-y-4 text-xs font-body">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Nama Kategori Barang</label>
              <input
                type="text"
                required
                placeholder="Contoh: Sparepart AC & Pendingin"
                value={newProdukCatName}
                onChange={(e) => setNewProdukCatName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-medium text-base sm:text-sm focus:ring-2 focus:ring-[#0F4C81]/20"
              />
            </div>

            {/* Visual Icon Picker & Custom Upload for Produk */}
            <CategoryIconPicker
              value={newProdukCatIcon}
              onChange={setNewProdukCatIcon}
              masterCode="PRODUK"
            />

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
              <Button variant="secondary" size="sm" type="button" onClick={() => setIsAddProdukCategoryOpen(false)}>
                Batal
              </Button>
              <Button variant="primary" size="sm" type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Menyimpan..." : "Simpan Kategori Barang"}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* ========================================================================= */}
      {/* MODAL 4: Tambah Sub Kategori Barang (Kategori Induk + Nama)                */}
      {/* ========================================================================= */}
      {isAddProdukSubOpen && (
        <Modal
          isOpen={isAddProdukSubOpen}
          onClose={() => setIsAddProdukSubOpen(false)}
          title="Tambah Sub Kategori Barang"
        >
          <form onSubmit={handleCreateProdukSubcategory} className="space-y-4 text-xs font-body">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Pilih Kategori Barang Induk</label>
              <select
                value={newProdukSubCatId}
                onChange={(e) => setNewProdukSubCatId(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-medium text-base sm:text-sm focus:ring-2 focus:ring-[#0F4C81]/20"
              >
                {produkCategories.map((c: any) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Nama Sub Kategori Barang</label>
              <input
                type="text"
                required
                placeholder="Contoh: Kompresor & Filter Dryer"
                value={newProdukSubName}
                onChange={(e) => setNewProdukSubName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-medium text-base sm:text-sm focus:ring-2 focus:ring-[#0F4C81]/20"
              />
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
              <Button variant="secondary" size="sm" type="button" onClick={() => setIsAddProdukSubOpen(false)}>
                Batal
              </Button>
              <Button variant="primary" size="sm" type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Menyimpan..." : "Simpan Sub Kategori"}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* ========================================================================= */}
      {/* MODAL EDIT KATEGORI                                                       */}
      {/* ========================================================================= */}
      {editingCategory && (
        <Modal
          isOpen={!!editingCategory}
          onClose={() => setEditingCategory(null)}
          title={`Edit Kategori (${editingCategory.master_code})`}
        >
          <form onSubmit={handleUpdateCategory} className="space-y-4 text-xs font-body">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Nama Kategori</label>
              <input
                type="text"
                required
                value={editCatName}
                onChange={(e) => setEditCatName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-medium text-base sm:text-sm focus:ring-2 focus:ring-[#0F4C81]/20"
              />
            </div>

            {/* Visual Icon Picker & Custom Upload for Editing */}
            <CategoryIconPicker
              value={editCatIcon}
              onChange={setEditCatIcon}
              masterCode={editingCategory.master_code === "JASA" ? "JASA" : "PRODUK"}
            />

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
              <Button variant="secondary" size="sm" type="button" onClick={() => setEditingCategory(null)}>
                Batal
              </Button>
              <Button variant="primary" size="sm" type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Menyimpan..." : "Simpan Perubahan"}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* ========================================================================= */}
      {/* MODAL EDIT SUBKATEGORI                                                    */}
      {/* ========================================================================= */}
      {editingSub && (
        <Modal
          isOpen={!!editingSub}
          onClose={() => setEditingSub(null)}
          title="Edit Sub Kategori"
        >
          <form onSubmit={handleUpdateSubcategory} className="space-y-4 text-xs font-body">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Nama Sub Kategori</label>
              <input
                type="text"
                required
                value={editSubName}
                onChange={(e) => setEditSubName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-medium text-base sm:text-sm focus:ring-2 focus:ring-[#0F4C81]/20"
              />
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
              <Button variant="secondary" size="sm" type="button" onClick={() => setEditingSub(null)}>
                Batal
              </Button>
              <Button variant="primary" size="sm" type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Menyimpan..." : "Simpan Perubahan"}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* ========================================================================= */}
      {/* MODAL STATUS KATEGORI                                                     */}
      {/* ========================================================================= */}
      {statusCategoryModal && (
        <Modal
          isOpen={!!statusCategoryModal}
          onClose={() => setStatusCategoryModal(null)}
          title={statusCategoryModal.nextStatus === "ACTIVE" ? "Aktifkan Kategori" : "Nonaktifkan Kategori"}
        >
          <div className="space-y-4 text-xs font-body">
            <p className="text-slate-600">
              Ubah status kategori <span className="font-bold text-slate-900">{statusCategoryModal.cat.name}</span> menjadi{" "}
              <span className="font-bold text-[#0F4C81]">
                {statusCategoryModal.nextStatus === "ACTIVE" ? "Aktif" : "Nonaktif"}
              </span>
              ?
            </p>
            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
              <Button variant="secondary" size="sm" type="button" onClick={() => setStatusCategoryModal(null)}>
                Batal
              </Button>
              <Button
                variant={statusCategoryModal.nextStatus === "ACTIVE" ? "primary" : "danger"}
                size="sm"
                onClick={handleChangeCategoryStatus}
                disabled={isSubmitting}
              >
                {isSubmitting ? "Memproses..." : "Konfirmasi"}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* ========================================================================= */}
      {/* MODAL STATUS SUBKATEGORI                                                  */}
      {/* ========================================================================= */}
      {statusSubcategoryModal && (
        <Modal
          isOpen={!!statusSubcategoryModal}
          onClose={() => setStatusSubcategoryModal(null)}
          title={statusSubcategoryModal.nextStatus === "ACTIVE" ? "Aktifkan Sub Kategori" : "Nonaktifkan Sub Kategori"}
        >
          <div className="space-y-4 text-xs font-body">
            <p className="text-slate-600">
              Ubah status subkategori <span className="font-bold text-slate-900">{statusSubcategoryModal.sub.name}</span> menjadi{" "}
              <span className="font-bold text-[#0F4C81]">
                {statusSubcategoryModal.nextStatus === "ACTIVE" ? "Aktif" : "Nonaktif"}
              </span>
              ?
            </p>
            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
              <Button variant="secondary" size="sm" type="button" onClick={() => setStatusSubcategoryModal(null)}>
                Batal
              </Button>
              <Button
                variant={statusSubcategoryModal.nextStatus === "ACTIVE" ? "primary" : "danger"}
                size="sm"
                onClick={handleChangeSubcategoryStatus}
                disabled={isSubmitting}
              >
                {isSubmitting ? "Memproses..." : "Konfirmasi"}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* ========================================================================= */}
      {/* MODAL DELETE KATEGORI                                                     */}
      {/* ========================================================================= */}
      {deleteCategoryTarget && (
        <Modal
          isOpen={!!deleteCategoryTarget}
          onClose={closeDeleteCategory}
          title="Form Konfirmasi Hapus Kategori"
          maxWidth="lg"
        >
          <form onSubmit={handleDeleteCategory} className="space-y-4 text-xs font-body">
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl space-y-1">
              <div className="flex items-center gap-2 text-rose-800 font-bold">
                <Trash size={16} weight="fill" className="text-rose-600 shrink-0" />
                <span>Tindakan Permanen (Hard Delete)</span>
              </div>
              <p className="text-[11px] text-rose-700 leading-relaxed">
                Menghapus kategori <strong className="underline">{deleteCategoryTarget.name}</strong> secara permanen dari basis data sistem. Data yang dihapus tidak dapat dipulihkan kembali.
              </p>
              <p className="text-[11px] text-rose-600">
                Kategori hanya dapat dihapus jika belum memiliki subkategori aktif atau transaksi/referensi riwayat terkait.
              </p>
            </div>

            {deleteCategoryError && (
              <div className="p-3 bg-red-50 border border-red-300 rounded-xl text-red-700 text-xs flex items-start gap-2">
                <XCircle size={16} weight="fill" className="text-red-500 shrink-0 mt-0.5" />
                <span>{deleteCategoryError}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-slate-700 font-bold">
                Alasan Penghapusan <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={3}
                required
                value={deleteCategoryReason}
                onChange={(e) => {
                  setDeleteCategoryReason(e.target.value);
                  if (deleteCategoryError) setDeleteCategoryError(null);
                }}
                placeholder="Contoh: Kategori sudah tidak relevan / dialihkan ke kategori lain..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500/20 text-base sm:text-sm"
              />
              <p className="text-[11px] text-neutral-muted">
                Wajib diisi minimal 5 karakter untuk audit log tata kelola platform.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="block text-slate-700 font-bold">
                Konfirmasi Pengetikan Nama Kategori <span className="text-rose-500">*</span>
              </label>
              <p className="text-[11px] text-slate-500">
                Ketik <strong className="text-slate-900">{deleteCategoryTarget.name}</strong> untuk mengonfirmasi penghapusan:
              </p>
              <input
                type="text"
                required
                value={deleteCategoryConfirmName}
                onChange={(e) => {
                  setDeleteCategoryConfirmName(e.target.value);
                  if (deleteCategoryError) setDeleteCategoryError(null);
                }}
                placeholder={deleteCategoryTarget.name}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500/20 text-base sm:text-sm font-semibold"
              />
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
              <Button variant="secondary" size="sm" type="button" onClick={closeDeleteCategory}>
                Batal
              </Button>
              <Button
                variant="danger"
                size="sm"
                type="submit"
                disabled={isSubmitting || !deleteCategoryReason.trim() || deleteCategoryConfirmName.trim().toLowerCase() !== deleteCategoryTarget.name.trim().toLowerCase()}
              >
                {isSubmitting ? "Menghapus..." : "Hapus Permanen"}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* ========================================================================= */}
      {/* MODAL DELETE SUBKATEGORI                                                  */}
      {/* ========================================================================= */}
      {deleteSubcategoryTarget && (
        <Modal
          isOpen={!!deleteSubcategoryTarget}
          onClose={closeDeleteSubcategory}
          title="Form Konfirmasi Hapus Sub Kategori"
          maxWidth="lg"
        >
          <form onSubmit={handleDeleteSubcategory} className="space-y-4 text-xs font-body">
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl space-y-1">
              <div className="flex items-center gap-2 text-rose-800 font-bold">
                <Trash size={16} weight="fill" className="text-rose-600 shrink-0" />
                <span>Tindakan Permanen (Hard Delete)</span>
              </div>
              <p className="text-[11px] text-rose-700 leading-relaxed">
                Menghapus subkategori <strong className="underline">{deleteSubcategoryTarget.name}</strong> secara permanen. Pastikan tidak ada penawaran katalog atau pesanan terkait.
              </p>
            </div>

            {deleteSubcategoryError && (
              <div className="p-3 bg-red-50 border border-red-300 rounded-xl text-red-700 text-xs flex items-start gap-2">
                <XCircle size={16} weight="fill" className="text-red-500 shrink-0 mt-0.5" />
                <span>{deleteSubcategoryError}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-slate-700 font-bold">
                Alasan Penghapusan <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={3}
                required
                value={deleteSubcategoryReason}
                onChange={(e) => {
                  setDeleteSubcategoryReason(e.target.value);
                  if (deleteSubcategoryError) setDeleteSubcategoryError(null);
                }}
                placeholder="Contoh: Subkategori duplikat / dialihkan ke layanan lain..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500/20 text-base sm:text-sm"
              />
              <p className="text-[11px] text-neutral-muted">
                Wajib diisi minimal 5 karakter untuk audit log tata kelola platform.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="block text-slate-700 font-bold">
                Konfirmasi Pengetikan Nama Sub Kategori <span className="text-rose-500">*</span>
              </label>
              <p className="text-[11px] text-slate-500">
                Ketik <strong className="text-slate-900">{deleteSubcategoryTarget.name}</strong> untuk mengonfirmasi penghapusan:
              </p>
              <input
                type="text"
                required
                value={deleteSubcategoryConfirmName}
                onChange={(e) => {
                  setDeleteSubcategoryConfirmName(e.target.value);
                  if (deleteSubcategoryError) setDeleteSubcategoryError(null);
                }}
                placeholder={deleteSubcategoryTarget.name}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500/20 text-base sm:text-sm font-semibold"
              />
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
              <Button variant="secondary" size="sm" type="button" onClick={closeDeleteSubcategory}>
                Batal
              </Button>
              <Button
                variant="danger"
                size="sm"
                type="submit"
                disabled={isSubmitting || !deleteSubcategoryReason.trim() || deleteSubcategoryConfirmName.trim().toLowerCase() !== deleteSubcategoryTarget.name.trim().toLowerCase()}
              >
                {isSubmitting ? "Menghapus..." : "Hapus Permanen"}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* ========================================================================= */}
      {/* MODAL REVIEW PENGAJUAN                                                    */}
      {/* ========================================================================= */}
      {selectedReq && (
        <Modal
          isOpen={!!selectedReq}
          onClose={() => setSelectedReq(null)}
          title={`Review Usulan Mitra: ${selectedReq.request_number}`}
        >
          <form onSubmit={handleExecuteRequestReview} className="space-y-4 text-xs font-body">
            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] text-[#0F4C81] font-bold">
                  {selectedReq.master_code} • USULAN {selectedReq.request_type}
                </span>
                <span className="text-[11px] text-slate-500 font-medium">
                  {new Date(selectedReq.created_at).toLocaleDateString("id-ID")}
                </span>
              </div>
              <p className="font-bold text-slate-900 text-sm">{selectedReq.suggested_name}</p>
              <p className="text-slate-600 text-xs">
                <span className="font-semibold text-slate-700">Alasan Bisnis: </span>
                {selectedReq.reason}
              </p>
              {selectedReq.business_context && (
                <p className="text-slate-500 text-[11px] italic bg-white p-2 rounded-lg border border-slate-200/60">
                  <span className="font-semibold text-slate-700 not-italic">Catatan Tambahan: </span>
                  {selectedReq.business_context}
                </p>
              )}
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1.5">Pilihan Keputusan Admin</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setReviewAction("APPROVED");
                    if (!reviewReason) {
                      setReviewReason("Disetujui. Subkategori ini akan kami tambahkan ke sistem pada pembaruan katalog minggu depan.");
                    }
                  }}
                  className={`p-3 rounded-xl border text-left font-bold transition flex flex-col gap-1 ${
                    reviewAction === "APPROVED"
                      ? "bg-emerald-50 border-emerald-500 text-emerald-900 ring-2 ring-emerald-500/20"
                      : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <span className="text-xs font-bold text-emerald-700 flex items-center gap-1.5">
                    ✓ Setujui (ACC)
                  </span>
                  <span className="text-[11px] text-slate-500 font-normal">
                    Jadwalkan penambahan &amp; beri keterangan kapan diinput
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setReviewAction("REJECTED");
                    setReviewReason("");
                  }}
                  className={`p-3 rounded-xl border text-left font-bold transition flex flex-col gap-1 ${
                    reviewAction === "REJECTED"
                      ? "bg-rose-50 border-rose-500 text-rose-900 ring-2 ring-rose-500/20"
                      : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <span className="text-xs font-bold text-rose-700 flex items-center gap-1.5">
                    ✕ Tolak Usulan
                  </span>
                  <span className="text-[11px] text-slate-500 font-normal">
                    Tolak usulan dengan mencantumkan alasan
                  </span>
                </button>
              </div>
            </div>

            {reviewAction === "APPROVED" && (
              <div className="p-3.5 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-2">
                <p className="font-bold text-emerald-900 text-xs">ℹ️ Keterangan Jadwal Penambahan ke Sistem</p>
                <p className="text-[11px] text-emerald-800">
                  Menyetujui usulan ini <strong>tidak otomatis</strong> memasukkannya ke katalog sistem. Kategori/subkategori baru hanya akan masuk ke database saat Anda menginputnya secara manual via tombol <strong>+ Input ke Sistem</strong>.
                </p>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Kapan Akan Ditambahkan ke Sistem? (Wajib untuk Keterangan Mitra)
                  </label>
                  <textarea
                    rows={2}
                    required
                    placeholder="Contoh: Disetujui. Subkategori ini akan kami tambahkan ke sistem pada pembaruan katalog tanggal 25 Oktober 2026."
                    value={reviewReason}
                    onChange={(e) => setReviewReason(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-emerald-300 bg-white font-medium text-base sm:text-sm focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>
            )}

            {reviewAction === "REJECTED" && (
              <div className="p-3.5 bg-rose-50/70 border border-rose-200 rounded-xl space-y-2">
                <p className="font-bold text-rose-900 text-xs">⚠️ Alasan Penolakan</p>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Alasan Penolakan (Wajib dibaca oleh Mitra)
                  </label>
                  <textarea
                    rows={2}
                    required
                    placeholder="Contoh: Layanan ini sudah tercakup dalam subkategori X / di luar standar platform SERVIO."
                    value={reviewReason}
                    onChange={(e) => setReviewReason(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-rose-300 bg-white font-medium text-base sm:text-sm focus:ring-2 focus:ring-rose-500/20"
                  />
                </div>
              </div>
            )}

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
              <Button variant="secondary" size="sm" type="button" onClick={() => setSelectedReq(null)}>
                Batal
              </Button>
              <Button
                variant={reviewAction === "REJECTED" ? "danger" : "primary"}
                size="sm"
                type="submit"
                disabled={isSubmitting}
              >
                {isSubmitting ? "Menyimpan..." : reviewAction === "APPROVED" ? "Setujui & Jadwalkan" : "Tolak Usulan"}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* ========================================================================= */}
      {/* MODAL: TAMBAH MEREK BARU (NAMA + FOTO MEREK)                              */}
      {/* ========================================================================= */}
      {isAddBrandOpen && (
        <Modal
          isOpen={isAddBrandOpen}
          onClose={() => setIsAddBrandOpen(false)}
          title="Tambah Merek Produk Baru"
        >
          <form onSubmit={handleCreateBrand} className="space-y-4 text-xs font-body">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Nama Merek *</label>
              <input
                type="text"
                required
                placeholder="Misal: Daikin Genuine, Panasonic, Bosch, Motul"
                value={brandFormName}
                onChange={(e) => setBrandFormName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white font-medium text-base sm:text-sm focus:ring-2 focus:ring-[#0F4C81]/20 focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">URL Foto / Logo Merek (Opsional)</label>
              <div className="flex items-center gap-3">
                <input
                  type="text"
                  placeholder="https://... atau /brands/logo.png"
                  value={brandFormLogo}
                  onChange={(e) => setBrandFormLogo(e.target.value)}
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white font-medium text-base sm:text-sm focus:ring-2 focus:ring-[#0F4C81]/20 focus:outline-none"
                />
                <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                  {brandFormLogo ? (
                    <img src={brandFormLogo} alt="Preview" className="w-full h-full object-cover" />
                  ) : (
                    <ImageIcon size={18} className="text-neutral-muted" />
                  )}
                </div>
              </div>
              <p className="text-[11px] text-neutral-muted mt-1">
                Tautkan logo resmi merek untuk ditampilkan pada kartu katalog dan filter pelanggan.
              </p>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Deskripsi / Keterangan Merek</label>
              <textarea
                rows={2}
                placeholder="Keterangan singkat spesialisasi produk atau prinsipal manufaktur..."
                value={brandFormDesc}
                onChange={(e) => setBrandFormDesc(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white font-medium text-base sm:text-sm focus:ring-2 focus:ring-[#0F4C81]/20 focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Status Publikasi *</label>
              <select
                value={brandFormStatus}
                onChange={(e) => setBrandFormStatus(e.target.value as any)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white font-medium text-base sm:text-sm focus:ring-2 focus:ring-[#0F4C81]/20 focus:outline-none"
              >
                <option value="ACTIVE">Aktif (Tersedia untuk Merchant &amp; Pelanggan)</option>
                <option value="INACTIVE">Nonaktif (Disembunyikan sementara)</option>
              </select>
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
              <Button variant="secondary" size="sm" type="button" onClick={() => setIsAddBrandOpen(false)}>
                Batal
              </Button>
              <Button variant="primary" size="sm" type="submit" disabled={isSubmitting} className="bg-[#0F4C81] text-white">
                {isSubmitting ? "Menyimpan..." : "Simpan Merek"}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* ========================================================================= */}
      {/* MODAL: EDIT MEREK PRODUK                                                  */}
      {/* ========================================================================= */}
      {editingBrand && (
        <Modal
          isOpen={!!editingBrand}
          onClose={() => setEditingBrand(null)}
          title={`Edit Merek: ${editingBrand.name}`}
        >
          <form onSubmit={handleUpdateBrand} className="space-y-4 text-xs font-body">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Nama Merek *</label>
              <input
                type="text"
                required
                value={brandFormName}
                onChange={(e) => setBrandFormName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white font-medium text-base sm:text-sm focus:ring-2 focus:ring-[#0F4C81]/20 focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">URL Foto / Logo Merek</label>
              <div className="flex items-center gap-3">
                <input
                  type="text"
                  placeholder="https://... atau /brands/logo.png"
                  value={brandFormLogo}
                  onChange={(e) => setBrandFormLogo(e.target.value)}
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white font-medium text-base sm:text-sm focus:ring-2 focus:ring-[#0F4C81]/20 focus:outline-none"
                />
                <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                  {brandFormLogo ? (
                    <img src={brandFormLogo} alt="Preview" className="w-full h-full object-cover" />
                  ) : (
                    <ImageIcon size={18} className="text-neutral-muted" />
                  )}
                </div>
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Deskripsi / Keterangan</label>
              <textarea
                rows={2}
                value={brandFormDesc}
                onChange={(e) => setBrandFormDesc(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white font-medium text-base sm:text-sm focus:ring-2 focus:ring-[#0F4C81]/20 focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Status Publikasi *</label>
              <select
                value={brandFormStatus}
                onChange={(e) => setBrandFormStatus(e.target.value as any)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white font-medium text-base sm:text-sm focus:ring-2 focus:ring-[#0F4C81]/20 focus:outline-none"
              >
                <option value="ACTIVE">Aktif (Tersedia untuk Merchant &amp; Pelanggan)</option>
                <option value="INACTIVE">Nonaktif (Disembunyikan sementara)</option>
              </select>
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
              <Button variant="secondary" size="sm" type="button" onClick={() => setEditingBrand(null)}>
                Batal
              </Button>
              <Button variant="primary" size="sm" type="submit" disabled={isSubmitting} className="bg-[#0F4C81] text-white">
                {isSubmitting ? "Menyimpan..." : "Simpan Perubahan"}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* ========================================================================= */}
      {/* MODAL: KONFIRMASI HAPUS MEREK                                             */}
      {/* ========================================================================= */}
      {deleteBrandTarget && (
        <Modal
          isOpen={!!deleteBrandTarget}
          onClose={() => setDeleteBrandTarget(null)}
          title="Konfirmasi Hapus Merek"
        >
          <div className="space-y-4 text-xs font-body">
            <p className="text-slate-600">
              Apakah Anda yakin ingin menghapus merek resmi{" "}
              <span className="font-bold text-slate-900">{deleteBrandTarget.name}</span> dari platform?
            </p>
            <p className="text-[11px] text-amber-700 bg-amber-50 p-2.5 rounded-xl border border-amber-200">
              Perhatian: Merek yang dihapus tidak akan lagi muncul sebagai opsi pilihan cepat bagi Merchant baru.
            </p>
            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
              <Button variant="secondary" size="sm" type="button" onClick={() => setDeleteBrandTarget(null)}>
                Batal
              </Button>
              <Button variant="danger" size="sm" onClick={handleDeleteBrand} disabled={isSubmitting}>
                {isSubmitting ? "Menghapus..." : "Hapus Merek"}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
