"use client"

// src/components/ModalDetailBuku.tsx
// Modal pop-up detail buku yang dipakai dari Beranda & Katalog agar pengguna
// dapat melihat detail tanpa pindah halaman (filter & posisi scroll tetap).
// Data diambil dari /api/katalog/[slug] (DTO publik tanpa modal/laba, GR-03).
// Seluruh informasi sudah tampil di modal; rute /katalog/[slug] kini
// dialihkan ke beranda (/) sehingga tautan lama tidak membuka tampilan ganda.

import { useEffect, useState } from "react"
import { Bookmark } from "lucide-react"
import { Badge, NoticeBox, Modal } from "@/components/ui"
import { hitungDiskonSatuan, labelPersenDiskon } from "@/lib/diskon"
import { slugBuku } from "@/lib/slugBuku"
import { formatRupiah } from "@/lib/timezone"
import { tautanWhatsappBuku } from "@/lib/whatsappToko"
import { aturanHubungiToko } from "@/lib/aksesBelanja"
import { tampilkanToastGlobal } from "@/lib/toastGlobal"

export type BukuDetailModal = {
  id?: string | null
  code?: string | null
  slug?: string | null
  title?: string | null
  author?: string | null
  publisher?: string | null
  publishYear?: number | null
  imageUrl?: string | null
  description?: string | null
  sellingPrice?: number | null
  stockTotal?: number | null
  status?: string | null
  kategori?: string | null
  kategoriList?: string[] | null
  discountType?: string | null
  discountValue?: number | null
  discountStartAt?: string | Date | null
  discountEndAt?: string | Date | null
}

type Props = {
  buku: BukuDetailModal | null
  terbuka: boolean
  onTutup: () => void
  /** True untuk Admin Biasa/Admin Utama: tombol WhatsApp disembunyikan, tombol Kelola tampil. */
  admin?: boolean
  /** Peran pengguna; dipakai untuk menyembunyikan Tandai Buku khusus Admin Utama. */
  peran?: string | null
  /** Nomor WhatsApp toko; bila tidak dikirim, modal memuat sendiri dari /api/store-status. */
  nomorWhatsapp?: string | null
  /** Status buka/tutup toko; bila tidak dikirim, modal memuat sendiri dari /api/store-status. */
  tokoBuka?: boolean | null
  /**
   * Email akun yang sedang login. Bila tidak dikirim (undefined), modal memuat
   * sendiri dari /api/auth agar template pesan WhatsApp menyertakan email.
   */
  emailPengguna?: string | null
  /** Bila dikirim, tombol Edit memanggil handler ini (mis. buka form edit). */
  onKelola?: (detail: BukuDetailModal) => void
  /** Dipanggil setelah status/hapus buku berubah agar halaman induk memuat ulang. */
  onBukuBerubah?: () => void
  /** Status tandaan buku untuk tombol Tandai Buku. */
  terditandai?: boolean
  /** Request tandaan sedang diproses. */
  sedangMenandai?: boolean
  /** Handler toggle tandaan; bila tidak dikirim tombol Tandai Buku ditampilkan nonaktif. */
  onTandai?: (detail: BukuDetailModal) => void | Promise<void>
}

const labelStatusBuku: Record<string, string> = {
  TERSEDIA: "Tersedia",
  SEDANG_DIPESAN: "Sedang Dipesan",
  NONAKTIF: "Nonaktif",
}

function varianStatusBuku(status?: string | null): "success" | "warning" | "danger" | "neutral" {
  switch (status) {
    case "TERSEDIA":
      return "success"
    case "SEDANG_DIPESAN":
      return "warning"
    case "NONAKTIF":
      return "danger"
    default:
      return "neutral"
  }
}

