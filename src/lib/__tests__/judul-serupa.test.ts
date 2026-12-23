import { describe, expect, it } from 'vitest'
import {
  analisisJudulBuku,
  cariJudulPersis,
  normalisasiJudul,
} from '@/lib/judulSerupa'

const daftar = [
  {
    id: 'b1',
    code: 'BK-0001',
    title: 'Janji di Ujung Senja',
    author: 'Nadia Rahma',
  },
  {
    id: 'b2',
    code: 'BK-0002',
    title: 'Laskar Pelangi',
    author: 'Andrea Hirata',
  },
  {
    id: 'b3',
    code: 'BK-0003',
    title: 'Negeri 5 Menara',
    author: 'A. Fuadi',
  },
]

describe('Deteksi judul duplikat/serupa', () => {
  it('menormalkan judul case-insensitive, tanpa tanda baca & spasi berlebih', () => {
    expect(normalisasiJudul('  Janji   di Ujung—Senja! ')).toBe('janji di ujung senja')
    expect(normalisasiJudul('Café & Résumé')).toBe('cafe resume')
    expect(normalisasiJudul(null)).toBe('')
  })

  it('menemukan judul persis sama tanpa peduli huruf besar/kecil & tanda baca', () => {
    const persis = cariJudulPersis('janji di ujung senja!', daftar)
    expect(persis).not.toBeNull()
    expect(persis?.buku.id).toBe('b1')
    expect(persis?.kode).toBe('BK-0001')
    expect(persis?.penulis).toBe('Nadia Rahma')
  })

  it('judul kosong atau berbeda tidak dianggap persis', () => {
    expect(cariJudulPersis('   ', daftar)).toBeNull()
    expect(cariJudulPersis('Buku Lain', daftar)).toBeNull()
  })

  it('kecualiId mengecualikan buku yang sedang diedit', () => {
    expect(cariJudulPersis('Janji di Ujung Senja', daftar, { kecualiId: 'b1' })).toBeNull()
  })

  it('melaporkan judul persis dan tidak mengulangnya di daftar serupa', () => {
    const hasil = analisisJudulBuku('JANJI DI UJUNG SENJA', daftar)
    expect(hasil.persis?.buku.id).toBe('b1')
    expect(hasil.serupa.some((item) => item.buku.id === 'b1')).toBe(false)
  })

  it('mendeteksi judul serupa karena mengandung atau mirip ejaan', () => {
    const mengandung = analisisJudulBuku('Laskar', daftar)
    expect(mengandung.persis).toBeNull()
    expect(mengandung.serupa.map((item) => item.buku.id)).toContain('b2')
    expect(mengandung.serupa[0].alasan).toBe('mengandung')

    const miripEjaan = analisisJudulBuku('Negeri 5 Menarra', daftar)
    expect(miripEjaan.persis).toBeNull()
    expect(miripEjaan.serupa.map((item) => item.buku.id)).toContain('b3')
  })

  it('tidak menganggap judul tak berkaitan sebagai serupa dan menghormati batas', () => {
    expect(analisisJudulBuku('Panduan Memasak', daftar).serupa).toEqual([])

    const banyak = Array.from({ length: 8 }, (_, i) => ({
      id: `x${i}`,
      title: `Petualangan Bintang ${i}`,
    }))
    const hasil = analisisJudulBuku('Petualangan Bintang', banyak, { batas: 3 })
    expect(hasil.serupa).toHaveLength(3)
  })
})
