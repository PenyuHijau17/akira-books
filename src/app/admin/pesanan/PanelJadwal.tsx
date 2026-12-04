'use client'

// Panel jadwal pengambilan Minggu untuk halaman pesanan terpadu.
// Konfirmasi/Tolak kini HANYA memilih draft lokal; panel tidak langsung
// memanggil API. Induk halaman menyimpan semua draft sekaligus lewat tombol
// "Simpan Keputusan". Penanganan lanjutan tetap memakai endpoint lama.
// Semua keputusan akhir tetap divalidasi server; waktu ditampilkan dalam WIB.

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  Input,
  NoticeBox,
} from '@/components/ui'
import { labelStatusBukti, labelStatusJadwal, labelStatusPesanan } from '@/lib/pesanan'
import {
  aksiKeputusanJadwal,
  draftKeputusanLengkap,
  keputusanJadwalTersimpan,
  labelKeputusanTersimpan,
  statusKeputusanJadwal,
  type DraftPanelKeputusan,
  type JenisKeputusan,
  type PeranAdminPesanan,
} from '@/lib/keputusanAdminPesanan'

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
  statusJadwal?: Array<{ id: string; createdAt: string; newStatus: string; reason: string | null }>
}

type Props = {
  orderId: string
  peran: PeranAdminPesanan
  versi: number
  onDraftChange: (draft: DraftPanelKeputusan | null) => void
  onAksiLanjutan?: () => void
  terkunciSetelahSimpan?: boolean
}

const AKSI_KEPUTUSAN = new Set([
  'SETUJU_TANGGAL',
  'TOLAK_TANGGAL',
  'SETUJU_PERUBAHAN',
  'TOLAK_PERUBAHAN',
])

