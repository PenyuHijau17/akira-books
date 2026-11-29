'use client'

// Panel pembatalan & koreksi Selesai untuk halaman pesanan terpadu.
// GR-06: seluruh keputusan tercatat di audit append-only oleh server.

import { useCallback, useEffect, useState } from 'react'
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  Input,
} from '@/components/ui'
import { labelStatusBukti, labelStatusPesanan, labelStatusRefund } from '@/lib/pesanan'

type RingkasanRefund = {
  nominalDibayar: number
  totalDisetujui: number
  totalMenunggu: number
  sisa: number
  status: string
}

type Detail = {
  pesanan: any
  items: Array<{ id: string; snapshotTitle: string; quantity: number; subtotal: number }>
  riwayat: Array<{ id: string; domain: string; oldStatus: string; newStatus: string; reason: string | null; createdAt: string }>
  refund: any[]
  ringkasanRefund: RingkasanRefund
  statusSebelumSelesai: string | null
  hakAkses: { bisaBatalkan: boolean; bisaKoreksi: boolean; butuhAlasanTambahan: boolean }
}

const rupiah = (nilai: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(nilai || 0)

const tanggal = (nilai: string) =>
  new Date(nilai).toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta',
    dateStyle: 'medium',
    timeStyle: 'short',
  })

