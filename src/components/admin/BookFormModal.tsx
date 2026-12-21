"use client"

// src/components/admin/BookFormModal.tsx
// Modal formulir buku terpusat yang dipakai ulang di banyak tempat:
// - Mode "tambah"  : form kosong untuk buku baru.
// - Mode "edit"    : data buku otomatis terisi (diambil ulang dari server).
//
// Tata letak padat 2 kolom (max-w-3xl), input angka ramah keyboard HP
// (type="number" + inputMode="numeric" + onFocus select), dukungan Mode Gelap
// & Mode Cerah, serta klik backdrop / ESC / tombol X / Batal untuk menutup.
// GR-03: Harga Modal hanya ditampilkan & dikirim untuk Admin Utama.

import { useEffect, useState, type FocusEvent, type FormEvent } from "react"
import { AlertBanner, Button, Input, Modal, Select, Textarea } from "@/components/ui"
import { saranKoreksi } from "@/lib/namaBuku"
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
  publishYear?: number
  imageUrl?: string | null
  description?: string | null
  sellingPrice?: number
  costPrice?: number
  stockTotal?: number
  status?: string
  categoryId?: string | null
  discountType?: string | null
  discountValue?: number | null
  discountStartAt?: string | Date | null
  discountEndAt?: string | Date | null
}

type Kategori = { id: string; name: string }

