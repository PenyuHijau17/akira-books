'use client'

// src/app/admin/pesanan/PesananTerpaduKlien.tsx
// Halaman proses pesanan admin dengan TIGA tab alur kerja tanpa duplikasi:
//   1. Perlu Tindakan — verifikasi bayar, konfirmasi jadwal, atau keputusan batal.
//   2. Siap Diambil   — sudah dibayar & jadwal disetujui.
//   3. Riwayat/Selesai — sudah diambil atau dibatalkan.
// Setiap kartu antrean menonjolkan kode pesanan, nama pembeli, total nominal,
// ringkasan buku, jadwal pengambilan, dan label aksi. Klik kartu (atau tautan
// ?order=) membuka detail sebagai modal pop-up dengan footer sticky.
// GR-02: otorisasi tetap di server. GR-03: tanpa field modal/laba.

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import {
  AlertBanner,
  Badge,
  Input,
  NoticeBox,
  Page,
  PageHeader,
  Section,
} from '@/components/ui'
import {
  TAB_PROSES_PESANAN,
  gabungkanDaftarPesanan,
  hitungJumlahTab,
  labelAksiKartu,
  penandaStatusPesanan,
  saringDaftarPesanan,
  tabDariQuery,
  type ItemPesananTerpadu,
  type TabProsesPesanan,
} from '@/lib/adminPesananTerpadu'
import ModalDetailPesanan from './ModalDetailPesanan'

