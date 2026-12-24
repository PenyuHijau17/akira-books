import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { ModalAkunPembeli } from '@/components/admin/ModalAkunPembeli'

const pembeliContoh = {
  pembeliId: 'u-1',
  nama: 'Ani Lestari',
  email: 'ani@example.com',
  jumlahTransaksi: 3,
  totalUnit: 5,
  totalNominal: 350_000,
}

describe('ModalAkunPembeli', () => {
  it('tidak merender apa pun saat tertutup', () => {
    const html = renderToStaticMarkup(
      <ModalAkunPembeli terbuka={false} pembeli={pembeliContoh} onTutup={() => {}} />
    )
    expect(html).toBe('')
  })

  it('menampilkan identitas dan ringkasan pembeli saat terbuka', () => {
    const html = renderToStaticMarkup(
      <ModalAkunPembeli terbuka pembeli={pembeliContoh} onTutup={() => {}} />
    )

    expect(html).toContain('role="dialog"')
    expect(html).toContain('Akun Pembeli — Ani Lestari')
    expect(html).toContain('ani@example.com')
    expect(html).toContain('Total Pembelian')
    expect(html).toContain('Memuat info akun...')
    expect(html).toContain('Memuat ringkasan akun pembeli...')
  })
})