type Props = {
  open: boolean
  mode: ModeFormBuku
  /** Peran pengguna saat ini; menentukan apakah Harga Modal tampil (GR-03). */
  peran?: string | null
  /** Data awal buku (mode edit). Modal akan melengkapi lewat server bila perlu. */
  buku?: BukuModalData | null
  kategoriAwal?: Kategori[]
  penulisAwal?: string[]
  penerbitAwal?: string[]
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
  costPrice: string
  stockTotal: string
  categoryId: string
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
    publishYear: "2024",
    imageUrl: "",
    description: "",
    sellingPrice: "0",
    costPrice: "0",
    stockTotal: "0",
    categoryId: "",
    discountType: "",
    discountValue: "0",
    discountStartAt: "",
    discountEndAt: "",
  }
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
    publishYear: String(buku.publishYear ?? 2024),
    imageUrl: String(buku.imageUrl ?? ""),
    description: String(buku.description ?? ""),
    sellingPrice: String(buku.sellingPrice ?? 0),
    costPrice: String(buku.costPrice ?? 0),
    stockTotal: String(buku.stockTotal ?? 0),
    categoryId: String(buku.categoryId ?? ""),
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
  peran,
  buku,
  kategoriAwal = [],
  penulisAwal = [],
  penerbitAwal = [],
  onClose,
  onSaved,
}: Props) {
  const [peranAktif, setPeranAktif] = useState<string | null>(peran ?? null)
  const adalahAdminUtama = peranAktif === "ADMIN_UTAMA"

  const [form, setForm] = useState<FormState>(() => dariBuku(buku))
  const [kodeBuku, setKodeBuku] = useState<string>(buku?.code ?? "")
  const [kategori, setKategori] = useState<Kategori[]>(kategoriAwal)
  const [daftarPenulis, setDaftarPenulis] = useState<string[]>(penulisAwal)
  const [daftarPenerbit, setDaftarPenerbit] = useState<string[]>(penerbitAwal)
  const [penulisBaru, setPenulisBaru] = useState("")
  const [penerbitBaru, setPenerbitBaru] = useState("")
  const [kategoriBaru, setKategoriBaru] = useState("")
  const [menambahKategori, setMenambahKategori] = useState(false)
  const [mengunggah, setMengunggah] = useState(false)
  const [pesanUnggah, setPesanUnggah] = useState<{ teks: string; sukses: boolean } | null>(null)
  const [memproses, setMemproses] = useState(false)
  const [pesan, setPesan] = useState<{ teks: string; sukses: boolean } | null>(null)

  // Setiap kali modal dibuka: reset form, lalu muat referensi & (mode edit)
  // data buku terbaru dari server agar form benar-benar terisi lengkap.
  useEffect(() => {
    if (!open) return
    let aktif = true

    setForm(dariBuku(buku))
    setKodeBuku(buku?.code ?? "")
    setPesan(null)
    setPesanUnggah(null)
    setPenulisBaru("")
    setPenerbitBaru("")
    setKategoriBaru("")

    async function muatPeran() {
      // Parent boleh mengirim `peran`; bila tidak, modal menanyakan sesi
      // sendiri supaya field Harga Modal tetap tepat untuk Admin Utama (GR-03).
      if (peran) {
        setPeranAktif(peran)
        return
      }
      try {
        const res = await fetch("/api/auth", { cache: "no-store" })
        if (!res.ok) return
        const data = await res.json().catch(() => null)
        if (aktif) setPeranAktif((data?.user?.role as string) ?? null)
      } catch {
        /* biarkan peran apa adanya */
      }
    }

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

    muatPeran()
    muatReferensi()
    muatBukuLengkap()

    return () => {
      aktif = false
    }
  }, [open, mode, buku, peran])

  function ubah<K extends keyof FormState>(kunci: K, nilai: FormState[K]) {
    setForm((sebelum) => ({ ...sebelum, [kunci]: nilai }))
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
      ubah("categoryId", baru.id)
      setKategoriBaru("")
    } catch (error: any) {
      setPesan({ teks: String(error?.message || "Gagal menambah kategori"), sukses: false })
    } finally {
      setMenambahKategori(false)
    }
  }

  async function unggahSampul(berkas: File) {
    setMengunggah(true)
    setPesanUnggah(null)
    try {
      const data = new FormData()
      data.append("file", berkas)
      const res = await fetch("/api/admin/buku/sampul", { method: "POST", body: data })
      const hasil = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(hasil?.error || "Gagal mengunggah sampul")
      ubah("imageUrl", String(hasil.imageUrl || ""))
      setPesanUnggah({ teks: "Sampul berhasil diunggah.", sukses: true })
    } catch (error: any) {
      setPesanUnggah({ teks: String(error?.message || "Gagal mengunggah sampul"), sukses: false })
    } finally {
      setMengunggah(false)
    }
  }

  async function simpan(e: FormEvent) {
    e.preventDefault()
    if (!form.title.trim() || !form.author.trim()) {
      setPesan({ teks: "Judul dan penulis wajib diisi.", sukses: false })
      return
    }
    if (!form.categoryId) {
      setPesan({ teks: "Pilih kategori buku terlebih dahulu.", sukses: false })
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
        setPesan({ teks: cekDiskon.alasan || "Diskon produk tidak valid.", sukses: false })
        return
      }
    }

    setMemproses(true)
    setPesan(null)
    try {
      const payload: Record<string, unknown> = {
        title: form.title.trim(),
        author: form.author.trim(),
        publisher: form.publisher.trim(),
        publishYear: Number(form.publishYear || 0) || 2024,
        imageUrl: form.imageUrl.trim(),
        description: form.description,
        sellingPrice: hargaJual,
        stockTotal: Number(form.stockTotal || 0),
        categoryId: form.categoryId,
        discountType: form.discountType || null,
        discountValue: form.discountType ? Number(form.discountValue || 0) : 0,
        discountStartAt: form.discountStartAt || null,
        discountEndAt: form.discountEndAt || null,
      }
      // GR-03: hanya Admin Utama yang boleh membaca/mengirim harga modal.
      if (adalahAdminUtama) payload.costPrice = Number(form.costPrice || 0)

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
      setPesan({ teks: String(error?.message || "Gagal menyimpan buku"), sukses: false })
    } finally {
      setMemproses(false)
    }
  }

  const saranPenulis = saranKoreksi(penulisBaru, daftarPenulis)
  const saranPenerbit = saranKoreksi(penerbitBaru, daftarPenerbit)

  const hargaJualAngka = Math.max(0, Math.trunc(Number(form.sellingPrice || 0)))
  const tipeDiskonAktif = normalisasiTipeDiskon(form.discountType)
  const nominalPratinjau = tipeDiskonAktif
    ? hitungNominalDiskon(hargaJualAngka, tipeDiskonAktif, Number(form.discountValue || 0))
    : 0
  const hargaFinalPratinjau = Math.max(0, hargaJualAngka - nominalPratinjau)
  const labelPratinjau = labelDiskon(form.discountType, Number(form.discountValue || 0))

  const judul = mode === "edit" ? "Edit Buku" : "Tambah Buku Baru"

  return (
    <Modal
      open={open}
      onOpenChange={(buka) => {
        if (!buka) onClose()
      }}
      title={judul}
      size="xl"
    >
      <form onSubmit={simpan} className="space-y-4" noValidate>
        {pesan && (
          <AlertBanner type={pesan.sukses ? "success" : "error"}>{pesan.teks}</AlertBanner>
        )}

        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
          <span className="font-semibold uppercase tracking-wide">Kode Buku</span>
          {mode === "edit" ? (
            <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-2 py-0.5 font-mono text-[var(--text-primary)]">
              {kodeBuku || "—"}
            </span>
          ) : (
            <span>Dibuat otomatis oleh sistem.</span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Baris 1: Judul & Tahun Terbit */}
          <Input
            label="Judul *"
            value={form.title}
            onChange={(e) => ubah("title", e.target.value)}
            placeholder="Judul buku"
          />
          <Input
            label="Tahun Terbit"
            type="number"
            inputMode="numeric"
            min={1900}
            value={form.publishYear}
            onChange={(e) => ubah("publishYear", e.target.value)}
            onFocus={pilihSemua}
          />

          {/* Baris 2: Harga Jual & Harga Modal */}
          <Input
            label="Harga Jual (Rp)"
            type="number"
            inputMode="numeric"
            min={0}
            value={form.sellingPrice}
            onChange={(e) => ubah("sellingPrice", e.target.value)}
            onFocus={pilihSemua}
          />
          {adalahAdminUtama && (
            <Input
              label="Harga Modal (Rp) — Admin Utama"
              type="number"
              inputMode="numeric"
              min={0}
              value={form.costPrice}
              onChange={(e) => ubah("costPrice", e.target.value)}
              onFocus={pilihSemua}
            />
          )}

          {/* Baris 3: Stok Total & Kategori */}
          <Input
            label="Stok Total"
            type="number"
            inputMode="numeric"
            min={0}
            value={form.stockTotal}
            onChange={(e) => ubah("stockTotal", e.target.value)}
            onFocus={pilihSemua}
          />
          <div className="space-y-2">
            <Select
              label="Kategori *"
              options={[
                { value: "", label: "Pilih kategori…" },
                ...kategori.map((item) => ({ value: item.id, label: item.name })),
              ]}
              value={form.categoryId}
              onChange={(e) => ubah("categoryId", e.target.value)}
            />
            <div className="flex items-end gap-2">
              <div className="min-w-0 flex-1">
                <Input
                  placeholder="Kategori baru"
                  aria-label="Nama kategori baru"
                  value={kategoriBaru}
                  onChange={(e) => setKategoriBaru(e.target.value)}
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                onClick={tambahKategori}
                isLoading={menambahKategori}
                disabled={!kategoriBaru.trim() || memproses}
                className="px-3 py-2 text-xs"
              >
                Tambah
              </Button>
            </div>
          </div>

          {/* Baris 4: Penulis & Penerbit */}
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
              label="Penerbit"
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
                {pesanUnggah && (
                  <p
                    className={`text-xs ${
                      pesanUnggah.sukses
                        ? "text-[var(--status-success-text)]"
                        : "text-[var(--status-danger-text)]"
                    }`}
                  >
                    {pesanUnggah.teks}
                  </p>
                )}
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

        {/* Diskon Produk (Tahap 14): potongan harga jual per judul. */}
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            Diskon Produk (opsional)
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Potongan diterapkan pada harga jual. Harga coret &amp; harga final tampil di katalog.
          </p>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Jenis Diskon"
              options={[
                { value: "", label: "Tanpa diskon" },
                { value: "NOMINAL", label: "Nominal (Rp)" },
              ]}
              value={form.discountType}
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
              disabled={!form.discountType}
            />
            <Input
              label="Berlaku Mulai (opsional)"
              type="date"
              value={form.discountStartAt}
              onChange={(e) => ubah("discountStartAt", e.target.value)}
              disabled={!form.discountType}
            />
            <Input
              label="Berlaku Sampai (opsional)"
              type="date"
              value={form.discountEndAt}
              onChange={(e) => ubah("discountEndAt", e.target.value)}
              disabled={!form.discountType}
            />
          </div>
          {form.discountType && (
            <div className="mt-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
              <p className="text-xs font-semibold text-[var(--text-secondary)]">
                Pratinjau Harga
              </p>
              <div className="mt-1 flex flex-wrap items-baseline gap-2">
                <span className="text-sm text-[var(--text-muted)] line-through">
                  {formatRupiah(hargaJualAngka)}
                </span>
                <span className="text-lg font-bold text-[var(--text-primary)]">
                  {formatRupiah(hargaFinalPratinjau)}
                </span>
                {labelPratinjau && (
                  <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-primary)]">
                    {labelPratinjau}
                  </span>
                )}
              </div>
              {nominalPratinjau <= 0 && (
                <p className="mt-1 text-xs text-[var(--status-danger-text)]">
                  Nilai diskon belum valid untuk harga jual ini.
                </p>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--border-subtle)] pt-4">
          <Button type="button" variant="secondary" onClick={onClose} disabled={memproses}>
            Batal
          </Button>
          <Button type="submit" isLoading={memproses}>
            Simpan Buku
          </Button>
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