function daftarAksi(pickupStatus: string, adaGrup: boolean): Array<{ value: string; label: string }> {
  const aksi: Array<{ value: string; label: string }> = [
    { value: 'SELESAIKAN', label: 'Selesaikan (buku diserahkan fisik)' },
  ]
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

export default function PanelJadwal({
  orderId,
  peran,
  versi,
  onDraftChange,
  onAksiLanjutan,
  terkunciSetelahSimpan = false,
}: Props) {
  const [detail, setDetail] = useState<Detail | null>(null)
  const [daftarMinggu, setDaftarMinggu] = useState<string[]>([])
  const [draftJenis, setDraftJenis] = useState<JenisKeputusan | null>(null)
  const [draftAlasan, setDraftAlasan] = useState('')
  const [penolakanDicatat, setPenolakanDicatat] = useState(false)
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
      setDraftJenis(null)
      setDraftAlasan('')
      setPenolakanDicatat(false)
      setAksi('')
      setAlasan('')
      setTanggalUsulan(
        isi?.pesanan?.pickupSundayDate ? String(isi.pesanan.pickupSundayDate).slice(0, 10) : ''
      )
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
  }, [muatDetail, versi])

  const infoKeputusan = useMemo(
    () =>
      detail
        ? {
            ...detail.pesanan,
            riwayat: detail.statusJadwal || [],
            usulanTertunda: detail.usulanTertunda,
          }
        : null,
    [detail]
  )
  const statusDasar = infoKeputusan
    ? statusKeputusanJadwal(infoKeputusan)
    : 'TIDAK_AKTIF'
  const statusKeputusan =
    terkunciSetelahSimpan && statusDasar === 'MENUNGGU' ? 'TERSIMPAN' : statusDasar
  const keputusan = infoKeputusan ? keputusanJadwalTersimpan(infoKeputusan) : null
  const labelTersimpan = keputusan ? labelKeputusanTersimpan(keputusan) : null

  // Laporkan draft ke induk halaman. TIDAK ada permintaan API pada tahap ini.
  useEffect(() => {
    if (!detail || !infoKeputusan || statusKeputusan !== 'MENUNGGU') {
      onDraftChange(null)
      return
    }
    if (!draftJenis) {
      onDraftChange({ menunggu: true, lengkap: false })
      return
    }
    const aksiDraft = aksiKeputusanJadwal(detail.pesanan.pickupStatus, draftJenis)
    onDraftChange({
      menunggu: true,
      lengkap:
        draftJenis === 'DIKONFIRMASI' ||
        (draftKeputusanLengkap({ jenis: draftJenis, alasan: draftAlasan }) && penolakanDicatat),
      jadwal: { ...aksiDraft, alasan: draftAlasan },
    })
  }, [detail, infoKeputusan, statusKeputusan, draftJenis, draftAlasan, penolakanDicatat, onDraftChange])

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
      onAksiLanjutan?.()
    } catch (error: any) {
      setPesan({ jenis: 'error', teks: error?.message || 'Tindakan jadwal gagal' })
    } finally {
      setSedangMemproses(false)
    }
  }

  async function kirimKeputusanLanjutan() {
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

    const body: Record<string, unknown> = { action: aksi, alasan }
    if (['USUL_UBAH', 'GABUNG'].includes(aksi)) body.pickupSundayDate = tanggalUsulan
    if (aksi === 'PERPANJANG_TENGGAT_TAHAN') body.tenggatBaru = new Date(tenggatTahan).toISOString()
    if (aksi === 'GABUNG') {
      const tambahan = orderIdsText.split(',').map((s) => s.trim()).filter(Boolean)
      body.orderIds = [...new Set([orderId, ...tambahan])]
    }
    await kirim(body)
  }

  const opsiAksi = detail
    ? daftarAksi(detail.pesanan.pickupStatus, Boolean(detail.pesanan.pickupGroupId)).filter(
        (opsi) => !AKSI_KEPUTUSAN.has(opsi.value)
      )
    : []

  return (
    <Card>
      <CardHeader>
        <h3 className="m-0 text-base font-semibold text-[var(--text-primary)]">Jadwal Pengambilan Minggu</h3>
      </CardHeader>
      <CardContent className="grid gap-3">
        {sedangMemuat ? (
          <p className="text-sm text-[var(--text-secondary)]">Memuat jadwal pengambilan...</p>
        ) : !detail ? (
          <p className="text-sm text-[var(--status-danger-text)]">Detail jadwal tidak tersedia.</p>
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
              <Badge variant={statusKeputusan === 'TERSIMPAN' ? 'success' : 'warning'}>
                {labelStatusJadwal(detail.pesanan.pickupStatus)}
              </Badge>
              <Badge variant="neutral">{labelStatusBukti(detail.pesanan.paymentProofStatus)}</Badge>
            </div>
            <p className="text-sm text-[var(--text-secondary)]">
              Jadwal: {detail.pesanan.pickupSundayDate ? tanggalMinggu(detail.pesanan.pickupSundayDate) : 'Belum ditentukan'} · 09.00 WIB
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
              <p className="text-xs text-[var(--text-secondary)]">
                Jadwal gabungan: {detail.grup.map((g) => g.orderNumber).join(', ')}
              </p>
            )}

            {statusKeputusan === 'TERSIMPAN' && labelTersimpan && (
              <Badge variant={keputusan?.jenis === 'DITOLAK' ? 'danger' : 'success'}>
                {labelTersimpan}
              </Badge>
            )}
            {statusKeputusan === 'MENUNGGU_PIHAK_LAIN' && (
              <AlertBanner
                type="info"
                title="Menunggu pihak lain"
                description="Jadwal sedang menunggu persetujuan pelanggan/tindakan lanjutan. Pilihan keputusan ditutup untuk sementara."
              />
            )}
            {/*
              Tidak ada penguncian "Menunggu verifikasi pembayaran..." di sini.
              Pembayaran dan jadwal yang sama-sama menunggu disimpan bersama.
            */}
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

            {opsiAksi.length > 0 && (
              <details className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                <summary className="cursor-pointer px-3 py-2 text-sm font-semibold text-[var(--text-primary)]">
                  Penanganan jadwal lanjutan
                </summary>
                <div className="grid gap-3 border-t border-[var(--border-subtle)] p-3">
                  <Input
                    as="select"
                    label="Tindakan lanjutan"
                    value={aksi}
                    onChange={(e) => setAksi(e.target.value)}
                    options={[{ value: '', label: '-- Pilih tindakan --' }, ...opsiAksi]}
                  />
                  <Input
                    as="textarea"
                    label="Alasan (wajib untuk usulan, penolakan, dan perpanjangan penahanan)"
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
                  <Button onClick={() => void kirimKeputusanLanjutan()} isLoading={sedangMemproses}>
                    Kirim Tindakan Lanjutan
                  </Button>
                </div>
              </details>
            )}

            {detail.riwayat.length > 0 && (
              <div className="border-t border-[var(--border-subtle)] pt-3">
                <strong className="text-sm text-[var(--text-primary)]">Riwayat Pengajuan Jadwal</strong>
                {detail.riwayat.map((item) => (
                  <p key={item.id} className="text-xs text-[var(--text-secondary)]">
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
        <p className="text-xs text-[var(--text-secondary)]">
          Pilihan Konfirmasi/Tolak di atas belum dikirim ke server sampai tombol Simpan Keputusan
          ditekan.
        </p>
      </CardFooter>
    </Card>
  )
}
