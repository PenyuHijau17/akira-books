"use client"

// src/components/admin/ModalKelolaBanner.tsx
// Modal pop-up Kelola Banner Promosi (FR-BNR) yang dibuka dari MENU ADMIN.
// - Admin Biasa: ajukan banner (maks 3 PENDING), batalkan PENDING miliknya.
// - Admin Utama: setujui, tolak, aktifkan/nonaktifkan, hapus.
// - Tab status sticky di bawah header modal; footer sticky berisi tombol tambah.
// - Tombol "?" di header membuka panduan aturan penerbitan banner.
// Otorisasi tetap ditegakkan di API (GR-02).

import { useCallback, useEffect, useState } from "react"
import { Button, Modal, NoticeBox } from "@/components/ui"
import { KartuBanner, type BannerAdmin } from "@/components/admin/KartuBanner"
import { ModalBannerForm } from "@/components/admin/ModalBannerForm"
import { beritahuBannerBerubah } from "@/lib/modalBannerKlien"
import { tampilkanToastGlobal } from "@/lib/toastGlobal"

type Role = "PENGUNGGUNG" | "CUSTOMER" | "ADMIN_BIASA" | "ADMIN_UTAMA" | string

type TabKey = "PENDING" | "ACTIVE" | "INACTIVE"

const tabsBanner: Array<{ key: TabKey; label: string }> = [
  { key: "PENDING", label: "Menunggu" },
  { key: "ACTIVE", label: "Aktif" },
  { key: "INACTIVE", label: "Nonaktif" },
]

export const PANDUAN_ATURAN_BANNER =
  "Admin Utama menerbitkan banner langsung Aktif. Admin Biasa maksimal memiliki 3 banner berstatus Menunggu; banner yang disetujui Admin Utama tampil otomatis di halaman publik."

type Props = {
  terbuka: boolean
  onTutup: () => void
  /** Opsional; Header meneruskan peran pengguna. Bila kosong, dibaca dari /api/auth. */
  peran?: string | null
}

