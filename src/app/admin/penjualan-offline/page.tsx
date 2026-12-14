'use client'

// src/app/admin/penjualan-offline/page.tsx
// Penjualan langsung di booth & koreksi harga (Tahap 11).
// 100% Bahasa Indonesia, tema klasik krem/cokelat, komponen @/components/ui.
// GR-02/GR-03/GR-06: otorisasi di server; modal & laba tidak dirender untuk Admin Biasa.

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
  formatRupiahPenjualan as rupiah,
  hargaAwalPenjualan,
  saringBukuFormPenjualan,
  teksHargaKatalog,
  type BukuFormPenjualan,
} from '@/lib/penjualanOffline'
import { hitungDiskonTransaksi, labelPersenDiskon } from '@/lib/diskon'
import { PilihBukuCombobox } from '@/components/PilihBukuCombobox'

type ItemPenjualan = {
  id: string
  bookId: string
  quantity: number
  actualSellingPrice: number
  snapshotTitle: string
  subtotal: number
  hargaNormal?: number | null
  nominalDiskon?: number | null
  hargaFinal?: number | null
}

type Penjualan = {
  id: string
  soldAt: string
  status: string
  catatan: string | null
  pendapatan: number
  unit: number
  items: ItemPenjualan[]
  labaHistoris?: number
}

type Koreksi = {
  id: string
  offlineSaleId: string
  offlineSaleItemId: string
  pengajuId: string
  peranPengaju: string
  hargaLama: number
  hargaBaru: number
  alasan: string
  status: string
  createdAt: string
}

type Detail = {
  penjualan: { id: string; soldAt: string; status: string; catatan: string | null }
  items: ItemPenjualan[]
  koreksi: Koreksi[]
  hakAkses: { bisaMengusulkan: boolean; bisaMemutuskan: boolean }
}

const tanggal = (nilai: string) =>
  new Date(nilai).toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta',
    dateStyle: 'medium',
    timeStyle: 'short',
  })

const kunciBaru = () =>
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `offline-${Date.now()}-${Math.random().toString(36).slice(2)}`

