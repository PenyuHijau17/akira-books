'use client'

// Panel pembatalan untuk halaman pesanan terpadu.
// Keputusan utama cukup dua tombol: Konfirmasi dan Tolak. Penolakan baru
// memunculkan alasan wajib. Setelah keputusan tercatat, tombol dihapus dan
// badge "Keputusan sudah disimpan" ditampilkan. GR-06: seluruh keputusan
// tercatat di audit append-only oleh server.

import { useCallback, useEffect, useState } from 'react'
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  Input,
  NoticeBox,
} from '@/components/ui'
import { labelStatusBukti, labelStatusPesanan, labelStatusRefund } from '@/lib/pesanan'
import {
  keputusanPembatalanTersimpan,
  labelKeputusanTersimpan,
  statusKeputusanPembatalan,
  validasiAlasanPenolakanPembatalan,
} from '@/lib/keputusanAdminPesanan'

type RingkasanRefund = {
  nominalDibayar: number
  totalDisetujui: number
  totalMenunggu: number
  sisa: number
  status: string
}

type Riwayat = {
  id: string
  domain: string
  oldStatus: string
  newStatus: string
  reason: string | null
  createdAt: string
}

type Detail = {
  pesanan: any
  items: Array<{ id: string; snapshotTitle: string; quantity: number; subtotal: number }>
  riwayat: Riwayat[]
  refund: any[]
  ringkasanRefund: RingkasanRefund
  statusSebelumSelesai: string | null
  hakAkses: { bisaBatalkan: boolean; bisaKoreksi: boolean; butuhAlasanTambahan: boolean }
}

type Props = {
  orderId: string
  onKeputusanTersimpan?: () => void
}

type ModeKeputusan = 'idle' | 'menolak' | 'mengonfirmasi'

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

const teks = (nilai: unknown) => (typeof nilai === 'string' ? nilai.trim() : '')

