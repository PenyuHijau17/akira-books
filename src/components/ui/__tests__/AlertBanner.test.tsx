import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { AlertBanner } from '@/components/ui/AlertBanner'

describe('AlertBanner', () => {
  it('merender pesan sukses dengan autoDismissMs dan tombol tutup manual', () => {
    const html = renderToStaticMarkup(
      <AlertBanner
        type="success"
        title="Berhasil"
        description="Jadwal berhasil diproses."
        autoDismissMs={3500}
        onClose={() => {}}
      />
    )

    expect(html).toContain('role="status"')
    expect(html).toContain('Berhasil')
    expect(html).toContain('Jadwal berhasil diproses.')
    expect(html).toContain('aria-label="Tutup notifikasi"')
    expect(html).toContain('transition-all duration-300')
  })

  it('tidak menampilkan tombol tutup pada banner status permanen', () => {
    const html = renderToStaticMarkup(
      <AlertBanner
        type="info"
        title="Pesanan selesai"
        description="Buku sudah diserahkan."
      />
    )

    expect(html).toContain('Pesanan selesai')
    expect(html).not.toContain('aria-label="Tutup notifikasi"')
  })
})
