// src/lib/urutAkunNotifikasi.ts
// Urutan panel kiri inbox Admin: akun dengan notifikasi terbaru tampil paling
// atas, sehingga akun yang baru menerima kabar otomatis naik. Logika murni
// tanpa database agar mudah diuji unit (GR-10).

export type AkunBerwaktu = { waktuTerbaru: string | null }

function waktuAkun(akun: AkunBerwaktu): number {
  if (!akun.waktuTerbaru) return 0
  const nilai = new Date(akun.waktuTerbaru).getTime()
  return Number.isFinite(nilai) ? nilai : 0
}

/** Salinan baru terurut menurun (terbaru lebih dulu); masukan tidak diubah. */
export function urutkanAkunTerbaru<T extends AkunBerwaktu>(akun: T[]): T[] {
  return [...akun].sort((a, b) => waktuAkun(b) - waktuAkun(a))
}
