'use client'

// src/app/admin/pesanan/PesananTerpaduKlien.tsx
// Satu halaman untuk seluruh pemrosesan pesanan online: verifikasi bayar,
// jadwal Minggu, dan pembatalan. Pilihan Konfirmasi/Tolak pada panel hanya
// menjadi draft di halaman; semua draft disimpan sekaligus oleh satu tombol
// "Simpan Keputusan" melalui satu endpoint transaksional. 100% Bahasa Indonesia.
// GR-02: tiap API tetap memvalidasi sesi & peran di server.
// GR-03: daftar yang dipakai berasal dari endpoint yang sudah menyaring
// field modal/laba untuk Admin Biasa.

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  Input,
  NoticeBox,
  Page,
  PageHeader,
  Section,
} from '@/components/ui'
import {
  TAB_PROSES_PESANAN,
  gabungkanDaftarPesanan,
  jadwalMenungguKonfirmasi,
  labelTab,
  pembatalanMenungguKeputusan,
  pembayaranMenungguVerifikasi,
  penandaStatusPesanan,
  saringDaftarPesanan,
  tabDariQuery,
  type ItemPesananTerpadu,
  type TabProsesPesanan,
} from '@/lib/adminPesananTerpadu'
import {
  bolehTampilkanPembatalan,
  semuaDraftSiapDisimpan,
  susunKeputusanBatch,
  type DraftPanelKeputusan,
} from '@/lib/keputusanAdminPesanan'
import PanelPembayaran from './PanelPembayaran'
import PanelJadwal from './PanelJadwal'
import PanelPembatalan from './PanelPembatalan'

const kelasTautan =
  'inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent-soft)] underline decoration-[var(--accent-primary)] underline-offset-4 hover:text-[var(--text-primary)]'

