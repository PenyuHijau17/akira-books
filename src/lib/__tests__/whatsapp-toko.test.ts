import { describe, expect, it } from 'vitest'
import {
  normalisasiNomorWhatsapp,
  validasiNomorWhatsapp,
} from '@/lib/statusToko'
import {
  formatHargaWhatsapp,
  pesanWhatsappBuku,
  tautanWhatsappBuku,
} from '@/lib/whatsappToko'

describe('Nomor WhatsApp Toko — normalisasi & validasi', () => {
  it('menormalisasi format 08, +62, 62, dan 8 ke format internasional tanpa +', () => {
    expect(normalisasiNomorWhatsapp('081234567890')).toBe('6281234567890')
    expect(normalisasiNomorWhatsapp('+62 812-3456-7890')).toBe('6281234567890')
    expect(normalisasiNomorWhatsapp('6281234567890')).toBe('6281234567890')
    expect(normalisasiNomorWhatsapp('81234567890')).toBe('6281234567890')
    expect(normalisasiNomorWhatsapp('(0812) 3456.7890')).toBe('6281234567890')
  })

  it('mengembalikan string kosong untuk nomor tidak valid', () => {
    expect(normalisasiNomorWhatsapp('')).toBe('')
    expect(normalisasiNomorWhatsapp('   ')).toBe('')
    expect(normalisasiNomorWhatsapp('abc')).toBe('')
    expect(normalisasiNomorWhatsapp('12345')).toBe('')
    expect(normalisasiNomorWhatsapp('62812')).toBe('')
    expect(normalisasiNomorWhatsapp(null)).toBe('')
    expect(normalisasiNomorWhatsapp(undefined)).toBe('')
  })

  it('mengizinkan nilai kosong untuk menghapus nomor (tombol WA disembunyikan)', () => {
    expect(validasiNomorWhatsapp('')).toEqual({ valid: true, nomor: '', kosong: true })
    expect(validasiNomorWhatsapp('   ')).toEqual({ valid: true, nomor: '', kosong: true })
    expect(validasiNomorWhatsapp(undefined)).toEqual({ valid: true, nomor: '', kosong: true })
  })

  it('mengembalikan nomor ternormalisasi saat valid', () => {
    expect(validasiNomorWhatsapp('0812-3456-7890')).toEqual({
      valid: true,
      nomor: '6281234567890',
      kosong: false,
    })
  })

  it('menolak nomor tidak valid dengan pesan', () => {
    const hasil = validasiNomorWhatsapp('abc')
    expect(hasil.valid).toBe(false)
    expect(hasil.kosong).toBe(false)
    expect(hasil.pesan).toContain('Nomor WhatsApp tidak valid')
  })
})

describe('Tombol WhatsApp detail buku', () => {
  it('memformat harga rupiah dengan pemisah ribuan', () => {
    expect(formatHargaWhatsapp(70000)).toBe('Rp 70.000')
    expect(formatHargaWhatsapp(1250000)).toBe('Rp 1.250.000')
    expect(formatHargaWhatsapp('45000')).toBe('Rp 45.000')
    expect(formatHargaWhatsapp(null)).toBe('Rp 0')
  })

  it('menyusun pesan standar tanpa email saat pengguna belum login', () => {
    expect(pesanWhatsappBuku({ judul: 'Bumi Manusia', harga: 70000 })).toBe(
      'Mas, saya lihat di web Akira Books ada buku Bumi Manusia dengan harga Rp 70.000 yang menarik minat saya. Apakah masih tersedia?'
    )
  })

  it('menyisipkan email akun tepat setelah kata saya bila pengguna sudah login', () => {
    expect(
      pesanWhatsappBuku({
        judul: 'Bumi Manusia',
        harga: 70000,
        email: 'budi@example.com',
      })
    ).toBe(
      'Mas, saya (budi@example.com) lihat di web Akira Books ada buku Bumi Manusia dengan harga Rp 70.000 yang menarik minat saya. Apakah masih tersedia?'
    )
  })

  it('mengabaikan email kosong/spasi sehingga kembali ke template standar', () => {
    const standar =
      'Mas, saya lihat di web Akira Books ada buku Bumi Manusia dengan harga Rp 70.000 yang menarik minat saya. Apakah masih tersedia?'
    expect(
      pesanWhatsappBuku({ judul: 'Bumi Manusia', harga: 70000, email: '' })
    ).toBe(standar)
    expect(
      pesanWhatsappBuku({ judul: 'Bumi Manusia', harga: 70000, email: '   ' })
    ).toBe(standar)
  })

  it('menyusun tautan wa.me dengan pesan terenkode', () => {
    const tautan = tautanWhatsappBuku({
      nomor: '0812-3456-7890',
      judul: 'Bumi Manusia',
      harga: 70000,
    })
    expect(tautan).not.toBeNull()
    expect(tautan).toMatch(/^https:\/\/wa\.me\/6281234567890\?text=/)
    const pesan = decodeURIComponent(tautan!.split('?text=')[1])
    expect(pesan).toBe(
      'Mas, saya lihat di web Akira Books ada buku Bumi Manusia dengan harga Rp 70.000 yang menarik minat saya. Apakah masih tersedia?'
    )
  })

  it('menyertakan email login pada tautan wa.me', () => {
    const tautan = tautanWhatsappBuku({
      nomor: '0812-3456-7890',
      judul: 'Bumi Manusia',
      harga: 70000,
      email: 'budi@example.com',
    })
    expect(tautan).not.toBeNull()
    const pesan = decodeURIComponent(tautan!.split('?text=')[1])
    expect(pesan).toBe(
      'Mas, saya (budi@example.com) lihat di web Akira Books ada buku Bumi Manusia dengan harga Rp 70.000 yang menarik minat saya. Apakah masih tersedia?'
    )
  })

  it('mengembalikan null saat nomor toko belum diatur/tidak valid', () => {
    expect(tautanWhatsappBuku({ nomor: null, judul: 'Buku', harga: 10000 })).toBeNull()
    expect(tautanWhatsappBuku({ nomor: '', judul: 'Buku', harga: 10000 })).toBeNull()
    expect(tautanWhatsappBuku({ nomor: 'abc', judul: 'Buku', harga: 10000 })).toBeNull()
  })
})