export default function HalamanPenjualanOffline() {
  const [peran, setPeran] = useState<string | null>(null)
  const [daftar, setDaftar] = useState<Penjualan[]>([])
  const [daftarBuku, setDaftarBuku] = useState<BukuFormPenjualan[]>([])
  const [koreksiMenunggu, setKoreksiMenunggu] = useState<Koreksi[]>([])
  const [bisaLihatKeuangan, setBisaLihatKeuangan] = useState(false)
  const [bookId, setBookId] = useState('')
  const [modeManual, setModeManual] = useState(false)
  const [judulManual, setJudulManual] = useState('')
  const [kuantitas, setKuantitas] = useState('1')
  const [hargaJual, setHargaJual] = useState('')
  const [catatan, setCatatan] = useState('')
  const [diskonTipe, setDiskonTipe] = useState('')
  const [diskonNilai, setDiskonNilai] = useState('0')
  const [idempotencyKey, setIdempotencyKey] = useState('')
  const [terpilih, setTerpilih] = useState<string | null>(null)
  const [detail, setDetail] = useState<Detail | null>(null)
  const [itemKoreksiId, setItemKoreksiId] = useState('')
  const [hargaKoreksi, setHargaKoreksi] = useState('')
  const [alasanUsul, setAlasanUsul] = useState('')
  const [alasanKeputusan, setAlasanKeputusan] = useState('')
  const [pesan, setPesan] = useState<{ jenis: 'success' | 'error' | 'info'; teks: string } | null>(
    null
  )
  const [sedangMemuat, setSedangMemuat] = useState(true)
  const [sedangMemproses, setSedangMemproses] = useState(false)

  const bukuTerpilih = daftarBuku.find((b) => b.id === bookId) ?? null

  // Pratinjau diskon transaksi: subtotal setelah diskon produk, lalu potongan kasir.
  const hargaSatuanPratinjau = Number(hargaJual || hargaAwalPenjualan(bukuTerpilih) || 0)
  const subtotalPratinjau = hargaSatuanPratinjau * Math.max(1, Number(kuantitas || 1))
  const pratinjauDiskon = hitungDiskonTransaksi(
    subtotalPratinjau,
    diskonTipe || null,
    Number(diskonNilai || 0)
  )

  const muatDaftar = useCallback(async () => {
    setSedangMemuat(true)
    try {
      const res = await fetch('/api/admin/penjualan-offline', { cache: 'no-store' })
      const isi = await res.json()
      if (!res.ok) throw new Error(isi?.error || 'Gagal memuat penjualan offline')
      setDaftar(isi.daftar || [])
      setDaftarBuku(saringBukuFormPenjualan(isi.daftarBuku))
      setKoreksiMenunggu(isi.koreksiMenunggu || [])
      setBisaLihatKeuangan(Boolean(isi?.hakAkses?.bisaLihatKeuangan))
    } catch (error: any) {
      setPesan({ jenis: 'error', teks: error?.message || 'Gagal memuat penjualan offline' })
    } finally {
      setSedangMemuat(false)
    }
  }, [])

  useEffect(() => {
    let aktif = true
    async function muat() {
      try {
        const res = await fetch('/api/auth', { cache: 'no-store' })
        const isi = await res.json()
        const peranUser = String(isi?.user?.role || '')
        if (!aktif) return
        setPeran(peranUser)
        if (peranUser === 'ADMIN_BIASA' || peranUser === 'ADMIN_UTAMA') {
          await muatDaftar()
        } else {
          setSedangMemuat(false)
        }
      } catch {
        if (aktif) setSedangMemuat(false)
      }
    }
    muat()
    setIdempotencyKey(kunciBaru())
    return () => {
      aktif = false
    }
  }, [muatDaftar])

  const muatDetail = useCallback(async (id: string) => {
    setSedangMemproses(true)
    setPesan(null)
    try {
      const res = await fetch(`/api/admin/penjualan-offline/${encodeURIComponent(id)}`, {
        cache: 'no-store',
      })
      const isi = await res.json()
      if (!res.ok) throw new Error(isi?.error || 'Gagal memuat detail penjualan')
      setDetail(isi as Detail)
      setTerpilih(id)
      setItemKoreksiId(isi?.items?.[0]?.id || '')
      setHargaKoreksi(String(isi?.items?.[0]?.actualSellingPrice || ''))
      setAlasanUsul('')
    } catch (error: any) {
      setPesan({ jenis: 'error', teks: error?.message || 'Gagal memuat detail penjualan' })
    } finally {
      setSedangMemproses(false)
    }
  }, [])

  async function catatPenjualan() {
    const buku = daftarBuku.find((b) => b.id === bookId)
    if (modeManual) {
      if (judulManual.trim().length < 2) {
        setPesan({
          jenis: 'error',
          teks: 'Judul buku manual wajib diisi minimal 2 karakter',
        })
        return
      }
      if (!Number(hargaJual || 0)) {
        setPesan({ jenis: 'error', teks: 'Harga jual aktual per unit wajib diisi' })
        return
      }
    } else if (!buku) {
      setPesan({ jenis: 'error', teks: 'Pilih judul buku terlebih dahulu' })
      return
    }
    setSedangMemproses(true)
    setPesan(null)
    try {
      const res = await fetch('/api/admin/penjualan-offline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idempotencyKey: idempotencyKey || kunciBaru(),
          catatan,
          diskonTipe: diskonTipe || null,
          diskonNilai: diskonTipe ? Number(diskonNilai || 0) : 0,
          items: [
            modeManual
              ? {
                  bookId: '',
                  manualTitle: judulManual.trim(),
                  quantity: Number(kuantitas),
                  actualSellingPrice: Number(hargaJual || 0),
                }
              : {
                  bookId,
                  quantity: Number(kuantitas),
                  actualSellingPrice: Number(hargaJual || hargaAwalPenjualan(buku!)),
                },
          ],
        }),
      })
      const isi = await res.json()
      if (!res.ok) throw new Error(isi?.error || 'Penjualan gagal dicatat')
      setPesan({ jenis: 'success', teks: isi.pesan || 'Penjualan offline berhasil dicatat.' })
      setBookId('')
      setJudulManual('')
      setKuantitas('1')
      setHargaJual('')
      setCatatan('')
      setDiskonTipe('')
      setDiskonNilai('0')
      setIdempotencyKey(kunciBaru())
      await muatDaftar()
      if (isi?.penjualan?.id) await muatDetail(isi.penjualan.id)
    } catch (error: any) {
      setPesan({ jenis: 'error', teks: error?.message || 'Penjualan gagal dicatat' })
    } finally {
      setSedangMemproses(false)
    }
  }

  async function kirimKoreksi(
    action: 'USUL_KOREKSI' | 'SETUJUI_KOREKSI' | 'TOLAK_KOREKSI',
    koreksiId?: string,
    saleIdParam?: string
  ) {
    const target = saleIdParam || terpilih
    if (!target) return
    setSedangMemproses(true)
    setPesan(null)
    try {
      const res = await fetch(`/api/admin/penjualan-offline/${encodeURIComponent(target)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          itemId: action === 'USUL_KOREKSI' ? itemKoreksiId : undefined,
          koreksiId,
          hargaBaru: action === 'USUL_KOREKSI' ? Number(hargaKoreksi) : undefined,
          alasan: action === 'USUL_KOREKSI' ? alasanUsul : alasanKeputusan,
        }),
      })
      const isi = await res.json()
      if (!res.ok) throw new Error(isi?.error || 'Koreksi gagal diproses')
      setPesan({ jenis: 'success', teks: isi.pesan || 'Koreksi berhasil diproses.' })
      setAlasanUsul('')
      setAlasanKeputusan('')
      await Promise.all([muatDaftar(), muatDetail(target)])
    } catch (error: any) {
      setPesan({ jenis: 'error', teks: error?.message || 'Koreksi gagal diproses' })
    } finally {
      setSedangMemproses(false)
    }
  }

  if (!sedangMemuat && peran !== 'ADMIN_BIASA' && peran !== 'ADMIN_UTAMA') {
    return (
      <Page>
        <Section>
          <AlertBanner
            type="error"
            title="Akses ditolak"
            description="Halaman penjualan offline hanya tersedia untuk Admin Biasa dan Admin Utama."
          />
        </Section>
      </Page>
    )
  }

  return (
    <Page>
      <PageHeader
        title="Penjualan Offline"
        notice="Catat penjualan langsung di lapak/CFD. Stok buku berkurang seketika dan keranjang pelanggan yang terdampak otomatis disesuaikan. Harga jual boleh berbeda dari harga katalog."
        noticeVariant="muted"
      />

      {pesan && (
        <Section>
          <AlertBanner type={pesan.jenis} title="Informasi" description={pesan.teks} />
        </Section>
      )}

      <Section title="Catat Transaksi Baru & Riwayat Penjualan">
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit,minmax(300px,1fr))',
            gap: '0.9rem',
            alignItems: 'start',
          }}
        >
          <Card style={{ padding: '1rem' }}>
            <CardHeader style={{ marginBottom: '0.75rem', paddingBottom: '0.6rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--text-primary)' }}>
                Catat Transaksi Baru
              </h2>
            </CardHeader>
            <CardContent style={{ display: 'grid', gap: '0.65rem' }}>
              {/* Mode pemilihan: buku katalog (combobox cari) atau judul manual non-katalog. */}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setModeManual(false)
                    setJudulManual('')
                  }}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                    !modeManual
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]'
                  }`}
                >
                  Buku Katalog
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setModeManual(true)
                    setBookId('')
                    setHargaJual('')
                  }}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                    modeManual
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]'
                  }`}
                >
                  Judul Manual (non-katalog)
                </button>
              </div>

              {modeManual ? (
                <>
                  <Input
                    type="text"
                    label="Judul buku manual"
                    placeholder="Mis. Buku catatan komunitas"
                    helperText="Tidak mengurangi stok katalog; hanya dicatat sebagai pemasukan."
                    value={judulManual}
                    onChange={(e) => setJudulManual(e.target.value)}
                  />
                  <NoticeBox variant="muted" style={{ fontSize: '0.85rem' }}>
                    Judul di luar katalog tidak memiliki modal, sehingga tidak dihitung dalam laba.
                  </NoticeBox>
                </>
              ) : (
                <>
                  <PilihBukuCombobox
                    daftarBuku={daftarBuku}
                    value={bookId}
                    onChange={(id) => {
                      setBookId(id)
                      setHargaJual(hargaAwalPenjualan(daftarBuku.find((b) => b.id === id)))
                    }}
                    helperText={
                      daftarBuku.length
                        ? 'Ketik judul atau kode untuk menyaring daftar.'
                        : 'Tidak ada buku dengan stok tersedia. Gunakan mode judul manual.'
                    }
                  />
                  {bukuTerpilih && (
                    <NoticeBox variant="muted" style={{ fontSize: '0.85rem' }}>
                      {teksHargaKatalog(bukuTerpilih)}
                    </NoticeBox>
                  )}
                </>
              )}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
                <Input
                  type="number"
                  min={1}
                  label="Kuantitas"
                  value={kuantitas}
                  onChange={(e) => setKuantitas(e.target.value)}
                />
                <Input
                  type="number"
                  min={1}
                  label="Harga jual aktual per unit"
                  helperText="Diisi otomatis dari katalog; boleh diubah"
                  value={hargaJual}
                  onChange={(e) => setHargaJual(e.target.value)}
                />
              </div>
              <Input
                type="text"
                label="Catatan (opsional)"
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
              />

              {/* Diskon transaksi (Tahap 14): potongan kasir dari total setelah diskon produk. */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
                <Input
                  as="select"
                  label="Diskon Transaksi"
                  value={diskonTipe}
                  onChange={(e) => setDiskonTipe(e.target.value)}
                  options={[
                    { value: '', label: 'Tanpa diskon' },
                    { value: 'NOMINAL', label: 'Nominal (Rp)' },
                    { value: 'PERSEN', label: 'Persen (%)' },
                  ]}
                />
                <Input
                  type="number"
                  min={0}
                  label={diskonTipe === 'PERSEN' ? 'Nilai Diskon (%)' : 'Nilai Diskon (Rp)'}
                  value={diskonNilai}
                  onChange={(e) => setDiskonNilai(e.target.value)}
                  disabled={!diskonTipe}
                />
              </div>
              <NoticeBox variant="muted" style={{ fontSize: '0.85rem' }}>
                Subtotal: {rupiah(subtotalPratinjau)}
                {pratinjauDiskon.nominalDiskon > 0 && (
                  <>
                    {' · '}Diskon: -{rupiah(pratinjauDiskon.nominalDiskon)}
                  </>
                )}
                <br />
                <strong>Total dibayar: {rupiah(pratinjauDiskon.totalAkhir)}</strong>
              </NoticeBox>
            </CardContent>
            <CardFooter style={{ marginTop: '0.75rem', paddingTop: '0.7rem' }}>
              <Button onClick={catatPenjualan} isLoading={sedangMemproses}>
                Simpan Penjualan
              </Button>
            </CardFooter>
          </Card>

          <Card style={{ padding: '1rem' }}>
            <CardHeader style={{ marginBottom: '0.75rem', paddingBottom: '0.6rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--text-primary)' }}>
                Riwayat Penjualan
              </h2>
            </CardHeader>
            <CardContent style={{ display: 'grid', gap: '0.5rem' }}>
              {sedangMemuat ? (
                <p>Sedang memuat...</p>
              ) : daftar.length === 0 ? (
                <NoticeBox variant="muted">Belum ada penjualan offline yang tercatat.</NoticeBox>
              ) : (
                daftar.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => muatDetail(s.id)}
                    style={{
                      textAlign: 'left',
                      background: terpilih === s.id ? 'var(--bg-elevated)' : 'var(--bg-surface)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 6,
                      padding: '0.7rem',
                      cursor: 'pointer',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <div style={{ fontWeight: 600 }}>
                      {s.items.map((i) => i.snapshotTitle).join(', ') || 'Penjualan offline'}
                    </div>
                    <div style={{ fontSize: '0.85rem' }}>
                      {tanggal(s.soldAt)} WIB · {s.unit} eksemplar · {rupiah(s.pendapatan)}
                    </div>
                    {bisaLihatKeuangan && typeof s.labaHistoris === 'number' && (
                      <div style={{ fontSize: '0.85rem' }}>
                        Laba historis: {rupiah(s.labaHistoris)}
                      </div>
                    )}
                  </button>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </Section>

      {detail && (
        <Section title="Detail Penjualan &amp; Koreksi Harga">
          <Card style={{ marginTop: '1rem' }}>
            <CardHeader>
              <h2 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--text-primary)' }}>
                Detail Penjualan &amp; Koreksi Harga
              </h2>
            </CardHeader>
            <CardContent style={{ display: 'grid', gap: '0.8rem' }}>
              <Badge variant="success">{detail.penjualan.status}</Badge>
              {detail.items.map((item) => (
                <div key={item.id} style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                  {item.snapshotTitle} · {item.quantity} eksemplar ·{' '}
                  {Number(item.nominalDiskon || 0) > 0 && (
                    <Badge variant="danger" className="mr-1 rounded-full px-1.5 py-0 text-[9px]">
                      {labelPersenDiskon({
                        hargaNormal: item.hargaNormal || item.actualSellingPrice,
                        nominalDiskon: item.nominalDiskon || 0,
                      }) ?? 'Diskon'}
                    </Badge>
                  )}
                  {rupiah(item.actualSellingPrice)} per unit → {rupiah(item.subtotal)}
                </div>
              ))}

              {detail.hakAkses.bisaMengusulkan && (
                <div
                  style={{
                    borderTop: '1px solid var(--border-subtle)',
                    paddingTop: '0.75rem',
                    display: 'grid',
                    gap: '0.8rem',
                  }}
                >
                  <strong style={{ color: 'var(--text-primary)' }}>Usul Koreksi Harga</strong>
                  <Input
                    as="select"
                    label="Item yang dikoreksi"
                    value={itemKoreksiId}
                    onChange={(e) => setItemKoreksiId(e.target.value)}
                    options={detail.items.map((i) => ({
                      value: i.id,
                      label: `${i.snapshotTitle} — ${rupiah(i.actualSellingPrice)}`,
                    }))}
                  />
                  <Input
                    type="number"
                    min={1}
                    label="Harga baru per unit"
                    value={hargaKoreksi}
                    onChange={(e) => setHargaKoreksi(e.target.value)}
                  />
                  <Input
                    as="textarea"
                    rows={2}
                    label="Alasan koreksi (wajib)"
                    value={alasanUsul}
                    onChange={(e) => setAlasanUsul(e.target.value)}
                  />
                  <Button
                    variant="secondary"
                    onClick={() => kirimKoreksi('USUL_KOREKSI')}
                    isLoading={sedangMemproses}
                  >
                    Kirim Usul
                  </Button>
                </div>
              )}

              {koreksiMenunggu.length > 0 && (
                <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '0.75rem' }}>
                  <strong style={{ color: 'var(--text-primary)' }}>Usul Menunggu Persetujuan</strong>
                  {koreksiMenunggu.map((k) => (
                    <div key={k.id} style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: 4 }}>
                      {rupiah(k.hargaLama)} → {rupiah(k.hargaBaru)} · {k.peranPengaju} · {k.alasan}
                      {detail.hakAkses.bisaMemutuskan && (
                        <span style={{ marginLeft: 8 }}>
                          <button
                            type="button"
                            onClick={() => {
                              void kirimKoreksi('SETUJUI_KOREKSI', k.id, k.offlineSaleId)
                            }}
                            style={{ marginRight: 6, cursor: 'pointer' }}
                          >
                            Setujui
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              void kirimKoreksi('TOLAK_KOREKSI', k.id, k.offlineSaleId)
                            }}
                            style={{ cursor: 'pointer' }}
                          >
                            Tolak
                          </button>
                        </span>
                      )}
                    </div>
                  ))}
                  {detail.hakAkses.bisaMemutuskan && (
                    <div style={{ marginTop: '0.6rem' }}>
                      <Input
                        as="textarea"
                        rows={2}
                        label="Alasan keputusan (wajib saat menolak)"
                        value={alasanKeputusan}
                        onChange={(e) => setAlasanKeputusan(e.target.value)}
                      />
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </Section>
      )}
    </Page>
  )
}
