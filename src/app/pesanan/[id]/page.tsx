"use client"

// src/app/pesanan/[id]/page.tsx
// Detail pesanan: snapshot buku, status, tenggat, QRIS, bukti bayar, dan pengajuan.
// 100% Bahasa Indonesia, tema kertas klasik. GR-03: tidak ada field modal/laba.

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  Input,
  Modal,
  NoticeBox,
  PageHeader,
} from '@/components/ui'
import {
  TEKS_BATAS_PENGAMBILAN,
  formatPengambilanRingkas,
  jadwalMenungguKonfirmasi,
  metodeMenungguKonfirmasi,
  statusRefundBerlaku,
  tenggatMenungguKonfirmasi,
} from '@/lib/detailPesanan'
import {
  labelStatusBukti,
  labelStatusJadwal,
  labelStatusPesanan,
  labelStatusRefund,
} from '@/lib/pesanan'
import { BatasanPelanggan } from '@/components/BatasanPelanggan'

type ItemPesanan = {
  id: string
  snapshotCode: string
  snapshotTitle: string
  quantity: number
  snapshotSellingPrice: number
  subtotal: number
}

type Bukti = {
  id: string
  imageUrl: string
  status: string
  amount: number
  isLatest: boolean
  rejectionReason: string | null
  proofRequestReason: string | null
  uploadedAt: string
}

type PesananLain = {
  id: string
  orderNumber: string
  totalAmount: number
  orderStatus?: string
  pickupStatus?: string
  pickupGroupId?: string | null
  pickupSundayDate?: string
}

type UsulanJadwal = {
  id: string
  jenis: string
  pengajuId: string
  peranPengaju: string
  tanggalLama: string
  tanggalBaru: string
  status: string
  statusSebelumnya: string | null
  alasan: string | null
  alasanKeputusan: string | null
  createdAt: string
}

type AnggotaGabungan = {
  id: string
  orderNumber: string
  customerId: string
  orderStatus: string
  paymentProofStatus: string
  pickupStatus: string
  pickupSundayDate: string
  totalAmount: number
}

type Pesanan = {
  id: string
  orderNumber: string
  orderStatus: string
  paymentProofStatus: string
  paymentReviewStatus: string
  paymentRejectReason: string | null
  proofRequestReason: string | null
  proofDeadline: string | null
  paidAt: string | null
  pickupStatus: string
  refundStatus: string
  paymentMethod: string
  pickupSundayDate: string
  pickupGroupId: string | null
  noShowAt: string | null
  noShowHoldDeadline: string | null
  noShowReason: string | null
  noShowCount: number
  completedAt: string | null
  paymentDeadline: string
  methodChangeStatus: string
  methodChangeTo: string | null
  methodChangeReason: string | null
  methodChangeRequestedAt: string | null
  pausedAt: string | null
  pausedRemainingSeconds: number | null
  cancelReason: string | null
  totalAmount: number
  createdAt: string
  orderItems: ItemPesanan[]
  riwayatBukti: Bukti[]
  perubahanMetode: Array<{ id: string; toMethod: string; status: string; createdAt: string }>
  perpanjangan: Array<{ id: string; proposedDeadline: string; status: string; reason: string }>
  riwayatJadwal: UsulanJadwal[]
  anggotaGabungan: AnggotaGabungan[]
}

type QrisAktif = { id: string; imageUrl: string; keterangan: string | null; pesan: string }

const rupiah = (nilai: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(nilai || 0)

const tanggalLengkap = (nilai: string) =>
  new Date(nilai).toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta',
    dateStyle: 'full',
    timeStyle: 'short',
  })

const tanggalMingguPendek = (nilai: string) =>
  new Date(nilai).toLocaleDateString('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

function formatSisa(detik: number): string {
  if (!Number.isFinite(detik) || detik <= 0) return 'Waktu habis'
  const jam = Math.floor(detik / 3600)
  const menit = Math.floor((detik % 3600) / 60)
  const detikAkhir = detik % 60
  return [jam, menit, detikAkhir].map((n) => String(n).padStart(2, '0')).join(':')
}

/** Gaya ringkas agar kartu detail pesanan tidak memakan ruang vertikal berlebih. */
const gayaKartu: CSSProperties = { padding: '1rem' }
const gayaKepalaKartu: CSSProperties = {
  marginBottom: '0.75rem',
  paddingBottom: '0.625rem',
}
const gayaKepalaKartuKolom: CSSProperties = {
  ...gayaKepalaKartu,
  flexDirection: 'column',
  gap: '0.25rem',
}
const gayaKakiKartu: CSSProperties = {
  marginTop: '0.75rem',
  paddingTop: '0.625rem',
}
const gayaHeaderHalaman: CSSProperties = {
  paddingTop: '0.75rem',
  paddingBottom: '0.75rem',
}

/** Baris label–nilai seragam agar kartu detail pesanan sejajar rapi. */
function BarisInfo({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-[var(--border-subtle)] py-1.5 last:border-b-0">
      <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
        {label}
      </span>
      <span className="min-w-0 break-words text-right text-[0.95rem] font-semibold leading-snug text-[var(--text-primary)]">
        {children}
      </span>
    </div>
  )
}

/** Kartu pilihan (tanggal Minggu / metode bayar) dengan aksen kontras saat aktif. */
function PilihanKartu({
  aktif,
  onClick,
  judul,
  keterangan,
}: {
  aktif: boolean
  onClick: () => void
  judul: string
  keterangan?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={aktif}
      className={[
        'flex w-full cursor-pointer items-start justify-between gap-2 rounded-lg border-2 px-3 py-2.5 text-left transition',
        aktif
          ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/10 shadow-sm'
          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent-primary)]/60 hover:bg-[var(--bg-surface-muted)]',
      ].join(' ')}
    >
      <span className="min-w-0">
        <span
          className={[
            'block text-sm font-semibold leading-snug',
            aktif ? 'text-[var(--accent-primary)]' : 'text-[var(--text-primary)]',
          ].join(' ')}
        >
          {judul}
        </span>
        {keterangan && (
          <span className="mt-0.5 block text-xs text-[var(--text-secondary)]">
            {keterangan}
          </span>
        )}
      </span>
      <span
        className={[
          'mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2',
          aktif
            ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]'
            : 'border-[var(--border-strong)] bg-transparent',
        ].join(' ')}
        aria-hidden="true"
      >
        {aktif && <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-text)]" />}
      </span>
    </button>
  )
}

function varianStatusPesanan(
  status: string
): 'success' | 'warning' | 'danger' | 'info' | 'neutral' {
  if (status === 'SELESAI') return 'success'
  if (status === 'DIBATALKAN') return 'danger'
  if (status === 'MENUNGGU_PEMBAYARAN') return 'warning'
  return 'info'
}

function varianStatusJadwal(
  status: string
): 'success' | 'warning' | 'danger' | 'info' | 'neutral' {
  if (status === 'DISETUJUI' || status === 'SELESAI') return 'success'
  if (status === 'TIDAK_HADIR') return 'danger'
  if (status === 'MENUNGGU_KONFIRMASI' || status === 'PERLU_TANGGAL_BARU') return 'warning'
  return 'info'
}

