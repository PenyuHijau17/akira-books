// src/lib/judulSerupa.ts
// Deteksi judul buku persis sama / serupa saat menambah buku baru (murni, tanpa DB).
// Perbandingan case-insensitive, mengabaikan tanda baca & spasi berlebih.

import { jarakLevenshtein } from '@/lib/namaBuku'

export type KandidatJudul = {
  id?: string | null
  code?: string | null
  title?: string | null
  author?: string | null
}

export type JudulPersis = {
  buku: KandidatJudul
  kode: string
  penulis: string
}

export type JudulSerupa = {
  buku: KandidatJudul
  skor: number
  alasan: 'mengandung' | 'mirip'
}

export type AnalisisJudul = {
  persis: JudulPersis | null
  serupa: JudulSerupa[]
}

/** Bentuk baku judul: huruf kecil, tanpa diakritik/tanda baca, spasi tunggal. */
export function normalisasiJudul(nilai: unknown): string {
  return String(nilai ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
}

function token(judul: string): string[] {
  return judul ? judul.split(' ') : []
}

function skorKemiripan(kiri: string, kanan: string): number {
  const panjang = Math.max(kiri.length, kanan.length)
  if (panjang === 0) return 1
  const jarak = jarakLevenshtein(kiri, kanan)
  return Math.max(0, 1 - jarak / panjang)
}

function skorIrisanToken(kiri: string, kanan: string): number {
  const a = new Set(token(kiri))
  const b = new Set(token(kanan))
  if (a.size === 0 || b.size === 0) return 0
  let sama = 0
  for (const kata of a) if (b.has(kata)) sama += 1
  return (2 * sama) / (a.size + b.size)
}

/**
 * Cari buku dengan judul persis sama (setelah normalisasi case-insensitive).
 * Mengembalikan kandidat pertama yang cocok atau null.
 */
export function cariJudulPersis(
  judul: unknown,
  daftar: KandidatJudul[],
  opsi: { kecualiId?: string | null } = {}
): JudulPersis | null {
  const kunci = normalisasiJudul(judul)
  if (!kunci) return null
  const kecuali = String(opsi.kecualiId ?? '').trim()
  const cocok = (daftar || []).find((buku) => {
    if (!buku) return false
    if (kecuali && String(buku.id ?? '') === kecuali) return false
    return normalisasiJudul(buku.title) === kunci
  })
  if (!cocok) return null
  return {
    buku: cocok,
    kode: String(cocok.code ?? '').trim(),
    penulis: String(cocok.author ?? '').trim(),
  }
}

/**
 * Analisis judul untuk peringatan duplikat:
 * - `persis`: judul sama (case-insensitive, abaikan tanda baca).
 * - `serupa`: judul mengandung satu sama lain, mirip ejaan (Levenshtein),
 *   atau berbagi sebagian besar kata; tidak termasuk judul persis.
 */
export function analisisJudulBuku(
  judul: unknown,
  daftar: KandidatJudul[],
  opsi: { kecualiId?: string | null; batas?: number } = {}
): AnalisisJudul {
  const kunci = normalisasiJudul(judul)
  const persis = cariJudulPersis(judul, daftar || [], opsi)
  if (!kunci) return { persis: null, serupa: [] }

  const kecuali = String(opsi.kecualiId ?? '').trim()
  const batas = Math.max(1, Math.trunc(Number(opsi.batas) || 5))
  const serupa: JudulSerupa[] = []

  for (const buku of daftar || []) {
    if (!buku) continue
    if (kecuali && String(buku.id ?? '') === kecuali) continue
    const kunciBuku = normalisasiJudul(buku.title)
    if (!kunciBuku || kunciBuku === kunci) continue
    if (persis && String(buku.id ?? '') === String(persis.buku.id ?? '')) continue

    const lebihPendek = kunci.length <= kunciBuku.length ? kunci : kunciBuku
    const lebihPanjang = kunci.length <= kunciBuku.length ? kunciBuku : kunci
    const mengandung =
      lebihPendek.length >= 3 && lebihPanjang.includes(lebihPendek)
    const skorEdit = skorKemiripan(kunci, kunciBuku)
    const skorToken = skorIrisanToken(kunci, kunciBuku)
    const miripEjaan =
      Math.min(kunci.length, kunciBuku.length) >= 4 &&
      (skorEdit >= 0.75 || (skorEdit >= 0.65 && Math.abs(kunci.length - kunciBuku.length) <= 4))
    const miripKata = skorToken >= 0.6

    if (!mengandung && !miripEjaan && !miripKata) continue
    const skor = mengandung ? Math.max(0.8, skorEdit) : Math.max(skorEdit, skorToken)
    serupa.push({
      buku,
      skor: Math.round(skor * 100) / 100,
      alasan: mengandung ? 'mengandung' : 'mirip',
    })
  }

  serupa.sort(
    (a, b) =>
      b.skor - a.skor ||
      String(a.buku.title ?? '').localeCompare(String(b.buku.title ?? ''), 'id') ||
      String(a.buku.id ?? '').localeCompare(String(b.buku.id ?? ''))
  )

  return { persis, serupa: serupa.slice(0, batas) }
}
