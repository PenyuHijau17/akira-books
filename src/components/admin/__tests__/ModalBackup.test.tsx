import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { ModalBackup } from '@/components/admin/ModalBackup'

function render(props: Parameters<typeof ModalBackup>[0]) {
  const konsolError = vi.spyOn(console, 'error').mockImplementation(() => {})
  try {
    return renderToStaticMarkup(<ModalBackup {...props} />)
  } finally {
    konsolError.mockRestore()
  }
}

describe('ModalBackup — modal Backup & Pemulihan tanpa OTP', () => {
  it('tidak merender apa pun saat tertutup', () => {
    expect(render({ terbuka: false, onTutup: () => {} })).toBe('')
  })

  it('menampilkan form backup manual dengan konfirmasi YA dan kata sandi tanpa OTP', () => {
    const html = render({ terbuka: true, onTutup: () => {} })

    expect(html).toContain('role="dialog"')
    expect(html).toContain('Backup &amp; Pemulihan')
    expect(html).toContain('Backup Manual')
    expect(html).toContain('Ketik YA untuk mengonfirmasi')
    expect(html).toContain('Kata sandi Admin Utama')
    expect(html).toContain('Keterangan (opsional)')
    expect(html).toContain('Jalankan Backup Sekarang')
    expect(html).toContain('Riwayat Backup')
    expect(html).not.toContain('Minta OTP')
    expect(html).not.toContain('Kode OTP')
  })

  it('memindahkan teks info ke ikon ? di samping judul (tertutup secara default)', () => {
    const html = render({ terbuka: true, onTutup: () => {} })

    expect(html).toContain('aria-label="Informasi Backup &amp; Pemulihan"')
    expect(html).toContain('aria-expanded="false"')
    expect(html).toContain('lucide-circle-help')
    // Teks info tidak lagi tampil sebagai kotak info di badan modal.
    expect(html).not.toContain('Database dan seluruh berkas media dikemas')
  })
})
