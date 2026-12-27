import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { Modal } from '@/components/ui/Modal'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('Modal', () => {
  it('tidak merender dialog saat open=false', () => {
    const html = renderToStaticMarkup(
      <Modal open={false} onOpenChange={() => {}} title="Setujui Ulang Keranjang">
        <p>Isi dialog</p>
      </Modal>
    )

    expect(html).toBe('')
  })

  it('merender dialog dan tombol tanpa peringatan unique key', () => {
    // Peringatan React muncul lewat console.error pada render development.
    const konsolError = vi.spyOn(console, 'error').mockImplementation(() => {})

    const html = renderToStaticMarkup(
      <Modal
        open
        onOpenChange={() => {}}
        title="Setujui Ulang Keranjang"
        confirmText="Setujui Keranjang"
        cancelText="Nanti"
        onCancel={() => {}}
        onConfirm={() => {}}
      >
        <p>Isi dialog</p>
      </Modal>
    )

    expect(html).toContain('role="dialog"')
    expect(html).toContain('aria-label="Setujui Ulang Keranjang"')
    expect(html).toContain('Setujui Keranjang')
    expect(html).toContain('Nanti')
    expect(html).toContain('aria-label="Tutup dialog"')
    expect(konsolError.mock.calls.flat().join(' ')).not.toContain('unique "key" prop')
  })

  it('memposisikan dialog di tengah layar dengan lebar proporsional dan padding seimbang', () => {
    const html = renderToStaticMarkup(
      <Modal
        open
        onOpenChange={() => {}}
        title="Ajukan Perubahan Pesanan"
        onCancel={() => {}}
        cancelText="Tutup"
        size="lg"
      >
        <p>Form pengajuan</p>
      </Modal>
    )

    expect(html).toContain('fixed inset-0')
    expect(html).toContain('items-center justify-center')
    expect(html).toContain('max-w-2xl')
    expect(html).toContain('px-5 py-4 sm:px-6')
    expect(html).toContain('Tutup')
  })

  it('mengganti judul header dengan headerContent namun tetap memakai title untuk aria-label', () => {
    const html = renderToStaticMarkup(
      <Modal
        open
        onOpenChange={() => {}}
        title="Detail Akun — Ana"
        headerContent={<div id="ringkasan-akun">Ana · ana@contoh.test</div>}
      >
        <p>Isi detail</p>
      </Modal>
    )

    expect(html).toContain('aria-label="Detail Akun — Ana"')
    expect(html).toContain('id="ringkasan-akun"')
    expect(html).not.toContain('>Detail Akun — Ana</h3>')
    expect(html).toContain('aria-label="Tutup dialog"')
  })
})
