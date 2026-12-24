// src/lib/masterData.ts
// Utilitas murni (aman untuk klien) untuk Data Master Kategori, Penulis,
// Penerbit: normalisasi nama (trim + spasi tunggal), validasi, dan deteksi
// duplikat case-insensitive.

import { kunciNama, rapikanNama } from '@/lib/namaBuku'

export type JenisMaster = 'kategori' | 'penulis' | 'penerbit'

export const JENIS_MASTER: readonly JenisMaster[] = ['kategori', 'penulis', 'penerbit']

export const LABEL_JENIS_MASTER: Record<JenisMaster, string> = {
  kategori: 'Kategori',
  penulis: 'Penulis',
  penerbit: 'Penerbit',
}

export type ItemMaster = {
  id: string
  name: string
  jumlahBuku: number
}

export type DataMaster = Record<JenisMaster, ItemMaster[]>

export function dataMasterKosong(): DataMaster {
  return { kategori: [], penulis: [], penerbit: [] }
}

export function adalahJenisMaster(nilai: unknown): nilai is JenisMaster {
  return typeof nilai === 'string' && (JENIS_MASTER as readonly string[]).includes(nilai)
}

export function rapikanNamaMaster(nilai: unknown): string {
  return rapikanNama(nilai)
}

export type HasilValidasiNamaMaster =
  | { valid: true; nama: string }
  | { valid: false; nama: string; alasan: string }

export function validasiNamaMaster(nilai: unknown): HasilValidasiNamaMaster {
  const nama = rapikanNamaMaster(nilai)
  if (!nama) return { valid: false, nama, alasan: 'Nama wajib diisi.' }
  if (nama.length > 80) {
    return { valid: false, nama, alasan: 'Nama maksimal 80 karakter.' }
  }
  return { valid: true, nama }
}

/** Cari baris dengan nama yang sama secara case-insensitive (spasi dirapikan). */
export function cariNamaMasterSama<T extends { id: string; name: string }>(
  daftar: T[],
  nama: string,
  kecualiId?: string
): T | null {
  const kunci = kunciNama(nama)
  if (!kunci) return null
  return (
    daftar.find(
      (item) => item.id !== kecualiId && kunciNama(item.name) === kunci
    ) ?? null
  )
}

export function pesanDuplikatMaster(jenis: JenisMaster, nama: string): string {
  return `${LABEL_JENIS_MASTER[jenis]} "${rapikanNamaMaster(nama)}" sudah ada.`
}