export default function PanelPembatalan({ orderId }: { orderId: string }) {
  const [detail, setDetail] = useState<Detail | null>(null)
  const [aksi, setAksi] = useState('BATALKAN')
  const [alasan, setAlasan] = useState('')
  const [alasanTambahan, setAlasanTambahan] = useState('')
  const [pesan, setPesan] = useState<{ jenis: 'success' | 'error'; teks: string } | null>(null)
  const [sedangMemuat, setSedangMemuat] = useState(true)
  const [sedangMemproses, setSedangMemproses] = useState(false)

  const muatDetail = useCallback(async () => {
    setSedangMemuat(true)
    try {
      const res = await fetch(`/api/admin/pembatalan/${encodeURIComponent(orderId)}`, {
        cache: 'no-store',
      })
      const isi = await res.json()
      if (!res.ok) throw new Error(isi?.error || 'Gagal memuat detail pembatalan')
      setDetail(isi as Detail)
      setAksi('BATALKAN')
      setAlasan('')
      setAlasanTambahan('')
    } catch (error: any) {
      setPesan({ jenis: 'error', teks: error?.message || 'Gagal memuat detail pembatalan' })
      setDetail(null)
    } finally {
      setSedangMemuat(false)
    }
  }, [orderId])

  useEffect(() => {
    void muatDetail()
  }, [muatDetail])

  async function kirimKeputusan() {
    if (!detail) return
    if (alasan.trim().length < 3) {
      setPesan({ jenis: 'error', teks: 'Alasan wajib diisi minimal 3 karakter' })
      return
    }
    if (
      aksi === 'BATALKAN' &&
      detail.hakAkses.butuhAlasanTambahan &&
      alasanTambahan.trim().length < 3
    ) {
      setPesan({
        jenis: 'error',
        teks: 'Admin Utama tunggal wajib mengisi alasan tambahan untuk pembatalan pesanan lunas',
      })
      return
    }
    setSedangMemproses(true)
    setPesan(null)
    try {
      const res = await fetch(`/api/admin/pembatalan/${encodeURIComponent(orderId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: aksi, alasan, alasanTambahan }),
      })
      const isi = await res.json()
      if (!res.ok) throw new Error(isi?.error || 'Keputusan pembatalan gagal')
      setPesan({ jenis: 'success', teks: isi.pesan || 'Keputusan berhasil dicatat.' })
      setAlasan('')
      setAlasanTambahan('')
      await muatDetail()
    } catch (error: any) {
      setPesan({ jenis: 'error', teks: error?.message || 'Keputusan pembatalan gagal' })
    } finally {
      setSedangMemproses(false)
    }
  }

  const opsiAksi = detail
    ? [
        ...(detail.hakAkses.bisaBatalkan
          ? [{ value: 'BATALKAN', label: 'Batalkan pesanan (final)' }]
          : []),
        ...(detail.hakAkses.bisaKoreksi && detail.pesanan.orderStatus === 'SELESAI'
          ? [
              {
                value: 'KOREKSI_SELESAI',
                label: `Koreksi Selesai ke ${detail.statusSebelumSelesai || 'status riwayat'}`,
              },
            ]
          : []),
      ]
    : []

  return (
    <Card>
      <CardHeader>
        <h3 className="m-0 text-base font-semibold text-[#4D372D]">Pembatalan Pesanan</h3>
      </CardHeader>
      <CardContent className="grid gap-3">
        {sedangMemuat ? (
          <p className="text-sm text-[#6B4F43]">Memuat data pembatalan...</p>
        ) : !detail ? (
          <p className="text-sm text-[#7B2D26]">Detail pembatalan tidak tersedia.</p>
        ) : (
          <>
            {pesan && (
              <AlertBanner type={pesan.jenis} title="Informasi" description={pesan.teks} />
            )}
            <div className="flex flex-wrap gap-2">
              <Badge variant="warning">{labelStatusPesanan(detail.pesanan.orderStatus)}</Badge>
              <Badge variant="neutral">{labelStatusRefund(detail.pesanan.refundStatus)}</Badge>
            </div>
            <p className="text-sm text-[#6B4F43]">
              Pembayaran: {labelStatusBukti(detail.pesanan.paymentProofStatus)} ·{' '}
              {detail.pesanan.paidAt ? `Lunas ${tanggal(detail.pesanan.paidAt)} WIB` : 'Belum lunas'}
            </p>
            {detail.pesanan.cancelledAt && (
              <AlertBanner
                type="warning"
                title="Pesanan sudah dibatalkan"
                description={`Dibatalkan oleh ${detail.pesanan.cancelledByRole || '-'} pada ${tanggal(detail.pesanan.cancelledAt)} WIB. Alasan: ${detail.pesanan.cancelReason || '-'}${detail.pesanan.cancelReasonTambahan ? ` · Tambahan: ${detail.pesanan.cancelReasonTambahan}` : ''}`}
              />
            )}
            {detail.pesanan.orderStatus === 'SELESAI' && (
              <AlertBanner
                type="info"
                title="Koreksi status Selesai"
                description={
                  detail.statusSebelumSelesai
                    ? `Status akan dikembalikan ke ${detail.statusSebelumSelesai} sesuai riwayat. Stok dikembalikan dalam satu transaksi.`
                    : 'Riwayat transisi ke Selesai tidak ditemukan, sehingga koreksi tidak dapat dilakukan.'
                }
              />
            )}
            <div className="border-t border-[#D7CCC8] pt-3">
              <strong className="text-sm text-[#4D372D]">Item Pesanan</strong>
              {detail.items.map((item) => (
                <p key={item.id} className="text-xs text-[#6B4F43]">
                  {item.snapshotTitle} · {item.quantity} eksemplar · {rupiah(item.subtotal)}
                </p>
              ))}
            </div>
            <p className="text-xs text-[#6B4F43]">
              Nominal dibayar: {rupiah(detail.ringkasanRefund?.nominalDibayar || 0)} · Sudah refund{' '}
              {rupiah(detail.ringkasanRefund?.totalDisetujui || 0)} · Menunggu{' '}
              {rupiah(detail.ringkasanRefund?.totalMenunggu || 0)} · Sisa{' '}
              {rupiah(detail.ringkasanRefund?.sisa || 0)}
            </p>
            {detail.riwayat.length > 0 && (
              <div className="border-t border-[#D7CCC8] pt-3">
                <strong className="text-sm text-[#4D372D]">Riwayat Status</strong>
                {detail.riwayat.slice(0, 8).map((item) => (
                  <p key={item.id} className="text-xs text-[#6B4F43]">
                    {tanggal(item.createdAt)} WIB · {item.domain}: {item.oldStatus} → {item.newStatus}
                    {item.reason ? ` · ${item.reason}` : ''}
                  </p>
                ))}
              </div>
            )}
            {opsiAksi.length > 0 && (
              <>
                <Input
                  as="select"
                  label="Tindakan pembatalan"
                  value={aksi}
                  onChange={(e) => setAksi(e.target.value)}
                  options={opsiAksi}
                />
                <Input
                  as="textarea"
                  label="Alasan (wajib, minimal 3 karakter)"
                  rows={2}
                  value={alasan}
                  onChange={(e) => setAlasan(e.target.value)}
                />
                {aksi === 'BATALKAN' && detail.hakAkses.butuhAlasanTambahan && (
                  <Input
                    as="textarea"
                    label="Alasan tambahan Admin Utama tunggal (wajib untuk pesanan lunas)"
                    rows={2}
                    value={alasanTambahan}
                    onChange={(e) => setAlasanTambahan(e.target.value)}
                  />
                )}
              </>
            )}
          </>
        )}
      </CardContent>
      <CardFooter>
        {opsiAksi.length > 0 && (
          <Button variant="danger" onClick={kirimKeputusan} isLoading={sedangMemproses}>
            Kirim Keputusan Pembatalan
          </Button>
        )}
      </CardFooter>
    </Card>
  )
}