export function ModalKelolaBanner({ terbuka, onTutup, peran }: Props) {
  const [roleLokal, setRoleLokal] = useState<Role | null>(null)
  const [cekSesi, setCekSesi] = useState(peran === undefined)
  const [tab, setTab] = useState<TabKey>("PENDING")
  const [banners, setBanners] = useState<BannerAdmin[]>([])
  const [loading, setLoading] = useState(false)
  const [formTerbuka, setFormTerbuka] = useState(false)
  const [bannerDiedit, setBannerDiedit] = useState<BannerAdmin | null>(null)
  const [panduanTerbuka, setPanduanTerbuka] = useState(false)

  const role = peran !== undefined ? peran : roleLokal
  const perluCekSesi = peran === undefined && cekSesi
  const adalahAdminUtama = role === "ADMIN_UTAMA"
  const adalahAdmin = role === "ADMIN_BIASA" || role === "ADMIN_UTAMA"

  useEffect(() => {
    if (!terbuka || peran !== undefined) return
    let aktif = true
    async function cek() {
      try {
        const res = await fetch("/api/auth", { cache: "no-store" })
        const data = await res.json().catch(() => null)
        if (aktif) setRoleLokal((data?.user?.role as Role) ?? null)
      } catch {
        if (aktif) setRoleLokal(null)
      } finally {
        if (aktif) setCekSesi(false)
      }
    }
    void cek()
    return () => {
      aktif = false
    }
  }, [terbuka, peran])

  useEffect(() => {
    if (!terbuka) return
    setTab("PENDING")
    setBanners([])
    setFormTerbuka(false)
    setBannerDiedit(null)
    setPanduanTerbuka(false)
  }, [terbuka])

  const muatBanner = useCallback(async (status: TabKey) => {
    setLoading(true)
    try {
      const res = await fetch(`/api/admin/banner?status=${status}`, {
        cache: "no-store",
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.error || "Gagal memuat banner")
      setBanners(Array.isArray(data?.banners) ? data.banners : [])
    } catch (error) {
      setBanners([])
      tampilkanToastGlobal({
        variant: "error",
        teks: error instanceof Error ? error.message : "Gagal memuat banner",
      })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!terbuka || !adalahAdmin) return
    void muatBanner(tab)
  }, [terbuka, adalahAdmin, tab, muatBanner])

  function tutup() {
    setFormTerbuka(false)
    setBannerDiedit(null)
    setPanduanTerbuka(false)
    onTutup()
  }

  function bukaTambah() {
    setBannerDiedit(null)
    setFormTerbuka(true)
  }

  function bukaEdit(banner: BannerAdmin) {
    setBannerDiedit(banner)
    setFormTerbuka(true)
  }

  function tutupForm() {
    setFormTerbuka(false)
    setBannerDiedit(null)
  }

  async function aksi(id: string, action: string) {
    let rejectReason: string | undefined
    if (action === "reject") {
      const alasan = window.prompt("Alasan penolakan banner (wajib diisi):") || ""
      if (!alasan.trim()) {
        tampilkanToastGlobal({
          variant: "error",
          teks: "Alasan penolakan wajib diisi",
        })
        return
      }
      rejectReason = alasan.trim()
    }

    try {
      const res = await fetch(`/api/admin/banner/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, rejectReason }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.error || "Aksi gagal")

      tampilkanToastGlobal({
        variant: "success",
        teks: data?.message || "Aksi berhasil dilakukan.",
      })
      beritahuBannerBerubah()
      await muatBanner(tab)
    } catch (error) {
      tampilkanToastGlobal({
        variant: "error",
        teks: error instanceof Error ? error.message : "Aksi gagal",
      })
    }
  }

  async function hapus(id: string) {
    if (!window.confirm("Hapus banner ini secara permanen?")) return
    try {
      const res = await fetch(`/api/admin/banner/${id}`, { method: "DELETE" })
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.error || "Gagal menghapus banner")
      tampilkanToastGlobal({
        variant: "success",
        teks: "Banner berhasil dihapus permanen.",
      })
      beritahuBannerBerubah()
      await muatBanner(tab)
    } catch (error) {
      tampilkanToastGlobal({
        variant: "error",
        teks: error instanceof Error ? error.message : "Gagal menghapus banner",
      })
    }
  }

  const tombolTambah = adalahAdminUtama ? "Tambah Banner" : "Ajukan Banner"

  return (
    <>
      <Modal
        open={terbuka}
        onOpenChange={(buka) => {
          if (!buka) tutup()
        }}
        title="Kelola Banner"
        size="xl"
        bodyClassName="flex-1 overflow-y-auto px-0 py-0"
        headerExtra={
          adalahAdmin ? (
            <span className="relative inline-flex shrink-0">
              <button
                type="button"
                onClick={() => setPanduanTerbuka((buka) => !buka)}
                aria-label="Panduan aturan banner"
                aria-expanded={panduanTerbuka}
                aria-controls="panduan-aturan-banner"
                title="Panduan aturan banner"
                className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] text-sm font-bold text-[var(--text-secondary)] transition hover:text-[var(--text-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
              >
                ?
              </button>
              <span
                id="panduan-aturan-banner"
                role="note"
                aria-label="Panduan aturan banner"
                hidden={!panduanTerbuka}
                className="absolute left-1/2 top-full z-30 mt-2 block w-64 max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-left text-xs font-normal leading-relaxed text-[var(--text-secondary)] shadow-[var(--shadow-strong)]"
              >
                <span className="mb-1 block font-semibold text-[var(--text-primary)]">
                  Aturan Banner Promosi
                </span>
                <span className="block">{PANDUAN_ATURAN_BANNER}</span>
              </span>
            </span>
          ) : undefined
        }
        footer={
          adalahAdmin ? (
            <Button
              type="button"
              onClick={bukaTambah}
              className="px-5 py-2"
            >
              <span aria-hidden="true">+</span> {tombolTambah}
            </Button>
          ) : undefined
        }
      >
        <div>
          {perluCekSesi ? (
            <p className="px-5 py-8 text-center text-sm text-[var(--text-secondary)] sm:px-6">
              Memuat sesi...
            </p>
          ) : !adalahAdmin ? (
            <div className="p-5 sm:px-6">
              <NoticeBox variant="warning">
                Halaman ini hanya dapat diakses oleh Admin Biasa atau Admin Utama.
              </NoticeBox>
            </div>
          ) : (
            <>
              <div
                role="tablist"
                aria-label="Status banner"
                className="sticky top-0 z-20 flex flex-wrap gap-1 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-2.5 shadow-[0_1px_0_0_var(--border-subtle)] sm:px-6"
              >
                {tabsBanner.map((t) => {
                  const aktif = tab === t.key
                  return (
                    <button
                      key={t.key}
                      type="button"
                      role="tab"
                      aria-selected={aktif}
                      onClick={() => setTab(t.key)}
                      className={`flex-1 rounded-md px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] ${
                        aktif
                          ? "bg-[var(--bg-surface-muted)] text-[var(--text-primary)] shadow-sm"
                          : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {t.label}
                    </button>
                  )
                })}
              </div>

              <div role="tabpanel" className="space-y-3 px-5 py-4 sm:px-6">
                {loading && (
                  <p className="py-8 text-center text-sm text-[var(--text-secondary)]">
                    Memuat banner...
                  </p>
                )}

                {!loading && banners.length === 0 && (
                  <NoticeBox variant="muted">
                    Belum ada banner pada kategori ini.
                  </NoticeBox>
                )}

                {!loading &&
                  banners.map((b) => (
                    <KartuBanner
                      key={b.id}
                      banner={b}
                      peran={role}
                      onAksi={(id, action) => void aksi(id, action)}
                      onHapus={(id) => void hapus(id)}
                      onEdit={adalahAdminUtama ? bukaEdit : undefined}
                    />
                  ))}
              </div>
            </>
          )}
        </div>
      </Modal>

      <ModalBannerForm
        terbuka={formTerbuka}
        onTutup={tutupForm}
        peran={role}
        bannerAwal={bannerDiedit}
        onBerhasil={(teks) => {
          tampilkanToastGlobal({ variant: "success", teks })
          const tabTujuan: TabKey = bannerDiedit
            ? tab
            : adalahAdminUtama
              ? "ACTIVE"
              : "PENDING"
          setBannerDiedit(null)
          setTab(tabTujuan)
          void muatBanner(tabTujuan)
        }}
      />
    </>
  )
}

export default ModalKelolaBanner
