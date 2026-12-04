'use client'

// Panel verifikasi pembayaran untuk halaman pesanan terpadu.
// Konfirmasi/Tolak kini HANYA memilih draft lokal; panel tidak langsung
// memanggil API. Induk halaman menyimpan semua draft sekaligus lewat tombol
// "Simpan Keputusan". Tindakan khusus tetap memakai endpoint lama dan berada
// di bagian lanjutan yang tertutup. Otorisasi/kunci aksi tetap di server (GR-02).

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
import {
  aksiDasarPembayaran,
  labelStatusReview,
  pembayaranSudahFinal,
  penilaianAksiPembayaran,
} from '@/lib/pembayaran'
import { labelStatusBukti, labelStatusPesanan } from '@/lib/pesanan'
import {
  aksiKeputusanPembayaran,
  draftKeputusanLengkap,
  keputusanPembayaranTersimpan,
  labelKeputusanTersimpan,
  statusKeputusanPembayaran,
  type DraftPanelKeputusan,
  type JenisKeputusan,
  type PeranAdminPesanan,
} from '@/lib/keputusanAdminPesanan'

type Detail = {
  pesanan: any
  riwayatBukti: any[]
  verifikasi: any[]
  perubahanMetode: any[]
  perpanjangan: any[]
  hakAkses?: { bisaPutusFinal?: boolean }
}

type Props = {
  orderId: string
  peran: PeranAdminPesanan
  versi: number
  onDraftChange: (draft: DraftPanelKeputusan | null) => void
  onAksiLanjutan?: () => void
  terkunciSetelahSimpan?: boolean
}

const DAFTAR_AKSI_LANJUTAN = [
  { value: 'MINTA_BUKTI_BARU', label: 'Minta bukti baru dengan alasan' },
  { value: 'BAYAR_CFD', label: 'Catat pembayaran langsung di CFD' },
  { value: 'SETUJU_METODE', label: 'Setujui pengajuan ubah metode' },
  { value: 'TOLAK_METODE', label: 'Tolak pengajuan ubah metode' },
  { value: 'SETUJU_TENGGAT', label: 'Setujui pengajuan perpanjangan tenggat' },
  { value: 'TOLAK_TENGGAT', label: 'Tolak pengajuan perpanjangan tenggat' },
  { value: 'AMBIL_ALIH', label: 'Ambil alih kasus setelah penolakan' },
  { value: 'KOREKSI', label: 'Koreksi metode/status tanpa mengubah nominal' },
]

const tanggal = (nilai: string) =>
  new Date(nilai).toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta',
    dateStyle: 'medium',
    timeStyle: 'short',
  })

