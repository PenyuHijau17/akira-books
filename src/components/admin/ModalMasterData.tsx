"use client"

// src/components/admin/ModalMasterData.tsx
// Modal pengelolaan Data Master: Kategori, Penulis, Penerbit.
// Mendukung tambah, ubah nama, dan hapus. Validasi duplikat case-insensitive
// ditegakkan di server; modal hanya menampilkan pesan dari API.

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react"
import { Button, Input, Modal, NoticeBox } from "@/components/ui"
import { tampilkanToastGlobal } from "@/lib/toastGlobal"
import {
  JENIS_MASTER,
  LABEL_JENIS_MASTER,
  dataMasterKosong,
  type DataMaster,
  type ItemMaster,
  type JenisMaster,
} from "@/lib/masterData"

type Props = {
  open: boolean
  onClose: () => void
  /** Dipanggil setelah data master berhasil diubah agar halaman memuat ulang. */
  onBerubah?: () => void | Promise<void>
  /** Opsional untuk pratinjau/uji; default kosong dan dimuat dari API saat dibuka. */
  dataAwal?: DataMaster
  tabAwal?: JenisMaster
}

export function ModalMasterData({
  open,
  onClose,
  onBerubah,
  dataAwal,
  tabAwal,
}: Props) {
  const idDasar = useId()
  const refTab = useRef<Partial<Record<JenisMaster, HTMLButtonElement | null>>>({})
  const [tab, setTab] = useState<JenisMaster>(tabAwal ?? "kategori")
  const [data, setData] = useState<DataMaster>(() => dataAwal ?? dataMasterKosong())
  const [memuat, setMemuat] = useState(false)
  const [galatMuat, setGalatMuat] = useState<string | null>(null)
  const [namaBaru, setNamaBaru] = useState("")
  const [menambah, setMenambah] = useState(false)
  const [idEdit, setIdEdit] = useState<string | null>(null)
  const [namaEdit, setNamaEdit] = useState("")
  const [menyimpanEdit, setMenyimpanEdit] = useState(false)
  const [idKonfirmasiHapus, setIdKonfirmasiHapus] = useState<string | null>(null)
  const [menghapusId, setMenghapusId] = useState<string | null>(null)

  const label = LABEL_JENIS_MASTER[tab]
  const daftar = data[tab]

  const muatData = useCallback(async () => {
    setMemuat(true)
    setGalatMuat(null)
    try {
      const res = await fetch("/api/admin/master", { cache: "no-store" })
      const hasil = await res.json().catch(() => null)
      if (!res.ok) throw new Error(hasil?.error || "Gagal memuat data master")
      setData({
        kategori: Array.isArray(hasil?.kategori) ? hasil.kategori : [],
        penulis: Array.isArray(hasil?.penulis) ? hasil.penulis : [],
        penerbit: Array.isArray(hasil?.penerbit) ? hasil.penerbit : [],
      })
    } catch (error) {
      setGalatMuat(
        error instanceof Error ? error.message : "Gagal memuat data master"
      )
    } finally {
      setMemuat(false)
    }
  }, [])

  useEffect(() => {
    if (!open) return
    setTab(tabAwal ?? "kategori")
    setNamaBaru("")
    setIdEdit(null)
    setNamaEdit("")
    setIdKonfirmasiHapus(null)
    void muatData()
  }, [open, muatData, tabAwal])

  const beriTahuPerubahan = useCallback(async () => {
    try {
      await onBerubah?.()
    } catch {
      /* halaman induk boleh gagal memuat ulang tanpa membatalkan perubahan */
    }
  }, [onBerubah])

  function pilihTab(jenis: JenisMaster) {
    setTab(jenis)
    setNamaBaru("")
    setIdEdit(null)
    setIdKonfirmasiHapus(null)
  }

  function tanganiTombolTab(e: KeyboardEvent<HTMLButtonElement>) {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return
    e.preventDefault()
    const indeks = JENIS_MASTER.indexOf(tab)
    const arah = e.key === "ArrowRight" ? 1 : -1
    const berikutnya =
      JENIS_MASTER[(indeks + arah + JENIS_MASTER.length) % JENIS_MASTER.length]
    pilihTab(berikutnya)
    refTab.current[berikutnya]?.focus()
  }

  async function tambah(e: FormEvent) {
    e.preventDefault()
    const nama = namaBaru.trim()
    if (!nama) {
      tampilkanToastGlobal({
        variant: "error",
        teks: `Nama ${label.toLowerCase()} wajib diisi.`,
      })
      return
    }
    setMenambah(true)
    try {
      const res = await fetch(`/api/admin/master/${tab}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: nama }),
      })
      const hasil = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(hasil?.error || `Gagal menambah ${label.toLowerCase()}`)
      setNamaBaru("")
      tampilkanToastGlobal({
        variant: "success",
        teks: hasil?.message || `${label} berhasil ditambahkan.`,
      })
      await muatData()
      await beriTahuPerubahan()
    } catch (error) {
      tampilkanToastGlobal({
        variant: "error",
        teks:
          error instanceof Error
            ? error.message
            : `Gagal menambah ${label.toLowerCase()}`,
      })
    } finally {
      setMenambah(false)
    }
  }

  function mulaiEdit(item: ItemMaster) {
    setIdEdit(item.id)
    setNamaEdit(item.name)
    setIdKonfirmasiHapus(null)
  }

  function batalEdit() {
    setIdEdit(null)
    setNamaEdit("")
  }

  async function simpanEdit(e: FormEvent, id: string) {
    e.preventDefault()
    const nama = namaEdit.trim()
    if (!nama) {
      tampilkanToastGlobal({
        variant: "error",
        teks: `Nama ${label.toLowerCase()} wajib diisi.`,
      })
      return
    }
    setMenyimpanEdit(true)
    try {
      const res = await fetch(`/api/admin/master/${tab}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, name: nama }),
      })
      const hasil = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(hasil?.error || `Gagal mengubah ${label.toLowerCase()}`)
      setIdEdit(null)
      setNamaEdit("")
      tampilkanToastGlobal({
        variant: "success",
        teks: `${label} berhasil diperbarui.`,
      })
      await muatData()
      await beriTahuPerubahan()
    } catch (error) {
      tampilkanToastGlobal({
        variant: "error",
        teks:
          error instanceof Error
            ? error.message
            : `Gagal mengubah ${label.toLowerCase()}`,
      })
    } finally {
      setMenyimpanEdit(false)
    }
  }

  async function hapus(item: ItemMaster) {
    if (idKonfirmasiHapus !== item.id) {
      setIdKonfirmasiHapus(item.id)
      return
    }
    setMenghapusId(item.id)
    try {
      const res = await fetch(
        `/api/admin/master/${tab}?id=${encodeURIComponent(item.id)}`,
        { method: "DELETE" }
      )
      const hasil = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(hasil?.error || `Gagal menghapus ${label.toLowerCase()}`)
      setIdKonfirmasiHapus(null)
      tampilkanToastGlobal({
        variant: "success",
        teks: hasil?.message || `${label} berhasil dihapus.`,
      })
      await muatData()
      await beriTahuPerubahan()
    } catch (error) {
      setIdKonfirmasiHapus(null)
      tampilkanToastGlobal({
        variant: "error",
        teks:
          error instanceof Error
            ? error.message
            : `Gagal menghapus ${label.toLowerCase()}`,
      })
    } finally {
      setMenghapusId(null)
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={(buka) => {
        if (!buka) onClose()
      }}
      title="Kelola Data Master"
      size="lg"
      footer={
        <Button type="button" variant="secondary" onClick={onClose}>
          Tutup
        </Button>
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-[var(--text-secondary)]">
          Kelola daftar Kategori, Penulis, dan Penerbit. Nama yang sama
          (termasuk beda huruf besar/kecil) tidak dapat diduplikasi.
        </p>

        <div
          role="tablist"
          aria-label="Jenis data master"
          className="flex flex-wrap gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-1"
        >
          {JENIS_MASTER.map((jenis) => {
            const aktif = tab === jenis
            return (
              <button
                key={jenis}
                ref={(el) => {
                  refTab.current[jenis] = el
                }}
                type="button"
                role="tab"
                id={`${idDasar}-tab-${jenis}`}
                aria-selected={aktif}
                aria-controls={`${idDasar}-panel-${jenis}`}
                tabIndex={aktif ? 0 : -1}
                onClick={() => pilihTab(jenis)}
                onKeyDown={tanganiTombolTab}
                className={`flex-1 rounded-md px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] ${
                  aktif
                    ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {LABEL_JENIS_MASTER[jenis]}{" "}
                <span className="text-xs font-normal text-[var(--text-muted)]">
                  ({data[jenis].length})
                </span>
              </button>
            )
          })}
        </div>

        <div
          role="tabpanel"
          id={`${idDasar}-panel-${tab}`}
          aria-labelledby={`${idDasar}-tab-${tab}`}
          className="space-y-4"
        >
          <form
            onSubmit={tambah}
            className="flex flex-col gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3 sm:flex-row sm:items-end"
          >
            <div className="min-w-0 flex-1">
              <Input
                label={`Tambah ${label} baru`}
                placeholder={`Nama ${label.toLowerCase()} baru`}
                value={namaBaru}
                onChange={(e) => setNamaBaru(e.target.value)}
                disabled={menambah}
              />
            </div>
            <Button
              type="submit"
              isLoading={menambah}
              disabled={!namaBaru.trim() || memuat}
              className="shrink-0"
            >
              Tambah
            </Button>
          </form>

          {galatMuat && <NoticeBox variant="warning">{galatMuat}</NoticeBox>}

          {memuat && daftar.length === 0 && (
            <p className="text-center text-sm text-[var(--text-muted)]">
              Memuat data {label.toLowerCase()}…
            </p>
          )}

          {!memuat && !galatMuat && daftar.length === 0 && (
            <NoticeBox variant="muted">
              Belum ada data {label.toLowerCase()}.
            </NoticeBox>
          )}

          {daftar.length > 0 && (
            <ul className="max-h-80 space-y-2 overflow-y-auto pr-1">
              {daftar.map((item) => {
                const sedangEdit = idEdit === item.id
                const dipakai = item.jumlahBuku > 0
                const konfirmasiHapus = idKonfirmasiHapus === item.id
                return (
                  <li
                    key={item.id}
                    className="flex flex-col gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    {sedangEdit ? (
                      <form
                        onSubmit={(e) => simpanEdit(e, item.id)}
                        className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0 flex-1">
                          <Input
                            aria-label={`Ubah nama ${label.toLowerCase()}`}
                            value={namaEdit}
                            onChange={(e) => setNamaEdit(e.target.value)}
                            disabled={menyimpanEdit}
                            autoFocus
                          />
                        </div>
                        <div className="flex shrink-0 items-center justify-end gap-2">
                          <Button
                            type="submit"
                            isLoading={menyimpanEdit}
                            disabled={!namaEdit.trim()}
                            className="px-3 py-1.5 text-xs"
                          >
                            Simpan
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            onClick={batalEdit}
                            disabled={menyimpanEdit}
                            className="px-3 py-1.5 text-xs"
                          >
                            Batal
                          </Button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <div className="min-w-0">
                          <p className="break-words text-sm font-semibold text-[var(--text-primary)]">
                            {item.name}
                          </p>
                          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                            {dipakai
                              ? `Dipakai ${item.jumlahBuku} buku`
                              : "Belum dipakai buku"}
                          </p>
                        </div>
                        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
                          {konfirmasiHapus ? (
                            <>
                              <span className="text-xs font-medium text-[var(--status-danger-text)]">
                                Hapus data ini?
                              </span>
                              <Button
                                type="button"
                                variant="danger"
                                onClick={() => hapus(item)}
                                isLoading={menghapusId === item.id}
                                className="px-3 py-1.5 text-xs"
                              >
                                Ya, Hapus
                              </Button>
                              <Button
                                type="button"
                                variant="secondary"
                                onClick={() => setIdKonfirmasiHapus(null)}
                                disabled={menghapusId === item.id}
                                className="px-3 py-1.5 text-xs"
                              >
                                Batal
                              </Button>
                            </>
                          ) : (
                            <>
                              <Button
                                type="button"
                                variant="secondary"
                                onClick={() => mulaiEdit(item)}
                                disabled={menghapusId === item.id}
                                className="px-3 py-1.5 text-xs"
                              >
                                Ubah
                              </Button>
                              <Button
                                type="button"
                                variant="danger"
                                onClick={() => hapus(item)}
                                disabled={dipakai || menghapusId === item.id}
                                title={
                                  dipakai
                                    ? `Tidak dapat dihapus karena masih dipakai ${item.jumlahBuku} buku`
                                    : `Hapus ${label.toLowerCase()}`
                                }
                                className="px-3 py-1.5 text-xs"
                              >
                                Hapus
                              </Button>
                            </>
                          )}
                        </div>
                      </>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </div>
    </Modal>
  )
}

export default ModalMasterData
