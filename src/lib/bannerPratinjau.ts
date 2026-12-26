// src/lib/bannerPratinjau.ts
// Helper murni untuk pratinjau banner promosi di /admin/banner.
//
// Tujuan:
// - Memberi ringkasan singkat sumber gambar agar kolom input tidak penuh teks
//   panjang `data:image/...;base64,` yang menyulitkan pengetikan.
// - Menentukan apakah gambar sudah cukup untuk dirender di kotak pratinjau.
// Tanpa akses DOM sehingga mudah diuji.

export type JenisSumberGambar = 'kosong' | 'data' | 'url'

/** Awalan data URL gambar base64 yang umum dipakai admin. */
const AWALAN_DATA_GAMBAR = 'data:image/'

export const LABEL_GAMBAR_UNGGAHAN_LOKAL = 'Gambar unggahan lokal'

/**
 * Teks sumber gambar yang aman ditampilkan di kartu daftar banner.
 * Data URL `data:image/...` tidak pernah ditampilkan mentah; diganti label
 * pendek. URL biasa dikembalikan apa adanya agar dipotong oleh CSS `truncate`.
 */
export function teksSumberGambar(nilai: unknown): string {
  const teks = typeof nilai === 'string' ? nilai.trim() : ''
  if (!teks) return ''
  if (jenisSumberGambar(teks) === 'data') return LABEL_GAMBAR_UNGGAHAN_LOKAL
  return teks
}

/** Deteksi jenis sumber gambar dari nilai mentah kolom URL Gambar. */
export function jenisSumberGambar(nilai: unknown): JenisSumberGambar {
  const teks = typeof nilai === 'string' ? nilai.trim() : ''
  if (!teks) return 'kosong'
  if (teks.toLowerCase().startsWith(AWALAN_DATA_GAMBAR)) return 'data'
  return 'url'
}

/** True bila nilai gambar layak ditampilkan di kotak pratinjau. */
export function pratinjauBannerSiap(nilai: unknown): boolean {
  const jenis = jenisSumberGambar(nilai)
  if (jenis === 'url') {
    const teks = String(nilai).trim()
    return teks.startsWith('http://') || teks.startsWith('https://') || teks.startsWith('/')
  }
  if (jenis === 'data') {
    // Data URL harus memuat payload base64, bukan hanya header.
    const teks = String(nilai)
    const penanda = 'base64,'
    const posisi = teks.indexOf(penanda)
    if (posisi === -1) return false
    return teks.slice(posisi + penanda.length).trim().length > 0
  }
  return false
}

export type RingkasanGambar = {
  /** Jenis media, mis. "PNG" atau "JPEG"; null bila tidak dikenali. */
  tipe: string | null
  /** Perkiraan ukuran berkas dalam KB (dibulatkan). */
  ukuranKb: number
  /** Label pendek siap tampil di UI. */
  label: string
}

function tipeDariHeaderDataUrl(nilai: string): string | null {
  const cocok = /^data:image\/([a-zA-Z0-9.+-]+)[;,]/i.exec(nilai.trim())
  if (!cocok) return null
  const tipe = cocok[1].toUpperCase()
  return tipe === 'JPG' ? 'JPEG' : tipe
}

/**
 * Ringkas gambar menjadi label pendek. Untuk URL biasa, label memakai nama
 * berkas terakhir agar tetap ringkas meski URL-nya panjang.
 */
export function ringkasSumberGambar(nilai: unknown): RingkasanGambar {
  const teks = typeof nilai === 'string' ? nilai.trim() : ''
  const jenis = jenisSumberGambar(teks)

  if (jenis === 'kosong') {
    return { tipe: null, ukuranKb: 0, label: 'Belum ada gambar dipilih' }
  }

  if (jenis === 'data') {
    const tipe = tipeDariHeaderDataUrl(teks)
    const payload = teks.includes(',') ? teks.slice(teks.indexOf(',') + 1) : ''
    // Perkiraan kasar base64 -> byte (3/4 dari panjang payload).
    const ukuranKb = Math.max(1, Math.round((payload.length * 3) / 4 / 1024))
    return {
      tipe,
      ukuranKb,
      label: `Gambar terunggah${tipe ? ` (${tipe})` : ''} · ±${ukuranKb} KB`,
    }
  }

  let nama = teks
  try {
    const tanpaQuery = teks.split('?')[0].split('#')[0]
    const bagian = tanpaQuery.split('/').filter(Boolean)
    nama = decodeURIComponent(bagian[bagian.length - 1] || teks)
  } catch {
    nama = teks
  }

  return { tipe: null, ukuranKb: 0, label: nama.length > 48 ? `${nama.slice(0, 45)}…` : nama }
}
