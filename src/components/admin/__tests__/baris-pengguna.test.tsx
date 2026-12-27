import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  BarisPengguna,
  IdentitasPengguna,
  inisialPengguna,
} from '@/components/admin/BarisPengguna'

describe('Komponen pengguna reusable (admin)', () => {
  it('membuat inisial maksimal dua huruf dan fallback aman', () => {
    expect(inisialPengguna('Ana Maria')).toBe('AM')
    expect(inisialPengguna('  budi  ')).toBe('B')
    expect(inisialPengguna('')).toBe('A')
  })

  it('menampilkan identitas ringkas beserta email', () => {
    const html = renderToStaticMarkup(
      <IdentitasPengguna nama="Ana Maria" email="ana@contoh.test" />
    )
    expect(html).toContain('Ana Maria')
    expect(html).toContain('ana@contoh.test')
    expect(html).toContain('AM')
  })

  it('merender baris dengan meta lengkap dan tombol aksi sejajar', () => {
    const html = renderToStaticMarkup(
      <BarisPengguna
        pengguna={{
          nama: 'Budi',
          email: 'budi@contoh.test',
          peran: 'CUSTOMER',
          isActive: true,
          whatsapp: '0812',
          jumlahPesanan: 3,
          tanggalDaftar: '2026-01-02T00:00:00.000Z',
        }}
        tampilkanPesanan
        aksi={[
          { kunci: 'peran', label: 'Ubah Peran', onClick: () => {} },
          {
            kunci: 'status',
            label: 'Nonaktifkan',
            onClick: () => {},
            variant: 'danger',
          },
        ]}
      />
    )
    expect(html).toContain('Budi')
    expect(html).toContain('Aktif')
    expect(html).toContain('3 pesanan')
    expect(html).toContain('Ubah Peran')
    expect(html).toContain('Nonaktifkan')
    // Baris ringkas tanpa badge peran, nomor HP, atau tanggal daftar (hanya di modal detail).
    expect(html).not.toContain('Pelanggan')
    expect(html).not.toContain('No. HP')
    expect(html).not.toContain('Daftar 2 Jan 2026')
    expect(html).toContain('flex-nowrap')
    expect(html).not.toContain('costPrice')
    expect(html).not.toContain('labaHistoris')
  })

  it('menjadikan seluruh baris tombol saat onClick diberikan (Top Pembeli)', () => {
    const html = renderToStaticMarkup(
      <BarisPengguna
        pengguna={{ nama: 'Citra', email: 'citra@contoh.test' }}
        onClick={() => {}}
        ariaLabel="Lihat akun pembeli Citra"
      />
    )
    expect(html).toContain('<button')
    expect(html).toContain('Lihat akun pembeli Citra')
    expect(html).not.toContain('Ubah Peran')
  })
})
