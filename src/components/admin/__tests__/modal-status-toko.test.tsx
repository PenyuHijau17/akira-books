import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { ModalStatusToko } from '@/components/admin/ModalStatusToko'

function render(props: Parameters<typeof ModalStatusToko>[0]) {
  const konsolError = vi.spyOn(console, 'error').mockImplementation(() => {})
  try {
    return renderToStaticMarkup(<ModalStatusToko {...props} />)
  } finally {
    konsolError.mockRestore()
  }
}

const statusDasar = {
  isOpen: true,
  activeClosureReason: null,
  lastUpdated: null,
}

describe('ModalStatusToko — UX & keamanan Nomor WhatsApp Toko', () => {
  it('menampilkan nomor tersimpan dalam mode terkunci dengan tombol Ganti Nomor', () => {
    const html = render({
      terbuka: true,
      onTutup: () => {},
      statusAwal: { ...statusDasar, whatsappNumber: '6281234567890' },
    })

    expect(html).toContain('Nomor tersimpan')
    expect(html).toContain('6281234567890')
    expect(html).toContain('Ganti Nomor')
    expect(html).toContain('Tutup Toko')
    expect(html).toContain('aria-label="Tutup dialog"')
    expect(html).not.toContain('>Tutup</button>')
    expect(html).not.toContain('Nomor WhatsApp Baru')
    expect(html).not.toContain('Simpan Perubahan')
    expect(html).not.toContain('Simpan Nomor WhatsApp')

    // Badge status pindah ke header, tepat di kiri tombol ×.
    const posisiBadge = html.indexOf('Toko Buka')
    const posisiTombolTutup = html.indexOf('aria-label="Tutup dialog"')
    expect(posisiBadge).toBeGreaterThan(-1)
    expect(posisiTombolTutup).toBeGreaterThan(posisiBadge)
    expect(html).not.toContain('Kondisi saat ini')

    // Teks bantu di bawah input Alasan Tutup Toko dihapus.
    expect(html).not.toContain('Wajib diisi saat menutup toko. Contoh:')
    expect(html).toContain('Perubahan langsung tampil di beranda semua pengunjung.')
  })

  it('memberi border pada teks keterangan pembaruan status', () => {
    const html = render({
      terbuka: true,
      onTutup: () => {},
      statusAwal: {
        ...statusDasar,
        lastUpdated: '2026-12-18T02:00:00.000Z',
        whatsappNumber: '6281234567890',
      },
    })

    expect(html).toContain('Diperbarui')
    const posisiTeks = html.indexOf('Perubahan langsung tampil di beranda')
    const pembukaParagraf = html.lastIndexOf('<p', posisiTeks)
    const tagParagraf = html.slice(pembukaParagraf, posisiTeks)
    expect(tagParagraf).toContain('border-[var(--border-subtle)]')
  })

  it('menampilkan form nomor + kolom Kata Sandi Admin Utama saat nomor belum tersimpan', () => {
    const html = render({
      terbuka: true,
      onTutup: () => {},
      statusAwal: { ...statusDasar, whatsappNumber: null },
    })

    expect(html).toContain('Nomor WhatsApp Toko')
    expect(html).toContain('Kata Sandi Admin Utama')
    expect(html).toContain('Simpan Nomor WhatsApp')
    expect(html).not.toContain('Ganti Nomor')
    expect(html).not.toContain('Nomor tersimpan')
  })

  it('menampilkan tombol Buka Toko Kembali di footer saat toko tutup', () => {
    const html = render({
      terbuka: true,
      onTutup: () => {},
      statusAwal: {
        ...statusDasar,
        isOpen: false,
        activeClosureReason: 'Stok habis',
        whatsappNumber: '6281234567890',
      },
    })

    expect(html).toContain('Buka Toko Kembali')
    expect(html).toContain('Stok habis')
    expect(html).not.toContain('>Tutup</button>')
    // Badge Toko Libur di header dan kotak info lama dihapus.
    expect(html).toContain('Toko Libur')
    expect(html).not.toContain('Toko sedang tutup. Buka kembali setelah lapak siap melayani pelanggan.')
  })
})