export function ModalDetailBuku({
  buku,
  terbuka,
  onTutup,
  admin = false,
  peran = null,
  nomorWhatsapp = null,
  tokoBuka,
  emailPengguna,
  onKelola,
  onBukuBerubah,
  terditandai = false,
  sedangMenandai = false,
  onTandai,
}: Props) {
  const [detail, setDetail] = useState<BukuDetailModal | null>(null)
  const [memuat, setMemuat] = useState(false)
  const [gagal, setGagal] = useState<string | null>(null)
  const [nomorWa, setNomorWa] = useState<string | null>(null)
  const [tokoBukaDariApi, setTokoBukaDariApi] = useState<boolean | null>(null)
  const [emailDariApi, setEmailDariApi] = useState<string | null>(null)
  const [sedangAksi, setSedangAksi] = useState(false)
  // Waktu acuan diskon: deterministik saat prerender, lalu diperbarui di klien.
  const [waktuDiskon, setWaktuDiskon] = useState<Date>(() => new Date(0))

  useEffect(() => {
    if (!terbuka) return
    setWaktuDiskon(new Date())
  }, [terbuka])

  // Ambil detail lengkap (kategori, penerbit, tahun, deskripsi) dari API publik.
  useEffect(() => {
    if (!terbuka || !buku) return
    let aktif = true
    const identifier = String(
      buku.slug ||
        slugBuku(buku.title || "", buku.code || "") ||
        buku.code ||
        buku.id ||
        ""
    ).trim()
    if (!identifier) {
      setDetail(null)
      return
    }

    setDetail(null)
    setGagal(null)
    setMemuat(true)

    async function muatDetail() {
      try {
        const res = await fetch(`/api/katalog/${encodeURIComponent(identifier)}`, {
          cache: "no-store",
        })
        if (!res.ok) throw new Error("Gagal memuat detail buku")
        const data = await res.json()
        const ditemukan = Array.isArray(data?.books) ? data.books[0] : data?.book ?? null
        if (aktif && ditemukan) setDetail(ditemukan)
      } catch {
        if (aktif) setGagal("Detail lengkap buku belum dapat dimuat.")
      } finally {
        if (aktif) setMemuat(false)
      }
    }

    muatDetail()
    return () => {
      aktif = false
    }
  }, [terbuka, buku])

  // Nomor WhatsApp & status toko diatur Admin Utama; bila nomor kosong tombol
  // WA disembunyikan, bila toko tutup tombol dinonaktifkan.
  useEffect(() => {
    if (!terbuka) return
    if (nomorWhatsapp !== null && tokoBuka !== undefined) return
    let aktif = true
    fetch("/api/store-status", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!aktif) return
        setNomorWa(data?.whatsappNumber || null)
        setTokoBukaDariApi(
          typeof data?.isOpen === "boolean" ? data.isOpen : null
        )
      })
      .catch(() => {
        if (!aktif) return
        setNomorWa(null)
        setTokoBukaDariApi(null)
      })
    return () => {
      aktif = false
    }
  }, [terbuka, nomorWhatsapp, tokoBuka])

  // Email akun login disisipkan ke template pesan WhatsApp. Admin tidak
  // memakai tombol WhatsApp sehingga tidak perlu memuat sesi.
  useEffect(() => {
    if (!terbuka || admin || emailPengguna !== undefined) return
    let aktif = true
    fetch("/api/auth", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (aktif) setEmailDariApi(data?.user?.email || null)
      })
      .catch(() => {
        if (aktif) setEmailDariApi(null)
      })
    return () => {
      aktif = false
    }
  }, [terbuka, admin, emailPengguna])

  if (!buku) return null

  const emailAktif =
    emailPengguna !== undefined ? emailPengguna : emailDariApi

  const tampil: BukuDetailModal = detail ?? buku
  const judul = String(tampil.title || "").trim() || "Detail Buku"
  const sampul = String(tampil.imageUrl || "").trim()
  const daftarKategoriTampil: string[] = []
  const tambahKategori = (nilai: unknown) => {
    const nama = String(nilai ?? "").trim()
    if (nama && !daftarKategoriTampil.includes(nama)) daftarKategoriTampil.push(nama)
  }
  if (Array.isArray(tampil.kategoriList)) tampil.kategoriList.forEach(tambahKategori)
  tambahKategori(tampil.kategori)
  const statusLabel = labelStatusBuku[String(tampil.status || "")] || String(tampil.status || "")
  const stok = Number(tampil.stockTotal || 0)
  const harga = hitungDiskonSatuan(
    Number(tampil.sellingPrice || 0),
    {
      discountType: tampil.discountType,
      discountValue: tampil.discountValue,
      discountStartAt: tampil.discountStartAt,
      discountEndAt: tampil.discountEndAt,
    },
    waktuDiskon
  )
  const nomorAktif = nomorWhatsapp ?? nomorWa
  const statusBukaAktif =
    tokoBuka !== undefined ? tokoBuka : tokoBukaDariApi
  const aturanKontak = aturanHubungiToko(peran, statusBukaAktif)
  const tautanWhatsapp =
    admin || !aturanKontak.tampilkan
      ? null
      : tautanWhatsappBuku({
          nomor: nomorAktif,
          judul,
          harga: harga.hargaFinal,
          email: emailAktif,
        })
  // Tandai Buku tampil untuk semua pengguna kecuali Admin Utama.
  const bolehTandaiBuku = peran !== "ADMIN_UTAMA"
  const adalahAdminUtama = peran === "ADMIN_UTAMA"
  const idBuku = String(tampil.id || buku.id || "").trim()
  const nonaktif = String(tampil.status || "") === "NONAKTIF"

  /** Nonaktifkan buku (atau aktifkan kembali bila sedang nonaktif). */
  async function ubahStatusBuku() {
    if (!idBuku || sedangAksi) return
    const aktifkan = nonaktif
    const konfirmasi = aktifkan
      ? `Aktifkan kembali buku "${judul}" agar tampil di katalog?`
      : `Nonaktifkan buku "${judul}"? Buku tetap tersimpan dan dapat diaktifkan kembali.`
    if (typeof window !== "undefined" && !window.confirm(konfirmasi)) return

    setSedangAksi(true)
    try {
      const res = await fetch(`/api/admin/buku/${encodeURIComponent(idBuku)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          aktifkan
            ? { status: "TERSEDIA" }
            : { hanyaNonaktifkan: true, alasan: "Dinonaktifkan dari katalog oleh admin" }
        ),
      })
      const hasil = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(hasil?.error || "Gagal mengubah status buku")
      const statusBaru = String(
        hasil?.book?.status || (aktifkan ? "TERSEDIA" : "NONAKTIF")
      )
      setDetail((sebelum) => ({
        ...(sebelum ?? tampil),
        status: statusBaru,
      }))
      tampilkanToastGlobal({
        variant: "success",
        teks: aktifkan
          ? "Berhasil mengaktifkan kembali buku."
          : "Berhasil menonaktifkan buku.",
      })
      onBukuBerubah?.()
    } catch (error) {
      tampilkanToastGlobal({
        variant: "error",
        teks:
          error instanceof Error && error.message
            ? error.message
            : "Gagal mengubah status buku",
      })
    } finally {
      setSedangAksi(false)
    }
  }

  /** Hapus permanen buku (khusus Admin Utama; server menolak bila ada riwayat). */
  async function hapusBuku() {
    if (!idBuku || sedangAksi) return
    if (
      typeof window !== "undefined" &&
      !window.confirm(
        `Hapus permanen buku "${judul}"? Tindakan ini tidak dapat dibatalkan. ` +
          "Buku yang memiliki riwayat transaksi tidak dapat dihapus; nonaktifkan saja."
      )
    ) {
      return
    }

    setSedangAksi(true)
    try {
      const res = await fetch(`/api/admin/buku/${encodeURIComponent(idBuku)}`, {
        method: "DELETE",
      })
      const hasil = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(hasil?.error || "Gagal menghapus buku")
      tampilkanToastGlobal({
        variant: "success",
        teks: "Berhasil menghapus buku permanen.",
      })
      onTutup()
      onBukuBerubah?.()
    } catch (error) {
      tampilkanToastGlobal({
        variant: "error",
        teks:
          error instanceof Error && error.message
            ? error.message
            : "Gagal menghapus buku",
      })
    } finally {
      setSedangAksi(false)
    }
  }

  return (
    <Modal
      open={terbuka}
      onOpenChange={(buka) => {
        if (!buka) onTutup()
      }}
      title={judul}
      titleAlign="center"
      titleClassName="font-serif text-2xl font-extrabold leading-tight tracking-tight text-[var(--text-primary)] sm:text-3xl"
      size="lg"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-3">
          {/* Harga jual di footer sticky agar selalu terlihat saat isi modal digulir. */}
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--accent-primary)]">
              Harga Jual
            </p>
            {harga.nominalDiskon > 0 && (
              <p className="text-xs text-[var(--text-muted)] line-through">
                {formatRupiah(harga.hargaNormal)}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-2xl font-extrabold leading-tight text-[var(--text-primary)] sm:text-3xl">
                {formatRupiah(harga.hargaFinal)}
              </p>
              {harga.nominalDiskon > 0 && (
                <Badge variant="danger" className="rounded-full px-2 py-0.5 text-[10px]">
                  {labelPersenDiskon({
                    hargaNormal: harga.hargaNormal,
                    nominalDiskon: harga.nominalDiskon,
                  }) ?? "Diskon"}
                </Badge>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {bolehTandaiBuku && (
              <button
                type="button"
                onClick={() => {
                  if (onTandai) void onTandai(tampil)
                }}
                disabled={!onTandai || sedangMenandai}
                aria-pressed={terditandai}
                aria-busy={sedangMenandai}
                aria-label={
                  terditandai ? "Hapus dari daftar ditandai" : "Tandai buku ini"
                }
                className={[
                  "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3.5 py-2.5 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] disabled:cursor-not-allowed disabled:opacity-60",
                  terditandai
                    ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)] hover:bg-[var(--accent-primary-hover)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated-hover)]",
                ].join(" ")}
              >
                <Bookmark
                  className={`h-4 w-4 ${terditandai ? "fill-current" : ""}`}
                  aria-hidden="true"
                />
                {terditandai ? "Ditandai" : "Tandai Buku"}
              </button>
            )}

            {!admin && aturanKontak.tampilkan && tautanWhatsapp && (
              aturanKontak.nonaktif ? (
                <button
                  type="button"
                  disabled
                  title={aturanKontak.alasan ?? "Toko sedang tutup"}
                  className="inline-flex cursor-not-allowed items-center justify-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-4 py-2.5 text-sm font-semibold text-[var(--text-muted)] opacity-70"
                >
                  Hubungi Toko
                </button>
              ) : (
                <a
                  href={tautanWhatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--status-success-text)] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--status-success-text)]"
                >
                  Hubungi Toko
                </a>
              )
            )}

            {/* Urutan aksi Admin kiri -> kanan: Hapus, Nonaktifkan/Aktifkan, Edit */}
            {admin && adalahAdminUtama && (
              <button
                type="button"
                onClick={() => void hapusBuku()}
                disabled={sedangAksi || !idBuku}
                className="inline-flex items-center justify-center rounded-lg border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-4 py-2.5 text-sm font-semibold text-[var(--status-danger-text)] transition hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--status-danger-text)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                Hapus
              </button>
            )}

            {admin && (!nonaktif || stok > 0) && (
              <button
                type="button"
                onClick={() => void ubahStatusBuku()}
                disabled={sedangAksi || !idBuku}
                className={[
                  "inline-flex items-center justify-center rounded-lg border px-4 py-2.5 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] disabled:cursor-not-allowed disabled:opacity-60",
                  nonaktif
                    ? "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]"
                    : "border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning-text)] hover:opacity-90",
                ].join(" ")}
              >
                {nonaktif ? "Aktifkan" : "Nonaktifkan"}
              </button>
            )}

            {admin &&
              (onKelola ? (
                <button
                  type="button"
                  onClick={() => onKelola(tampil)}
                  className="inline-flex items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-surface-muted)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                >
                  Edit
                </button>
              ) : (
                <a
                  href="/#katalog"
                  className="inline-flex items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-surface-muted)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                >
                  Edit
                </a>
              ))}
          </div>
        </div>
      }
    >
      <div className="grid gap-5 sm:grid-cols-[8.5rem_minmax(0,1fr)] sm:items-start">
        {/* Sampul buku + kotak stok tersendiri tepat di bawahnya */}
        <div className="mx-auto w-32 sm:mx-0 sm:w-full">
          {sampul ? (
            <div className="overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] shadow-sm">
              <img
                src={sampul}
                alt={`Sampul buku ${judul}`}
                className="aspect-[2/3] h-full w-full object-cover"
              />
            </div>
          ) : (
            <div
              role="img"
              aria-label={`Sampul buku ${judul} belum tersedia`}
              className="flex aspect-[2/3] w-full flex-col items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] text-center shadow-sm"
            >
              <span
                aria-hidden="true"
                className="font-serif text-4xl leading-none text-[var(--accent-primary)]/45"
              >
                A
              </span>
              <span className="mt-3 px-2 text-[10px] leading-tight text-[var(--text-secondary)]">
                Sampul belum tersedia
              </span>
            </div>
          )}

          {/* Kotak stok yang menonjol di bawah sampul */}
          <div className="mt-2 rounded-lg border-2 border-[var(--accent-primary)]/50 bg-[var(--accent-primary)]/10 px-2 py-2 text-center shadow-sm">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
              Stok
            </p>
            <p className="mt-0.5 text-sm font-bold leading-snug text-[var(--text-primary)]">
              {stok} eksemplar
            </p>
          </div>
        </div>

        {/* Informasi buku */}
        <div className="min-w-0 space-y-4">
          <div aria-label="Kategori dan status buku" className="flex flex-wrap gap-2">
            {daftarKategoriTampil.map((nama) => (
              <Badge key={nama} variant="info">
                {nama}
              </Badge>
            ))}
            {statusLabel && (
              <Badge variant={varianStatusBuku(tampil.status)}>{statusLabel}</Badge>
            )}
          </div>

          <div className="space-y-0.5 text-sm">
            <p className="font-medium text-[var(--accent-primary)]">
              {String(tampil.author || "-")}
            </p>
            <p className="text-[var(--text-secondary)]">
              {String(tampil.publisher || "-")}
              {tampil.publishYear ? ` · ${tampil.publishYear}` : ""}
            </p>
          </div>

          {tampil.description && (
            <div>
              <h3 className="font-serif text-base font-semibold text-[var(--text-primary)]">
                Deskripsi
              </h3>
              <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-[var(--text-secondary)]">
                {tampil.description}
              </p>
            </div>
          )}

          {memuat && (
            <p className="text-xs text-[var(--text-secondary)]" role="status">
              Memuat detail lengkap buku...
            </p>
          )}
          {gagal && (
            <NoticeBox variant="warning" className="text-xs">
              {gagal}
            </NoticeBox>
          )}
        </div>
      </div>
    </Modal>
  )
}

export default ModalDetailBuku
