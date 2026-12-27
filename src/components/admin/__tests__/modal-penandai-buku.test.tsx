import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  ModalPenandaiBuku,
  type PropsModalPenandaiBuku,
} from '@/components/admin/ModalPenandaiBuku'

function render(props: PropsModalPenandaiBuku) {
  const konsolError = vi.spyOn(console, 'error').mockImplementation(() => {})
  try {
    return renderToStaticMarkup(<ModalPenandaiBuku {...props} />)
  } finally {
    konsolError.mockRestore()
  }
}

describe('ModalPenandaiBuku — pop-up daftar akun penanda buku (Admin)', () => {
  it('tidak merender apa pun saat tertutup', () => {
    expect(
      render({ terbuka: false, bukuId: 'b-1', judulBuku: 'Buku', onTutup: () => {} })
    ).toBe('')
  })

  it('menampilkan judul buku dan keadaan kosong saat belum ada penanda', () => {
    const html = render({
      terbuka: true,
      bukuId: 'b-1',
      judulBuku: 'Janji di Ujung Senja',
      onTutup: () => {},
    })

    expect(html).toContain('role="dialog"')
    expect(html).toContain('>Janji di Ujung Senja</h3>')
    expect(html).not.toContain('Ditandai oleh —')
    // Judul modal rata tengah.
    expect(html).toContain('relative justify-center')
    // Teks penjelasan panjang dihapus agar modal ringkas.
    expect(html).not.toContain('Akun yang menandai buku ini di daftar Buku Ditandai mereka')
    expect(html).toContain('Belum ada akun yang menandai buku ini.')
    expect(html).toContain('>Tutup</span>')
  })
})
