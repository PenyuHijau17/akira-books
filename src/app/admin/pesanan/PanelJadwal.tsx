'use client'

// Panel jadwal pengambilan Minggu untuk halaman pesanan terpadu.
// Semua keputusan tetap divalidasi server; waktu ditampilkan dalam WIB.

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
import { labelStatusBukti, labelStatusJadwal, labelStatusPesanan } from '@/lib/pesanan'

type Usulan = {
  id: string
  jenis: string
  tanggalBaru: string
  alasan: string | null
  status: string
  createdAt: string
}

type Detail = {
  pesanan: any
  riwayat: Usulan[]
  grup: Array<{ id: string; orderNumber: string }>
  usulanTertunda: Usulan | null
}

function daftarAksi(pickupStatus: string, adaGrup: boolean): Array<{ value: string; label: string }> {
  const aksi: Array<{ value: string; label: string }> = [
    { value: 'SELESAIKAN', label: 'Selesaikan (buku diserahkan fisik)' },
  ]
  if (pickupStatus === 'MENUNGGU_KONFIRMASI') {
    aksi.push(
      { value: 'SETUJU_TANGGAL', label: 'Setujui tanggal customer' },
      { value: 'TOLAK_TANGGAL', label: 'Tolak tanggal customer (wajib alasan)' }
    )
  }
  if (pickupStatus === 'PERUBAHAN_MENUNGGU_PERSETUJUAN') {
    aksi.push(
      { value: 'SETUJU_PERUBAHAN', label: 'Setujui perubahan jadwal customer' },
      { value: 'TOLAK_PERUBAHAN', label: 'Tolak perubahan jadwal customer (wajib alasan)' }
    )
  }
  if (['DISETUJUI', 'TIDAK_HADIR', 'PERLU_TANGGAL_BARU'].includes(pickupStatus)) {
    aksi.push({ value: 'USUL_UBAH', label: 'Usulkan tanggal pengganti ke customer' })
  }
  if (pickupStatus === 'DISETUJUI') {
    aksi.push({ value: 'TANDAI_NO_SHOW', label: 'Tandai no-show setelah pukul 09.00 WIB' })
  }
  if (pickupStatus === 'TIDAK_HADIR') {
    aksi.push({
      value: 'PERPANJANG_TENGGAT_TAHAN',
      label: 'Perpanjang penahanan buku (wajib alasan & tenggat)',
    })
  }
  aksi.push({ value: 'GABUNG', label: 'Gabungkan jadwal beberapa pesanan' })
  if (adaGrup) aksi.push({ value: 'LEPAS_GABUNGAN', label: 'Lepaskan dari jadwal gabungan' })
  return aksi
}

const tanggal = (nilai: string) =>
  new Date(nilai).toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta',
    dateStyle: 'medium',
    timeStyle: 'short',
  })

