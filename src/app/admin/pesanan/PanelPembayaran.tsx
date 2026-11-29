'use client'

// Panel verifikasi pembayaran untuk halaman pesanan terpadu.
// Logika aksi sama persis dengan halaman /admin/pembayaran lama; otorisasi
// tetap berada di server. 100% Bahasa Indonesia, tanpa data modal/laba.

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
import { labelStatusReview } from '@/lib/pembayaran'
import { labelStatusBukti, labelStatusPesanan } from '@/lib/pesanan'

type Detail = {
  pesanan: any
  riwayatBukti: any[]
  verifikasi: any[]
  perubahanMetode: any[]
  perpanjangan: any[]
}

const DAFTAR_AKSI_ADMIN_BIASA = [
  { value: 'PERIKSA_AWAL_DITERUSKAN', label: 'Teruskan hasil pemeriksaan ke Admin Utama' },
  { value: 'PERIKSA_AWAL_DITOLAK', label: 'Tolak bukti pada pemeriksaan awal' },
  { value: 'MINTA_BUKTI_BARU', label: 'Minta bukti baru dengan alasan' },
  { value: 'BAYAR_CFD', label: 'Catat pembayaran langsung di CFD' },
  { value: 'SETUJU_METODE', label: 'Setujui pengajuan ubah metode' },
  { value: 'TOLAK_METODE', label: 'Tolak pengajuan ubah metode' },
  { value: 'SETUJU_TENGGAT', label: 'Setujui pengajuan perpanjangan tenggat' },
  { value: 'TOLAK_TENGGAT', label: 'Tolak pengajuan perpanjangan tenggat' },
]

const DAFTAR_AKSI_ADMIN_UTAMA = [
  { value: 'PUTUS_FINAL_DISETUJUI', label: 'Setujui pembayaran secara final' },
  { value: 'PUTUS_FINAL_DITOLAK', label: 'Tolak pembayaran secara final' },
  { value: 'MINTA_BUKTI_BARU', label: 'Minta bukti baru dengan alasan' },
  { value: 'AMBIL_ALIH', label: 'Ambil alih kasus setelah penolakan' },
  { value: 'KOREKSI', label: 'Koreksi metode/status tanpa mengubah nominal' },
  { value: 'BAYAR_CFD', label: 'Catat pembayaran langsung di CFD' },
  { value: 'SETUJU_METODE', label: 'Setujui pengajuan ubah metode' },
  { value: 'TOLAK_METODE', label: 'Tolak pengajuan ubah metode' },
  { value: 'SETUJU_TENGGAT', label: 'Setujui pengajuan perpanjangan tenggat' },
  { value: 'TOLAK_TENGGAT', label: 'Tolak pengajuan perpanjangan tenggat' },
]

const tanggal = (nilai: string) =>
  new Date(nilai).toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta',
    dateStyle: 'medium',
    timeStyle: 'short',
  })

