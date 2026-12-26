"use client"

// src/components/admin/BookFormModal.tsx
// Modal formulir buku terpusat yang dipakai ulang di banyak tempat:
// - Mode "tambah"  : form kosong untuk buku baru.
// - Mode "edit"    : data buku otomatis terisi (diambil ulang dari server).
//
// Tata letak padat 2 kolom (max-w-3xl), input angka ramah keyboard HP
// (type="number" + inputMode="numeric" + onFocus select), dukungan Mode Gelap
// & Mode Cerah, serta klik backdrop / ESC / tombol X / Batal untuk menutup.
// Footer aksi (Batal / Simpan Buku) menempel di dasar modal (sticky footer).
// Tahun Terbit & Penerbit bersifat opsional; kategori dapat dipilih lebih dari satu
// lewat baris sticky yang bisa digeser horizontal.
// Harga Modal tidak lagi tampil di form UI; API menyimpannya opsional (null) dan
// kolom database tetap nullable agar data lama aman (GR-03).

import { useEffect, useMemo, useState, type FocusEvent, type FormEvent } from "react"
import { AlertBanner, Button, Input, Modal, Select, Textarea } from "@/components/ui"
import { tampilkanToastGlobal } from "@/lib/toastGlobal"
import { saranKoreksi } from "@/lib/namaBuku"
import { analisisJudulBuku } from "@/lib/judulSerupa"
import { formatRupiah } from "@/lib/timezone"
import {
  hitungNominalDiskon,
  labelDiskon,
  normalisasiTipeDiskon,
  validasiDiskonProduk,
} from "@/lib/diskon"

export type ModeFormBuku = "tambah" | "edit"

export type BukuModalData = {
  id?: string
  code?: string | null
  title?: string | null
  author?: string | null
  publisher?: string | null
  publishYear?: number | null
  imageUrl?: string | null
  description?: string | null
  sellingPrice?: number
  costPrice?: number | null
  stockTotal?: number
  status?: string
  categoryId?: string | null
  categoryIds?: string[] | null
  discountType?: string | null
  discountValue?: number | null
  discountStartAt?: string | Date | null
  discountEndAt?: string | Date | null
}

export type Kategori = { id: string; name: string }

/** Saring daftar kategori untuk pencarian langsung pada input "Kategori baru". */
export function saringKategori(daftar: Kategori[], kataKunci: string): Kategori[] {
  const kunci = kataKunci.trim().toLocaleLowerCase("id-ID")
  if (!kunci) return daftar
  return daftar.filter((item) =>
    item.name.toLocaleLowerCase("id-ID").includes(kunci)
  )
}

type Props = {
  open: boolean
  mode: ModeFormBuku
  /** Peran pengguna saat ini (dipertahankan untuk kompatibilitas pemanggil). */
  peran?: string | null
  /** Data awal buku (mode edit). Modal akan melengkapi lewat server bila perlu. */
  buku?: BukuModalData | null
  kategoriAwal?: Kategori[]
  penulisAwal?: string[]
  penerbitAwal?: string[]
  /** Daftar buku awal untuk deteksi judul duplikat/serupa (mis. pratinjau & uji). */
  daftarBukuAwal?: BukuModalData[]
  onClose: () => void
  /** Dipanggil setelah simpan sukses; parent dapat memuat ulang daftar. */
  onSaved?: (buku: unknown, mode: ModeFormBuku) => void | Promise<void>
}

type FormState = {
  title: string
  author: string
  publisher: string
  publishYear: string
  imageUrl: string
  description: string
  sellingPrice: string
  stockTotal: string
  categoryIds: string[]
  discountType: string
  discountValue: string
  discountStartAt: string
  discountEndAt: string
}

function formKosong(): FormState {
  return {
    title: "",
    author: "",
    publisher: "",
    publishYear: "",
    imageUrl: "",
    description: "",
    sellingPrice: "0",
    stockTotal: "0",
    categoryIds: [],
    discountType: "",
    discountValue: "0",
    discountStartAt: "",
    discountEndAt: "",
  }
}

