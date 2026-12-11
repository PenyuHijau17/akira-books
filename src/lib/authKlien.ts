// src/lib/authKlien.ts
// Jembatan kecil antara halaman dan modal autentikasi terpadu
// (Masuk / Daftar / Lupa Kata Sandi).
//
// Mengapa dipisah:
// - Komponen halaman (keranjang, pesanan, checkout) hanya perlu "minta modal
//   auth dibuka" tanpa tahu isi Header.
// - Rute lama /login, /register, /forgot-password, dan /reset-password
//   dialihkan ke `/?auth=masuk|daftar|lupa`, lalu Header membaca parameter itu
//   dan membuka tampilan yang sesuai.
// - Semua fungsi di sini murni (tanpa database) agar mudah diuji unit.
//
// 100% Bahasa Indonesia; tidak menyentuh data modal/laba (GR-03).

/** Nama event browser untuk membuka modal auth dari komponen mana pun. */
export const EVENT_AUTH_BUKA = 'akira:auth-buka'

/** Tab/tampilan pada modal auth. */
export type ModeAuth = 'masuk' | 'daftar' | 'lupa'

/** Parameter URL yang menandakan tampilan auth yang harus dibuka. */
export const PARAM_AUTH = 'auth'

/** Parameter URL tujuan setelah login berhasil. */
export const PARAM_REDIRECT = 'redirect'

export type DetailAuthBuka = { mode?: ModeAuth }

/** Normalisasi nilai mentah menjadi mode auth yang sah. */
export function modeAuthDariNilai(nilai: unknown): ModeAuth | null {
  const teks = String(nilai ?? '').trim().toLowerCase()
  if (teks === 'masuk' || teks === 'daftar' || teks === 'lupa') return teks
  return null
}

/** Baca tab auth dari query string, mis. `?auth=daftar`. */
export function modeAuthDariQuery(search: string): ModeAuth | null {
  const parameter = new URLSearchParams(String(search ?? '').replace(/^\?/, ''))
  return modeAuthDariNilai(parameter.get(PARAM_AUTH))
}

/**
 * Tujuan pengalihan hanya boleh berupa jalur internal.
 * Menolak URL absolut/protokol ganda agar tidak menjadi open redirect.
 */
export function validasiTujuanRedirect(tujuan: unknown): string | null {
  const teks = String(tujuan ?? '').trim()
  if (!teks) return null
  if (!teks.startsWith('/')) return null
  if (teks.startsWith('//')) return null
  if (teks.includes('\\')) return null
  if (teks.includes('://')) return null

  // Jangan mengarahkan kembali ke rute auth (mencegah modal berulang).
  const jalur = teks.split('?')[0].split('#')[0].replace(/\/+$/, '') || '/'
  if (jalur === '/login' || jalur === '/register') return null
  if (jalur === '/forgot-password' || jalur === '/reset-password') return null

  return teks
}

/** Baca tujuan pengalihan yang aman dari query string. */
export function tujuanRedirectDariQuery(search: string): string | null {
  const parameter = new URLSearchParams(String(search ?? '').replace(/^\?/, ''))
  return validasiTujuanRedirect(parameter.get(PARAM_REDIRECT))
}

/** Hapus parameter auth dari URL agar modal tidak terbuka ulang saat muat ulang. */
export function hapusParameterAuth(jalur: string, search: string): string {
  const parameter = new URLSearchParams(String(search ?? '').replace(/^\?/, ''))
  parameter.delete(PARAM_AUTH)
  parameter.delete(PARAM_REDIRECT)
  const sisa = parameter.toString()
  return sisa ? `${jalur}?${sisa}` : jalur
}

/** URL rute lama /login dan /register yang membuka modal auth. */
export function urlAuthUntukMode(mode: ModeAuth): string {
  return `/?${PARAM_AUTH}=${mode}`
}

/**
 * Minta Header membuka modal auth. Aman dipanggil di server (no-op) karena
 * event browser hanya ada di lingkungan klien.
 */
export function bukaModalAuth(mode: ModeAuth = 'masuk'): void {
  if (typeof window === 'undefined') return
  if (typeof window.dispatchEvent !== 'function') return
  window.dispatchEvent(
    new CustomEvent<DetailAuthBuka>(EVENT_AUTH_BUKA, { detail: { mode } })
  )
}