const rupiah = (nilai: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(nilai || 0)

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
  const [ringkasan, setRingkasan] = useState({ pembayaran: 0, jadwal: 0, pembatalan: 0 })
  const [pencarian, setPencarian] = useState('')
  const [pesan, setPesan] = useState<{ jenis: 'success' | 'warning'; teks: string } | null>(null)
  const [sedangMemuat, setSedangMemuat] = useState(true)

  // Draft lokal dari panel. Tidak ada panel yang menulis ke database sebelum
  // tombol Simpan Keputusan ditekan.
  const [draftBayar, setDraftBayar] = useState<DraftPanelKeputusan | null>(null)
  const [draftJadwal, setDraftJadwal] = useState<DraftPanelKeputusan | null>(null)
  const [simpanBerhasil, setSimpanBerhasil] = useState(false)
  const [sedangMenyimpan, setSedangMenyimpan] = useState(false)
  const [versiPanel, setVersiPanel] = useState(0)

  const terimaDraftBayar = useCallback((draft: DraftPanelKeputusan | null) => setDraftBayar(draft), [])
  const terimaDraftJadwal = useCallback(
    (draft: DraftPanelKeputusan | null) => setDraftJadwal(draft),
    []
  )

  const muat = useCallback(async () => {
    setSedangMemuat(true)
    try {
      const [bayar, jadwal, batal] = await Promise.allSettled([
        fetch('/api/admin/pembayaran', { cache: 'no-store' }),
        fetch('/api/admin/jadwal', { cache: 'no-store' }),
        fetch('/api/admin/pembatalan', { cache: 'no-store' }),
      ])
      const gagal = [bayar, jadwal, batal].filter((hasil) => hasil.status === 'rejected')
      if (gagal.length === 3) throw new Error('Gagal memuat antrean pesanan')

      const isi = async (hasil: PromiseSettledResult<Response>) =>
        hasil.status === 'fulfilled' && hasil.value.ok
          ? await hasil.value.json().catch(() => ({}))
          : {}
      const [isiBayar, isiJadwal, isiBatal] = await Promise.all([isi(bayar), isi(jadwal), isi(batal)])

      const gabungan = gabungkanDaftarPesanan({
        pembayaran: isiBayar?.daftar || [],
        jadwal: isiJadwal?.daftar || [],
        pembatalan: isiBatal?.daftar || [],
      })
      setDaftar(gabungan)
      // Hitung ulang dari status gabungan agar angka ringkasan hilang begitu
      // pembayaran/jadwal/pembatalan selesai diputuskan.
      setRingkasan({
        pembayaran: gabungan.filter(pembayaranMenungguVerifikasi).length,
        jadwal: gabungan.filter(jadwalMenungguKonfirmasi).length,
        pembatalan: gabungan.filter(pembatalanMenungguKeputusan).length,
      })
      if (gagal.length > 0) {
        setPesan({
          jenis: 'warning',
          teks: 'Sebagian antrean tidak dapat dimuat; daftar yang tersedia tetap ditampilkan.',
        })
      }
    } catch (error: any) {
      setPesan({ jenis: 'warning', teks: error?.message || 'Gagal memuat antrean pesanan' })
    } finally {
      setSedangMemuat(false)
    }
  }, [])

  useEffect(() => {
    void muat()
  }, [muat])

  function bersihkanDraft() {
    setDraftBayar(null)
    setDraftJadwal(null)
    setSimpanBerhasil(false)
    setPesan(null)
  }

  useEffect(() => {
    function sinkronisasiDariUrl() {
      const parameterSekarang = new URLSearchParams(window.location.search)
      const orderBaru = parameterSekarang.get('order')
      setTab(tabDariQuery(parameterSekarang.get('tab')))
      if (orderBaru !== orderDariUrl) bersihkanDraft()
      setOrderDariUrl(orderBaru)
      setTerpilih(orderBaru)
    }
    sinkronisasiDariUrl()
    window.addEventListener('popstate', sinkronisasiDariUrl)
    return () => window.removeEventListener('popstate', sinkronisasiDariUrl)
  }, [orderDariUrl])

  function pilihTab(tabBaru: TabProsesPesanan) {
    setTab(tabBaru)
    perbaruiUrl(tabBaru, terpilih)
  }

  function pilihPesanan(id: string) {
    if (id !== terpilih) bersihkanDraft()
    setTerpilih(id)
    setOrderDariUrl(id)
    perbaruiUrl(tab, id)
  }

  const tersaring = useMemo(() => {
    const hasil = saringDaftarPesanan(daftar, tab)
    const kata = pencarian.trim().toLowerCase()
    return kata
      ? hasil.filter(
          (item) => item.orderNumber.toLowerCase().includes(kata) || item.id.includes(kata)
        )
      : hasil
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
      paidAt: null,
      paymentMethod: null,
      totalAmount: 0,
      pickupStatus: null,
      pickupSundayDate: null,
      refundStatus: null,
      cancelReason: null,
      cancelledAt: null,
      perluBayar: false,
      perluJadwal: false,
      perluPembatalan: false,
      siapAtauSelesai: false,
    }
  }, [daftar, terpilih, orderDariUrl])

  const adaYangMenunggu = Boolean(draftBayar?.menunggu || draftJadwal?.menunggu)
  const semuaDraftSiap = semuaDraftSiapDisimpan([draftBayar, draftJadwal])

  async function simpanSemuaKeputusan() {
    if (!pesananTerpilih || sedangMenyimpan || !semuaDraftSiap) return
    setSedangMenyimpan(true)
    setPesan(null)
    try {
      const permintaan = susunKeputusanBatch({
        pembayaran: draftBayar?.pembayaran || null,
        jadwal: draftJadwal?.jadwal || null,
      })
      const res = await fetch(`/api/admin/pesanan/${encodeURIComponent(pesananTerpilih.id)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(permintaan),
      })
      const isi = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(isi?.error || 'Gagal menyimpan keputusan')
      setSimpanBerhasil(true)
      setPesan({
        jenis: 'success',
        teks: isi.pesan || 'Semua keputusan berhasil disimpan.',
      })
      setVersiPanel((nilai) => nilai + 1)
      await muat()
    } catch (error: any) {
      setPesan({
        jenis: 'warning',
        teks: error?.message || 'Gagal menyimpan keputusan',
      })
    } finally {
      setSedangMenyimpan(false)
    }
  }

  // Bagian pembatalan baru muncul setelah seluruh keputusan utama selesai
  // disimpan (atau saat memang tidak ada keputusan utama yang tertunda).
  // Pembatalan baru tersedia setelah status server menunjukkan keputusan utama
  // selesai. Penolakan final pertama sengaja mengembalikan kasus ke pemeriksa
  // awal (BR-014), sehingga badge ini tidak muncul lebih awal.
  const utamaSelesai = Boolean(
    pesananTerpilih && !pesananTerpilih.perluBayar && !pesananTerpilih.perluJadwal
  )
  const pembatalanTerlihat = useMemo(() => {
    if (!pesananTerpilih || !utamaSelesai) return false
    return bolehTampilkanPembatalan({
      pembayaran: pesananTerpilih,
      peran: role,
      jadwal: pesananTerpilih,
      pembatalan: pesananTerpilih,
      adaPengajuanPembatalan: pesananTerpilih.perluPembatalan,
    })
  }, [pesananTerpilih, role, utamaSelesai])

  return (
    <Page>
      <PageHeader
        title="Proses Pesanan"
        subtitle="Verifikasi pembayaran, jadwal pengambilan, dan pembatalan dalam satu halaman."
        actions={
          <div className="flex items-center gap-3">
            <a href="/admin/penjualan" className={kelasTautan}>
              ← Penjualan
            </a>
            <Badge variant="neutral">{role === 'ADMIN_UTAMA' ? 'Admin Utama' : 'Admin'}</Badge>
          </div>
        }
      />

      {pesan && (
        <Section>
          <AlertBanner
            type={pesan.jenis === 'success' ? 'success' : 'warning'}
            title={pesan.jenis === 'success' ? 'Berhasil' : 'Perhatian'}
            description={pesan.teks}
            autoDismissMs={pesan.jenis === 'success' ? 3500 : undefined}
            onClose={() => setPesan(null)}
          />
        </Section>
      )}

      <Section>
        <div className="flex flex-wrap gap-2">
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
      </Section>

      <Section>
        <div className="flex flex-wrap gap-2">
          <Badge variant="warning">Bayar menunggu: {ringkasan.pembayaran}</Badge>
          <Badge variant="info">Jadwal perlu keputusan: {ringkasan.jadwal}</Badge>
          <Badge variant="danger">Pembatalan perlu keputusan: {ringkasan.pembatalan}</Badge>
        </div>
      </Section>

      <Section>
        <div className="grid gap-5 lg:grid-cols-[minmax(260px,0.85fr)_minmax(0,1.6fr)]">
        <Card>
          <CardHeader>
            <h2 className="m-0 text-base font-semibold text-[var(--text-primary)]">{labelTab(tab)}</h2>
          </CardHeader>
          <CardContent className="grid gap-3">
            <Input
              label="Cari nomor pesanan"
              placeholder="AKB-......-......"
              value={pencarian}
              onChange={(e) => setPencarian(e.target.value)}
            />
            {sedangMemuat ? (
              <p className="text-sm text-[var(--text-secondary)]">Sedang memuat antrean...</p>
            ) : tersaring.length === 0 ? (
              <NoticeBox variant="muted">Tidak ada pesanan pada filter ini.</NoticeBox>
            ) : (
              tersaring.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => pilihPesanan(item.id)}
                  className={`rounded-lg border p-3 text-left transition ${
                    terpilih === item.id
                      ? 'border-[var(--border-strong)] bg-[var(--bg-elevated)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-subtle)]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="text-sm text-[var(--text-primary)]">{item.orderNumber}</strong>
                    <span className="text-xs text-[var(--text-secondary)]">{rupiah(item.totalAmount)}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {penandaStatusPesanan(item).map((penanda) => (
                      <Badge key={penanda.label} variant={penanda.variant}>
                        {penanda.label}
                      </Badge>
                    ))}
                  </div>
                  {item.cancelReason && (
                    <p className="mt-1 text-xs text-[var(--status-danger-text)]">Alasan: {item.cancelReason}</p>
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
                <h2 className="m-0 text-base font-semibold text-[var(--text-primary)]">Detail Pesanan</h2>
              </CardHeader>
              <CardContent>
                <NoticeBox variant="info">
                  Pilih pesanan di daftar untuk melihat seluruh panel aksinya di sini.
                </NoticeBox>
              </CardContent>
            </Card>
          ) : (
            <>
              <Card>
                <CardHeader>
                  <h2 className="m-0 text-base font-semibold text-[var(--text-primary)]">
                    {pesananTerpilih.orderNumber}
                  </h2>
                </CardHeader>
                <CardContent>
                  <NoticeBox variant="muted" style={{ fontSize: '0.75rem' }}>
                    Pilih keputusan pada panel di bawah. Semua pilihan akan disimpan sekaligus
                    setelah tombol Simpan Keputusan ditekan.
                  </NoticeBox>
                </CardContent>
              </Card>
              <PanelPembayaran
                key={`bayar-${pesananTerpilih.id}`}
                orderId={pesananTerpilih.id}
                peran={role}
                versi={versiPanel}
                onDraftChange={terimaDraftBayar}
                terkunciSetelahSimpan={sedangMenyimpan}
              />
              <PanelJadwal
                key={`jadwal-${pesananTerpilih.id}`}
                orderId={pesananTerpilih.id}
                peran={role}
                versi={versiPanel}
                onDraftChange={terimaDraftJadwal}
                terkunciSetelahSimpan={sedangMenyimpan}
              />

              {adaYangMenunggu && !simpanBerhasil && (
                <Card>
                  <CardContent className="grid gap-3">
                    {!semuaDraftSiap && (
                      <p className="text-xs text-[var(--text-secondary)]">
                        Lengkapi semua bagian yang menunggu keputusan. Penolakan wajib disertai alasan
                        minimal 3 karakter dan ditekan tombol Simpan Penolakan di bagiannya.
                      </p>
                    )}
                    <Button
                      onClick={() => void simpanSemuaKeputusan()}
                      isLoading={sedangMenyimpan}
                      disabled={!semuaDraftSiap || sedangMenyimpan}
                    >
                      Simpan Keputusan
                    </Button>
                  </CardContent>
                </Card>
              )}
              {simpanBerhasil &&
                pesananTerpilih &&
                !pesananTerpilih.perluBayar &&
                !pesananTerpilih.perluJadwal && (
                  <Badge variant="success">Keputusan sudah disimpan</Badge>
                )}

              {pembatalanTerlihat && (
                <PanelPembatalan
                  key={`batal-${pesananTerpilih.id}`}
                  orderId={pesananTerpilih.id}
                  onKeputusanTersimpan={muat}
                />
              )}
            </>
          )}
        </div>
      </div>
      </Section>
    </Page>
  )
}