export default function PanelPembatalan({ orderId, onKeputusanTersimpan }: Props) {
  const [detail, setDetail] = useState<Detail | null>(null)
  const [mode, setMode] = useState<ModeKeputusan>('idle')
  const [alasanPenolakan, setAlasanPenolakan] = useState('')
  const [alasanKonfirmasi, setAlasanKonfirmasi] = useState('')
  const [alasanTambahan, setAlasanTambahan] = useState('')
  const [alasanKoreksi, setAlasanKoreksi] = useState('')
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
      setMode('idle')
      setAlasanPenolakan('')
      setAlasanKonfirmasi('')
      setAlasanTambahan('')
      setAlasanKoreksi('')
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

  async function kirim(body: Record<string, unknown>) {
    setSedangMemproses(true)
    setPesan(null)
    try {
      const res = await fetch(`/api/admin/pembatalan/${encodeURIComponent(orderId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const isi = await res.json()
      if (!res.ok) throw new Error(isi?.error || 'Keputusan pembatalan gagal')
      setPesan({ jenis: 'success', teks: isi.pesan || 'Keputusan berhasil dicatat.' })
      await muatDetail()
      onKeputusanTersimpan?.()
    } catch (error: any) {
      setPesan({ jenis: 'error', teks: error?.message || 'Keputusan pembatalan gagal' })
    } finally {
      setSedangMemproses(false)
    }
  }

  function mulaiKonfirmasi() {
    if (!detail) return
    // Semua keputusan pembatalan juga mengikuti pola lokal: pilih dahulu,
    // baru kirim lewat tombol di dalam formulir. Tidak ada API saat mengklik
    // Konfirmasi/Tolak.
    setMode('mengonfirmasi')
    setPesan(null)
  }

  async function simpanKonfirmasi() {
    if (!detail) return
    const alasan = teks(detail.pesanan.cancelReason) || alasanKonfirmasi.trim()
    if (alasan.length < 3) {
      setPesan({ jenis: 'error', teks: 'Alasan pembatalan wajib diisi minimal 3 karakter' })
      return
    }
    if (detail.hakAkses.butuhAlasanTambahan && alasanTambahan.trim().length < 3) {
      setPesan({
        jenis: 'error',
        teks: 'Admin Utama tunggal wajib mengisi alasan tambahan untuk pembatalan pesanan lunas',
      })
      return
    }
    await kirim({
      action: 'BATALKAN',
      alasan,
      alasanTambahan: detail.hakAkses.butuhAlasanTambahan ? alasanTambahan.trim() : '',
    })
  }

  async function simpanPenolakan() {
    const cek = validasiAlasanPenolakanPembatalan(alasanPenolakan)
    if (!cek.valid) {
      setPesan({ jenis: 'error', teks: cek.alasan || 'Alasan penolakan wajib diisi' })
      return
    }
    await kirim({ action: 'TOLAK_PEMBATALAN', alasan: alasanPenolakan.trim() })
  }

  async function kirimKoreksi() {
    if (alasanKoreksi.trim().length < 3) {
      setPesan({ jenis: 'error', teks: 'Alasan koreksi wajib diisi minimal 3 karakter' })
      return
    }
    await kirim({ action: 'KOREKSI_SELESAI', alasan: alasanKoreksi.trim() })
  }

  const keputusan = detail ? keputusanPembatalanTersimpan(detail) : null
  const labelTersimpan = keputusan ? labelKeputusanTersimpan(keputusan) : null
  const statusKeputusan = detail
    ? statusKeputusanPembatalan(detail, Boolean(detail.hakAkses.bisaBatalkan))
    : 'TIDAK_AKTIF'
  const alasanPengajuan = detail ? teks(detail.pesanan.cancelReason) : ''
  const bisaKoreksi = Boolean(detail?.hakAkses.bisaKoreksi && detail.pesanan.orderStatus === 'SELESAI')

  function batalPilih() {
    setMode('idle')
    setAlasanPenolakan('')
    setAlasanKonfirmasi('')
    setAlasanTambahan('')
    setPesan(null)
  }

  return (
    <Card>
      <CardHeader>
        <h3 className="m-0 text-base font-semibold text-[var(--text-primary)]">Pembatalan Pesanan</h3>
      </CardHeader>
      <CardContent className="grid gap-3">
        {sedangMemuat ? (
          <p className="text-sm text-[var(--text-secondary)]">Memuat data pembatalan...</p>
        ) : !detail ? (
          <p className="text-sm text-[var(--status-danger-text)]">Detail pembatalan tidak tersedia.</p>
        ) : (
          <>
            {pesan && (
              <AlertBanner
                type={pesan.jenis}
                title="Informasi"
                description={pesan.teks}
                autoDismissMs={pesan.jenis === 'success' ? 3500 : undefined}
                onClose={() => setPesan(null)}
              />
            )}
            <AlertBanner
              type="info"
              title="Pengembalian dana"
              description="Panel pengembalian dana tidak tersedia di halaman ini. Pembeli mengurus refund dengan menghubungi Admin Utama melalui WhatsApp."
            />
            <div className="flex flex-wrap gap-2">
              <Badge variant="warning">{labelStatusPesanan(detail.pesanan.orderStatus)}</Badge>
              <Badge variant="neutral">{labelStatusRefund(detail.pesanan.refundStatus)}</Badge>
            </div>
            <p className="text-sm text-[var(--text-secondary)]">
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

            {statusKeputusan === 'TERSIMPAN' && labelTersimpan && (
              <Badge variant={keputusan?.jenis === 'DITOLAK' ? 'danger' : 'success'}>
                {labelTersimpan}
              </Badge>
            )}
            {statusKeputusan === 'MENUNGGU_PIHAK_LAIN' && (
              <AlertBanner
                type="info"
                title="Keputusan pembatalan tidak tersedia"
                description="Hanya Admin Utama yang dapat membatalkan pesanan yang sudah lunas."
              />
            )}

            {statusKeputusan === 'MENUNGGU' && (
              <div className="flex flex-wrap gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                {mode === 'idle' && (
                  <>
                    <span className="w-full text-xs font-semibold text-[var(--text-primary)]">
                      Pilih salah satu keputusan:
                    </span>
                    <Button onClick={mulaiKonfirmasi} disabled={sedangMemproses}>
                      Konfirmasi
                    </Button>
                    <Button
                      variant="danger"
                      onClick={() => {
                        setMode('menolak')
                        setPesan(null)
                      }}
                      disabled={sedangMemproses}
                    >
                      Tolak
                    </Button>
                  </>
                )}
                {mode === 'mengonfirmasi' && (
                  <>
                    {!alasanPengajuan && (
                      <Input
                        as="textarea"
                        label="Alasan Pembatalan (wajib, minimal 3 karakter)"
                        rows={2}
                        value={alasanKonfirmasi}
                        onChange={(e) => setAlasanKonfirmasi(e.target.value)}
                      />
                    )}
                    {detail.hakAkses.butuhAlasanTambahan && (
                      <Input
                        as="textarea"
                        label="Alasan tambahan Admin Utama tunggal (wajib untuk pesanan lunas)"
                        rows={2}
                        value={alasanTambahan}
                        onChange={(e) => setAlasanTambahan(e.target.value)}
                      />
                    )}
                    <div className="flex w-full flex-wrap gap-2">
                      <Button
                        onClick={() => void simpanKonfirmasi()}
                        isLoading={sedangMemproses}
                      >
                        Simpan Konfirmasi
                      </Button>
                      <Button variant="secondary" onClick={batalPilih} disabled={sedangMemproses}>
                        Batal Pilih
                      </Button>
                    </div>
                  </>
                )}
                {mode === 'menolak' && (
                  <>
                    <Input
                      as="textarea"
                      label="Alasan Menolak (wajib, minimal 3 karakter)"
                      rows={2}
                      value={alasanPenolakan}
                      onChange={(e) => setAlasanPenolakan(e.target.value)}
                    />
                    <div className="flex w-full flex-wrap gap-2">
                      <Button
                        variant="danger"
                        onClick={() => void simpanPenolakan()}
                        isLoading={sedangMemproses}
                      >
                        Simpan Penolakan
                      </Button>
                      <Button variant="secondary" onClick={batalPilih} disabled={sedangMemproses}>
                        Batal Pilih
                      </Button>
                    </div>
                  </>
                )}
              </div>
            )}

            <div className="border-t border-[var(--border-subtle)] pt-3">
              <strong className="text-sm text-[var(--text-primary)]">Item Pesanan</strong>
              {detail.items.map((item) => (
                <p key={item.id} className="text-xs text-[var(--text-secondary)]">
                  {item.snapshotTitle} · {item.quantity} eksemplar · {rupiah(item.subtotal)}
                </p>
              ))}
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Nominal dibayar: {rupiah(detail.ringkasanRefund?.nominalDibayar || 0)} · Sudah refund{' '}
              {rupiah(detail.ringkasanRefund?.totalDisetujui || 0)} · Menunggu{' '}
              {rupiah(detail.ringkasanRefund?.totalMenunggu || 0)} · Sisa{' '}
              {rupiah(detail.ringkasanRefund?.sisa || 0)}
            </p>
            {detail.riwayat.length > 0 && (
              <div className="border-t border-[var(--border-subtle)] pt-3">
                <strong className="text-sm text-[var(--text-primary)]">Riwayat Status</strong>
                {detail.riwayat.slice(0, 8).map((item) => (
                  <p key={item.id} className="text-xs text-[var(--text-secondary)]">
                    {tanggal(item.createdAt)} WIB · {item.domain}: {item.oldStatus} → {item.newStatus}
                    {item.reason ? ` · ${item.reason}` : ''}
                  </p>
                ))}
              </div>
            )}

            {bisaKoreksi && (
              <details className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                <summary className="cursor-pointer px-3 py-2 text-sm font-semibold text-[var(--text-primary)]">
                  Koreksi status Selesai (Admin Utama)
                </summary>
                <div className="grid gap-3 border-t border-[var(--border-subtle)] p-3">
                  <NoticeBox variant="warning" style={{ fontSize: '0.75rem' }}>
                    {detail.statusSebelumSelesai
                      ? `Status akan dikembalikan ke ${detail.statusSebelumSelesai} sesuai riwayat. Stok dikembalikan dalam satu transaksi.`
                      : 'Riwayat transisi ke Selesai tidak ditemukan, sehingga koreksi tidak dapat dilakukan.'}
                  </NoticeBox>
                  <Input
                    as="textarea"
                    label="Alasan koreksi (wajib, minimal 3 karakter)"
                    rows={2}
                    value={alasanKoreksi}
                    onChange={(e) => setAlasanKoreksi(e.target.value)}
                  />
                  <Button onClick={() => void kirimKoreksi()} isLoading={sedangMemproses}>
                    Kirim Koreksi Selesai
                  </Button>
                </div>
              </details>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}
