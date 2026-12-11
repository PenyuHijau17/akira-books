// src/lib/cropAvatar.ts
// Matematika pemotongan foto profil 1:1 berbasis <canvas>.
// Logika murni (tanpa DOM) agar mudah diuji unit (GR-10). Dipakai modal profil
// untuk menghitung area gambar sumber yang harus digambar ke kanvas persegi.
// 100% Bahasa Indonesia; tidak menyentuh data modal/laba (GR-03).

export const KOTAK_PRATINJAU_AVATAR = 224
export const UKURAN_KELUARAN_AVATAR = 512
export const ZOOM_MIN_AVATAR = 1
export const ZOOM_MAKS_AVATAR = 4

export type AreaPemotongan = {
  sx: number
  sy: number
  sw: number
  sh: number
}

/**
 * Potongan 1:1 yang disimpan bersama foto dari link URL.
 * `x`/`y` adalah geser ternormalisasi terhadap sisi kotak pratinjau
 * (KOTAK_PRATINJAU_AVATAR), sehingga bisa diterapkan ulang pada ukuran
 * avatar berapa pun di navbar maupun modal profil.
 */
export type CropAvatar = {
  zoom: number
  x: number
  y: number
}

/** Batas aman geser ternormalisasi (foto sangat lebar/pendek bisa > 1). */
export const BATAS_GESER_NORMAL_AVATAR = 60

/** Titik netral: seluruh foto persegi tanpa perbesaran. */
export const CROP_AVATAR_NETRAL: CropAvatar = { zoom: ZOOM_MIN_AVATAR, x: 0, y: 0 }

function angkaAman(nilai: unknown, cadangan: number): number {
  const angka = Number(nilai)
  return Number.isFinite(angka) ? angka : cadangan
}

/**
 * Normalisasi input crop dari klien/DB. Mengembalikan null bila potongan
 * netral (tidak ada perbesaran/pergeseran) agar kolom DB tetap kosong.
 */
export function normalkanCropAvatar(nilai: unknown): CropAvatar | null {
  if (!nilai || typeof nilai !== 'object') return null

  const sumber = nilai as Record<string, unknown>
  const zoom = batasiZoomAvatar(sumber.zoom)
  const x = batasiAngka(
    angkaAman(sumber.x, 0),
    -BATAS_GESER_NORMAL_AVATAR,
    BATAS_GESER_NORMAL_AVATAR
  )
  const y = batasiAngka(
    angkaAman(sumber.y, 0),
    -BATAS_GESER_NORMAL_AVATAR,
    BATAS_GESER_NORMAL_AVATAR
  )

  if (zoom === ZOOM_MIN_AVATAR && x === 0 && y === 0) return null
  return { zoom, x, y }
}

/** Ambil potongan tersimpan dari baris pengguna (null bila belum ada). */
export function cropAvatarPengguna(
  pengguna:
    | {
        avatarCropZoom?: number | null
        avatarCropX?: number | null
        avatarCropY?: number | null
      }
    | null
    | undefined
): CropAvatar | null {
  if (!pengguna) return null
  return normalkanCropAvatar({
    zoom: pengguna.avatarCropZoom,
    x: pengguna.avatarCropX,
    y: pengguna.avatarCropY,
  })
}

/** Apakah crop masih netral (tidak mengubah tampilan foto)? */
export function apakahCropNetral(crop: CropAvatar | null | undefined): boolean {
  if (!crop) return true
  return (
    batasiZoomAvatar(crop.zoom) === ZOOM_MIN_AVATAR &&
    Number(crop.x) === 0 &&
    Number(crop.y) === 0
  )
}


export type ParameterPemotongan = {
  lebarGambar: number
  tinggiGambar: number
  /** Sisi kotak pratinjau (piksel). */
  kotak: number
  /** 1 = pas memenuhi kotak; >1 memperbesar gambar. */
  zoom?: number
  /** Pergeseran pratinjau dalam piksel kotak. */
  geserX?: number
  geserY?: number
}

