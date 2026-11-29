'use client'

// src/app/admin/pesanan/PesananTerpaduKlien.tsx
// Satu halaman untuk seluruh pemrosesan pesanan online: verifikasi bayar,
// jadwal Minggu, pembatalan, dan refund. 100% Bahasa Indonesia.
// GR-02: tiap API tetap memvalidasi sesi & peran di server.
// GR-03: daftar yang dipakai berasal dari endpoint yang sudah menyaring
// field modal/laba untuk Admin Biasa.

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { AlertBanner, Badge, Button, Card, CardContent, CardHeader, Input } from '@/components/ui'
import {
  TAB_PROSES_PESANAN,
  gabungkanDaftarPesanan,
  labelTab,
  saringDaftarPesanan,
  tabDariQuery,
  type ItemPesananTerpadu,
  type TabProsesPesanan,
} from '@/lib/adminPesananTerpadu'
import PanelPembayaran from './PanelPembayaran'
import PanelJadwal from './PanelJadwal'
import PanelPembatalan from './PanelPembatalan'
import PanelRefund from './PanelRefund'

const kelasTautan =
  'inline-flex items-center gap-1.5 text-sm font-semibold text-[#7A4B32] underline decoration-[#C9A17D] underline-offset-4 hover:text-[#4D372D]'