const tanggalMinggu = (nilai: string) =>
  new Date(nilai).toLocaleDateString('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

export default function PanelJadwal({ orderId }: { orderId: string }) {
  const [detail, setDetail] = useState<Detail | null>(null)
  const [daftarMinggu, setDaftarMinggu] = useState<string[]>([])
  const [aksi, setAksi] = useState('')
  const [alasan, setAlasan] = useState('')
  const [tanggalUsulan, setTanggalUsulan] = useState('')
  const [tenggatTahan, setTenggatTahan] = useState('')
  const [orderIdsText, setOrderIdsText] = useState('')
  const [pesan, setPesan] = useState<{ jenis: 'success' | 'error'; teks: string } | null>(null)
  const [sedangMemuat, setSedangMemuat] = useState(true)
  const [sedangMemproses, setSedangMemproses] = useState(false)

  const muatDetail = useCallback(async () => {
    setSedangMemuat(true)
    try {
      const [detailRes, daftarRes] = await Promise.all([
        fetch(`/api/admin/jadwal/${encodeURIComponent(orderId)}`, { cache: 'no-store' }),
        fetch('/api/admin/jadwal', { cache: 'no-store' }),
      ])
      const isi = await detailRes.json()
      if (!detailRes.ok) throw new Error(isi?.error || 'Gagal memuat detail jadwal')
      setDetail(isi as Detail)
      if (daftarRes.ok) {
        const daftar = await daftarRes.json()
        setDaftarMinggu(Array.isArray(daftar?.daftarMinggu) ? daftar.daftarMinggu : [])
      }
      setAksi('')
      setAlasan('')
      setTanggalUsulan(isi?.pesanan?.pickupSundayDate ? String(isi.pesanan.pickupSundayDate).slice(0, 10) : '')
      setTenggatTahan('')
      setOrderIdsText(
        (isi?.grup || []).filter((g: any) => g.id !== orderId).map((g: any) => g.id).join(', ')
      )
    } catch (error: any) {
      setPesan({ jenis: 'error', teks: error?.message || 'Gagal memuat detail jadwal' })
      setDetail(null)
    } finally {
      setSedangMemuat(false)
    }
  }, [orderId])

  useEffect(() => {
    void muatDetail()
  }, [muatDetail])

  async function kirimKeputusan() {
    if (!aksi) {
      setPesan({ jenis: 'error', teks: 'Pilih tindakan terlebih dahulu' })
      return
    }
    if (
      ['TOLAK_TANGGAL', 'TOLAK_PERUBAHAN', 'USUL_UBAH', 'PERPANJANG_TENGGAT_TAHAN'].includes(aksi) &&
      alasan.trim().length < 3
    ) {
      setPesan({ jenis: 'error', teks: 'Alasan wajib diisi minimal 3 karakter' })
      return
    }
    if (['USUL_UBAH', 'GABUNG'].includes(aksi) && !tanggalUsulan) {
      setPesan({ jenis: 'error', teks: 'Pilih tanggal Minggu pengganti terlebih dahulu' })
      return
    }
    if (aksi === 'PERPANJANG_TENGGAT_TAHAN' && !tenggatTahan) {
      setPesan({ jenis: 'error', teks: 'Tenggat penahanan baru wajib diisi' })
      return
    }

    setSedangMemproses(true)
    setPesan(null)
    try {
      const body: Record<string, unknown> = { action: aksi, alasan }
      if (['USUL_UBAH', 'GABUNG'].includes(aksi)) body.pickupSundayDate = tanggalUsulan
      if (aksi === 'PERPANJANG_TENGGAT_TAHAN') body.tenggatBaru = new Date(tenggatTahan).toISOString()
      if (aksi === 'GABUNG') {
        const tambahan = orderIdsText.split(',').map((s) => s.trim()).filter(Boolean)
        body.orderIds = [...new Set([orderId, ...tambahan])]
      }
      const res = await fetch(`/api/admin/jadwal/${encodeURIComponent(orderId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const isi = await res.json()
      if (!res.ok) throw new Error(isi?.error || 'Tindakan jadwal gagal')
      setPesan({ jenis: 'success', teks: isi.pesan || 'Keputusan jadwal berhasil dicatat.' })
      setAlasan('')
      await muatDetail()
    } catch (error: any) {
      setPesan({ jenis: 'error', teks: error?.message || 'Tindakan jadwal gagal' })
    } finally {
      setSedangMemproses(false)
    }
  }

  const opsiAksi = detail
    ? daftarAksi(detail.pesanan.pickupStatus, Boolean(detail.pesanan.pickupGroupId))
    : []

  return (
    <Card>
      <CardHeader>
        <h3 className="m-0 text-base font-semibold text-[#4D372D]">Jadwal Pengambilan</h3>
      </CardHeader>
      <CardContent className="grid gap-3">
        {sedangMemuat ? (
          <p className="text-sm text-[#6B4F43]">Memuat jadwal pengambilan...</p>
        ) : !detail ? (
          <p className="text-sm text-[#7B2D26]">Detail jadwal tidak tersedia.</p>
        ) : (
          <>
            {pesan && (
              <AlertBanner type={pesan.jenis} title="Informasi" description={pesan.teks} />
            )}
            <div className="flex flex-wrap gap-2">
              <Badge variant="info">{labelStatusPesanan(detail.pesanan.orderStatus)}</Badge>
              <Badge variant="warning">{labelStatusJadwal(detail.pesanan.pickupStatus)}</Badge>
              <Badge variant="neutral">{labelStatusBukti(detail.pesanan.paymentProofStatus)}</Badge>
            </div>
            <p className="text-sm text-[#6B4F43]">
              Jadwal: {tanggalMinggu(detail.pesanan.pickupSundayDate)} · 09.00 WIB
            </p>
            {detail.pesanan.noShowAt && (
              <AlertBanner
                type="warning"
                title="No-show tercatat"
                description={
                  (detail.pesanan.noShowReason || 'Customer tidak hadir sebelum pukul 09.00 WIB.') +
                  (detail.pesanan.noShowHoldDeadline
                    ? ` Tenggat penahanan: ${tanggal(detail.pesanan.noShowHoldDeadline)} WIB.`
                    : '')
                }
              />
            )}
            {detail.usulanTertunda && (
              <AlertBanner
                type="info"
                title="Usulan menunggu keputusan"
                description={`${detail.usulanTertunda.jenis === 'USULAN_ADMIN' ? 'Usulan admin' : 'Pengajuan customer'}: ${tanggalMinggu(detail.usulanTertunda.tanggalBaru)}. Alasan: ${detail.usulanTertunda.alasan || '-'}`}
              />
            )}
            {detail.grup.length > 1 && (
              <p className="text-xs text-[#6B4F43]">
                Jadwal gabungan: {detail.grup.map((g) => g.orderNumber).join(', ')}
              </p>
            )}
            <Input
              as="select"
              label="Tindakan jadwal"
              value={aksi}
              onChange={(e) => setAksi(e.target.value)}
              options={[{ value: '', label: '-- Pilih tindakan --' }, ...opsiAksi]}
            />
            <Input
              as="textarea"
              label="Alasan (wajib untuk penolakan, usulan, dan perpanjangan penahanan)"
              rows={2}
              value={alasan}
              onChange={(e) => setAlasan(e.target.value)}
            />
            {['USUL_UBAH', 'GABUNG'].includes(aksi) && (
              <Input
                as="select"
                label="Tanggal Minggu pengganti"
                value={tanggalUsulan}
                onChange={(e) => setTanggalUsulan(e.target.value)}
                options={[
                  { value: '', label: '-- Pilih tanggal --' },
                  ...daftarMinggu.map((m) => ({ value: m, label: tanggalMinggu(m) })),
                ]}
              />
            )}
            {aksi === 'PERPANJANG_TENGGAT_TAHAN' && (
              <Input
                label="Tenggat penahanan baru"
                type="datetime-local"
                value={tenggatTahan}
                onChange={(e) => setTenggatTahan(e.target.value)}
              />
            )}
            {aksi === 'GABUNG' && (
              <Input
                label="ID pesanan lain milik customer yang sama (pisahkan dengan koma)"
                value={orderIdsText}
                onChange={(e) => setOrderIdsText(e.target.value)}
              />
            )}
            {detail.riwayat.length > 0 && (
              <div className="border-t border-[#D7CCC8] pt-3">
                <strong className="text-sm text-[#4D372D]">Riwayat Pengajuan Jadwal</strong>
                {detail.riwayat.map((item) => (
                  <p key={item.id} className="text-xs text-[#6B4F43]">
                    {tanggal(item.createdAt)} WIB · {item.jenis} · {item.status} ·{' '}
                    {tanggalMinggu(item.tanggalBaru)}
                    {item.alasan ? ` · ${item.alasan}` : ''}
                  </p>
                ))}
              </div>
            )}
          </>
        )}
      </CardContent>
      <CardFooter>
        <Button onClick={kirimKeputusan} isLoading={sedangMemproses} disabled={!detail || !aksi}>
          Kirim Keputusan Jadwal
        </Button>
      </CardFooter>
    </Card>
  )
}