function varianStatusBukti(status: string): 'success' | 'warning' | 'danger' | 'info' | 'neutral' {
  if (status === 'TERVERIFIKASI') return 'success'
  if (status === 'DITOLAK' || status === 'PERLU_BUKTI_BARU') return 'danger'
  if (status === 'MENUNGGU_VERIFIKASI') return 'info'
  return 'neutral'
}

/** Judul bagian ringkas di dalam modal pengajuan. */
function JudulBagian({ children }: { children: ReactNode }) {
  return (
    <h3 className="m-0 font-serif text-base font-semibold text-[var(--text-primary)]">
      {children}
    </h3>
  )
}

function IsiDetailPesanan({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const router = useRouter()
  // Tahap 13: baca query setelah mount agar prerender produksi tidak memerlukan
  // URL data (useSearchParams) di luar Suspense boundary.
  const [berhasilDariUrl, setBerhasilDariUrl] = useState(false)
  const [idPesanan, setIdPesanan] = useState<string | null>(null)
  const [pesanan, setPesanan] = useState<Pesanan | null>(null)
  const [qris, setQris] = useState<QrisAktif | null>(null)
  const [pesananLain, setPesananLain] = useState<PesananLain[]>([])
  const [daftarTerpilih, setDaftarTerpilih] = useState<string[]>([])
  const [berkasBukti, setBerkasBukti] = useState<File | null>(null)
  const [totalTransfer, setTotalTransfer] = useState('')
  const [metodeBaru, setMetodeBaru] = useState('TUNAI_CFD')
  const [alasanMetode, setAlasanMetode] = useState('')
  const [jamTambahan, setJamTambahan] = useState('24')
  const [alasanTenggat, setAlasanTenggat] = useState('')
  const [alasanPembatalan, setAlasanPembatalan] = useState('')
  const [daftarMinggu, setDaftarMinggu] = useState<string[]>([])
  const [tanggalJadwal, setTanggalJadwal] = useState('')
  const [alasanJadwal, setAlasanJadwal] = useState('')
  const [usulanTertunda, setUsulanTertunda] = useState<UsulanJadwal | null>(null)
  const [detikSekarang, setDetikSekarang] = useState(0)
  const [sedangMemproses, setSedangMemproses] = useState(false)
  const [memuat, setMemuat] = useState(true)
  const [pesanError, setPesanError] = useState<string | null>(null)
  const [pesanSukses, setPesanSukses] = useState<string | null>(null)
  const [perluLogin, setPerluLogin] = useState(false)
  const [bukaAksi, setBukaAksi] = useState(false)
  const [bukaModalBukti, setBukaModalBukti] = useState(false)
  const [batalkanUsulan, setBatalkanUsulan] = useState(false)
  const [keputusanUsulan, setKeputusanUsulan] = useState<'SETUJU' | 'TOLAK' | null>(null)
  const [batalkanMetode, setBatalkanMetode] = useState(false)

  useEffect(() => {
    params.then((p) => setIdPesanan(p.id))
    setBerhasilDariUrl(new URLSearchParams(window.location.search).get('berhasil') === '1')
  }, [params])

  const muat = useCallback(async () => {
    if (!idPesanan) return
    setMemuat(true)
    setPesanError(null)
    try {
      const [res, resDaftar] = await Promise.all([
        fetch(`/api/pesanan/${encodeURIComponent(idPesanan)}`, { cache: 'no-store' }),
        fetch('/api/pesanan', { cache: 'no-store' }),
      ])
      if (res.status === 401) {
        setPerluLogin(true)
        return
      }
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || 'Pesanan tidak ditemukan')
      setPerluLogin(false)
      const detail = data.pesanan as Pesanan
      setPesanan(detail)
      setDaftarTerpilih([detail.id])
      setTotalTransfer(String(detail.totalAmount))
      setUsulanTertunda(data.usulanJadwalTertunda || null)
      const minggu: string[] = data.daftarMinggu || []
      setDaftarMinggu(minggu)
      const empatMinggu = minggu.slice(0, 4)
      const awalJadwal = empatMinggu.includes(detail.pickupSundayDate)
        ? detail.pickupSundayDate
        : ''
      setTanggalJadwal((sebelumnya) =>
        empatMinggu.includes(sebelumnya) ? sebelumnya : awalJadwal
      )
      setMetodeBaru(detail.paymentMethod)
      setBatalkanUsulan(false)
      setBatalkanMetode(false)
      setKeputusanUsulan(null)

      if (resDaftar.ok) {
        const daftar = await resDaftar.json()
        const semua: PesananLain[] = daftar.pesanan || []
        setPesananLain(
          semua
            .filter(
              (p: PesananLain) =>
                p.id !== detail.id && p.orderStatus === 'MENUNGGU_PEMBAYARAN'
            )
            .map((p: PesananLain) => ({ id: p.id, orderNumber: p.orderNumber, totalAmount: p.totalAmount }))
        )
      }
    } catch (error: any) {
      setPesanError(error?.message || 'Terjadi kesalahan saat memuat pesanan')
    } finally {
      setMemuat(false)
    }
  }, [idPesanan])

  useEffect(() => {
    muat()
  }, [muat])

  useEffect(() => {
    if (!pesanan || pesanan.paymentMethod !== 'QRIS') return
    fetch('/api/qris', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((isi) => setQris(isi?.qris || null))
      .catch(() => setQris(null))
  }, [pesanan?.paymentMethod])

  const menungguPembayaran: boolean =
    !!pesanan &&
    pesanan.orderStatus === 'MENUNGGU_PEMBAYARAN' &&
    pesanan.paymentProofStatus !== 'TERVERIFIKASI'

  const pembayaranFinal: boolean =
    !!pesanan &&
    (pesanan.paidAt !== null ||
      pesanan.paymentProofStatus === 'TERVERIFIKASI' ||
      pesanan.paymentReviewStatus === 'DISETUJUI')

  const bisaBatalkanSendiri: boolean =
    !!pesanan &&
    !['SELESAI', 'DIBATALKAN'].includes(pesanan.orderStatus) &&
    !pembayaranFinal

  const jadwalTerkunci = jadwalMenungguKonfirmasi({
    pickupStatus: pesanan?.pickupStatus,
    usulanTertunda,
  })
  const metodeTerkunci = metodeMenungguKonfirmasi(pesanan?.methodChangeStatus)
  const tenggatTerkunci = tenggatMenungguKonfirmasi(pesanan?.perpanjangan)
  const sudahAdaBukti = Boolean(pesanan && pesanan.riwayatBukti.length > 0)
  const buktiTerbaru =
    pesanan?.riwayatBukti.find((b) => b.isLatest) ?? pesanan?.riwayatBukti[0] ?? null

  // Batasi pilihan tanggal Minggu menjadi maksimal 4 pilihan terdekat.
  const mingguTampil = useMemo(() => daftarMinggu.slice(0, 4), [daftarMinggu])

  const totalTerpilih = useMemo(() => {
    const semua = pesanan
      ? [pesanan, ...pesananLain.filter((p) => daftarTerpilih.includes(p.id))]
          .filter((p) => daftarTerpilih.includes(p.id))
      : []
    return semua.reduce((jumlah, p) => jumlah + Number(p.totalAmount || 0), 0)
  }, [pesanan, pesananLain, daftarTerpilih])

  const sisaDetikDihitung = useMemo(() => {
    if (!pesanan) return 0
    if (pesanan.pausedAt && typeof pesanan.pausedRemainingSeconds === 'number') {
      return pesanan.pausedRemainingSeconds
    }
    return Math.max(
      0,
      Math.floor((new Date(pesanan.paymentDeadline).getTime() - detikSekarang) / 1000)
    )
  }, [pesanan, detikSekarang])

  useEffect(() => {
    setDetikSekarang(Date.now())
    const interval = setInterval(() => setDetikSekarang(Date.now()), 1000)
    return () => clearInterval(interval)
  }, [])

  async function unggahBukti() {
    if (!berkasBukti) {
      setPesanError('Pilih gambar bukti transfer terlebih dahulu')
      return
    }
    if (daftarTerpilih.length === 0) {
      setPesanError('Pilih minimal satu pesanan')
      return
    }
    setSedangMemproses(true)
    setPesanError(null)
    setPesanSukses(null)
    try {
      const form = new FormData()
      form.append('file', berkasBukti)
      form.append('orderIds', JSON.stringify(daftarTerpilih))
      form.append('totalTransfer', totalTransfer)
      const res = await fetch('/api/pembayaran/bukti', { method: 'POST', body: form })
      const isi = await res.json()
      if (!res.ok) throw new Error(isi?.error || 'Gagal mengunggah bukti')
      setPesanSukses(isi.pesan || 'Bukti berhasil diunggah.')
      setBerkasBukti(null)
      setBukaModalBukti(false)
      await muat()
    } catch (error: any) {
      setPesanError(error?.message || 'Gagal mengunggah bukti')
    } finally {
      setSedangMemproses(false)
    }
  }

  /** Mengirim seluruh perubahan yang dipilih lewat satu tombol "Ajukan Perubahan". */
  async function ajukanPerubahan() {
    if (!pesanan) return
    type Permintaan = { url: string; body: Record<string, unknown>; sukses: string }
    const permintaan: Permintaan[] = []

    // 1. Jadwal pengambilan
    if (jadwalTerkunci) {
      if (usulanTertunda?.jenis !== 'USULAN_ADMIN' && batalkanUsulan) {
        permintaan.push({
          url: '/api/jadwal',
          body: {
            action:
              usulanTertunda?.jenis === 'PENGAJUAN_CUSTOMER'
                ? 'BATAL_USULAN_SAYA'
                : 'BATAL_PENGAJUAN',
            orderId: pesanan.id,
            alasan: alasanJadwal,
          },
          sukses: 'Pengajuan jadwal Anda dibatalkan.',
        })
      } else if (usulanTertunda?.jenis === 'USULAN_ADMIN' && keputusanUsulan) {
        if (keputusanUsulan === 'TOLAK' && alasanJadwal.trim().length < 3) {
          setPesanError('Alasan penolakan usulan admin wajib diisi minimal 3 karakter')
          return
        }
        permintaan.push({
          url: '/api/jadwal',
          body: {
            action: keputusanUsulan === 'SETUJU' ? 'SETUJU_USULAN' : 'TOLAK_USULAN',
            orderId: pesanan.id,
            alasan: alasanJadwal,
          },
          sukses: 'Keputusan usulan admin berhasil dicatat.',
        })
      }
    } else {
      const perluPilihTanggal = ['MENUNGGU_KONFIRMASI', 'PERLU_TANGGAL_BARU'].includes(
        pesanan.pickupStatus
      )
      const tanggalBerubah = tanggalJadwal !== pesanan.pickupSundayDate
      if (tanggalJadwal && (perluPilihTanggal || tanggalBerubah)) {
        if (!perluPilihTanggal && alasanJadwal.trim().length < 3) {
          setPesanError('Alasan perubahan jadwal wajib diisi minimal 3 karakter')
          return
        }
        permintaan.push({
          url: '/api/jadwal',
          body: {
            action: perluPilihTanggal ? 'PILIH_TANGGAL' : 'AJUKAN_UBAH',
            orderId: pesanan.id,
            pickupSundayDate: tanggalJadwal,
            alasan: alasanJadwal,
          },
          sukses: 'Pengajuan jadwal berhasil dikirim.',
        })
      }
    }

    // 2. Metode pembayaran
    if (menungguPembayaran) {
      if (metodeTerkunci) {
        if (batalkanMetode) {
          permintaan.push({
            url: '/api/pembayaran/metode',
            body: { action: 'BATAL', orderId: pesanan.id, metodeBaru, alasan: alasanMetode },
            sukses: 'Pengajuan ubah metode dibatalkan.',
          })
        }
      } else if (metodeBaru !== pesanan.paymentMethod) {
        if (alasanMetode.trim().length < 3) {
          setPesanError('Alasan perubahan metode wajib diisi minimal 3 karakter')
          return
        }
        permintaan.push({
          url: '/api/pembayaran/metode',
          body: { action: 'AJUKAN', orderId: pesanan.id, metodeBaru, alasan: alasanMetode },
          sukses: 'Pengajuan ubah metode berhasil dikirim.',
        })
      }
    }

    // 3. Perpanjangan tenggat (khusus QRIS)
    if (
      menungguPembayaran &&
      pesanan.paymentMethod === 'QRIS' &&
      !tenggatTerkunci &&
      alasanTenggat.trim().length > 0
    ) {
      if (alasanTenggat.trim().length < 3) {
        setPesanError('Alasan perpanjangan wajib diisi minimal 3 karakter')
        return
      }
      const tambahan = Number(jamTambahan)
      if (!Number.isFinite(tambahan) || tambahan < 1 || tambahan > 168) {
        setPesanError('Tambahan waktu harus antara 1 sampai 168 jam')
        return
      }
      permintaan.push({
        url: '/api/pembayaran/tenggat',
        body: { orderId: pesanan.id, alasan: alasanTenggat, jamTambahan: tambahan },
        sukses: 'Pengajuan perpanjangan tenggat berhasil dikirim.',
      })
    }

    if (permintaan.length === 0) {
      setPesanError('Pilih minimal satu perubahan yang ingin diajukan.')
      return
    }

    setSedangMemproses(true)
    setPesanError(null)
    setPesanSukses(null)
    const pesan: string[] = []
    try {
      for (const item of permintaan) {
        const res = await fetch(item.url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(item.body),
        })
        const isi = await res.json()
        if (!res.ok) throw new Error(isi?.error || 'Pengajuan gagal')
        pesan.push(isi.pesan || item.sukses)
      }
      setPesanSukses(pesan.join(' '))
      setAlasanJadwal('')
      setAlasanMetode('')
      setAlasanTenggat('')
      setBukaAksi(false)
      await muat()
    } catch (error: any) {
      setPesanError(error?.message || 'Pengajuan gagal')
      if (pesan.length > 0) await muat()
    } finally {
      setSedangMemproses(false)
    }
  }

  function gantiPilihan(id: string, dicentang: boolean) {
    setDaftarTerpilih((sebelumnya) =>
      dicentang
        ? [...new Set([...sebelumnya, id])]
        : sebelumnya.filter((nilai) => nilai !== id)
    )
  }

  async function batalkanPesanan() {
    if (!pesanan) return
    if (alasanPembatalan.trim().length < 3) {
      setPesanError('Alasan pembatalan wajib diisi minimal 3 karakter')
      return
    }
    const konfirmasi = window.confirm(
      'Pembatalan bersifat final dan stok buku akan dikembalikan. Lanjutkan?'
    )
    if (!konfirmasi) return
    setSedangMemproses(true)
    setPesanError(null)
    setPesanSukses(null)
    try {
      const res = await fetch('/api/pembatalan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: pesanan.id, alasan: alasanPembatalan }),
      })
      const isi = await res.json()
      if (!res.ok) throw new Error(isi?.error || 'Pembatalan gagal')
      setPesanSukses(isi.pesan || 'Pesanan berhasil dibatalkan.')
      setAlasanPembatalan('')
      setBukaAksi(false)
      await muat()
    } catch (error: any) {
      setPesanError(error?.message || 'Pembatalan gagal')
    } finally {
      setSedangMemproses(false)
    }
  }

  useEffect(() => {
    if (!daftarTerpilih.length || !pesanan) return
    const nilai = daftarTerpilih.reduce((jumlah: number, id) => {
      if (id === pesanan.id) return jumlah + pesanan.totalAmount
      const lain = pesananLain.find((p) => p.id === id)
      return jumlah + (lain?.totalAmount || 0)
    }, 0)
    setTotalTransfer(String(nilai))
  }, [daftarTerpilih, pesanan, pesananLain])

  if (perluLogin) {
    return (
      <div className="container" style={{ padding: '2rem 0' }}>
        <AlertBanner
          type="warning"
          title="Silakan masuk terlebih dahulu"
          description="Detail pesanan hanya tersedia bagi pemilik pesanan."
        />
        <Button onClick={() => router.push('/login')}>Masuk ke Akun</Button>
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6">
      {berhasilDariUrl && (
        <AlertBanner
          type="success"
          title="Pesanan berhasil dibuat"
          description="Silakan selesaikan pembayaran sebelum tenggat berakhir."
          autoDismissMs={3500}
          onClose={() => setBerhasilDariUrl(false)}
        />
      )}

      <PageHeader
        title="Detail Pesanan"
        subtitle="Pantau pembayaran, jadwal pengambilan, dan riwayat pesanan Anda."
        className="mb-4 scroll-mt-24"
        style={gayaHeaderHalaman}
      />

      {pesanError && (
        <AlertBanner
          type="error"
          title="Perhatian"
          description={pesanError}
          onClose={() => setPesanError(null)}
        />
      )}
      {pesanSukses && (
        <AlertBanner
          type="success"
          title="Berhasil"
          description={pesanSukses}
          autoDismissMs={3500}
          onClose={() => setPesanSukses(null)}
        />
      )}

      {memuat || !idPesanan ? (
        <Card style={gayaKartu}>
          <CardContent>
            <p>Sedang memuat detail pesanan...</p>
          </CardContent>
        </Card>
      ) : !pesanan ? null : (
        <>
          {pesanan.cancelReason && (
            <AlertBanner
              type="warning"
              title="Pesanan dibatalkan"
              description={pesanan.cancelReason}
            />
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
            {/* Kolom kiri: seluruh informasi pesanan */}
            <div className="grid content-start gap-4 md:col-span-7">
              {/* 1. Ringkasan kode & status pesanan */}
              <Card style={gayaKartu}>
                <CardHeader style={gayaKepalaKartu}>
                  <div className="flex w-full flex-wrap items-center justify-between gap-2">
                    <h2 className="m-0 font-serif text-base text-[var(--text-primary)]">
                      {pesanan.orderNumber}
                    </h2>
                    <Badge
                      variant={varianStatusPesanan(pesanan.orderStatus)}
                      className="px-3 py-1 text-sm font-semibold"
                    >
                      {labelStatusPesanan(pesanan.orderStatus)}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="grid content-start">
                  <BarisInfo label="Status pembayaran">
                    <Badge variant={varianStatusBukti(pesanan.paymentProofStatus)}>
                      {labelStatusBukti(pesanan.paymentProofStatus)}
                    </Badge>
                  </BarisInfo>
                  <BarisInfo label="Status jadwal">
                    <Badge variant={varianStatusJadwal(pesanan.pickupStatus)}>
                      {labelStatusJadwal(pesanan.pickupStatus)}
                    </Badge>
                  </BarisInfo>
                  {statusRefundBerlaku(pesanan.refundStatus) && (
                    <BarisInfo label="Status refund">
                      <Badge variant="warning">{labelStatusRefund(pesanan.refundStatus)}</Badge>
                    </BarisInfo>
                  )}
                  <BarisInfo label="Metode pembayaran">
                    {pesanan.paymentMethod === 'QRIS'
                      ? pesanan.paymentProofStatus !== 'BELUM_DIUNGGAH' ||
                        pesanan.riwayatBukti.length > 0
                        ? 'QRIS (bukti terkirim)'
                        : 'QRIS'
                      : 'Tunai di Tempat (CFD)'}
                  </BarisInfo>
                  <BarisInfo label="Pengambilan">
                    {formatPengambilanRingkas(pesanan.pickupSundayDate, tanggalMingguPendek)}
                  </BarisInfo>
                  <BarisInfo label="Tenggat pembayaran">
                    {tanggalLengkap(pesanan.paymentDeadline)} WIB
                  </BarisInfo>
                  <BarisInfo label="Sisa waktu">
                    <Badge
                      variant={sisaDetikDihitung <= 0 ? 'danger' : 'warning'}
                      className="px-3 py-1 text-sm font-bold tabular-nums"
                    >
                      {formatSisa(sisaDetikDihitung)}
                    </Badge>
                    {pesanan.pausedAt && typeof pesanan.pausedRemainingSeconds === 'number' ? (
                      <span className="ml-2 align-middle text-xs font-normal text-[var(--text-secondary)]">
                        (dijeda)
                      </span>
                    ) : null}
                  </BarisInfo>
                  {pesanan.paidAt && (
                    <BarisInfo label="Lunas pada">
                      {tanggalLengkap(pesanan.paidAt)} WIB
                    </BarisInfo>
                  )}
                  <BarisInfo label="Dibuat">
                    {tanggalLengkap(pesanan.createdAt)} WIB
                  </BarisInfo>

                  {pesanan.paymentRejectReason && (
                    <NoticeBox variant="warning" className="mt-2">
                      Alasan penolakan: {pesanan.paymentRejectReason}
                    </NoticeBox>
                  )}
                  {pesanan.proofRequestReason && (
                    <NoticeBox variant="warning" className="mt-2">
                      Bukti baru diminta: {pesanan.proofRequestReason}
                    </NoticeBox>
                  )}
                </CardContent>
              </Card>

              {/* 2. Jadwal pengambilan */}
              <Card style={gayaKartu}>
                <CardHeader style={gayaKepalaKartu}>
                  <div className="flex w-full flex-wrap items-center justify-between gap-2">
                    <h2 className="m-0 font-serif text-base text-[var(--text-primary)]">
                      Jadwal Pengambilan Minggu
                    </h2>
                    <Badge variant={varianStatusJadwal(pesanan.pickupStatus)}>
                      {labelStatusJadwal(pesanan.pickupStatus)}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="grid content-start gap-2">
                  <BarisInfo label="Tanggal aktif">
                    {formatPengambilanRingkas(
                      pesanan.pickupSundayDate,
                      tanggalMingguPendek
                    )}
                  </BarisInfo>
                  {pesanan.pickupGroupId && (
                    <BarisInfo label="Jadwal gabungan">
                      {pesanan.anggotaGabungan
                        .filter((a) => a.id !== pesanan.id)
                        .map((a) => a.orderNumber)
                        .join(', ') || 'pesanan lainnya'}
                    </BarisInfo>
                  )}

                  {pesanan.completedAt && (
                    <AlertBanner
                      type="success"
                      title="Pesanan selesai"
                      description={`Buku diserahkan pada ${tanggalLengkap(pesanan.completedAt)} WIB.`}
                    />
                  )}
                  {pesanan.noShowAt && (
                    <AlertBanner
                      type="warning"
                      title="Tidak hadir pada jadwal"
                      description={
                        (pesanan.noShowReason || 'Customer tidak hadir sebelum pukul 09.00 WIB.') +
                        (pesanan.noShowHoldDeadline
                          ? ` Buku ditahan sampai ${tanggalLengkap(pesanan.noShowHoldDeadline)} WIB.`
                          : '') +
                        ' Tidak ada pembatalan otomatis. Hubungi admin atau ajukan jadwal baru.'
                      }
                    />
                  )}

                  {usulanTertunda?.jenis === 'USULAN_ADMIN' && (
                    <AlertBanner
                      type="info"
                      title="Admin mengusulkan jadwal baru"
                      description={
                        `Tanggal usulan: ${tanggalMingguPendek(usulanTertunda.tanggalBaru)}. ` +
                        `Alasan: ${usulanTertunda.alasan || '-'}. ` +
                        'Jadwal lama tetap berlaku sampai Anda menyetujui.'
                      }
                    />
                  )}

                  {jadwalTerkunci && (
                    <AlertBanner
                      type="info"
                      title="Pengajuan jadwal menunggu konfirmasi"
                      description={
                        usulanTertunda?.jenis === 'PENGAJUAN_CUSTOMER'
                          ? `Tanggal ${tanggalMingguPendek(usulanTertunda.tanggalBaru)} masih menunggu keputusan admin. Jadwal aktif tetap berlaku.`
                          : 'Jadwal yang diajukan masih menunggu keputusan admin. Jadwal aktif tetap berlaku.'
                      }
                    />
                  )}

                  {pesanan.riwayatJadwal.length > 0 && (
                    <div className="grid gap-1.5 border-t border-[var(--border-subtle)] pt-2.5">
                      <strong className="text-sm text-[var(--text-primary)]">
                        Riwayat Pengajuan Jadwal
                      </strong>
                      {pesanan.riwayatJadwal.map((usulan) => (
                        <div
                          key={usulan.id}
                          className="break-words text-xs leading-relaxed text-[var(--text-secondary)]"
                        >
                          {tanggalLengkap(usulan.createdAt)} WIB ·{' '}
                          {usulan.jenis === 'USULAN_ADMIN' ? 'Usulan admin' : 'Pengajuan sendiri'}:{' '}
                          {tanggalMingguPendek(usulan.tanggalBaru)} · {usulan.status}
                          {usulan.alasan ? ` · ${usulan.alasan}` : ''}
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* 3. Daftar buku yang dipesan */}
              <Card style={gayaKartu}>
                <CardHeader style={gayaKepalaKartuKolom}>
                  <h2 className="m-0 font-serif text-base text-[var(--text-primary)]">
                    Buku yang Dipesan
                  </h2>
                  <p className="m-0 text-xs text-[var(--text-secondary)]">
                    Harga mengikuti snapshot saat pesanan dibuat.
                  </p>
                </CardHeader>
                <CardContent className="grid content-start gap-2.5">
                  {pesanan.orderItems.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-2.5"
                    >
                      <div className="min-w-0">
                        <strong className="break-words text-[var(--text-primary)]">
                          {item.snapshotTitle}
                        </strong>
                        <div className="text-xs text-[var(--text-secondary)]">
                          Kode: {item.snapshotCode || '-'} · {item.quantity} eksemplar ·{' '}
                          {rupiah(item.snapshotSellingPrice)} / eksemplar
                        </div>
                      </div>
                      <strong className="shrink-0 text-[var(--text-primary)]">
                        {rupiah(item.subtotal)}
                      </strong>
                    </div>
                  ))}
                  <div className="flex items-center justify-between gap-3">
                    <strong>Total Pesanan</strong>
                    <strong className="text-[var(--text-primary)]">
                      {rupiah(pesanan.totalAmount)}
                    </strong>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Kolom kanan: pembayaran, riwayat bukti & aksi, sticky pada desktop */}
            <div className="grid content-start gap-4 md:col-span-5 lg:sticky lg:top-24 lg:self-start">
              {/* Pembayaran QRIS + unggah bukti */}
              {menungguPembayaran && (
                <Card style={gayaKartu}>
                  <CardHeader style={gayaKepalaKartuKolom}>
                    <h2 className="m-0 font-serif text-base text-[var(--text-primary)]">
                      {pesanan.paymentMethod === 'QRIS'
                        ? 'Pembayaran QRIS'
                        : 'Pembayaran Tunai di Tempat'}
                    </h2>
                    <p className="m-0 text-xs text-[var(--text-secondary)]">
                      {pesanan.paymentMethod === 'QRIS'
                        ? sudahAdaBukti
                          ? 'Bukti pembayaran telah dikirim. Klik tombol di bawah untuk melihat pratinjau atau unggah ulang.'
                          : 'Pindai kode QRIS toko, lalu unggah bukti transfer.'
                        : 'Unggah bukti pembayaran bila diminta admin.'}
                    </p>
                  </CardHeader>
                  <CardContent className="grid content-start gap-2.5">
                    {pesanan.paymentMethod === 'QRIS' &&
                      (qris ? (
                        <>
                          <img
                            src={qris.imageUrl}
                            alt="Kode QRIS toko"
                            className="mx-auto h-auto w-full max-w-[260px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] object-contain p-1"
                          />
                          {!sudahAdaBukti && (
                            <NoticeBox variant="info">{qris.pesan}</NoticeBox>
                          )}
                        </>
                      ) : (
                        <NoticeBox variant="warning">
                          QRIS toko belum tersedia. Hubungi Admin Utama.
                        </NoticeBox>
                      ))}

                    {metodeTerkunci ? (
                      <NoticeBox variant="info">
                        Unggah bukti dijeda sementara sampai pengajuan ubah metode
                        diputuskan admin. Hitung mundur pembayaran juga dijeda.
                      </NoticeBox>
                    ) : !sudahAdaBukti ? (
                      <>
                        {pesananLain.length > 0 && (
                          <div className="grid gap-1.5">
                            <NoticeBox variant="info">
                              Jika satu transfer QRIS membayar beberapa pesanan, centang semua
                              pesanan yang terkait:
                            </NoticeBox>
                            {pesananLain.map((item) => (
                              <label
                                key={item.id}
                                className="flex items-start gap-2 text-sm text-[var(--text-primary)]"
                              >
                                <input
                                  type="checkbox"
                                  className="mt-1"
                                  checked={daftarTerpilih.includes(item.id)}
                                  onChange={(e) => gantiPilihan(item.id, e.target.checked)}
                                />
                                <span className="min-w-0 break-words">
                                  {item.orderNumber} — {rupiah(item.totalAmount)}
                                </span>
                              </label>
                            ))}
                          </div>
                        )}
                        <Input
                          label="Gambar bukti transfer (JPG/PNG/WebP, maksimal 5 MB)"
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={(e) => setBerkasBukti(e.target.files?.[0] ?? null)}
                        />
                        <Input
                          label="Nominal transfer (Rupiah)"
                          type="number"
                          min={1}
                          value={totalTransfer}
                          onChange={(e) => setTotalTransfer(e.target.value)}
                          helperText={`Total pesanan terpilih: ${rupiah(totalTerpilih)}`}
                        />
                      </>
                    ) : null}
                  </CardContent>
                  {sudahAdaBukti ? (
                    <CardFooter style={gayaKakiKartu}>
                      <Button
                        onClick={() => {
                          setPesanError(null)
                          setPesanSukses(null)
                          setBerkasBukti(null)
                          setBukaModalBukti(true)
                        }}
                        className="w-full"
                      >
                        Bukti Pembayaran Terkirim
                      </Button>
                    </CardFooter>
                  ) : (
                    !metodeTerkunci && (
                      <CardFooter style={gayaKakiKartu}>
                        <Button
                          onClick={unggahBukti}
                          isLoading={sedangMemproses}
                          disabled={!berkasBukti}
                          className="w-full"
                        >
                          Kirim Bukti Pembayaran
                        </Button>
                      </CardFooter>
                    )
                  )}
                </Card>
              )}

              {/* Riwayat bukti pembayaran: diposisikan tepat di bawah kartu Pembayaran QRIS */}
              {pesanan.riwayatBukti.length > 0 && (
                <Card style={gayaKartu}>
                  <CardHeader style={gayaKepalaKartuKolom}>
                    <h2 className="m-0 font-serif text-base text-[var(--text-primary)]">
                      Riwayat Bukti Pembayaran
                    </h2>
                    <p className="m-0 text-xs text-[var(--text-secondary)]">
                      {pesanan.riwayatBukti.length} bukti pernah diunggah untuk pesanan ini.
                    </p>
                  </CardHeader>
                  <CardContent className="grid content-start gap-2.5">
                    {pesanan.riwayatBukti.map((bukti) => (
                      <div
                        key={bukti.id}
                        className="flex flex-wrap gap-3 border-b border-[var(--border-subtle)] pb-2.5 last:border-b-0 last:pb-0"
                      >
                        <img
                          src={bukti.imageUrl}
                          alt="Bukti transfer"
                          className="h-[90px] w-[90px] shrink-0 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] object-contain"
                        />
                        <div className="min-w-0 flex-1 break-words text-xs leading-relaxed text-[var(--text-secondary)]">
                          <div>
                            {tanggalLengkap(bukti.uploadedAt)} WIB · {rupiah(bukti.amount)}
                          </div>
                          <div>Status: {labelStatusBukti(bukti.status)}</div>
                          {bukti.rejectionReason && (
                            <div className="text-[var(--status-danger-text)]">
                              Alasan: {bukti.rejectionReason}
                            </div>
                          )}
                          {bukti.proofRequestReason && (
                            <div className="text-[var(--status-danger-text)]">
                              Bukti baru: {bukti.proofRequestReason}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              {/* Satu kotak aksi: Ajukan Perubahan + navigasi */}
              <Card style={gayaKartu}>
                <CardHeader style={gayaKepalaKartuKolom}>
                  <h2 className="m-0 font-serif text-base text-[var(--text-primary)]">
                    Aksi Pesanan
                  </h2>
                  <p className="m-0 text-xs text-[var(--text-secondary)]">
                    Ajukan perubahan jadwal, pembayaran, atau pembatalan dalam satu tempat.
                  </p>
                </CardHeader>
                <CardContent className="grid content-start gap-2.5">
                  {pesanan.orderStatus === 'DIBATALKAN' ? (
                    <AlertBanner
                      type="warning"
                      title="Pesanan dibatalkan"
                      description={
                        (pesanan.cancelReason || 'Pembatalan dicatat.') +
                        ' Pembatalan bersifat final. Jika pembayaran sudah lunas, refund dikelola terpisah oleh Admin Utama.'
                      }
                    />
                  ) : pesanan.orderStatus === 'SELESAI' ? (
                    <AlertBanner
                      type="info"
                      title="Pesanan selesai"
                      description="Pesanan yang sudah selesai tidak dapat diubah atau dibatalkan."
                    />
                  ) : (
                    <>
                      {pembayaranFinal && (
                        <AlertBanner
                          type="warning"
                          title="Pembayaran sudah disetujui final"
                          description="Customer tidak dapat membatalkan sendiri. Silakan hubungi admin untuk pembatalan dan pengajuan refund."
                        />
                      )}
                      <Button
                        onClick={() => {
                          setPesanError(null)
                          setPesanSukses(null)
                          setBukaAksi(true)
                        }}
                        className="w-full"
                      >
                        Ajukan Perubahan
                      </Button>
                      <p className="m-0 text-xs leading-relaxed text-[var(--text-secondary)]">
                        Ubah jadwal, gabungkan jadwal, ajukan metode pembayaran, minta
                        perpanjangan tenggat, atau batalkan pesanan melalui satu formulir.
                      </p>
                    </>
                  )}
                </CardContent>
                <CardFooter style={gayaKakiKartu}>
                  <div className="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap">
                    <Button
                      variant="secondary"
                      onClick={() => router.push('/pesanan')}
                      className="w-full sm:w-auto"
                    >
                      Kembali ke Daftar Pesanan
                    </Button>
                    <Button
                      onClick={() => router.push('/katalog')}
                      className="w-full sm:w-auto"
                    >
                      Belanja Lagi
                    </Button>
                  </div>
                </CardFooter>
              </Card>
            </div>
          </div>

          {/* Modal pratinjau & ubah bukti pembayaran terkirim */}
          <Modal
            open={bukaModalBukti}
            onOpenChange={setBukaModalBukti}
            title="Bukti Pembayaran Terkirim"
            size="lg"
          >
            <div className="grid gap-4">
              {pesanError && (
                <AlertBanner
                  type="error"
                  title="Perhatian"
                  description={pesanError}
                  onClose={() => setPesanError(null)}
                  className="mb-0"
                />
              )}
              {pesanSukses && (
                <AlertBanner
                  type="success"
                  title="Berhasil"
                  description={pesanSukses}
                  autoDismissMs={3500}
                  onClose={() => setPesanSukses(null)}
                  className="mb-0"
                />
              )}

              {buktiTerbaru && (
                <section className="grid gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/60 p-4">
                  <JudulBagian>Pratinjau Bukti Pembayaran</JudulBagian>
                  <div className="flex justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                    <img
                      src={buktiTerbaru.imageUrl}
                      alt="Bukti pembayaran yang telah diunggah"
                      className="max-h-72 w-auto max-w-full rounded-md object-contain"
                    />
                  </div>
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2">
                    <BarisInfo label="Waktu unggah">
                      {tanggalLengkap(buktiTerbaru.uploadedAt)} WIB
                    </BarisInfo>
                    <BarisInfo label="Nominal">{rupiah(buktiTerbaru.amount)}</BarisInfo>
                    <BarisInfo label="Status verifikasi">
                      <Badge variant={varianStatusBukti(buktiTerbaru.status)}>
                        {labelStatusBukti(buktiTerbaru.status)}
                      </Badge>
                    </BarisInfo>
                  </div>
                  {buktiTerbaru.rejectionReason && (
                    <NoticeBox variant="warning">
                      Alasan penolakan: {buktiTerbaru.rejectionReason}
                    </NoticeBox>
                  )}
                  {buktiTerbaru.proofRequestReason && (
                    <NoticeBox variant="warning">
                      Permintaan bukti baru: {buktiTerbaru.proofRequestReason}
                    </NoticeBox>
                  )}
                </section>
              )}

              <section className="grid gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/60 p-4">
                <JudulBagian>Ubah / Unggah Ulang Bukti Pembayaran</JudulBagian>
                {metodeTerkunci ? (
                  <NoticeBox variant="info">
                    Unggah bukti dijeda sementara sampai pengajuan ubah metode diputuskan
                    admin. Hitung mundur pembayaran juga dijeda.
                  </NoticeBox>
                ) : (
                  <>
                    {pesananLain.length > 0 && (
                      <div className="grid gap-1.5">
                        <NoticeBox variant="info">
                          Jika satu transfer QRIS membayar beberapa pesanan, centang semua
                          pesanan yang terkait:
                        </NoticeBox>
                        {pesananLain.map((item) => (
                          <label
                            key={item.id}
                            className="flex items-start gap-2 text-sm text-[var(--text-primary)]"
                          >
                            <input
                              type="checkbox"
                              className="mt-1"
                              checked={daftarTerpilih.includes(item.id)}
                              onChange={(e) => gantiPilihan(item.id, e.target.checked)}
                            />
                            <span className="min-w-0 break-words">
                              {item.orderNumber} — {rupiah(item.totalAmount)}
                            </span>
                          </label>
                        ))}
                      </div>
                    )}
                    <Input
                      label="Gambar bukti transfer (JPG/PNG/WebP, maksimal 5 MB)"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => setBerkasBukti(e.target.files?.[0] ?? null)}
                    />
                    <Input
                      label="Nominal transfer (Rupiah)"
                      type="number"
                      min={1}
                      value={totalTransfer}
                      onChange={(e) => setTotalTransfer(e.target.value)}
                      helperText={`Total pesanan terpilih: ${rupiah(totalTerpilih)}`}
                    />
                    <Button
                      onClick={unggahBukti}
                      isLoading={sedangMemproses}
                      disabled={!berkasBukti}
                      className="w-full"
                    >
                      Kirim Bukti Pembayaran
                    </Button>
                  </>
                )}
              </section>
            </div>
          </Modal>

          {/* Modal terpusat & ringkas untuk seluruh pengajuan perubahan pesanan */}
          <Modal
            open={bukaAksi}
            onOpenChange={setBukaAksi}
            title="Ajukan Perubahan Pesanan"
            size="sm"
            footer={
              <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
                <Button
                  onClick={ajukanPerubahan}
                  isLoading={sedangMemproses}
                  className="w-full"
                >
                  Ajukan Perubahan
                </Button>
                <Button
                  variant="danger"
                  onClick={batalkanPesanan}
                  isLoading={sedangMemproses}
                  disabled={!bisaBatalkanSendiri}
                  title={
                    bisaBatalkanSendiri
                      ? undefined
                      : 'Pembatalan mandiri tidak tersedia untuk status pesanan ini'
                  }
                  className="w-full"
                >
                  Batalkan Pesanan
                </Button>
              </div>
            }
          >
            <div className="grid gap-3">
              {pesanError && (
                <AlertBanner
                  type="error"
                  title="Perhatian"
                  description={pesanError}
                  onClose={() => setPesanError(null)}
                  className="mb-0"
                />
              )}
              {pesanSukses && (
                <AlertBanner
                  type="success"
                  title="Berhasil"
                  description={pesanSukses}
                  autoDismissMs={3500}
                  onClose={() => setPesanSukses(null)}
                  className="mb-0"
                />
              )}

              {/* 1. Usulan jadwal pengambilan */}
              <section className="grid gap-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/60 p-3">
                <JudulBagian>Jadwal Pengambilan</JudulBagian>
                {jadwalTerkunci ? (
                  <>
                    <AlertBanner
                      type="info"
                      title="Pengajuan jadwal menunggu konfirmasi"
                      description={
                        usulanTertunda?.jenis === 'PENGAJUAN_CUSTOMER'
                          ? `Tanggal ${tanggalMingguPendek(usulanTertunda.tanggalBaru)} masih menunggu keputusan admin. Jadwal aktif tetap berlaku.`
                          : 'Jadwal yang diajukan masih menunggu keputusan admin. Jadwal aktif tetap berlaku.'
                      }
                      className="mb-0"
                    />
                    {usulanTertunda?.jenis !== 'USULAN_ADMIN' && (
                      <label className="flex items-start gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]">
                        <input
                          type="checkbox"
                          className="mt-0.5"
                          checked={batalkanUsulan}
                          onChange={(e) => setBatalkanUsulan(e.target.checked)}
                        />
                        <span>Batalkan pengajuan jadwal saya</span>
                      </label>
                    )}
                    {usulanTertunda?.jenis === 'USULAN_ADMIN' && (
                      <div className="grid gap-2">
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <PilihanKartu
                            aktif={keputusanUsulan === 'SETUJU'}
                            onClick={() => setKeputusanUsulan('SETUJU')}
                            judul="Setujui usulan"
                          />
                          <PilihanKartu
                            aktif={keputusanUsulan === 'TOLAK'}
                            onClick={() => setKeputusanUsulan('TOLAK')}
                            judul="Tolak usulan"
                          />
                        </div>
                        {!keputusanUsulan && (
                          <p className="m-0 text-xs text-[var(--text-secondary)]">
                            Pilih salah satu keputusan bila ingin memproses usulan admin.
                          </p>
                        )}
                        {keputusanUsulan === 'TOLAK' && (
                          <Input
                            as="textarea"
                            label="Alasan penolakan (wajib)"
                            rows={2}
                            value={alasanJadwal}
                            onChange={(e) => setAlasanJadwal(e.target.value)}
                          />
                        )}
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    {mingguTampil.length > 0 ? (
                      <div className="grid gap-2">
                        {mingguTampil.map((m) => (
                          <PilihanKartu
                            key={m}
                            aktif={tanggalJadwal === m}
                            onClick={() => setTanggalJadwal(m)}
                            judul={tanggalMingguPendek(m)}
                          />
                        ))}
                      </div>
                    ) : (
                      <NoticeBox variant="warning">
                        Belum ada tanggal Minggu yang tersedia. Hubungi admin.
                      </NoticeBox>
                    )}
                    <p className="m-0 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {TEKS_BATAS_PENGAMBILAN}
                    </p>
                    <Input
                      as="textarea"
                      label="Alasan perubahan jadwal (wajib bila mengubah tanggal)"
                      rows={2}
                      value={alasanJadwal}
                      onChange={(e) => setAlasanJadwal(e.target.value)}
                    />
                  </>
                )}
              </section>

              {/* 2. Ubah metode pembayaran */}
              {menungguPembayaran && (
                <section className="grid gap-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/60 p-3">
                  <JudulBagian>Metode Pembayaran</JudulBagian>
                  {metodeTerkunci ? (
                    <>
                      <AlertBanner
                        type="info"
                        title="Pengajuan metode menunggu keputusan"
                        description={`Perubahan metode ke ${
                          pesanan.methodChangeTo === 'TUNAI_CFD'
                            ? 'Tunai di Tempat (CFD)'
                            : 'QRIS'
                        } sedang menunggu keputusan admin. Hitung mundur dijeda.`}
                        className="mb-0"
                      />
                      <label className="flex items-start gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]">
                        <input
                          type="checkbox"
                          className="mt-0.5"
                          checked={batalkanMetode}
                          onChange={(e) => setBatalkanMetode(e.target.checked)}
                        />
                        <span>Batalkan pengajuan ubah metode</span>
                      </label>
                    </>
                  ) : (
                    <>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <PilihanKartu
                          aktif={metodeBaru === 'QRIS'}
                          onClick={() => setMetodeBaru('QRIS')}
                          judul="QRIS"
                          keterangan="Pindai kode / transfer"
                        />
                        <PilihanKartu
                          aktif={metodeBaru === 'TUNAI_CFD'}
                          onClick={() => setMetodeBaru('TUNAI_CFD')}
                          judul="Tunai di Tempat"
                          keterangan="Bayar saat ambil (CFD)"
                        />
                      </div>
                      <p className="m-0 text-xs text-[var(--text-secondary)]">
                        Metode aktif saat ini:{' '}
                        <strong className="text-[var(--text-primary)]">
                          {pesanan.paymentMethod === 'QRIS'
                            ? 'QRIS'
                            : 'Tunai di Tempat (CFD)'}
                        </strong>
                        . Pilih metode lain bila ingin mengajukan perubahan.
                      </p>
                      <Input
                        as="textarea"
                        label="Alasan perubahan metode (wajib bila metode diubah)"
                        rows={2}
                        value={alasanMetode}
                        onChange={(e) => setAlasanMetode(e.target.value)}
                      />
                    </>
                  )}
                </section>
              )}

              {/* 3. Perpanjangan tenggat (khusus QRIS) */}
              {menungguPembayaran && pesanan.paymentMethod === 'QRIS' && (
                <section className="grid gap-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/60 p-3">
                  <JudulBagian>Perpanjangan Tenggat</JudulBagian>
                  {tenggatTerkunci ? (
                    <AlertBanner
                      type="info"
                      title="Perpanjangan tenggat menunggu keputusan"
                      description="Pengajuan tambahan waktu masih menunggu keputusan admin. Hitung mundur pembayaran tetap berjalan."
                      className="mb-0"
                    />
                  ) : (
                    <>
                      <div className="grid gap-2 rounded-lg border-2 border-[var(--accent-primary)]/45 bg-[var(--accent-primary)]/5 p-2.5">
                        <Input
                          label="Tambahan waktu (jam, maksimal 168)"
                          type="number"
                          min={1}
                          max={168}
                          value={jamTambahan}
                          onChange={(e) => setJamTambahan(e.target.value)}
                          helperText="Pengajuan ini TIDAK menjeda hitung mundur pembayaran."
                        />
                      </div>
                      <Input
                        as="textarea"
                        label="Alasan perpanjangan (wajib bila diajukan)"
                        rows={2}
                        value={alasanTenggat}
                        onChange={(e) => setAlasanTenggat(e.target.value)}
                      />
                    </>
                  )}
                </section>
              )}

              {/* 4. Pembatalan pesanan */}
              <section className="grid gap-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/60 p-3">
                <JudulBagian>Batalkan Pesanan</JudulBagian>
                {pesanan.orderStatus === 'DIBATALKAN' ? (
                  <NoticeBox variant="warning">
                    Pesanan sudah dibatalkan. Pembatalan bersifat final.
                  </NoticeBox>
                ) : pesanan.orderStatus === 'SELESAI' ? (
                  <NoticeBox variant="info">
                    Pesanan yang sudah selesai tidak dapat dibatalkan.
                  </NoticeBox>
                ) : pembayaranFinal ? (
                  <NoticeBox variant="warning">
                    Pembayaran sudah disetujui final sehingga pembatalan mandiri tidak
                    tersedia. Hubungi admin untuk pembatalan dan pengajuan refund.
                  </NoticeBox>
                ) : bisaBatalkanSendiri ? (
                  <>
                    <AlertBanner
                      type="warning"
                      title="Pembatalan bersifat final"
                      description="Stok buku yang tertahan akan dikembalikan sekali. Isi alasan, lalu tekan tombol Batalkan Pesanan di bawah."
                      className="mb-0"
                    />
                    <Input
                      as="textarea"
                      label="Alasan pembatalan"
                      rows={2}
                      value={alasanPembatalan}
                      onChange={(e) => setAlasanPembatalan(e.target.value)}
                      helperText="Wajib diisi minimal 3 karakter."
                    />
                  </>
                ) : (
                  <NoticeBox variant="muted">
                    Pembatalan tidak tersedia untuk status pesanan ini.
                  </NoticeBox>
                )}
              </section>
            </div>
          </Modal>
        </>
      )}
    </div>
  )
}

// Admin Utama/Admin Biasa dialihkan ke /admin sebelum detail pesanan pelanggan
// dirender (GR-02). Proteksi data tetap ada di API /api/pesanan/[id].
export default function HalamanDetailPesanan({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  return (
    <BatasanPelanggan>
      <IsiDetailPesanan params={params} />
    </BatasanPelanggan>
  )
}