export default function PanelPembayaran({ orderId }: { orderId: string }) {
  const [detail, setDetail] = useState<Detail | null>(null)
  const [aksi, setAksi] = useState('')
  const [alasan, setAlasan] = useState('')
  const [tenggatBaru, setTenggatBaru] = useState('')
  const [metodeKoreksi, setMetodeKoreksi] = useState('QRIS')
  const [pesan, setPesan] = useState<{ jenis: 'success' | 'error'; teks: string } | null>(null)
  const [sedangMemuat, setSedangMemuat] = useState(true)
  const [sedangMemproses, setSedangMemproses] = useState(false)

  const muatDetail = useCallback(async () => {
    setSedangMemuat(true)
    try {
      const res = await fetch(`/api/admin/pembayaran/${encodeURIComponent(orderId)}`, {
        cache: 'no-store',
      })
      const isi = await res.json()
      if (!res.ok) throw new Error(isi?.error || 'Gagal memuat detail pembayaran')
      setDetail(isi as Detail)
      setAksi('')
      setAlasan('')
      setTenggatBaru('')
    } catch (error: any) {
      setPesan({ jenis: 'error', teks: error?.message || 'Gagal memuat detail pembayaran' })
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
      !alasan &&
      (aksi.includes('DITOLAK') ||
        aksi === 'MINTA_BUKTI_BARU' ||
        aksi === 'KOREKSI' ||
        aksi === 'TOLAK_METODE' ||
        aksi === 'TOLAK_TENGGAT' ||
        aksi === 'AMBIL_ALIH')
    ) {
      setPesan({ jenis: 'error', teks: 'Alasan wajib diisi untuk tindakan ini' })
      return
    }

    setSedangMemproses(true)
    setPesan(null)
    try {
      let body: Record<string, unknown> = { action: aksi, alasan }
      if (aksi === 'PERIKSA_AWAL_DITERUSKAN') body = { action: 'PERIKSA_AWAL', keputusan: 'DITERUSKAN', alasan }
      if (aksi === 'PERIKSA_AWAL_DITOLAK') body = { action: 'PERIKSA_AWAL', keputusan: 'DITOLAK', alasan }
      if (aksi === 'PUTUS_FINAL_DISETUJUI') body = { action: 'PUTUS_FINAL', keputusan: 'DISETUJUI', alasan }
      if (aksi === 'PUTUS_FINAL_DITOLAK') body = { action: 'PUTUS_FINAL', keputusan: 'DITOLAK', alasan }
      if (aksi === 'MINTA_BUKTI_BARU' && tenggatBaru) body.tenggatBaru = new Date(tenggatBaru).toISOString()
      if (aksi === 'KOREKSI') body.paymentMethod = metodeKoreksi

      const res = await fetch(`/api/admin/pembayaran/${encodeURIComponent(orderId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const isi = await res.json()
      if (!res.ok) throw new Error(isi?.error || 'Tindakan gagal')
      setPesan({ jenis: 'success', teks: isi.pesan || 'Keputusan berhasil dicatat.' })
      setAlasan('')
      await muatDetail()
    } catch (error: any) {
      setPesan({ jenis: 'error', teks: error?.message || 'Tindakan gagal' })
    } finally {
      setSedangMemproses(false)
    }
  }

  const bisaPutusFinal = Boolean((detail as any)?.hakAkses?.bisaPutusFinal)
  const opsiAksi = bisaPutusFinal ? DAFTAR_AKSI_ADMIN_UTAMA : DAFTAR_AKSI_ADMIN_BIASA

  return (
    <Card>
      <CardHeader>
        <h3 className="m-0 text-base font-semibold text-[#4D372D]">Verifikasi Pembayaran</h3>
      </CardHeader>
      <CardContent className="grid gap-3">
        {sedangMemuat ? (
          <p className="text-sm text-[#6B4F43]">Memuat bukti pembayaran...</p>
        ) : !detail ? (
          <p className="text-sm text-[#7B2D26]">Detail pembayaran tidak tersedia.</p>
        ) : (
          <>
            {pesan && (
              <AlertBanner
                type={pesan.jenis}
                title={pesan.jenis === 'error' ? 'Perhatian' : 'Informasi'}
                description={pesan.teks}
              />
            )}
            <div className="flex flex-wrap gap-2">
              <Badge variant="info">{labelStatusPesanan(detail.pesanan.orderStatus)}</Badge>
              <Badge variant="warning">{labelStatusBukti(detail.pesanan.paymentProofStatus)}</Badge>
              <Badge variant="neutral">{labelStatusReview(detail.pesanan.paymentReviewStatus)}</Badge>
              {detail.pesanan.methodChangeStatus === 'MENUNGGU_PERSETUJUAN' && (
                <Badge variant="danger">Timer dijeda: pengajuan ubah metode</Badge>
              )}
            </div>
            <div>
              <strong className="text-sm text-[#4D372D]">Bukti terbaru</strong>
              {detail.riwayatBukti?.length ? (
                <>
                  <div className="mt-2">
                    <img
                      src={detail.riwayatBukti[0].imageUrl}
                      alt="Bukti pembayaran pelanggan"
                      className="max-h-60 rounded-md"
                    />
                  </div>
                  <p className="text-xs text-[#6B4F43]">
                    Diunggah {tanggal(detail.riwayatBukti[0].uploadedAt)} WIB · riwayat{' '}
                    {detail.riwayatBukti.length} berkas
                  </p>
                </>
              ) : (
                <p className="text-sm text-[#6B4F43]">Bukti belum diunggah.</p>
              )}
            </div>
            <Input
              as="select"
              label="Tindakan pembayaran"
              value={aksi}
              onChange={(e) => setAksi(e.target.value)}
              options={[{ value: '', label: 'Pilih tindakan...' }, ...opsiAksi]}
            />
            <Input
              as="textarea"
              label="Alasan (wajib untuk penolakan, koreksi, dan permintaan bukti baru)"
              rows={2}
              value={alasan}
              onChange={(e) => setAlasan(e.target.value)}
            />
            {aksi === 'MINTA_BUKTI_BARU' && (
              <Input
                label="Tenggat pengganti (opsional; default 24 jam)"
                type="datetime-local"
                value={tenggatBaru}
                onChange={(e) => setTenggatBaru(e.target.value)}
              />
            )}
            {aksi === 'KOREKSI' && (
              <Input
                as="select"
                label="Metode pembayaran hasil koreksi"
                value={metodeKoreksi}
                onChange={(e) => setMetodeKoreksi(e.target.value)}
                options={[
                  { value: 'QRIS', label: 'QRIS' },
                  { value: 'TUNAI_CFD', label: 'Tunai di Tempat (CFD)' },
                ]}
              />
            )}
          </>
        )}
      </CardContent>
      <CardFooter>
        <Button
          onClick={kirimKeputusan}
          isLoading={sedangMemproses}
          disabled={!detail || !aksi}
        >
          Simpan Keputusan Pembayaran
        </Button>
      </CardFooter>
    </Card>
  )
}
