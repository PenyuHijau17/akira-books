'use client'

// Panel refund untuk halaman pesanan terpadu. Pengajuan dan persetujuan
// tetap dipisah; putusan akhir hanya Admin Utama (GR-02).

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
import { labelStatusPesanan } from '@/lib/pesanan'

type RingkasanRefund = {
  nominalDibayar: number
  totalDisetujui: number
  totalMenunggu: number
  sisa: number
  status: string
}

type RefundRecord = {
  id: string
  refundAmount: number
  reason: string
  status: string
  metode: string | null
  bukti: string | null
  approvedById: string | null
  refundedAt: string
}

type Detail = {
  pesanan: any
  refund: RefundRecord[]
  riwayat: Array<{ id: string; domain: string; oldStatus: string; newStatus: string; reason: string | null; createdAt: string }>
  ringkasanRefund: RingkasanRefund
  labelStatusRefund: string
}

const LABEL_METODE: Record<string, string> = {
  TRANSFER_BANK: 'Transfer Bank',
  TUNAI: 'Tunai',
  QRIS: 'QRIS',
  LAINNYA: 'Lainnya',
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

export default function PanelRefund({ orderId }: { orderId: string }) {
  const [detail, setDetail] = useState<Detail | null>(null)
  const [metode, setMetode] = useState<string[]>([])
  const [hakAkses, setHakAkses] = useState({ bisaAjukan: false, bisaMemproses: false })
  const [aksi, setAksi] = useState('AJUKAN')
  const [nominal, setNominal] = useState('')
  const [alasan, setAlasan] = useState('')
  const [metodeRefund, setMetodeRefund] = useState('TRANSFER_BANK')
  const [bukti, setBukti] = useState('')
  const [catatan, setCatatan] = useState('')
  const [refundId, setRefundId] = useState('')
  const [pesan, setPesan] = useState<{ jenis: 'success' | 'error'; teks: string } | null>(null)
  const [sedangMemuat, setSedangMemuat] = useState(true)
  const [sedangMemproses, setSedangMemproses] = useState(false)

  const muatDetail = useCallback(async () => {
    setSedangMemuat(true)
    try {
      const [detailRes, daftarRes] = await Promise.all([
        fetch(`/api/admin/refund/${encodeURIComponent(orderId)}`, { cache: 'no-store' }),
        fetch('/api/admin/refund', { cache: 'no-store' }),
      ])
      const isi = await detailRes.json()
      if (!detailRes.ok) throw new Error(isi?.error || 'Gagal memuat detail refund')
      setDetail(isi as Detail)
      if (daftarRes.ok) {
        const daftar = await daftarRes.json()
        setMetode(Array.isArray(daftar?.metode) ? daftar.metode : [])
        setHakAkses(daftar?.hakAkses || { bisaAjukan: false, bisaMemproses: false })
      }
      setAksi('AJUKAN')
      setNominal(String(isi?.ringkasanRefund?.sisa ?? ''))
      setAlasan('')
      setBukti('')
      setCatatan('')
      const menunggu = (isi.refund || []).find(
        (r: RefundRecord) => r.status === 'MENUNGGU_PERSETUJUAN'
      )
      setRefundId(menunggu?.id || '')
    } catch (error: any) {
      setPesan({ jenis: 'error', teks: error?.message || 'Gagal memuat detail refund' })
      setDetail(null)
    } finally {
      setSedangMemuat(false)
    }
  }, [orderId])

  useEffect(() => {
    void muatDetail()
  }, [muatDetail])

  async function kirimAksi() {
    if (!detail) return
    if (alasan.trim().length < 3) {
      setPesan({ jenis: 'error', teks: 'Alasan wajib diisi minimal 3 karakter' })
      return
    }
    if (aksi === 'AJUKAN' && (!nominal || Number(nominal) <= 0)) {
      setPesan({ jenis: 'error', teks: 'Nominal refund harus bilangan bulat positif' })
      return
    }
    setSedangMemproses(true)
    setPesan(null)
    try {
      const res = await fetch(`/api/admin/refund/${encodeURIComponent(orderId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: aksi,
          nominal: Number(nominal),
          alasan,
          metode: metodeRefund,
          bukti,
          catatan,
          refundId,
        }),
      })
      const isi = await res.json()
      if (!res.ok) throw new Error(isi?.error || 'Pemrosesan refund gagal')
      setPesan({ jenis: 'success', teks: isi.pesan || 'Refund berhasil diproses.' })
      setAlasan('')
      await muatDetail()
    } catch (error: any) {
      setPesan({ jenis: 'error', teks: error?.message || 'Pemrosesan refund gagal' })
    } finally {
      setSedangMemproses(false)
    }
  }

  const opsiAksi = [
    ...(hakAkses.bisaAjukan ? [{ value: 'AJUKAN', label: 'Ajukan refund baru' }] : []),
    ...(hakAkses.bisaMemproses
      ? [
          { value: 'SETUJUI', label: 'Setujui pengajuan (Admin Utama)' },
          { value: 'TOLAK', label: 'Tolak pengajuan (Admin Utama)' },
        ]
      : []),
  ]

  return (
    <Card>
      <CardHeader>
        <h3 className="m-0 text-base font-semibold text-[#4D372D]">Pengembalian Dana (Refund)</h3>
      </CardHeader>
      <CardContent className="grid gap-3">
        {sedangMemuat ? (
          <p className="text-sm text-[#6B4F43]">Memuat data refund...</p>
        ) : !detail ? (
          <p className="text-sm text-[#7B2D26]">Detail refund tidak tersedia.</p>
        ) : (
          <>
            {pesan && (
              <AlertBanner type={pesan.jenis} title="Informasi" description={pesan.teks} />
            )}
            <div className="flex flex-wrap gap-2">
              <Badge variant="warning">{detail.labelStatusRefund}</Badge>
              <Badge variant="neutral">{labelStatusPesanan(detail.pesanan.orderStatus)}</Badge>
            </div>
            <p className="text-xs text-[#6B4F43]">
              Nominal dibayar: {rupiah(detail.ringkasanRefund?.nominalDibayar || 0)} · Disetujui{' '}
              {rupiah(detail.ringkasanRefund?.totalDisetujui || 0)} · Menunggu{' '}
              {rupiah(detail.ringkasanRefund?.totalMenunggu || 0)} · Sisa{' '}
              {rupiah(detail.ringkasanRefund?.sisa || 0)}
            </p>
            {detail.pesanan.cancelReason && (
              <AlertBanner type="info" title="Alasan pembatalan" description={detail.pesanan.cancelReason} />
            )}
            <div className="border-t border-[#D7CCC8] pt-3">
              <strong className="text-sm text-[#4D372D]">Riwayat Refund</strong>
              {detail.refund.length === 0 && (
                <p className="text-xs text-[#6B4F43]">Belum ada catatan refund.</p>
              )}
              {detail.refund.map((item) => (
                <p key={item.id} className="text-xs text-[#6B4F43]">
                  {tanggal(item.refundedAt)} WIB · {rupiah(item.refundAmount)} · {item.status} ·{' '}
                  {item.metode ? LABEL_METODE[item.metode] || item.metode : 'metode belum diisi'}
                  {item.bukti ? ` · bukti: ${item.bukti}` : ''}
                  {item.approvedById ? ' · disetujui Admin Utama' : ''}
                  {item.reason ? ` · ${item.reason}` : ''}
                </p>
              ))}
            </div>
            <Input
              as="select"
              label="Tindakan refund"
              value={aksi}
              onChange={(e) => setAksi(e.target.value)}
              options={opsiAksi}
            />
            {aksi === 'AJUKAN' && (
              <>
                <Input
                  label="Nominal refund (Rupiah)"
                  type="number"
                  min={1}
                  value={nominal}
                  onChange={(e) => setNominal(e.target.value)}
                  helperText={`Sisa yang dapat diajukan: ${rupiah(detail.ringkasanRefund?.sisa || 0)}`}
                />
                <Input
                  as="select"
                  label="Metode pengembalian"
                  value={metodeRefund}
                  onChange={(e) => setMetodeRefund(e.target.value)}
                  options={metode.map((m) => ({ value: m, label: LABEL_METODE[m] || m }))}
                />
              </>
            )}
            {aksi === 'SETUJUI' &&
              detail.refund.some((r) => r.status === 'MENUNGGU_PERSETUJUAN') && (
                <Input
                  as="select"
                  label="Pengajuan yang diproses"
                  value={refundId}
                  onChange={(e) => setRefundId(e.target.value)}
                  options={[
                    { value: '', label: '-- Pengajuan terlama --' },
                    ...detail.refund
                      .filter((r) => r.status === 'MENUNGGU_PERSETUJUAN')
                      .map((r) => ({
                        value: r.id,
                        label: `${rupiah(r.refundAmount)} · ${tanggal(r.refundedAt)} WIB`,
                      })),
                  ]}
                />
              )}
            {aksi === 'SETUJUI' && (
              <>
                <Input
                  as="select"
                  label="Metode pengembalian yang digunakan"
                  value={metodeRefund}
                  onChange={(e) => setMetodeRefund(e.target.value)}
                  options={metode.map((m) => ({ value: m, label: LABEL_METODE[m] || m }))}
                />
                <Input
                  label="Bukti proses (nomor referensi/transaksi)"
                  value={bukti}
                  onChange={(e) => setBukti(e.target.value)}
                />
              </>
            )}
            <Input
              as="textarea"
              label="Alasan / catatan (wajib, minimal 3 karakter)"
              rows={2}
              value={alasan}
              onChange={(e) => setAlasan(e.target.value)}
            />
            <Input
              as="textarea"
              label="Catatan tambahan (opsional)"
              rows={2}
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
            />
          </>
        )}
      </CardContent>
      <CardFooter>
        <Button onClick={kirimAksi} isLoading={sedangMemproses} disabled={!detail || opsiAksi.length === 0}>
          Kirim Proses Refund
        </Button>
      </CardFooter>
    </Card>
  )
}
