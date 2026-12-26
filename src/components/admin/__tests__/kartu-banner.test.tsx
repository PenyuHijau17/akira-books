import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { KartuBanner, type BannerAdmin } from '@/components/admin/KartuBanner'

function banner(ubah: Partial<BannerAdmin> = {}): BannerAdmin {
  return {
    id: 'b1',
    title: 'Promo Akhir Tahun',
    description: 'Deskripsi singkat banner toko.',
    imageUrl: 'https://contoh.id/banner.jpg',
    url: 'https://contoh.id/promo',
    sortOrder: 1,
    status: 'PENDING',
    submittedById: 'u1',
    ...ubah,
  }
}

function render(b: BannerAdmin, peran: string | null = 'ADMIN_UTAMA') {
  return renderToStaticMarkup(
    <KartuBanner
      banner={b}
      peran={peran}
      onAksi={() => {}}
      onHapus={() => {}}
    />
  )
}

describe('KartuBanner — tampilan kartu banner di modal', () => {
  it('mengganti data URL gambar dengan label "Gambar unggahan lokal"', () => {
    const html = render(
      banner({ imageUrl: `data:image/png;base64,${'A'.repeat(2048)}` })
    )
    const tanpaGambar = html.replace(/<img[^>]*>/g, '')

    expect(tanpaGambar).toContain('Gambar unggahan lokal')
    expect(tanpaGambar).not.toContain('data:image/')
  })

  it('membatasi URL dan teks panjang dengan truncate/line-clamp di dalam kartu', () => {
    const html = render(
      banner({
        title: 'Judul '.repeat(30),
        description: 'Deskripsi panjang '.repeat(30),
        url: `https://contoh.id/${'segmen-panjang/'.repeat(20)}`,
      })
    )

    expect(html).toContain('overflow-hidden')
    expect(html).toContain('min-w-0')
    expect(html).toContain('truncate')
    expect(html).toContain('line-clamp-2')
  })

  it('menampilkan aksi sesuai peran dan status', () => {
    expect(render(banner({ status: 'PENDING' }))).toContain('Setujui')
    expect(render(banner({ status: 'PENDING' }))).toContain('Tolak')
    expect(render(banner({ status: 'INACTIVE' }))).toContain('Aktifkan')
    expect(render(banner({ status: 'ACTIVE' }))).toContain('Nonaktifkan')

    const biasa = render(banner({ status: 'PENDING' }), 'ADMIN_BIASA')
    expect(biasa).toContain('Batalkan')
    expect(biasa).toContain('Diajukan oleh Anda')
    expect(biasa).not.toContain('Setujui')
  })

  it('menampilkan tombol Edit khusus Admin Utama', () => {
    expect(render(banner({ status: 'INACTIVE' }))).toContain('>Edit</span></button>')
    expect(render(banner({ status: 'ACTIVE' }))).toContain('>Edit</span></button>')
    expect(render(banner({ status: 'PENDING' }), 'ADMIN_BIASA')).not.toContain(
      '>Edit</span></button>'
    )
  })

  it('Banner Utama menampilkan label khusus, dapat diedit, tanpa tombol Nonaktifkan/Hapus', () => {
    const html = render(
      banner({
        id: 'banner-hero-utama',
        imageUrl: 'default:hero',
        status: 'ACTIVE',
      })
    )

    expect(html).toContain('Banner Utama')
    expect(html).toContain('Latar gradien bawaan (Banner Utama)')
    expect(html).toContain('>Edit</span></button>')
    expect(html).not.toContain('>Nonaktifkan</span></button>')
    expect(html).not.toContain('>Hapus</span></button>')
  })
})