function angkaPositif(nilai: unknown, cadangan: number): number {
  const angka = Number(nilai)
  return Number.isFinite(angka) && angka > 0 ? angka : cadangan
}

export function batasiAngka(nilai: number, minimal: number, maksimal: number): number {
  if (!Number.isFinite(nilai)) return minimal
  if (maksimal < minimal) return minimal
  return Math.min(maksimal, Math.max(minimal, nilai))
}

export function batasiZoomAvatar(zoom: unknown): number {
  return batasiAngka(Number(zoom) || ZOOM_MIN_AVATAR, ZOOM_MIN_AVATAR, ZOOM_MAKS_AVATAR)
}

/**
 * Ukuran gambar yang ditampilkan pada kotak pratinjau. `zoom = 1` berarti sisi
 * terpendek gambar tepat memenuhi sisi kotak (tidak ada ruang kosong).
 */
export function ukuranGambarPratinjau(
  lebarGambar: number,
  tinggiGambar: number,
  kotak: number,
  zoom: number = ZOOM_MIN_AVATAR
): { lebar: number; tinggi: number; skala: number } {
  const lebar = angkaPositif(lebarGambar, 1)
  const tinggi = angkaPositif(tinggiGambar, 1)
  const sisiKotak = angkaPositif(kotak, KOTAK_PRATINJAU_AVATAR)
  const skala = (sisiKotak / Math.min(lebar, tinggi)) * batasiZoomAvatar(zoom)
  return { lebar: lebar * skala, tinggi: tinggi * skala, skala }
}

/** Batas pergeseran agar gambar selalu menutupi kotak pratinjau. */
export function batasGeserAvatar(
  ukuranTampil: number,
  kotak: number
): number {
  const ukuran = angkaPositif(ukuranTampil, kotak)
  const sisiKotak = angkaPositif(kotak, KOTAK_PRATINJAU_AVATAR)
  return Math.max(0, (ukuran - sisiKotak) / 2)
}

/** Jaga pergeseran tetap di dalam batas pada zoom tertentu. */
export function batasiGeserAvatar(
  geser: number,
  ukuranTampil: number,
  kotak: number
): number {
  const batas = batasGeserAvatar(ukuranTampil, kotak)
  return batasiAngka(Number(geser) || 0, -batas, batas)
}

/**
 * Hitung persegi sumber (dalam piksel gambar asli) yang harus digambar ke
 * kanvas 1:1. Hasil selalu berada di dalam batas gambar dan berbentuk persegi.
 */
export function hitungAreaPemotongan(params: ParameterPemotongan): AreaPemotongan {
  const lebar = angkaPositif(params.lebarGambar, 1)
  const tinggi = angkaPositif(params.tinggiGambar, 1)
  const kotak = angkaPositif(params.kotak, KOTAK_PRATINJAU_AVATAR)
  const zoom = batasiZoomAvatar(params.zoom)

  const { lebar: lebarTampil, tinggi: tinggiTampil, skala } = ukuranGambarPratinjau(
    lebar,
    tinggi,
    kotak,
    zoom
  )

  const geserX = batasiGeserAvatar(params.geserX ?? 0, lebarTampil, kotak)
  const geserY = batasiGeserAvatar(params.geserY ?? 0, tinggiTampil, kotak)

  // Posisi kiri-atas gambar relatif terhadap kotak pratinjau.
  const kiri = (kotak - lebarTampil) / 2 + geserX
  const atas = (kotak - tinggiTampil) / 2 + geserY

  const sisi = Math.min(lebar, tinggi, kotak / skala)
  const sx = batasiAngka(-kiri / skala, 0, Math.max(0, lebar - sisi))
  const sy = batasiAngka(-atas / skala, 0, Math.max(0, tinggi - sisi))

  return {
    sx: Math.round(sx * 100) / 100,
    sy: Math.round(sy * 100) / 100,
    sw: Math.round(sisi * 100) / 100,
    sh: Math.round(sisi * 100) / 100,
  }
}
