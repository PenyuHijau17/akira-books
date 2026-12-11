// src/lib/warnabuku.ts
// Logika warna sampul untuk kartu buku (BookCard).
// Warna dominan diekstrak dari piksel sampul, lalu digelapkan secukupnya agar
// teks putih pada kartu tetap memenuhi kontras WCAG (rasio >= 4.5:1).
// Tanpa data modal/laba (GR-03); 100% Bahasa Indonesia.

export const WARNA_KARTU_NETRAL = '#241b16'

/** Gradien cadangan bila buku tidak memiliki sampul atau warnanya gagal dibaca. */
export const GRADIEN_TANPA_SAMPUL =
  'linear-gradient(160deg, #2f241d 0%, #241b16 45%, #181310 100%)'

/** Luminansi relatif maksimum agar teks putih tetap tajam (rasio kontras >= 5:1). */
export const BATAS_LUMINANSI_TEKS = 0.16

export type WarnaRgb = { r: number; g: number; b: number }

const WARNA_NETRAL_RGB: WarnaRgb = { r: 36, g: 27, b: 22 }

function bulatkanKanal(nilai: number): number {
  if (!Number.isFinite(nilai)) return 0
  return Math.min(255, Math.max(0, Math.round(nilai)))
}

function bulatkanWarna(warna: WarnaRgb): WarnaRgb {
  return {
    r: bulatkanKanal(warna.r),
    g: bulatkanKanal(warna.g),
    b: bulatkanKanal(warna.b),
  }
}

function kanalLinier(nilai: number): number {
  const kanal = nilai / 255
  return kanal <= 0.03928 ? kanal / 12.92 : Math.pow((kanal + 0.055) / 1.055, 2.4)
}

/** Luminansi relatif sRGB (0 = hitam, 1 = putih) menurut WCAG. */
export function luminansiRelatif(warna: WarnaRgb): number {
  const { r, g, b } = bulatkanWarna(warna)
  return (
    0.2126 * kanalLinier(r) + 0.7152 * kanalLinier(g) + 0.0722 * kanalLinier(b)
  )
}

/** Rasio kontras warna terhadap teks putih (1 s.d. 21). */
export function kontrasTerhadapPutih(warna: WarnaRgb): number {
  return (1.05) / (luminansiRelatif(warna) + 0.05)
}

/**
 * Ambil warna dominan dari data piksel RGBA (hasil kanvas).
 *
 * Piksel transparan serta yang nyaris hitam/putih diabaikan agar warna khas
 * sampul lebih menonjol. Warna dikelompokkan per 16 tingkat per kanal, lalu
 * kelompok dengan jumlah piksel terbanyak dipilih sebagai dominan. Bila
 * seluruh sampul memang nyaris hitam/putih, warna tersebut tetap dipakai
 * sebagai cadangan agar gradien tidak kehilangan warna sampul.
 */
export function warnaDominanDariPiksel(
  data: ArrayLike<number>,
  langkah = 4
): WarnaRgb | null {
  if (!data || data.length < 4) return null
  const jarak = Math.max(4, Math.floor(langkah))
  const kelompok = new Map<number, { r: number; g: number; b: number; n: number }>()
  const cadangan = new Map<number, { r: number; g: number; b: number; n: number }>()

  const tambah = (
    peta: Map<number, { r: number; g: number; b: number; n: number }>,
    kunci: number,
    r: number,
    g: number,
    b: number
  ) => {
    const sel = peta.get(kunci) ?? { r: 0, g: 0, b: 0, n: 0 }
    sel.r += r
    sel.g += g
    sel.b += b
    sel.n += 1
    peta.set(kunci, sel)
  }

  for (let i = 0; i + 3 < data.length; i += jarak) {
    if (data[i + 3] < 125) continue
    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]
    if (r > 255 || g > 255 || b > 255) continue
    const kunci = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4)
    tambah(cadangan, kunci, r, g, b)

    const jumlah = r + g + b
    const nyarisHitam = jumlah < 60
    const nyarisPutih = jumlah > 735
    if (nyarisHitam || nyarisPutih) continue
    tambah(kelompok, kunci, r, g, b)
  }

  const pilihTerbanyak = (
    peta: Map<number, { r: number; g: number; b: number; n: number }>
  ) => {
    let terbaik: { r: number; g: number; b: number; n: number } | null = null
    for (const sel of peta.values()) {
      if (!terbaik || sel.n > terbaik.n) terbaik = sel
    }
    return terbaik
  }

  const terbaik = pilihTerbanyak(kelompok) ?? pilihTerbanyak(cadangan)
  if (!terbaik || terbaik.n === 0) return null

  return {
    r: Math.round(terbaik.r / terbaik.n),
    g: Math.round(terbaik.g / terbaik.n),
    b: Math.round(terbaik.b / terbaik.n),
  }
}

/**
 * Gelapkan warna sampai luminansinya aman untuk teks putih. Warna yang sudah
 * gelap dikembalikan apa adanya sehingga gradien tetap mendekati warna asli.
 */
export function gelapkanHinggaKontras(
  warna: WarnaRgb,
  batasLuminansi = BATAS_LUMINANSI_TEKS
): WarnaRgb {
  let hasil = bulatkanWarna(warna)
  let putaran = 0
  while (luminansiRelatif(hasil) > batasLuminansi && putaran < 40) {
    hasil = {
      r: Math.round(hasil.r * 0.92),
      g: Math.round(hasil.g * 0.92),
      b: Math.round(hasil.b * 0.92),
    }
    putaran += 1
  }
  return hasil
}

/** Ubah warna RGB menjadi hex enam digit (#rrggbb). */
export function rgbKeHex(warna: WarnaRgb): string {
  const { r, g, b } = bulatkanWarna(warna)
  return `#${[r, g, b]
    .map((kanal) => kanal.toString(16).padStart(2, '0'))
    .join('')}`
}

/** Ubah warna RGB menjadi rgba(..., alfa) untuk gradien. */
export function rgba(warna: WarnaRgb, alfa: number): string {
  const { r, g, b } = bulatkanWarna(warna)
  const a = Math.min(1, Math.max(0, alfa))
  return `rgba(${r}, ${g}, ${b}, ${a})`
}

/**
 * Gradien horizonal sisi kiri kartu: warna dasar solid di kiri, memudar ke
 * transparan di kanan agar sampul menyatu mulus. Warna null memakai warna
 * netral gelap sebagai cadangan.
 */
export function gradienSampul(warna: WarnaRgb | null): string {
  const dasar = warna ? gelapkanHinggaKontras(warna) : WARNA_NETRAL_RGB
  const hex = rgbKeHex(dasar)
  return `linear-gradient(to right, ${hex} 0%, ${hex} 30%, ${rgba(dasar, 0.85)} 55%, ${rgba(dasar, 0)} 100%)`
}