function daftarKategoriBuku(buku?: BukuModalData | null): string[] {
  if (!buku) return []
  const hasil: string[] = []
  const tambah = (nilai: unknown) => {
    const id = String(nilai ?? "").trim()
    if (id && !hasil.includes(id)) hasil.push(id)
  }
  if (Array.isArray(buku.categoryIds)) buku.categoryIds.forEach(tambah)
  tambah(buku.categoryId)
  return hasil
}

function dariBuku(buku?: BukuModalData | null): FormState {
  if (!buku) return formKosong()
  const tipeAsal = String(buku.discountType ?? "").toUpperCase()
  // Opsi Persen (%) sudah dihapus dari form. Data PERSEN historis dikonversi
  // ke nominal rupiah yang setara agar tetap tampil & aman saat disimpan ulang.
  const konversiPersen = tipeAsal === "PERSEN"
  const nominalKonversi = konversiPersen
    ? hitungNominalDiskon(
        Number(buku.sellingPrice ?? 0),
        "PERSEN",
        Number(buku.discountValue ?? 0)
      )
    : 0
  const tipeForm =
    konversiPersen ? (nominalKonversi > 0 ? "NOMINAL" : "") : tipeAsal === "NOMINAL" ? "NOMINAL" : ""
  return {
    title: String(buku.title ?? ""),
    author: String(buku.author ?? ""),
    publisher: String(buku.publisher ?? ""),
    publishYear: buku.publishYear == null ? "" : String(buku.publishYear),
    imageUrl: String(buku.imageUrl ?? ""),
    description: String(buku.description ?? ""),
    sellingPrice: String(buku.sellingPrice ?? 0),
    stockTotal: String(buku.stockTotal ?? 0),
    categoryIds: daftarKategoriBuku(buku),
    discountType: tipeForm,
    discountValue: konversiPersen
      ? String(nominalKonversi)
      : tipeForm
        ? String(buku.discountValue ?? 0)
        : "0",
    discountStartAt: keTanggalInput(buku.discountStartAt),
    discountEndAt: keTanggalInput(buku.discountEndAt),
  }
}

/** Ubah Date/ISO menjadi nilai input tanggal (YYYY-MM-DD) waktu lokal. */
function keTanggalInput(nilai: string | Date | null | undefined): string {
  if (!nilai) return ""
  const tanggal = nilai instanceof Date ? nilai : new Date(nilai)
  if (Number.isNaN(tanggal.getTime())) return ""
  const tahun = tanggal.getFullYear()
  const bulan = String(tanggal.getMonth() + 1).padStart(2, "0")
  const hari = String(tanggal.getDate()).padStart(2, "0")
  return `${tahun}-${bulan}-${hari}`
}

/** Pilih seluruh nilai saat fokus agar angka 0 tidak perlu dihapus manual. */
function pilihSemua(e: FocusEvent<HTMLInputElement>) {
  e.target.select()
}

