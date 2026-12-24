"use client"

// src/app/checkout/CheckoutKlien.tsx
// Isi checkout (Tahap 7) yang tampil sebagai MODAL di atas halaman keranjang.
// 100% Bahasa Indonesia, tema kertas klasik.
// Footer aksi menempel di bawah area gulir modal (sticky bottom bar) berisi
// total belanja serta tombol Buat Pesanan dan Batal / Kembali ke Keranjang.
// Rute lama /checkout dialihkan ke /keranjang?checkout=1.
// Tanggal pengambilan dibatasi 3 hari Minggu terdekat (validasi juga di server).

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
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
import { tampilkanToastGlobal } from '@/lib/toastGlobal'
import { TEKS_BATAS_PENGAMBILAN } from '@/lib/detailPesanan'
import { bukaModalAuth } from '@/lib/authKlien'
import {
  TEKS_MAKS_MINGGU_CHECKOUT,
  TENGGAT_PEMBAYARAN_JAM,
  daftarMingguCheckout,
} from '@/lib/pesanan'

type ItemKeranjang = {
  id: string
  bookId: string
  quantity: number
  subtotal: number
  book: { title: string; code: string; sellingPrice: number } | null
}

type PayloadKeranjang = {
  versi: number
  versiDisetujui: number
  perluTinjauUlang: boolean
  alasanTinjau: string | null
  items: ItemKeranjang[]
  total: number
}

type HasilCheckout = {
  pesanan?: { id: string; orderNumber: string } | null
  pesan?: string
  dibuatUlang?: boolean
  error?: string
}

type QrisAktif = {
  id: string
  imageUrl: string
  keterangan: string | null
  pesan: string
}

type PropsCheckout = {
  /** Tutup modal dan kembali ke keranjang. */
  onKembali: () => void
}

const UKURAN_MAKS_BUKTI = 5 * 1024 * 1024
const TIPE_BUKTI = ['image/jpeg', 'image/png', 'image/webp']