export default function PanelPembayaran({
  orderId,
  peran,
  versi,
  onDraftChange,
  onAksiLanjutan,
  terkunciSetelahSimpan = false,
}: Props) {
  const [detail, setDetail] = useState<Detail | null>(null)
  const [draftJenis, setDraftJenis] = useState<JenisKeputusan | null>(null)
  const [draftAlasan, setDraftAlasan] = useState('')
  const [penolakanDicatat, setPenolakanDicatat] = useState(false)
  const [aksiLanjutan, setAksiLanjutan] = useState('')
  const [alasanLanjutan, setAlasanLanjutan] = useState('')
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
      setDraftJenis(null)
      setDraftAlasan('')
      setPenolakanDicatat(false)
      setAksiLanjutan('')
      setAlasanLanjutan('')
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
  }, [muatDetail, versi])

  const sudahFinal = detail ? pembayaranSudahFinal(detail.pesanan) : false
  const adaBukti = Boolean(detail?.riwayatBukti?.length)
  const kondisiAksi = {
    sudahFinal,
    adaBukti,
    paymentProofStatus: detail?.pesanan?.paymentProofStatus,
    paymentReviewStatus: detail?.pesanan?.paymentReviewStatus,
  }
  const statusDasar = detail
    ? statusKeputusanPembayaran(detail.pesanan, peran, adaBukti)
    : 'TIDAK_AKTIF'
  const statusKeputusan =
    terkunciSetelahSimpan && statusDasar === 'MENUNGGU' ? 'TERSIMPAN' : statusDasar
  const keputusan = detail ? keputusanPembayaranTersimpan(detail.pesanan, peran) : null
  const labelTersimpan = keputusan ? labelKeputusanTersimpan(keputusan) : null

  // Laporkan draft ke induk halaman. Tidak ada permintaan API pada tahap ini.
  useEffect(() => {
    if (!detail || statusKeputusan !== 'MENUNGGU') {
      onDraftChange(null)
      return
    }
    if (!draftJenis) {
      onDraftChange({ menunggu: true, lengkap: false })
      return
    }
    const aksi = aksiKeputusanPembayaran(peran, draftJenis)
    onDraftChange({
      menunggu: true,
      lengkap:
        draftJenis === 'DIKONFIRMASI' ||
        (draftKeputusanLengkap({ jenis: draftJenis, alasan: draftAlasan }) && penolakanDicatat),
      pembayaran: { ...aksi, alasan: draftAlasan },
    })
  }, [detail, statusKeputusan, draftJenis, draftAlasan, penolakanDicatat, peran, onDraftChange])

  function pilih(jenis: JenisKeputusan) {
    setDraftJenis(jenis)
    setDraftAlasan('')
    setPenolakanDicatat(false)
    setPesan(null)
  }

  function simpanPenolakanLokal() {
    if (!draftKeputusanLengkap({ jenis: 'DITOLAK', alasan: draftAlasan })) {
      setPesan({ jenis: 'error', teks: 'Alasan Menolak wajib diisi minimal 3 karakter' })
      return
    }
    setPenolakanDicatat(true)
    setPesan(null)
  }

  function batalPilih() {
    setDraftJenis(null)
    setDraftAlasan('')
    setPenolakanDicatat(false)
    setPesan(null)
  }

  async function kirim(body: Record<string, unknown>) {
    setSedangMemproses(true)
    setPesan(null)
    try {
      const res = await fetch(`/api/admin/pembayaran/${encodeURIComponent(orderId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const isi = await res.json()
      if (!res.ok) throw new Error(isi?.error || 'Tindakan gagal')
      setPesan({ jenis: 'success', teks: isi.pesan || 'Tindakan berhasil dicatat.' })
      await muatDetail()
      onAksiLanjutan?.()
    } catch (error: any) {
      setPesan({ jenis: 'error', teks: error?.message || 'Tindakan gagal' })
    } finally {
      setSedangMemproses(false)
    }
  }

  function bodiAksiLanjutan(nilai: string): Record<string, unknown> {
    let body: Record<string, unknown> = { action: nilai, alasan: alasanLanjutan }
    if (nilai === 'MINTA_BUKTI_BARU' && tenggatBaru) {
      body.tenggatBaru = new Date(tenggatBaru).toISOString()
    }
    if (nilai === 'KOREKSI') body.paymentMethod = metodeKoreksi
    return body
  }

  async function kirimTindakanLanjutan() {
    if (!aksiLanjutan) {
      setPesan({ jenis: 'error', teks: 'Pilih tindakan lanjutan terlebih dahulu' })
      return
    }
    if (
      !alasanLanjutan.trim() &&
      (aksiLanjutan.includes('TOLAK') ||
        aksiLanjutan === 'MINTA_BUKTI_BARU' ||
        aksiLanjutan === 'KOREKSI' ||
        aksiLanjutan === 'AMBIL_ALIH')
    ) {
      setPesan({ jenis: 'error', teks: 'Alasan wajib diisi untuk tindakan ini' })
      return
    }
    await kirim(bodiAksiLanjutan(aksiLanjutan))
  }

  const opsiLanjutan = detail
    ? DAFTAR_AKSI_LANJUTAN.filter(
        (opsi) =>
          aksiDasarPembayaran(opsi.value) !== 'PERIKSA_AWAL' &&
          aksiDasarPembayaran(opsi.value) !== 'PUTUS_FINAL' &&
          penilaianAksiPembayaran(opsi.value, kondisiAksi).boleh
      )
    : []

  return (
    <Card>
      <CardHeader>
        <h3 className="m-0 text-base font-semibold text-[var(--text-primary)]">Verifikasi Pembayaran</h3>
      </CardHeader>
      <CardContent className="grid gap-3">
        {sedangMemuat ? (
          <p className="text-sm text-[var(--text-secondary)]">Memuat bukti pembayaran...</p>
        ) : !detail ? (
          <p className="text-sm text-[var(--status-danger-text)]">Detail pembayaran tidak tersedia.</p>
        ) : (
          <>
            {pesan && (
              <AlertBanner
                type={pesan.jenis}
                title={pesan.jenis === 'error' ? 'Perhatian' : 'Informasi'}
                description={pesan.teks}
                autoDismissMs={pesan.jenis === 'success' ? 3500 : undefined}
                onClose={() => setPesan(null)}
              />
            )}
            <div className="flex flex-wrap gap-2">
              <Badge variant="info">{labelStatusPesanan(detail.pesanan.orderStatus)}</Badge>
              <Badge variant={sudahFinal ? 'success' : 'warning'}>
                {sudahFinal ? 'Sudah Diverifikasi' : labelStatusBukti(detail.pesanan.paymentProofStatus)}
              </Badge>
              <Badge variant="neutral">{labelStatusReview(detail.pesanan.paymentReviewStatus)}</Badge>
              {detail.pesanan.methodChangeStatus === 'MENUNGGU_PERSETUJUAN' && (
                <Badge variant="danger">Timer dijeda: pengajuan ubah metode</Badge>
              )}
            </div>

            <div>
              <strong className="text-sm text-[var(--text-primary)]">Bukti terbaru</strong>
              {adaBukti ? (
                <>
                  <div className="mt-2">
                    <img
                      src={detail.riwayatBukti[0].imageUrl}
                      alt="Bukti pembayaran pelanggan"
                      className="max-h-60 rounded-md"
                    />
                  </div>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Diunggah {tanggal(detail.riwayatBukti[0].uploadedAt)} WIB · riwayat{' '}
                    {detail.riwayatBukti.length} berkas
                  </p>
                </>
              ) : (
                <p className="text-sm text-[var(--text-secondary)]">Bukti belum diunggah.</p>
              )}
            </div>

            {statusKeputusan === 'TERSIMPAN' && labelTersimpan && (
              <Badge variant={keputusan?.jenis === 'DITOLAK' ? 'danger' : 'success'}>
                {labelTersimpan}
              </Badge>
            )}
            {statusKeputusan === 'MENUNGGU_BUKTI' && (
              <AlertBanner
                type="info"
                title="Bukti belum diunggah"
                description="Verifikasi bukti dinonaktifkan sampai pelanggan mengunggah bukti. Gunakan penanganan lanjutan bila transaksi dilakukan langsung di CFD."
              />
            )}
            {statusKeputusan === 'MENUNGGU_PIHAK_LAIN' && (
              <AlertBanner
                type="info"
                title="Menunggu pihak lain"
                description={
                  peran === 'ADMIN_BIASA'
                    ? 'Kasus sedang menunggu putusan Admin Utama atau tindakan lanjutan. Pilihan keputusan ditutup untuk sementara.'
                    : 'Pemeriksaan awal oleh Admin Biasa belum tersedia. Pilihan keputusan dibuka setelah bukti diteruskan.'
                }
              />
            )}
            {statusKeputusan === 'MENUNGGU' && (
              <div className="flex flex-wrap gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                <span className="w-full text-xs font-semibold text-[var(--text-primary)]">
                  Pilih salah satu keputusan (tersimpan sementara di halaman ini):
                </span>
                <Button
                  variant={draftJenis === 'DIKONFIRMASI' ? 'primary' : 'secondary'}
                  onClick={() => pilih('DIKONFIRMASI')}
                  disabled={sedangMemproses}
                >
                  Konfirmasi
                </Button>
                <Button
                  variant={draftJenis === 'DITOLAK' ? 'danger' : 'secondary'}
                  onClick={() => pilih('DITOLAK')}
                  disabled={sedangMemproses}
                >
                  Tolak
                </Button>
                {draftJenis === 'DITOLAK' && (
                  <>
                    <Input
                      as="textarea"
                      label="Alasan Menolak (wajib, minimal 3 karakter)"
                      rows={2}
                      value={draftAlasan}
                      onChange={(e) => {
                        setDraftAlasan(e.target.value)
                        setPenolakanDicatat(false)
                      }}
                    />
                    <div className="flex w-full flex-wrap gap-2">
                      <Button
                        variant="danger"
                        onClick={simpanPenolakanLokal}
                        disabled={sedangMemproses || penolakanDicatat}
                      >
                        {penolakanDicatat ? 'Penolakan Tersimpan di Formulir' : 'Simpan Penolakan'}
                      </Button>
                      <Button variant="secondary" onClick={batalPilih} disabled={sedangMemproses}>
                        Batal Pilih
                      </Button>
                    </div>
                    {penolakanDicatat && (
                      <NoticeBox
                        variant="info"
                        style={{ width: '100%', fontSize: '0.75rem' }}
                      >
                        Penolakan dan alasannya sudah siap. Klik Simpan Keputusan di bawah setelah
                        semua bagian siap.
                      </NoticeBox>
                    )}
                  </>
                )}
                {draftJenis === 'DIKONFIRMASI' && (
                  <div className="flex w-full flex-wrap gap-2">
                    <NoticeBox
                      variant="muted"
                      style={{ width: '100%', fontSize: '0.75rem' }}
                    >
                      Pilihan Konfirmasi siap. Klik Simpan Keputusan di bawah setelah semua bagian
                      siap.
                    </NoticeBox>
                    <Button variant="secondary" onClick={batalPilih} disabled={sedangMemproses}>
                      Batal Pilih
                    </Button>
                  </div>
                )}
              </div>
            )}

            {statusKeputusan !== 'MENUNGGU' && opsiLanjutan.length > 0 && (
              <details className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                <summary className="cursor-pointer px-3 py-2 text-sm font-semibold text-[var(--text-primary)]">
                  Penanganan pembayaran lanjutan
                </summary>
                <div className="grid gap-3 border-t border-[var(--border-subtle)] p-3">
                  <Input
                    as="select"
                    label="Tindakan lanjutan"
                    value={aksiLanjutan}
                    onChange={(e) => setAksiLanjutan(e.target.value)}
                    options={[{ value: '', label: '-- Pilih tindakan --' }, ...opsiLanjutan]}
                  />
                  <Input
                    as="textarea"
                    label="Alasan (wajib untuk penolakan, koreksi, dan permintaan bukti baru)"
                    rows={2}
                    value={alasanLanjutan}
                    onChange={(e) => setAlasanLanjutan(e.target.value)}
                  />
                  {aksiLanjutan === 'MINTA_BUKTI_BARU' && (
                    <Input
                      label="Tenggat pengganti (opsional; default 24 jam)"
                      type="datetime-local"
                      value={tenggatBaru}
                      onChange={(e) => setTenggatBaru(e.target.value)}
                    />
                  )}
                  {aksiLanjutan === 'KOREKSI' && (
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
                  <Button onClick={() => void kirimTindakanLanjutan()} isLoading={sedangMemproses}>
                    Kirim Tindakan Lanjutan
                  </Button>
                </div>
              </details>
            )}
            <p className="text-xs text-[var(--text-secondary)]">
              Pilihan Konfirmasi/Tolak di atas belum dikirim ke server sampai tombol Simpan
              Keputusan ditekan.
            </p>
          </>
        )}
      </CardContent>
    </Card>
  )
}
