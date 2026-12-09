'use client'

// src/app/admin/laporan/page.tsx
// Dashboard laporan keuangan ringkas khusus Admin Utama (FR-REP-001).
// GR-02/GR-03: akses divalidasi server; halaman ini tidak merender rincian laba,
// modal, atau refund. Penyaringan payload dilakukan di src/lib/laporanTampilan.ts.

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
  NoticeBox,
  Page,
  PageHeader,
  Section,
} from '@/components/ui'
import {
  infoKanalRiwayat,
  saringLaporanUntukTampilan,
  type LaporanTampilan,
} from '@/lib/laporanTampilan'
import {
  KELAS_KEPALA_TABEL_MENEMPEL,
  KELAS_WADAH_TABEL_GULIR,
} from '@/lib/tabelAdmin'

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

function tanggalWIBHariIni() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
}

function BarisRingkasan({ judul, nilai }: { judul: string; nilai: string }) {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        gap: '1rem',
        borderBottom: '1px solid var(--border-subtle)',
        paddingBottom: '0.4rem',
      }}
    >
      <span>{judul}</span>
      <strong style={{ whiteSpace: 'nowrap' }}>{nilai}</strong>
    </div>
  )
}

export default function HalamanLaporanKeuangan() {
  const [diizinkan, setDiizinkan] = useState<boolean | null>(null)
  const [jenis, setJenis] = useState('harian')
  const [tanggalFilter, setTanggalFilter] = useState('')
  const [laporan, setLaporan] = useState<LaporanTampilan | null>(null)
  const [pesan, setPesan] = useState<{ jenis: 'error' | 'info'; teks: string } | null>(null)
  const [sedangMemuat, setSedangMemuat] = useState(true)

  useEffect(() => {
    let aktif = true
    async function muat() {
      try {
        const res = await fetch('/api/auth', { cache: 'no-store' })
        const isi = await res.json()
        if (!aktif) return
        const peran = String(isi?.user?.role || '')
        setDiizinkan(peran === 'ADMIN_UTAMA')
        const hariIni = tanggalWIBHariIni()
        setTanggalFilter(hariIni)
      } catch {
        if (aktif) setDiizinkan(false)
      }
    }
    muat()
    return () => {
      aktif = false
    }
  }, [])

  const muatLaporan = useCallback(async () => {
    if (!diizinkan) return
    setSedangMemuat(true)
    setPesan(null)
    try {
      const parameter = new URLSearchParams({ jenis })
      if (tanggalFilter) parameter.set('tanggal', tanggalFilter)
      const res = await fetch(`/api/admin/laporan?${parameter.toString()}`, {
        cache: 'no-store',
      })
      const isi = await res.json()
      if (!res.ok) throw new Error(isi?.error || 'Gagal memuat laporan keuangan')
      setLaporan(saringLaporanUntukTampilan(isi))
    } catch (error: any) {
      setLaporan(null)
      setPesan({ jenis: 'error', teks: error?.message || 'Gagal memuat laporan keuangan' })
    } finally {
      setSedangMemuat(false)
    }
  }, [diizinkan, jenis, tanggalFilter])

  useEffect(() => {
    if (diizinkan) void muatLaporan()
    else if (diizinkan === false) setSedangMemuat(false)
  }, [diizinkan, muatLaporan])

  function gantiJenis(nilai: string) {
    setJenis(nilai)
    const hariIni = tanggalWIBHariIni()
    if (nilai === 'harian') setTanggalFilter(hariIni)
    if (nilai === 'bulanan') setTanggalFilter(hariIni.slice(0, 7))
    if (nilai === 'tahunan') setTanggalFilter(hariIni.slice(0, 4))
  }

  if (diizinkan === false) {
    return (
      <Page>
        <Section>
          <AlertBanner
            type="error"
            title="Akses ditolak"
            description="Laporan keuangan hanya tersedia untuk Admin Utama."
          />
        </Section>
      </Page>
    )
  }

  return (
    <Page>
      <PageHeader
        title="Laporan Keuangan"
        notice="Ringkasan harian, bulanan, atau tahunan dalam zona waktu WIB (Asia/Jakarta). Pemasukan berasal dari pembayaran terverifikasi; penjualan dihitung saat buku diserahkan atau penjualan offline dicatat."
        noticeVariant="muted"
      />

      {pesan && (
        <Section>
          <AlertBanner type={pesan.jenis} title="Informasi" description={pesan.teks} />
        </Section>
      )}

      <Section title="Filter & Tampilkan Laporan">
        <Card>
          <CardContent
            style={{ display: 'flex', gap: '0.8rem', flexWrap: 'wrap', alignItems: 'end' }}
          >
            <Input
              as="select"
              label="Periode"
              value={jenis}
              onChange={(e) => gantiJenis(e.target.value)}
              options={[
                { value: 'harian', label: 'Harian' },
                { value: 'bulanan', label: 'Bulanan' },
                { value: 'tahunan', label: 'Tahunan' },
              ]}
            />
            <Input
              type={jenis === 'harian' ? 'date' : jenis === 'bulanan' ? 'month' : 'number'}
              label={jenis === 'harian' ? 'Tanggal' : jenis === 'bulanan' ? 'Bulan' : 'Tahun'}
              min={jenis === 'tahunan' ? 2000 : undefined}
              max={jenis === 'tahunan' ? 2100 : undefined}
              value={tanggalFilter}
              onChange={(e) => setTanggalFilter(e.target.value)}
            />
            <Button onClick={muatLaporan} isLoading={sedangMemuat}>
              Tampilkan Laporan
            </Button>
          </CardContent>
        </Card>
      </Section>

      {laporan && (
        <Section title="Ringkasan & Riwayat Transaksi">
          <>
          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
            <Badge variant="info">Periode {laporan.periode.label}</Badge>
            <Badge variant="neutral">Zona Waktu {laporan.periode.zonaWaktu}</Badge>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))',
              gap: '1rem',
            }}
          >
            <Card>
              <CardHeader>
                <h2 style={{ margin: 0, color: 'var(--text-primary)', fontSize: '1.05rem' }}>
                  Ringkasan Penjualan
                </h2>
              </CardHeader>
              <CardContent style={{ display: 'grid', gap: '0.55rem', color: 'var(--text-secondary)' }}>
                <BarisRingkasan
                  judul="Total Pemasukan"
                  nilai={rupiah(laporan.ringkasan.pembayaranTerverifikasi)}
                />
                <BarisRingkasan
                  judul="Penjualan Online"
                  nilai={rupiah(laporan.ringkasan.penjualanOnline)}
                />
                <BarisRingkasan
                  judul="Penjualan Offline"
                  nilai={rupiah(laporan.ringkasan.penjualanOffline)}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <h2 style={{ margin: 0, color: 'var(--text-primary)', fontSize: '1.05rem' }}>
                  Ringkasan Transaksi &amp; Buku
                </h2>
              </CardHeader>
              <CardContent style={{ display: 'grid', gap: '0.55rem', color: 'var(--text-secondary)' }}>
                <BarisRingkasan
                  judul="Total Buku Terjual"
                  nilai={`${laporan.ringkasan.totalUnit} unit`}
                />
                <BarisRingkasan
                  judul="Jumlah Transaksi Online"
                  nilai={`${laporan.ringkasan.jumlahOrderSelesai} transaksi`}
                />
                <BarisRingkasan
                  judul="Jumlah Transaksi Offline"
                  nilai={`${laporan.ringkasan.jumlahPenjualanOffline} transaksi`}
                />
                <BarisRingkasan
                  judul="Pesanan Dibatalkan"
                  nilai={`${laporan.ringkasan.pembatalan} pesanan`}
                />
                <BarisRingkasan
                  judul="Nominal Pembatalan"
                  nilai={rupiah(laporan.ringkasan.nominalPembatalan)}
                />
              </CardContent>
            </Card>
          </div>

          <Card style={{ marginTop: '1rem' }}>
            <CardHeader>
              <h2 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--text-primary)' }}>
                Riwayat Transaksi
              </h2>
            </CardHeader>
            <CardContent>
              {laporan.riwayat.length === 0 ? (
                <NoticeBox variant="muted">Tidak ada transaksi pada periode ini.</NoticeBox>
              ) : (
                <div className={KELAS_WADAH_TABEL_GULIR}>
                  <table
                    style={{
                      width: '100%',
                      borderCollapse: 'collapse',
                      fontSize: '0.9rem',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <thead>
                      <tr>
                        <th className={KELAS_KEPALA_TABEL_MENEMPEL} style={{ textAlign: 'left', padding: '0.4rem' }}>Waktu</th>
                        <th className={KELAS_KEPALA_TABEL_MENEMPEL} style={{ textAlign: 'left', padding: '0.4rem' }}>Kanal</th>
                        <th className={KELAS_KEPALA_TABEL_MENEMPEL} style={{ textAlign: 'left', padding: '0.4rem' }}>
                          Kode Transaksi / Pesanan
                        </th>
                        <th className={KELAS_KEPALA_TABEL_MENEMPEL} style={{ textAlign: 'right', padding: '0.4rem' }}>Nominal</th>
                      </tr>
                    </thead>
                    <tbody>
                      {laporan.riwayat.map((entri, indeks) => {
                        const info = infoKanalRiwayat(entri.jenis)
                        return (
                          <tr
                            key={`${entri.jenis}-${entri.referensi}-${indeks}`}
                            style={{ borderBottom: '1px solid var(--border-subtle)' }}
                          >
                            <td style={{ padding: '0.55rem 0.4rem', whiteSpace: 'nowrap' }}>
                              {tanggal(entri.waktu)} WIB
                            </td>
                            <td style={{ padding: '0.55rem 0.4rem' }}>
                              <Badge variant={info.kanal === 'Online' ? 'info' : 'neutral'}>
                                {info.kanal}
                              </Badge>
                            </td>
                            <td style={{ padding: '0.55rem 0.4rem' }}>
                              {info.label} · {entri.referensi}
                            </td>
                            <td style={{ padding: '0.55rem 0.4rem', textAlign: 'right' }}>
                              <strong>{rupiah(entri.nominal)}</strong>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
            <CardFooter>
              <Button variant="secondary" onClick={muatLaporan} isLoading={sedangMemuat}>
                Muat Ulang
              </Button>
            </CardFooter>
          </Card>
        </>
      </Section>
      )}
    </Page>
  )
}