const rupiah = (nilai: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(nilai || 0)

function penanda(item: ItemPesananTerpadu): string[] {
  const hasil: string[] = []
  if (item.perluBayar) hasil.push('Perlu bayar')
  if (item.perluJadwal) hasil.push('Perlu jadwal')
  if (item.perluPembatalanRefund) hasil.push('Batal/refund')
  if (item.siapAtauSelesai) hasil.push('Siap/selesai')
  return hasil
}

function perbaruiUrl(tab: TabProsesPesanan, orderId: string | null) {
  if (typeof window === 'undefined') return
  const parameter = new URLSearchParams()
  parameter.set('tab', tab)
  if (orderId) parameter.set('order', orderId)
  window.history.replaceState(null, '', `/admin/pesanan?${parameter.toString()}`)
}

export default function PesananTerpaduKlien({ role }: { role: 'ADMIN_BIASA' | 'ADMIN_UTAMA' }) {
  const parameter = useSearchParams()
  const [tab, setTab] = useState<TabProsesPesanan>(() => tabDariQuery(parameter.get('tab')))
  const [orderDariUrl, setOrderDariUrl] = useState<string | null>(() => parameter.get('order'))
  const [terpilih, setTerpilih] = useState<string | null>(() => parameter.get('order'))
  const [daftar, setDaftar] = useState<ItemPesananTerpadu[]>([])
  const [ringkasan, setRingkasan] = useState({ pembayaran: 0, jadwal: 0, pembatalanRefund: 0 })
  const [pencarian, setPencarian] = useState('')
  const [pesan, setPesan] = useState<string | null>(null)
  const [sedangMemuat, setSedangMemuat] = useState(true)

  const muat = useCallback(async () => {
    setSedangMemuat(true)
    setPesan(null)
    try {
      const [bayar, jadwal, batal, refund] = await Promise.allSettled([
        fetch('/api/admin/pembayaran', { cache: 'no-store' }),
        fetch('/api/admin/jadwal', { cache: 'no-store' }),
        fetch('/api/admin/pembatalan', { cache: 'no-store' }),
        fetch('/api/admin/refund', { cache: 'no-store' }),
      ])
      const gagal = [bayar, jadwal, batal, refund].filter((hasil) => hasil.status === 'rejected')
      if (gagal.length === 4) throw new Error('Gagal memuat antrean pesanan')

      const isi = async (hasil: PromiseSettledResult<Response>) =>
        hasil.status === 'fulfilled' && hasil.value.ok
          ? await hasil.value.json().catch(() => ({}))
          : {}
      const [isiBayar, isiJadwal, isiBatal, isiRefund] = await Promise.all([
        isi(bayar),
        isi(jadwal),
        isi(batal),
        isi(refund),
      ])

      setDaftar(
        gabungkanDaftarPesanan({
          pembayaran: isiBayar?.daftar || [],
          jadwal: isiJadwal?.daftar || [],
          pembatalan: isiBatal?.daftar || [],
          refund: isiRefund?.daftar || [],
        })
      )
      setRingkasan({
        pembayaran:
          Number(isiBayar?.ringkasan?.menungguPemeriksaan || 0) +
          Number(isiBayar?.ringkasan?.menungguPutusan || 0),
        jadwal:
          Number(isiJadwal?.ringkasan?.menungguKonfirmasi || 0) +
          Number(isiJadwal?.ringkasan?.perubahan || 0),
        pembatalanRefund: Number(isiBatal?.ringkasan?.perluRefund || 0),
      })
      if (gagal.length > 0) setPesan('Sebagian antrean tidak dapat dimuat; daftar yang tersedia tetap ditampilkan.')
    } catch (error: any) {
      setPesan(error?.message || 'Gagal memuat antrean pesanan')
    } finally {
      setSedangMemuat(false)
    }
  }, [])

  useEffect(() => {
    void muat()
  }, [muat])

  useEffect(() => {
    function sinkronisasiDariUrl() {
      const parameterSekarang = new URLSearchParams(window.location.search)
      const orderBaru = parameterSekarang.get('order')
      setTab(tabDariQuery(parameterSekarang.get('tab')))
      setOrderDariUrl(orderBaru)
      setTerpilih(orderBaru)
    }
    sinkronisasiDariUrl()
    window.addEventListener('popstate', sinkronisasiDariUrl)
    return () => window.removeEventListener('popstate', sinkronisasiDariUrl)
  }, [])

  function pilihTab(tabBaru: TabProsesPesanan) {
    setTab(tabBaru)
    perbaruiUrl(tabBaru, terpilih)
  }

  function pilihPesanan(id: string) {
    setTerpilih(id)
    setOrderDariUrl(id)
    perbaruiUrl(tab, id)
  }

  const tersaring = useMemo(() => {
    const hasil = saringDaftarPesanan(daftar, tab)
    const kata = pencarian.trim().toLowerCase()
    return kata ? hasil.filter((item) => item.orderNumber.toLowerCase().includes(kata) || item.id.includes(kata)) : hasil
  }, [daftar, tab, pencarian])

  const pesananTerpilih: ItemPesananTerpadu | null = useMemo(() => {
    const ditemukan = daftar.find((item) => item.id === terpilih)
    if (ditemukan) return ditemukan
    if (!orderDariUrl) return null
    return {
      id: orderDariUrl,
      orderNumber: 'Pesanan dari notifikasi',
      orderStatus: '',
      paymentProofStatus: '',
      paymentReviewStatus: null,
      totalAmount: 0,
      pickupStatus: null,
      pickupSundayDate: null,
      refundStatus: null,
      cancelReason: null,
      perluBayar: false,
      perluJadwal: false,
      perluPembatalanRefund: false,
      siapAtauSelesai: false,
    }
  }, [daftar, terpilih, orderDariUrl])

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl font-bold text-[#4D372D]">Proses Pesanan</h1>
          <p className="mt-1 text-sm text-[#6B4F43]">
            Verifikasi pembayaran, jadwal pengambilan, pembatalan, dan refund dalam satu halaman.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <a href="/admin/penjualan" className={kelasTautan}>
            ← Penjualan
          </a>
          <Badge variant="neutral">{role === 'ADMIN_UTAMA' ? 'Admin Utama' : 'Admin'}</Badge>
        </div>
      </div>

      {pesan && (
        <div className="mb-5">
          <AlertBanner type="warning" title="Perhatian" description={pesan} />
        </div>
      )}

      <div className="mb-5 flex flex-wrap gap-2">
        {TAB_PROSES_PESANAN.map((item) => (
          <Button
            key={item.value}
            variant={tab === item.value ? 'primary' : 'secondary'}
            onClick={() => pilihTab(item.value)}
            title={item.deskripsi}
          >
            {item.label}
          </Button>
        ))}
      </div>

      <div className="mb-5 flex flex-wrap gap-2">
        <Badge variant="info">Bayar menunggu: {ringkasan.pembayaran}</Badge>
        <Badge variant="warning">Jadwal perlu keputusan: {ringkasan.jadwal}</Badge>
        <Badge variant="danger">Refund perlu diproses: {ringkasan.pembatalanRefund}</Badge>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(260px,0.85fr)_minmax(0,1.6fr)]">
        <Card>
          <CardHeader>
            <h2 className="m-0 text-base font-semibold text-[#4D372D]">{labelTab(tab)}</h2>
          </CardHeader>
          <CardContent className="grid gap-3">
            <Input
              label="Cari nomor pesanan"
              placeholder="AKB-......-......"
              value={pencarian}
              onChange={(e) => setPencarian(e.target.value)}
            />
            {sedangMemuat ? (
              <p className="text-sm text-[#6B4F43]">Sedang memuat antrean...</p>
            ) : tersaring.length === 0 ? (
              <p className="text-sm text-[#6B4F43]">Tidak ada pesanan pada filter ini.</p>
            ) : (
              tersaring.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => pilihPesanan(item.id)}
                  className={`rounded-lg border p-3 text-left transition ${
                    terpilih === item.id
                      ? 'border-[#9C6B43] bg-[#EFE3CF]'
                      : 'border-[#E6DCD0] bg-[#FFFDF9] hover:border-[#C8B6A6]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="text-sm text-[#4D372D]">{item.orderNumber}</strong>
                    <span className="text-xs text-[#6B4F43]">{rupiah(item.totalAmount)}</span>
                  </div>
                  <p className="mt-1 text-xs text-[#6B4F43]">
                    {penanda(item).join(' · ') || 'Tidak ada aksi tertunda'}
                  </p>
                  {item.cancelReason && (
                    <p className="mt-1 text-xs text-[#7B2D26]">Alasan: {item.cancelReason}</p>
                  )}
                </button>
              ))
            )}
          </CardContent>
        </Card>

        <div className="grid content-start gap-4">
          {!pesananTerpilih ? (
            <Card>
              <CardHeader>
                <h2 className="m-0 text-base font-semibold text-[#4D372D]">Detail Pesanan</h2>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-[#6B4F43]">
                  Pilih pesanan di daftar untuk melihat seluruh panel aksinya di sini.
                </p>
              </CardContent>
            </Card>
          ) : (
            <>
              <Card>
                <CardHeader>
                  <h2 className="m-0 text-base font-semibold text-[#4D372D]">
                    {pesananTerpilih.orderNumber}
                  </h2>
                </CardHeader>
                <CardContent>
                  <p className="text-xs text-[#6B4F43]">
                    Semua panel di bawah memakai pesanan yang sama. Perubahan pada satu panel
                    langsung tercatat di database dan audit administratif.
                  </p>
                </CardContent>
              </Card>
              <PanelPembayaran key={`bayar-${pesananTerpilih.id}`} orderId={pesananTerpilih.id} />
              <PanelJadwal key={`jadwal-${pesananTerpilih.id}`} orderId={pesananTerpilih.id} />
              <PanelPembatalan key={`batal-${pesananTerpilih.id}`} orderId={pesananTerpilih.id} />
              <PanelRefund key={`refund-${pesananTerpilih.id}`} orderId={pesananTerpilih.id} />
            </>
          )}
        </div>
      </div>
    </main>
  )
}