const rupiah = (nilai: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(nilai || 0)

export default function CheckoutKlien({ onKembali }: PropsCheckout) {
  const router = useRouter()
  const [keranjang, setKeranjang] = useState<PayloadKeranjang | null>(null)
  const [memuat, setMemuat] = useState(true)
  const [sedangProses, setSedangProses] = useState(false)
  const [perluLogin, setPerluLogin] = useState(false)
  const [tokoLibur, setTokoLibur] = useState(false)
  const [alasanLibur, setAlasanLibur] = useState<string | null>(null)
  const [metodePembayaran, setMetodePembayaran] = useState<'QRIS' | 'TUNAI_CFD'>('QRIS')
  const [tanggalAmbil, setTanggalAmbil] = useState('')
  const [idempotencyKey, setIdempotencyKey] = useState('')
  const [qris, setQris] = useState<QrisAktif | null>(null)
  const [berkasBukti, setBerkasBukti] = useState<File | null>(null)
  const [nominalTransfer, setNominalTransfer] = useState('')
  // Id pesanan yang sudah tersimpan; dipakai agar klik ulang hanya mengunggah
  // bukti (tidak membuat pesanan ganda) ketika unggahan pertama gagal.
  const [pesananDibuatId, setPesananDibuatId] = useState<string | null>(null)

  // Hanya 3 hari Minggu terdekat yang ditawarkan.
  const daftarTanggal = useMemo(() => daftarMingguCheckout(), [])

  useEffect(() => {
    setIdempotencyKey(
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `checkout-${Date.now()}-${Math.random().toString(36).slice(2)}`
    )
    if (daftarTanggal.length > 0) setTanggalAmbil(daftarTanggal[0])
  }, [daftarTanggal])

  const muat = useCallback(async () => {
    setMemuat(true)
    try {
      const [resKeranjang, resStatus] = await Promise.all([
        fetch('/api/keranjang', { cache: 'no-store' }),
        fetch('/api/store-status', { cache: 'no-store' }),
      ])

      if (resKeranjang.status === 401) {
        setPerluLogin(true)
        setKeranjang(null)
      } else {
        const data = await resKeranjang.json()
        if (!resKeranjang.ok) throw new Error(data?.error || 'Gagal memuat keranjang')
        setPerluLogin(false)
        setKeranjang(data as PayloadKeranjang)
        // Nominal transfer awal mengikuti total belanja; pengguna tetap dapat
        // menyesuaikannya bila satu transfer membayar lebih dari satu pesanan.
        setNominalTransfer(String(data?.total ?? 0))
      }

      if (resStatus.ok) {
        const status = await resStatus.json()
        setTokoLibur(!status.isOpen)
        setAlasanLibur(status.activeClosureReason || null)
      } else {
        // Gagal diverifikasi → checkout tetap diblokir di server
        setTokoLibur(true)
        setAlasanLibur('Status toko belum dapat diverifikasi. Silakan coba lagi nanti.')
      }
    } catch (error: any) {
      tampilkanToastGlobal({
        variant: 'error',
        teks: error?.message || 'Terjadi kesalahan saat memuat checkout',
      })
    } finally {
      setMemuat(false)
    }
  }, [])

  useEffect(() => {
    muat()
  }, [muat])

  // Kode QRIS toko dimuat untuk ditampilkan langsung saat metode QRIS dipilih.
  useEffect(() => {
    if (perluLogin) return
    let aktif = true
    fetch('/api/qris', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((isi) => {
        if (aktif) setQris(isi?.qris || null)
      })
      .catch(() => {
        if (aktif) setQris(null)
      })
    return () => {
      aktif = false
    }
  }, [perluLogin])

  function pilihBerkasBukti(berkas: File | null) {
    if (!berkas) {
      setBerkasBukti(null)
      return
    }
    if (!TIPE_BUKTI.includes(berkas.type)) {
      setBerkasBukti(null)
      tampilkanToastGlobal({
        variant: 'error',
        teks: 'Format bukti transfer harus JPG, PNG, atau WebP.',
      })
      return
    }
    if (berkas.size > UKURAN_MAKS_BUKTI) {
      setBerkasBukti(null)
      tampilkanToastGlobal({
        variant: 'error',
        teks: 'Ukuran bukti transfer maksimal 5 MB.',
      })
      return
    }
    setBerkasBukti(berkas)
  }

  // Kirim berkas bukti ke API setelah pesanan tersimpan.
  async function unggahBukti(idPesanan: string) {
    if (!berkasBukti) return
    const form = new FormData()
    form.append('file', berkasBukti)
    form.append('orderIds', JSON.stringify([idPesanan]))
    form.append('totalTransfer', String(Number(nominalTransfer) || keranjang?.total || 0))
    const res = await fetch('/api/pembayaran/bukti', { method: 'POST', body: form })
    const isi = await res.json().catch(() => null)
    if (!res.ok) throw new Error(isi?.error || 'Gagal mengunggah bukti transfer')
  }

  async function buatPesanan() {
    if (sedangProses) return
    setSedangProses(true)
    try {
      let idPesanan = pesananDibuatId

      // 1) Simpan pesanan terlebih dahulu (idempotensi tetap dijaga).
      if (!idPesanan) {
        if (!idempotencyKey) {
          setSedangProses(false)
          return
        }
        const res = await fetch('/api/checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            idempotencyKey,
            paymentMethod: metodePembayaran,
            pickupSundayDate: tanggalAmbil,
          }),
        })
        const data: HasilCheckout = await res.json()
        if (!res.ok) throw new Error(data?.error || 'Checkout gagal')

        idPesanan = data.pesanan?.id ?? null
        if (!idPesanan) {
          setSedangProses(false)
          router.push('/pesanan')
          return
        }
        setPesananDibuatId(idPesanan)
      }

      // 2) Bila QRIS dan pengguna memilih berkas, unggah bukti otomatis.
      if (metodePembayaran === 'QRIS' && berkasBukti) {
        try {
          await unggahBukti(idPesanan)
        } catch (error) {
          const pesan =
            error instanceof Error && error.message
              ? error.message
              : 'Gagal mengunggah bukti transfer'
          tampilkanToastGlobal({
            variant: 'error',
            teks:
              `Pesanan berhasil dibuat, tetapi bukti transfer gagal diunggah: ${pesan}. ` +
              'Silakan pilih ulang berkas lalu tekan "Unggah Bukti & Selesai".',
          })
          setSedangProses(false)
          return
        }
      }

      router.push(`/pesanan/${idPesanan}?berhasil=1`)
    } catch (error: any) {
      // Kunci idempotensi sengaja tidak diganti agar retry tidak membuat pesanan ganda.
      tampilkanToastGlobal({
        variant: 'error',
        teks: error?.message || 'Checkout gagal. Keranjang Anda tetap tersimpan.',
      })
      setSedangProses(false)
    }
  }

  const metodeQris = metodePembayaran === 'QRIS'
  const pesananSiap =
    Boolean(keranjang) &&
    !tokoLibur &&
    !keranjang?.perluTinjauUlang &&
    (keranjang?.items.length ?? 0) > 0 &&
    Boolean(tanggalAmbil) &&
    Boolean(idempotencyKey)

  const tombolUtamaNonaktif = sedangProses
    ? true
    : pesananDibuatId
      ? !(metodeQris && Boolean(berkasBukti))
      : !pesananSiap

  const totalTampil = keranjang?.total ?? 0

  return (
    <div className="grid gap-4">
      <NoticeBox variant="info">
        Pembayaran wajib diselesaikan dalam <strong>{TENGGAT_PEMBAYARAN_JAM} jam</strong>{' '}
        setelah pesanan dibuat.
      </NoticeBox>

      {tokoLibur && (
        <AlertBanner
          type="warning"
          isStoreClosed
          title="Toko sedang libur"
          closureReason={
            alasanLibur ||
            'Checkout tidak dapat diproses saat toko tutup. Keranjang Anda tetap tersimpan.'
          }
        />
      )}

      {perluLogin ? (
        <AlertBanner
          type="warning"
          title="Silakan masuk terlebih dahulu"
          description="Checkout hanya tersedia bagi pelanggan yang sudah masuk."
        >
          <div className="mt-3">
            <Button onClick={() => bukaModalAuth('masuk')}>Masuk ke Akun</Button>
          </div>
        </AlertBanner>
      ) : memuat ? (
        <Card>
          <CardContent>
            <p>Sedang menyiapkan checkout...</p>
          </CardContent>
        </Card>
      ) : !keranjang ? null : (
        <>
          {keranjang.perluTinjauUlang && (
            <AlertBanner
              type="warning"
              title="Keranjang perlu ditinjau ulang"
              description={
                (keranjang.alasanTinjau ||
                  'Stok berubah. Kembali ke keranjang dan setujui ulang sebelum checkout.') +
                ' Gunakan tombol "Batal / Kembali ke Keranjang" di bawah.'
              }
            />
          )}

          <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-2">
            <Card className="flex h-full flex-col">
              <CardHeader className="flex-col gap-1">
                <h2 className="m-0 font-serif text-lg text-[var(--text-primary)]">
                  Penentuan Pesanan
                </h2>
                <p className="m-0 text-xs text-[var(--text-secondary)]">
                  Pilih metode pembayaran dan tanggal pengambilan Minggu.
                </p>
              </CardHeader>
              <CardContent className="grid content-start gap-4">
                <Input
                  as="select"
                  label="Metode Pembayaran"
                  value={metodePembayaran}
                  onChange={(event) =>
                    setMetodePembayaran(event.target.value as 'QRIS' | 'TUNAI_CFD')
                  }
                  options={[
                    { value: 'QRIS', label: 'QRIS (Unggah Bukti Transfer)' },
                    { value: 'TUNAI_CFD', label: 'Tunai di Tempat (CFD)' },
                  ]}
                />
                <Input
                  as="select"
                  label="Tanggal Pengambilan (Minggu)"
                  value={tanggalAmbil}
                  onChange={(event) => setTanggalAmbil(event.target.value)}
                  options={daftarTanggal.map((tanggal) => ({
                    value: tanggal,
                    label: tanggal,
                  }))}
                  helperText={`Pengambilan hanya tersedia pada hari Minggu. ${TEKS_MAKS_MINGGU_CHECKOUT} ${TEKS_BATAS_PENGAMBILAN}`}
                />

                <div className="flex flex-wrap gap-2">
                  <Badge variant="info">Status awal: Menunggu Pembayaran</Badge>
                  <Badge variant="warning">Jadwal: Menunggu Konfirmasi</Badge>
                </div>

                {metodeQris ? (
                  <section
                    aria-label="Pembayaran QRIS dan bukti transfer"
                    className="grid gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3"
                  >
                    <h3 className="m-0 font-serif text-base text-[var(--text-primary)]">
                      Pembayaran QRIS
                    </h3>

                    {qris ? (
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                        <img
                          src={qris.imageUrl}
                          alt="Kode QRIS toko Akira Books"
                          className="h-auto w-40 max-w-full shrink-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] object-contain p-1"
                        />
                        <div className="grid min-w-0 flex-1 gap-2">
                          <NoticeBox variant="info">{qris.pesan}</NoticeBox>
                        </div>
                      </div>
                    ) : (
                      <NoticeBox variant="warning">
                        QRIS toko belum tersedia. Hubungi Admin Utama atau pilih Tunai di Tempat
                        (CFD).
                      </NoticeBox>
                    )}

                    <Input
                      label="Gambar bukti transfer (JPG/PNG/WebP, maksimal 5 MB)"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(event) => pilihBerkasBukti(event.target.files?.[0] ?? null)}
                      helperText="Bukti otomatis diunggah setelah pesanan berhasil dibuat."
                    />
                    <Input
                      label="Nominal transfer (Rupiah)"
                      type="number"
                      min={1}
                      value={nominalTransfer}
                      onChange={(event) => setNominalTransfer(event.target.value)}
                      helperText={`Total belanja: ${rupiah(totalTampil)}`}
                    />
                    {berkasBukti && (
                      <p className="m-0 break-all text-xs text-[var(--text-secondary)]">
                        Berkas terpilih: {berkasBukti.name}
                      </p>
                    )}
                  </section>
                ) : (
                  <NoticeBox variant="muted">
                    Metode Tunai di Tempat (CFD) tidak memerlukan unggah bukti transfer.
                    Pembayaran dilakukan langsung di booth saat pengambilan.
                  </NoticeBox>
                )}
              </CardContent>
            </Card>

            <Card className="flex h-full flex-col">
              <CardHeader className="flex-col gap-1">
                <h2 className="m-0 font-serif text-lg text-[var(--text-primary)]">
                  Ringkasan Belanja
                </h2>
                <p className="m-0 text-xs text-[var(--text-secondary)]">
                  {keranjang.items.length} judul buku dalam keranjang Anda.
                </p>
              </CardHeader>
              <CardContent className="grid content-start gap-3">
                {keranjang.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-3"
                  >
                    <span className="min-w-0 break-words">
                      {item.book?.title || 'Buku'} × {item.quantity}
                      <span className="block text-xs text-[var(--text-secondary)]">
                        {item.book?.code || '-'}
                      </span>
                    </span>
                    <strong className="shrink-0 text-[var(--text-primary)]">
                      {rupiah(item.subtotal)}
                    </strong>
                  </div>
                ))}
                <div className="flex items-center justify-between gap-3">
                  <strong>Total</strong>
                  <strong className="text-[var(--text-primary)]">{rupiah(totalTampil)}</strong>
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      )}

      {/* Sticky bottom bar di dalam area gulir modal: total + aksi utama. */}
      <div className="sticky bottom-0 z-10 -mx-5 -mb-4 mt-1 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 px-5 py-4 backdrop-blur sm:-mx-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[0.65rem] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Total Belanja
            </div>
            <strong className="text-lg text-[var(--text-primary)]">{rupiah(totalTampil)}</strong>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" onClick={onKembali} disabled={sedangProses}>
              Batal / Kembali ke Keranjang
            </Button>
            {pesananDibuatId && (
              <Button
                variant="secondary"
                onClick={() => router.push(`/pesanan/${pesananDibuatId}?berhasil=1`)}
              >
                Lihat Detail Pesanan
              </Button>
            )}
            <Button
              onClick={buatPesanan}
              isLoading={sedangProses}
              disabled={tombolUtamaNonaktif || perluLogin || memuat}
            >
              {pesananDibuatId ? 'Unggah Bukti & Selesai' : 'Buat Pesanan'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
