"use client"

// src/components/ModalDetailBuku.tsx
// Modal pop-up detail buku yang dipakai dari Beranda & Katalog agar pengguna
// dapat melihat detail tanpa pindah halaman (filter & posisi scroll tetap).
// Data diambil dari /api/katalog/[slug] (DTO publik tanpa modal/laba, GR-03).
// Seluruh informasi sudah tampil di modal; route /katalog/[slug] tetap
// dipertahankan sebagai URL fallback langsung tanpa tautan di dalam modal.

import { useEffect, useState } from "react"
import { Badge, NoticeBox, Modal } from "@/components/ui"
import { kondisiBukuTampilan } from "@/lib/kondisiBuku"
import { hitungDiskonSatuan, labelPersenDiskon } from "@/lib/diskon"
import { slugBuku } from "@/lib/slugBuku"
import { formatRupiah } from "@/lib/timezone"
import { tautanWhatsappBuku } from "@/lib/whatsappToko"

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
  /** Nomor WhatsApp toko; bila tidak dikirim, modal memuat sendiri dari /api/store-status. */
  nomorWhatsapp?: string | null
  /**
   * Email akun yang sedang login. Bila tidak dikirim (undefined), modal memuat
   * sendiri dari /api/auth agar template pesan WhatsApp menyertakan email.
   */
  emailPengguna?: string | null
  /** Bila dikirim, tombol Kelola di Katalog memanggil handler ini (mis. buka form edit). */
  onKelola?: (detail: BukuDetailModal) => void
}

const labelStatusBuku: Record<string, string> = {
  TERSEDIA: "Tersedia",
  SEDANG_DIPESAN: "Sedang Dipesan",
  TERJUAL: "Terjual",
  NONAKTIF: "Nonaktif",
}

function varianStatusBuku(status?: string | null): "success" | "warning" | "danger" | "neutral" {
  switch (status) {
    case "TERSEDIA":
      return "success"
    case "SEDANG_DIPESAN":
      return "warning"
    case "TERJUAL":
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
  nomorWhatsapp = null,
  emailPengguna,
  onKelola,
}: Props) {
  const [detail, setDetail] = useState<BukuDetailModal | null>(null)
  const [memuat, setMemuat] = useState(false)
  const [gagal, setGagal] = useState<string | null>(null)
  const [nomorWa, setNomorWa] = useState<string | null>(null)
  const [emailDariApi, setEmailDariApi] = useState<string | null>(null)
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

  // Nomor WhatsApp toko diatur Admin Utama; bila kosong tombol WA disembunyikan.
  useEffect(() => {
    if (!terbuka || nomorWhatsapp !== null) return
    let aktif = true
    fetch("/api/store-status", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (aktif) setNomorWa(data?.whatsappNumber || null)
      })
      .catch(() => {
        if (aktif) setNomorWa(null)
      })
    return () => {
      aktif = false
    }
  }, [terbuka, nomorWhatsapp])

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
  const kondisi = kondisiBukuTampilan(tampil)
  const daftarKategoriTampil: string[] = []
  const tambahKategori = (nilai: unknown) => {
    const nama = String(nilai ?? "").trim()
    if (nama && !daftarKategoriTampil.includes(nama)) daftarKategoriTampil.push(nama)
  }
  if (Array.isArray(tampil.kategoriList)) tampil.kategoriList.forEach(tambahKategori)
  tambahKategori(tampil.kategori)
  const statusLabel = labelStatusBuku[String(tampil.status || "")] || String(tampil.status || "")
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
  const tautanWhatsapp = admin
    ? null
    : tautanWhatsappBuku({
        nomor: nomorAktif,
        judul,
        harga: harga.hargaFinal,
        email: emailAktif,
      })

  return (
    <Modal
      open={terbuka}
      onOpenChange={(buka) => {
        if (!buka) onTutup()
      }}
      title={judul}
      size="lg"
      footer={
        <button
          type="button"
          onClick={onTutup}
          className="cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-elevated-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
        >
          Tutup
        </button>
      }
    >
      <div className="grid gap-5 sm:grid-cols-[8.5rem_minmax(0,1fr)] sm:items-start">
        {/* Sampul buku */}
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
        </div>

        {/* Informasi buku */}
        <div className="min-w-0 space-y-4">
          <div aria-label="Kategori dan kondisi buku" className="flex flex-wrap gap-2">
            {daftarKategoriTampil.map((nama) => (
              <Badge key={nama} variant="info">
                {nama}
              </Badge>
            ))}
            <Badge variant={kondisi === "Bekas" ? "warning" : "success"}>
              Kondisi: {kondisi}
            </Badge>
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

          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
              Harga Jual
            </p>
            {harga.nominalDiskon > 0 && (
              <p className="mt-1 text-sm text-[var(--text-muted)] line-through">
                {formatRupiah(harga.hargaNormal)}
              </p>
            )}
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <p className="text-2xl font-bold text-[var(--text-primary)]">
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
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              Stok tersedia:{" "}
              <strong className="text-[var(--text-primary)]">
                {Number(tampil.stockTotal || 0)} eksemplar
              </strong>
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

          <div className="flex flex-wrap items-center gap-2.5">
            {!admin && tautanWhatsapp && (
              <a
                href={tautanWhatsapp}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--status-success-text)] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--status-success-text)]"
              >
                Tanya / Pesan via WhatsApp
              </a>
            )}
            {admin &&
              (onKelola ? (
                <button
                  type="button"
                  onClick={() => onKelola(tampil)}
                  className="inline-flex items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-surface-muted)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                >
                  Kelola di Katalog
                </button>
              ) : (
                <a
                  href="/katalog"
                  className="inline-flex items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-surface-muted)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                >
                  Kelola di Katalog
                </a>
              ))}
          </div>
        </div>
      </div>
    </Modal>
  )
}

export default ModalDetailBuku