export function BookFormModal({
  open,
  mode,
  buku,
  kategoriAwal = [],
  penulisAwal = [],
  penerbitAwal = [],
  daftarBukuAwal = [],
  onClose,
  onSaved,
}: Props) {
  const [form, setForm] = useState<FormState>(() => dariBuku(buku))
  const [kodeBuku, setKodeBuku] = useState<string>(buku?.code ?? "")
  const [kategori, setKategori] = useState<Kategori[]>(kategoriAwal)
  const [daftarPenulis, setDaftarPenulis] = useState<string[]>(penulisAwal)
  const [daftarPenerbit, setDaftarPenerbit] = useState<string[]>(penerbitAwal)
  const [daftarBuku, setDaftarBuku] = useState<BukuModalData[]>(daftarBukuAwal)
  const [penulisBaru, setPenulisBaru] = useState("")
  const [penerbitBaru, setPenerbitBaru] = useState("")
  const [kategoriBaru, setKategoriBaru] = useState("")
  const [menambahKategori, setMenambahKategori] = useState(false)
  const [mengunggah, setMengunggah] = useState(false)
  const [memproses, setMemproses] = useState(false)

  // Setiap kali modal dibuka: reset form, lalu muat referensi & (mode edit)
  // data buku terbaru dari server agar form benar-benar terisi lengkap.
  useEffect(() => {
    if (!open) return
    let aktif = true

    setForm(dariBuku(buku))
    setKodeBuku(buku?.code ?? "")
    setPenulisBaru("")
    setPenerbitBaru("")
    setKategoriBaru("")

    async function muatReferensi() {
      try {
        const [resKategori, resBuku] = await Promise.all([
          fetch("/api/admin/kategori", { cache: "no-store" }),
          fetch("/api/admin/buku", { cache: "no-store" }),
        ])
        if (aktif && resKategori.ok) {
          const data = await resKategori.json().catch(() => null)
          if (Array.isArray(data?.categories)) setKategori(data.categories)
        }
        if (aktif && resBuku.ok) {
          const data = await resBuku.json().catch(() => null)
          if (Array.isArray(data?.penulis)) setDaftarPenulis(data.penulis)
          if (Array.isArray(data?.penerbit)) setDaftarPenerbit(data.penerbit)
          if (Array.isArray(data?.books)) setDaftarBuku(data.books)
        }
      } catch {
        /* pakai data awal bila gagal */
      }
    }

    async function muatBukuLengkap() {
      if (mode !== "edit" || !buku?.id) return
      try {
        const res = await fetch(`/api/admin/buku/${buku.id}`, { cache: "no-store" })
        if (!res.ok) return
        const data = await res.json().catch(() => null)
        if (aktif && data?.book) {
          setForm(dariBuku(data.book))
          setKodeBuku(String(data.book.code ?? buku?.code ?? ""))
        }
      } catch {
        /* pakai data awal bila gagal */
      }
    }

    muatReferensi()
    muatBukuLengkap()

    return () => {
      aktif = false
    }
  }, [open, mode, buku])

  function ubah<K extends keyof FormState>(kunci: K, nilai: FormState[K]) {
    setForm((sebelum) => ({ ...sebelum, [kunci]: nilai }))
  }

  function aktifkanDiskon(aktif: boolean) {
    setForm((sebelum) =>
      aktif
        ? {
            ...sebelum,
            discountType: sebelum.discountType || "NOMINAL",
            discountValue: sebelum.discountValue || "0",
          }
        : {
            ...sebelum,
            discountType: "",
            discountValue: "0",
            discountStartAt: "",
            discountEndAt: "",
          }
    )
  }

  function alihkanKategori(id: string) {
    setForm((sebelum) => {
      const sudahAda = sebelum.categoryIds.includes(id)
      return {
        ...sebelum,
        categoryIds: sudahAda
          ? sebelum.categoryIds.filter((item) => item !== id)
          : [...sebelum.categoryIds, id],
      }
    })
  }

  function tambahPenulis() {
    const nama = penulisBaru.trim().replace(/\s+/g, " ")
    if (!nama) return
    setDaftarPenulis((sebelum) =>
      sebelumnyaPenulisUnik(sebelum, nama)
    )
    ubah("author", nama)
    setPenulisBaru("")
  }

  function tambahPenerbit() {
    const nama = penerbitBaru.trim().replace(/\s+/g, " ")
    if (!nama) return
    setDaftarPenerbit((sebelum) => sebelumnyaPenulisUnik(sebelum, nama))
    ubah("publisher", nama)
    setPenerbitBaru("")
  }

  async function tambahKategori() {
    const nama = kategoriBaru.trim()
    if (!nama) return
    setMenambahKategori(true)
    try {
      const res = await fetch("/api/admin/kategori", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: nama }),
      })
      const hasil = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(hasil?.error || "Gagal menambah kategori")
      const baru: Kategori = hasil.category
      setKategori((sebelum) =>
        sebelum.some((item) => item.id === baru.id) ? sebelum : [...sebelum, baru]
      )
      setForm((sebelum) =>
        sebelum.categoryIds.includes(baru.id)
          ? sebelum
          : { ...sebelum, categoryIds: [...sebelum.categoryIds, baru.id] }
      )
      setKategoriBaru("")
    } catch (error: any) {
      tampilkanToastGlobal({
        variant: "error",
        teks: String(error?.message || "Gagal menambah kategori"),
      })
    } finally {
      setMenambahKategori(false)
    }
  }

  async function unggahSampul(berkas: File) {
    setMengunggah(true)
    try {
      const data = new FormData()
      data.append("file", berkas)
      const res = await fetch("/api/admin/buku/sampul", { method: "POST", body: data })
      const hasil = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(hasil?.error || "Gagal mengunggah sampul")
      ubah("imageUrl", String(hasil.imageUrl || ""))
      tampilkanToastGlobal({ variant: "success", teks: "Sampul berhasil diunggah." })
    } catch (error: any) {
      tampilkanToastGlobal({
        variant: "error",
        teks: String(error?.message || "Gagal mengunggah sampul"),
      })
    } finally {
      setMengunggah(false)
    }
  }

  async function simpan(e: FormEvent) {
    e.preventDefault()
    if (!form.title.trim() || !form.author.trim()) {
      tampilkanToastGlobal({ variant: "error", teks: "Judul dan penulis wajib diisi." })
      return
    }
    if (form.categoryIds.length === 0) {
      tampilkanToastGlobal({
        variant: "error",
        teks: "Pilih kategori buku terlebih dahulu.",
      })
      return
    }

    const hargaJual = Number(form.sellingPrice || 0)
    if (form.discountType) {
      const cekDiskon = validasiDiskonProduk({
        hargaNormal: hargaJual,
        tipe: form.discountType,
        nilai: Number(form.discountValue || 0),
        mulai: form.discountStartAt || null,
        akhir: form.discountEndAt || null,
      })
      if (!cekDiskon.valid) {
        tampilkanToastGlobal({
          variant: "error",
          teks: cekDiskon.alasan || "Diskon produk tidak valid.",
        })
        return
      }
    }

    setMemproses(true)
    try {
      const tahunTerbit = form.publishYear.trim()
      const payload: Record<string, unknown> = {
        title: form.title.trim(),
        author: form.author.trim(),
        publisher: form.publisher.trim() || null,
        publishYear: tahunTerbit ? Number(tahunTerbit) : null,
        imageUrl: form.imageUrl.trim(),
        description: form.description,
        sellingPrice: hargaJual,
        stockTotal: Number(form.stockTotal || 0),
        categoryId: form.categoryIds[0],
        categoryIds: form.categoryIds,
        discountType: form.discountType || null,
        discountValue: form.discountType ? Number(form.discountValue || 0) : 0,
        discountStartAt: form.discountStartAt || null,
        discountEndAt: form.discountEndAt || null,
      }
      // Harga Modal tidak dikirim dari form UI (kolom DB opsional/nullable).

      const url = mode === "edit" && buku?.id ? `/api/admin/buku/${buku.id}` : "/api/admin/buku"
      const res = await fetch(url, {
        method: mode === "edit" ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const hasil = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(hasil?.error || "Gagal menyimpan buku")

      await onSaved?.(hasil?.book ?? payload, mode)
      onClose()
    } catch (error: any) {
      tampilkanToastGlobal({
        variant: "error",
        teks: String(error?.message || "Gagal menyimpan buku"),
      })
    } finally {
      setMemproses(false)
    }
  }

  const saranPenulis = saranKoreksi(penulisBaru, daftarPenulis)
  const saranPenerbit = saranKoreksi(penerbitBaru, daftarPenerbit)

  // Deteksi judul persis sama / serupa saat menambah buku baru (case-insensitive).
  const analisisJudul = useMemo(() => {
    if (mode !== "tambah" || !form.title.trim()) {
      return { persis: null, serupa: [] }
    }
    return analisisJudulBuku(form.title, daftarBuku, { batas: 5 })
  }, [mode, form.title, daftarBuku])

  const hargaJualAngka = Math.max(0, Math.trunc(Number(form.sellingPrice || 0)))
  const kategoriTersaring = useMemo(
    () => saringKategori(kategori, kategoriBaru),
    [kategori, kategoriBaru]
  )
  const tipeDiskonAktif = normalisasiTipeDiskon(form.discountType)
  const nominalPratinjau = tipeDiskonAktif
    ? hitungNominalDiskon(hargaJualAngka, tipeDiskonAktif, Number(form.discountValue || 0))
    : 0
  const hargaFinalPratinjau = Math.max(0, hargaJualAngka - nominalPratinjau)
  const labelPratinjau = labelDiskon(form.discountType, Number(form.discountValue || 0))

  const judul = mode === "edit" ? "Edit Buku" : "Tambah Buku Baru"
  const idForm = "form-buku-modal"

  return (
    <Modal
      open={open}
      onOpenChange={(buka) => {
        if (!buka) onClose()
      }}
      title={judul}
      size="xl"
      bodyClassName="flex-1 overflow-y-auto px-0 py-0"
      headerExtra={
        <span className="inline-flex min-w-0 flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
          <span className="font-semibold uppercase tracking-wide">Kode Buku</span>
          {mode === "edit" ? (
            <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-2 py-0.5 font-mono text-[var(--text-primary)]">
              {kodeBuku || "—"}
            </span>
          ) : (
            <span>Dibuat otomatis oleh sistem.</span>
          )}
        </span>
      }
      footer={
        <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {form.discountType && (
            <div className="min-w-0 flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3 py-2">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  Pratinjau Harga
                </span>
                <span className="text-xs text-[var(--text-muted)] line-through">
                  {formatRupiah(hargaJualAngka)}
                </span>
                <span className="text-base font-bold text-[var(--text-primary)]">
                  {formatRupiah(hargaFinalPratinjau)}
                </span>
                {labelPratinjau && (
                  <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-primary)]">
                    {labelPratinjau}
                  </span>
                )}
              </div>
              {nominalPratinjau <= 0 && (
                <p className="mt-0.5 text-[11px] text-[var(--status-danger-text)]">
                  Nilai diskon belum valid untuk harga jual ini.
                </p>
              )}
            </div>
          )}
          <div className="ml-auto flex shrink-0 flex-wrap items-center justify-end gap-2.5">
            <Button type="button" variant="secondary" onClick={onClose} disabled={memproses}>
              Batal
            </Button>
            <Button type="submit" form={idForm} isLoading={memproses}>
              Simpan Buku
            </Button>
          </div>
        </div>
      }
    >
      <form id={idForm} onSubmit={simpan} className="flex flex-col" noValidate>
        {/* Baris sticky kategori: menempel rapat di bawah header modal (body tanpa
            padding atas) dengan latar solid & z-index di atas konten form. */}
        <div className="sticky top-0 z-20 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-3 shadow-[0_1px_0_0_var(--border-subtle)] sm:px-6">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="shrink-0 whitespace-nowrap text-xs font-semibold text-[var(--text-secondary)]">
              Kategori * <span className="font-normal">(boleh lebih dari satu)</span>
            </span>
            <div
              className="flex min-w-0 flex-1 basis-40 items-center gap-2 overflow-x-auto pb-0.5 pr-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              role="group"
              aria-label="Pilih kategori buku"
            >
              {kategori.length === 0 ? (
                <span className="shrink-0 whitespace-nowrap text-xs text-[var(--text-muted)]">
                  Belum ada kategori.
                </span>
              ) : kategoriTersaring.length === 0 ? (
                <span className="shrink-0 whitespace-nowrap text-xs text-[var(--text-muted)]">
                  Kategori tidak ditemukan. Tekan Tambah untuk membuatnya.
                </span>
              ) : (
                kategoriTersaring.map((item) => {
                  const aktif = form.categoryIds.includes(item.id)
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={aktif}
                      onClick={() => alihkanKategori(item.id)}
                      className={`shrink-0 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                        aktif
                          ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white"
                          : "border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] hover:border-[var(--accent-primary)]"
                      }`}
                    >
                      {item.name}
                    </button>
                  )
                })
              )}
            </div>
            <div className="flex shrink-0 items-center gap-1.5 border-l border-[var(--border-subtle)] pl-3">
              <input
                type="text"
                placeholder="Kategori baru"
                aria-label="Nama kategori baru"
                autoComplete="off"
                title="Ketik untuk mencari kategori atau menambah kategori baru"
                value={kategoriBaru}
                onChange={(e) => setKategoriBaru(e.target.value)}
                className="w-24 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)] sm:w-36"
              />
              <Button
                type="button"
                variant="secondary"
                onClick={tambahKategori}
                isLoading={menambahKategori}
                disabled={!kategoriBaru.trim() || memproses}
                className="px-2.5 py-1 text-xs"
              >
                Tambah
              </Button>
            </div>
          </div>
        </div>

        <div className="space-y-4 px-5 py-4 sm:px-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Baris 1: Judul & Tahun Terbit */}
          <Input
            label="Judul *"
            value={form.title}
            onChange={(e) => ubah("title", e.target.value)}
            placeholder="Judul buku"
          />
          <Input
            label="Tahun Terbit (opsional)"
            type="number"
            inputMode="numeric"
            min={1900}
            placeholder="Mis. 2024"
            value={form.publishYear}
            onChange={(e) => ubah("publishYear", e.target.value)}
            onFocus={pilihSemua}
          />

          {/* Baris 2: Harga Jual & Stok Total */}
          <Input
            label="Harga Jual (Rp)"
            type="number"
            inputMode="numeric"
            min={0}
            value={form.sellingPrice}
            onChange={(e) => ubah("sellingPrice", e.target.value)}
            onFocus={pilihSemua}
          />
          <Input
            label="Stok Total"
            type="number"
            inputMode="numeric"
            min={0}
            value={form.stockTotal}
            onChange={(e) => ubah("stockTotal", e.target.value)}
            onFocus={pilihSemua}
          />

          {/* Baris 3: Penulis & Penerbit */}
          <div className="space-y-2">
            <Select
              label="Penulis *"
              options={[
                { value: "", label: "Pilih penulis…" },
                ...daftarPenulis.map((nama) => ({ value: nama, label: nama })),
              ]}
              value={form.author}
              onChange={(e) => ubah("author", e.target.value)}
            />
            <div className="flex items-end gap-2">
              <div className="min-w-0 flex-1">
                <Input
                  placeholder="Penulis baru"
                  aria-label="Nama penulis baru"
                  value={penulisBaru}
                  onChange={(e) => setPenulisBaru(e.target.value)}
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                onClick={tambahPenulis}
                disabled={!penulisBaru.trim() || memproses}
                className="px-3 py-2 text-xs"
              >
                Tambah
              </Button>
            </div>
            {saranPenulis && (
              <p className="text-xs text-[var(--text-secondary)]">
                Mungkin maksud Anda{" "}
                <button
                  type="button"
                  className="font-semibold text-[var(--accent-primary)] underline underline-offset-2"
                  onClick={() => {
                    ubah("author", saranPenulis)
                    setPenulisBaru("")
                  }}
                >
                  {saranPenulis}
                </button>
                ?
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Select
              label="Penerbit (opsional)"
              options={[
                { value: "", label: "Pilih penerbit…" },
                ...daftarPenerbit.map((nama) => ({ value: nama, label: nama })),
              ]}
              value={form.publisher}
              onChange={(e) => ubah("publisher", e.target.value)}
            />
            <div className="flex items-end gap-2">
              <div className="min-w-0 flex-1">
                <Input
                  placeholder="Penerbit baru"
                  aria-label="Nama penerbit baru"
                  value={penerbitBaru}
                  onChange={(e) => setPenerbitBaru(e.target.value)}
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                onClick={tambahPenerbit}
                disabled={!penerbitBaru.trim() || memproses}
                className="px-3 py-2 text-xs"
              >
                Tambah
              </Button>
            </div>
            {saranPenerbit && (
              <p className="text-xs text-[var(--text-secondary)]">
                Mungkin maksud Anda{" "}
                <button
                  type="button"
                  className="font-semibold text-[var(--accent-primary)] underline underline-offset-2"
                  onClick={() => {
                    ubah("publisher", saranPenerbit)
                    setPenerbitBaru("")
                  }}
                >
                  {saranPenerbit}
                </button>
                ?
              </p>
            )}
          </div>

          {/* Peringatan duplikat / judul serupa (mode tambah). */}
          {mode === "tambah" && analisisJudul.persis && (
            <div className="sm:col-span-2">
              <AlertBanner
                type="warning"
                title="Data buku ada"
                description={`Buku dengan judul yang sama sudah terdaftar${
                  analisisJudul.persis.kode ? ` (${analisisJudul.persis.kode})` : ""
                }${analisisJudul.persis.penulis ? ` · ${analisisJudul.persis.penulis}` : ""}. Periksa kembali sebelum menyimpan.`}
              />
            </div>
          )}
          {mode === "tambah" && !analisisJudul.persis && analisisJudul.serupa.length > 0 && (
            <div className="sm:col-span-2">
              <AlertBanner
                type="info"
                title="Judul serupa"
                description="Ada buku dengan judul mirip di katalog. Periksa kembali sebelum menyimpan:"
              >
                <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs">
                  {analisisJudul.serupa.map((item) => (
                    <li key={String(item.buku.id ?? item.buku.title ?? item.skor)}>
                      {item.buku.title}
                      {item.buku.code ? ` (${item.buku.code})` : ""}
                      {item.buku.author ? ` · ${item.buku.author}` : ""}
                    </li>
                  ))}
                </ul>
              </AlertBanner>
            </div>
          )}

          {/* Baris 5: Sampul + Pratinjau & Deskripsi */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[var(--text-secondary)]">Sampul Buku &amp; Pratinjau</p>
            <div className="flex gap-3">
              <div className="min-w-0 flex-1 space-y-2">
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={mengunggah || memproses}
                  onChange={(e) => {
                    const berkas = e.target.files?.[0]
                    if (berkas) unggahSampul(berkas)
                  }}
                  aria-label="Unggah sampul buku"
                  className="block w-full cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-secondary)] shadow-sm file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-[var(--accent-primary)] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[var(--accent-text)] hover:file:bg-[var(--accent-primary-hover)]"
                />
                <Input
                  label="Atau tempel URL sampul"
                  placeholder="/api/media/sampul/… atau https://…"
                  value={form.imageUrl}
                  onChange={(e) => ubah("imageUrl", e.target.value)}
                />
                <p className="text-xs text-[var(--accent-primary)]">JPEG, PNG, atau WebP · maksimal 5 MB.</p>
                {mengunggah && <p className="text-xs text-[var(--accent-primary)]">Mengunggah sampul…</p>}
              </div>
              <div className="w-24 shrink-0">
                <div className="aspect-[3/4] w-full overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]">
                  {form.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={form.imageUrl}
                      alt="Pratinjau sampul buku"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center px-2 text-center text-[10px] text-[var(--accent-primary)]">
                      Belum ada
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          <Textarea
            label="Deskripsi"
            rows={6}
            value={form.description}
            onChange={(e) => ubah("description", e.target.value)}
            placeholder="Ringkasan isi, kondisi buku, edisi, dll."
          />
        </div>

        {/* Diskon Produk (Tahap 14): potongan harga jual per judul.
            Default nonaktif; seluruh field hanya tampil saat checkbox dicentang. */}
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-4">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
            <input
              type="checkbox"
              checked={Boolean(form.discountType)}
              onChange={(e) => aktifkanDiskon(e.target.checked)}
              aria-label="Aktifkan Diskon"
              className="h-4 w-4 shrink-0 accent-[var(--accent-primary)]"
            />
            <span>Aktifkan Diskon</span>
          </label>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Potongan diterapkan pada harga jual. Harga coret &amp; harga final tampil di katalog.
          </p>
          {form.discountType && (
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Select
                label="Jenis Diskon"
                options={[{ value: "NOMINAL", label: "Nominal (Rp)" }]}
                value={form.discountType === "PERSEN" ? "NOMINAL" : form.discountType}
                onChange={(e) => ubah("discountType", e.target.value)}
              />
              <Input
                label="Nilai Diskon (Rp)"
                type="number"
                inputMode="numeric"
                min={0}
                value={form.discountValue}
                onChange={(e) => ubah("discountValue", e.target.value)}
                onFocus={pilihSemua}
              />
              <Input
                label="Berlaku Mulai (opsional)"
                type="date"
                value={form.discountStartAt}
                onChange={(e) => ubah("discountStartAt", e.target.value)}
              />
              <Input
                label="Berlaku Sampai (opsional)"
                type="date"
                value={form.discountEndAt}
                onChange={(e) => ubah("discountEndAt", e.target.value)}
              />
            </div>
          )}
        </div>
        </div>
      </form>
    </Modal>
  )
}

/** Sisipkan nama unik (case-insensitive), pertahankan ejaan lama bila sudah ada. */
function sebelumnyaPenulisUnik(daftar: string[], nama: string): string[] {
  const kunci = nama.toLocaleLowerCase("id-ID")
  if (daftar.some((item) => item.toLocaleLowerCase("id-ID") === kunci)) return daftar
  return [...daftar, nama].sort((a, b) => a.localeCompare(b, "id"))
}

export default BookFormModal
