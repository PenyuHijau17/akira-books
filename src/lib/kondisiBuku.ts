// src/lib/kondisiBuku.ts
// BR-026 / GR-08: sistem tidak menyimpan kondisi fisik per eksemplar.
// Label ini hanya petunjuk tingkat katalog yang diambil dari judul/deskripsi,
// bukan klaim kondisi tiap eksemplar.

export type KondisiTampilan = 'Original' | 'Bekas'

export function kondisiBukuTampilan(buku: {
  title?: unknown
  description?: unknown
}): KondisiTampilan {
  const teks = `${String(buku?.title ?? '')} ${String(buku?.description ?? '')}`.toLowerCase()
  return /(^|\s)bekas(\s|$)|preloved|second/.test(teks) ? 'Bekas' : 'Original'
}