const rupiah = (nilai: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(nilai || 0)

const tanggalMinggu = (nilai: string | null) => {
  if (!nilai) return 'Jadwal belum ada'
  return new Date(nilai).toLocaleDateString('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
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
  const [orderTerbuka, setOrderTerbuka] = useState<string | null>(() => parameter.get('order'))
  const [daftar, setDaftar] = useState<ItemPesananTerpadu[]>([])
  const [pencarian, setPencarian] = useState('')
  const [pesan, setPesan] = useState<{ jenis: 'success' | 'warning'; teks: string } | null>(null)
  const [sedangMemuat, setSedangMemuat] = useState(true)

  const muat = useCallback(async () => {
    setSedangMemuat(true)
    try {
      const res = await fetch('/api/admin/pesanan', { cache: 'no-store' })
      const isi = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(isi?.error || 'Gagal memuat daftar pesanan')
      setDaftar(gabungkanDaftarPesanan({ semua: isi?.daftar || [] }))
    } catch (error: any) {
      setPesan({ jenis: 'warning', teks: error?.message || 'Gagal memuat daftar pesanan' })
    } finally {
      setSedangMemuat(false)
    }
  }, [])

  useEffect(() => {
    void muat()
  }, [muat])

  // Sinkronkan tab/order bila URL berubah (mis. tautan notifikasi/popstate).
  useEffect(() => {
    function sinkronisasiDariUrl() {
      const sekarang = new URLSearchParams(window.location.search)
      setTab(tabDariQuery(sekarang.get('tab')))
      setOrderTerbuka(sekarang.get('order'))
    }
    sinkronisasiDariUrl()
    window.addEventListener('popstate', sinkronisasiDariUrl)
    return () => window.removeEventListener('popstate', sinkronisasiDariUrl)
  }, [])

  const jumlahTab = useMemo(() => hitungJumlahTab(daftar), [daftar])

  const tersaring = useMemo(() => {
    const hasil = saringDaftarPesanan(daftar, tab)
    const kata = pencarian.trim().toLowerCase()
    if (!kata) return hasil
    return hasil.filter(
      (item) =>
        item.orderNumber.toLowerCase().includes(kata) ||
        String(item.pembeliNama || '').toLowerCase().includes(kata) ||
        item.id.includes(kata)
    )
  }, [daftar, tab, pencarian])

  function pilihTab(tabBaru: TabProsesPesanan) {
    setTab(tabBaru)
    setOrderTerbuka(null)
    perbaruiUrl(tabBaru, null)
  }

  function bukaPesanan(id: string) {
    setOrderTerbuka(id)
    perbaruiUrl(tab, id)
  }

  function tutupPesanan() {
    setOrderTerbuka(null)
    perbaruiUrl(tab, null)
  }

  return (
    <Page>
      <PageHeader
        title="Proses Pesanan"
        subtitle="Satu antrean kerja: verifikasi bayar, konfirmasi jadwal, pembatalan, lalu serah terima."
        actions={<Badge variant="neutral">{role === 'ADMIN_UTAMA' ? 'Admin Utama' : 'Admin'}</Badge>}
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
        <div
          role="tablist"
          aria-label="Tab alur pesanan"
          className="flex flex-wrap gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2"
        >
          {TAB_PROSES_PESANAN.map((item) => {
            const aktif = tab === item.value
            return (
              <button
                key={item.value}
                type="button"
                role="tab"
                aria-selected={aktif}
                title={item.deskripsi}
                onClick={() => pilihTab(item.value)}
                className={`inline-flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] ${
                  aktif
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-text)]'
                    : 'bg-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span>{item.label}</span>
                <span
                  className={`inline-flex min-w-6 items-center justify-center rounded-full px-1.5 text-xs ${
                    aktif
                      ? 'bg-[var(--accent-primary-hover)] text-[var(--accent-text)]'
                      : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                  }`}
                >
                  {jumlahTab[item.value]}
                </span>
              </button>
            )
          })}
        </div>
      </Section>

      <Section>
        <div className="grid gap-3">
          <Input
            label="Cari pesanan"
            placeholder="Nomor pesanan atau nama pembeli"
            value={pencarian}
            onChange={(e) => setPencarian(e.target.value)}
          />

          {sedangMemuat ? (
            <p className="text-sm text-[var(--text-secondary)]">Sedang memuat antrean...</p>
          ) : tersaring.length === 0 ? (
            <NoticeBox variant="muted">
              {pencarian.trim()
                ? 'Tidak ada pesanan yang cocok dengan pencarian.'
                : 'Tidak ada pesanan pada tab ini.'}
            </NoticeBox>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {tersaring.map((item) => {
                const penanda = penandaStatusPesanan(item)
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => bukaPesanan(item.id)}
                    className="flex h-full flex-col gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-left shadow-[var(--shadow-soft)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <strong className="block truncate text-sm font-semibold text-[var(--text-primary)]">
                          {item.orderNumber}
                        </strong>
                        <span className="block truncate text-sm text-[var(--text-secondary)]">
                          {item.pembeliNama || 'Pembeli tidak tercatat'}
                        </span>
                      </div>
                      <Badge variant={item.perluPembatalan ? 'danger' : item.perluBayar || item.perluJadwal ? 'warning' : 'success'}>
                        {labelAksiKartu(item)}
                      </Badge>
                    </div>

                    <p className="m-0 line-clamp-2 text-xs text-[var(--text-secondary)]">
                      {item.ringkasanBuku || 'Belum ada item buku'}
                    </p>

                    <div className="mt-auto flex flex-wrap items-end justify-between gap-2 border-t border-[var(--border-subtle)] pt-2">
                      <div className="min-w-0">
                        <span className="block text-[0.7rem] uppercase tracking-wide text-[var(--text-secondary)]">
                          Total
                        </span>
                        <span className="text-base font-semibold text-[var(--accent-soft)]">
                          {rupiah(item.totalAmount)}
                        </span>
                      </div>
                      <div className="min-w-0 text-right">
                        <span className="block text-[0.7rem] uppercase tracking-wide text-[var(--text-secondary)]">
                          Jadwal Ambil
                        </span>
                        <span className="block truncate text-xs text-[var(--text-primary)]">
                          {tanggalMinggu(item.pickupSundayDate)}
                        </span>
                      </div>
                    </div>

                    {penanda.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {penanda.map((p) => (
                          <Badge key={p.label} variant={p.variant}>
                            {p.label}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </Section>

      {orderTerbuka && (
        <ModalDetailPesanan
          key={orderTerbuka}
          orderId={orderTerbuka}
          peran={role}
          onClose={tutupPesanan}
          onSaved={() => void muat()}
        />
      )}
    </Page>
  )
}
