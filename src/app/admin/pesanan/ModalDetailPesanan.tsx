'use client'

// src/app/admin/pesanan/ModalDetailPesanan.tsx
// Detail pesanan sebagai modal pop-up untuk halaman proses pesanan.
// Susunan: empat info inti paling atas (kode & pembeli, daftar buku & qty,
// total & bukti bayar, jadwal aktif), lalu HANYA panel keputusan yang sedang
// dibutuhkan. Kasus khusus (pembatalan tanpa pengajuan aktif, tindakan
// lanjutan/serah terima, riwayat status) dilipat dalam collapsible agar layar
// tetap ringkas. Footer sticky: "Simpan Keputusan & Tutup".
// GR-02: simpan tetap divalidasi server. GR-03: tanpa field modal/laba.

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertBanner,
  Badge,
  Button,
  Modal,
  NoticeBox,
} from '@/components/ui'
import {
  bolehSerahTerimaPesanan,
  jadwalMenungguKonfirmasi,
  pembatalanMenungguKeputusan,
  pembayaranMenungguVerifikasi,
  ringkasRiwayatStatus,
} from '@/lib/adminPesananTerpadu'
import {
  bolehTampilkanPembatalan,
  semuaDraftSiapDisimpan,
  susunKeputusanBatch,
  type DraftPanelKeputusan,
  type PeranAdminPesanan,
} from '@/lib/keputusanAdminPesanan'
import { labelStatusBukti, labelStatusJadwal, labelStatusPesanan } from '@/lib/pesanan'
import PanelPembayaran from './PanelPembayaran'
import PanelJadwal from './PanelJadwal'
import PanelPembatalan from './PanelPembatalan'

const rupiah = (nilai: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(nilai || 0)

const tanggalSingkat = (nilai: string | null | undefined) => {
  if (!nilai) return '—'
  return new Date(nilai).toLocaleDateString('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

const tanggalWaktu = (nilai: string | null | undefined) => {
  if (!nilai) return '—'
  return new Date(nilai).toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta',
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

type ItemDetail = {
  id: string
  snapshotCode: string | null
  snapshotTitle: string
  quantity: number
  hargaNormal: number | null
  nominalDiskon: number | null
  hargaFinal: number | null
  snapshotSellingPrice: number | null
  subtotal: number
}

type Bukti = {
  id: string
  imageUrl: string
  amount: number
  status: string
  isLatest: boolean
  uploadedAt: string
}

type Usulan = {
  id: string
  jenis: string
  tanggalLama: string
  tanggalBaru: string
  alasan: string | null
  status: string
  createdAt: string
}

type Riwayat = {
  id: string
  domain: string
  oldStatus: string
  newStatus: string
  reason: string | null
  actorRole: string | null
  createdAt: string
}

type Detail = {
  pesanan: {
    id: string
    orderNumber: string
    orderStatus: string
    paymentProofStatus: string
    paymentReviewStatus: string | null
    paymentMethod: string | null
    totalAmount: number
    pickupStatus: string
    pickupSundayDate: string | null
    paidAt: string | null
    cancelReason: string | null
    cancelledAt: string | null
    refundStatus: string
    createdAt: string
    paymentDeadline: string | null
  }
  pembeli: { nama: string; email: string; whatsapp: string } | null
  items: ItemDetail[]
  buktiTerkini: Bukti | null
  jumlahBukti: number
  usulanJadwal: Usulan[]
  riwayat: Riwayat[]
}

type Props = {
  orderId: string
  peran: PeranAdminPesanan
  onClose: () => void
  onSaved: () => void
}

function KartuInfo({
  judul,
  children,
}: {
  judul: string
  children: React.ReactNode
}) {
  return (
    <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3">
      <p className="m-0 text-[0.7rem] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
        {judul}
      </p>
      <div className="mt-1.5 grid gap-1 text-sm text-[var(--text-primary)]">{children}</div>
    </div>
  )
}

function Lipat({
  judul,
  children,
  defaultOpen = false,
}: {
  judul: string
  children: React.ReactNode
  defaultOpen?: boolean
}) {
  return (
    <details
      open={defaultOpen}
      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
    >
      <summary className="cursor-pointer list-none px-3 py-2.5 text-sm font-semibold text-[var(--text-primary)] marker:content-none">
        {judul}
      </summary>
      <div className="border-t border-[var(--border-subtle)] px-3 py-3">{children}</div>
    </details>
  )
}

export default function ModalDetailPesanan({ orderId, peran, onClose, onSaved }: Props) {
  const [detail, setDetail] = useState<Detail | null>(null)
  const [memuat, setMemuat] = useState(true)
  const [galat, setGalat] = useState<string | null>(null)
  const [pesan, setPesan] = useState<{ jenis: 'success' | 'warning'; teks: string } | null>(null)
  const [draftBayar, setDraftBayar] = useState<DraftPanelKeputusan | null>(null)
  const [draftJadwal, setDraftJadwal] = useState<DraftPanelKeputusan | null>(null)
  const [versi, setVersi] = useState(0)
  const [menyimpan, setMenyimpan] = useState(false)
  const [menyelesaikan, setMenyelesaikan] = useState(false)

  const muatDetail = useCallback(async () => {
    setMemuat(true)
    setGalat(null)
    try {
      const res = await fetch(`/api/admin/pesanan/${encodeURIComponent(orderId)}`, {
        cache: 'no-store',
      })
      const isi = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(isi?.error || 'Gagal memuat detail pesanan')
      setDetail(isi as Detail)
    } catch (error: any) {
      setGalat(error?.message || 'Gagal memuat detail pesanan')
      setDetail(null)
    } finally {
      setMemuat(false)
    }
  }, [orderId])

  useEffect(() => {
    void muatDetail()
  }, [muatDetail, versi])

  const pesanan = detail?.pesanan
  const final = useMemo(
    () => ['SELESAI', 'DIBATALKAN'].includes(String(pesanan?.orderStatus || '')),
    [pesanan?.orderStatus]
  )
  const perluBayar = pesanan ? pembayaranMenungguVerifikasi(pesanan) : false
  const perluJadwal = pesanan ? jadwalMenungguKonfirmasi(pesanan) : false
  const perluPembatalan = pesanan ? pembatalanMenungguKeputusan(pesanan) : false
  /**
   * Syarat tombol serah terima dibuat sama persis dengan `validasiSelesai` di
   * server (GR-02): status Menunggu Diambil / Sudah Dibayar dan pembayaran
   * sudah final TERVERIFIKASI. Dengan begitu admin tidak melihat tombol yang
   * pasti ditolak server.
   */
  const bisaSerahTerima = Boolean(pesanan && !final && bolehSerahTerimaPesanan(pesanan))

  const pembatalanBoleh = Boolean(
    pesanan &&
      !perluPembatalan &&
      bolehTampilkanPembatalan({
        pembayaran: pesanan,
        peran,
        jadwal: pesanan,
        pembatalan: pesanan,
        adaPengajuanPembatalan: false,
      })
  )

  const adaDraft = Boolean(draftBayar?.menunggu || draftJadwal?.menunggu)
  const siapSimpan = semuaDraftSiapDisimpan([draftBayar, draftJadwal])

  async function simpanDanTutup() {
    if (menyimpan) return
    if (!adaDraft) {
      onClose()
      return
    }
    if (!siapSimpan) return
    setMenyimpan(true)
    setPesan(null)
    try {
      const permintaan = susunKeputusanBatch({
        pembayaran: draftBayar?.pembayaran || null,
        jadwal: draftJadwal?.jadwal || null,
      })
      const res = await fetch(`/api/admin/pesanan/${encodeURIComponent(orderId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(permintaan),
      })
      const isi = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(isi?.error || 'Gagal menyimpan keputusan')
      setVersi((nilai) => nilai + 1)
      onSaved()
      onClose()
    } catch (error: any) {
      setPesan({
        jenis: 'warning',
        teks: error?.message || 'Gagal menyimpan keputusan',
      })
    } finally {
      setMenyimpan(false)
    }
  }

  const totalItem = detail?.items.reduce((jumlah, it) => jumlah + Number(it.quantity || 0), 0) || 0
  const usulanAktif = detail?.usulanJadwal?.[0] || null
  const catatanPerjalanan = useMemo(
    () => (detail ? ringkasRiwayatStatus(detail.riwayat) : []),
    [detail]
  )

  /**
   * Aksi utama pesanan Siap Diambil: buku diserahkan fisik di booth CFD.
   * Server tetap memvalidasi status pembayaran, stok, dan kepemilikan (GR-02).
   */
  async function selesaikanPesanan() {
    if (menyelesaikan) return
    setMenyelesaikan(true)
    setPesan(null)
    try {
      const res = await fetch(`/api/admin/jadwal/${encodeURIComponent(orderId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'SELESAIKAN' }),
      })
      const isi = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(isi?.error || 'Gagal menyelesaikan pesanan')
      setPesan({
        jenis: 'success',
        teks: isi.pesan || 'Pesanan selesai. Buku sudah diserahkan kepada pembeli.',
      })
      setVersi((nilai) => nilai + 1)
      onSaved()
    } catch (error: any) {
      setPesan({
        jenis: 'warning',
        teks: error?.message || 'Gagal menyelesaikan pesanan',
      })
    } finally {
      setMenyelesaikan(false)
    }
  }

  return (
    <Modal
      open
      onOpenChange={(buka) => {
        if (!buka) onClose()
      }}
      title={pesanan ? `Pesanan ${pesanan.orderNumber}` : 'Detail Pesanan'}
      size="xl"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            {adaDraft && !siapSimpan && (
              <p className="m-0 text-xs text-[var(--text-secondary)]">
                Lengkapi pilihan keputusan. Penolakan wajib disertai alasan minimal 3 karakter.
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2.5">
            <Button variant="secondary" onClick={onClose} disabled={menyimpan}>
              Tutup
            </Button>
            <Button
              onClick={() => void simpanDanTutup()}
              isLoading={menyimpan}
              disabled={menyimpan || (adaDraft && !siapSimpan)}
            >
              Simpan Keputusan &amp; Tutup
            </Button>
          </div>
        </div>
      }
    >
      {memuat ? (
        <p className="text-sm text-[var(--text-secondary)]">Memuat detail pesanan...</p>
      ) : galat ? (
        <NoticeBox variant="warning">{galat}</NoticeBox>
      ) : !detail || !pesanan ? (
        <NoticeBox variant="muted">Detail pesanan tidak tersedia.</NoticeBox>
      ) : (
        <div className="grid gap-4">
          {pesan && (
            <AlertBanner
              type={pesan.jenis === 'success' ? 'success' : 'warning'}
              title={pesan.jenis === 'success' ? 'Berhasil' : 'Perhatian'}
              description={pesan.teks}
              onClose={() => setPesan(null)}
            />
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            {/* 1. Kode & Pembeli */}
            <KartuInfo judul="Kode & Pembeli">
              <strong className="text-base">{pesanan.orderNumber}</strong>
              <span>{detail.pembeli?.nama || 'Pembeli tidak tercatat'}</span>
              {detail.pembeli?.email && (
                <span className="text-xs text-[var(--text-secondary)]">{detail.pembeli.email}</span>
              )}
              {detail.pembeli?.whatsapp && (
                <span className="text-xs text-[var(--text-secondary)]">
                  WhatsApp: {detail.pembeli.whatsapp}
                </span>
              )}
              <div className="mt-1 flex flex-wrap gap-1.5">
                <Badge variant="info">{labelStatusPesanan(pesanan.orderStatus)}</Badge>
                <Badge variant="neutral">{labelStatusBukti(pesanan.paymentProofStatus)}</Badge>
              </div>
            </KartuInfo>

            {/* 2. Daftar Buku & Qty */}
            <KartuInfo judul={`Daftar Buku (${totalItem} eksemplar)`}>
              {detail.items.length === 0 ? (
                <span className="text-[var(--text-secondary)]">Belum ada item.</span>
              ) : (
                <ul className="m-0 grid list-none gap-1 p-0">
                  {detail.items.map((it) => {
                    const normal = Number(it.hargaNormal || it.snapshotSellingPrice || 0)
                    const finalHarga = Number(it.hargaFinal || it.snapshotSellingPrice || normal)
                    return (
                      <li key={it.id} className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="min-w-0">
                          {it.snapshotTitle}
                          <span className="text-[var(--text-secondary)]"> ×{it.quantity}</span>
                        </span>
                        <span className="text-xs text-[var(--text-secondary)]">
                          {normal > finalHarga && (
                            <span className="mr-1 line-through">{rupiah(normal)}</span>
                          )}
                          {rupiah(finalHarga)}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              )}
            </KartuInfo>

            {/* 3. Total Nominal & Bukti Bayar */}
            <KartuInfo judul="Total Nominal & Bukti Bayar">
              <span className="text-lg font-semibold text-[var(--accent-soft)]">
                {rupiah(pesanan.totalAmount)}
              </span>
              <span className="text-xs text-[var(--text-secondary)]">
                Metode: {pesanan.paymentMethod === 'TUNAI_CFD' ? 'Tunai CFD' : 'QRIS'}
              </span>
              {detail.buktiTerkini ? (
                <span className="flex flex-wrap items-center gap-2 text-xs">
                  <a
                    href={detail.buktiTerkini.imageUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-[var(--accent-soft)] underline decoration-[var(--accent-primary)] underline-offset-4"
                  >
                    Lihat bukti bayar
                  </a>
                  <span className="text-[var(--text-secondary)]">
                    {rupiah(detail.buktiTerkini.amount)} · {labelStatusBukti(detail.buktiTerkini.status)}
                  </span>
                  {detail.jumlahBukti > 1 && (
                    <span className="text-[var(--text-secondary)]">
                      ({detail.jumlahBukti} bukti)
                    </span>
                  )}
                </span>
              ) : (
                <span className="text-xs text-[var(--text-secondary)]">Belum ada bukti bayar.</span>
              )}
            </KartuInfo>

            {/* 4. Jadwal Pengambilan Aktif */}
            <KartuInfo judul="Jadwal Pengambilan Aktif">
              <span>{tanggalSingkat(pesanan.pickupSundayDate)}</span>
              <Badge variant="neutral">{labelStatusJadwal(pesanan.pickupStatus)}</Badge>
              {usulanAktif && (
                <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 text-xs">
                  Usulan {usulanAktif.jenis === 'USULAN_ADMIN' ? 'admin' : 'pelanggan'}:{' '}
                  <strong>{tanggalSingkat(usulanAktif.tanggalBaru)}</strong>
                  {usulanAktif.alasan ? ` — ${usulanAktif.alasan}` : ''}
                </span>
              )}
              {pesanan.paymentDeadline && !pesanan.paidAt && (
                <span className="text-xs text-[var(--text-secondary)]">
                  Tenggat bayar: {tanggalWaktu(pesanan.paymentDeadline)}
                </span>
              )}
            </KartuInfo>
          </div>

          {/* Panel keputusan yang sedang dibutuhkan */}
          {perluBayar && (
            <PanelPembayaran
              key={`bayar-${orderId}-${versi}`}
              orderId={orderId}
              peran={peran}
              versi={versi}
              onDraftChange={setDraftBayar}
              terkunciSetelahSimpan={menyimpan}
            />
          )}
          {perluJadwal && (
            <PanelJadwal
              key={`jadwal-${orderId}-${versi}`}
              orderId={orderId}
              peran={peran}
              versi={versi}
              onDraftChange={setDraftJadwal}
              terkunciSetelahSimpan={menyimpan}
            />
          )}
          {perluPembatalan && (
            <PanelPembatalan
              key={`batal-${orderId}-${versi}`}
              orderId={orderId}
              onKeputusanTersimpan={() => {
                setVersi((nilai) => nilai + 1)
                onSaved()
              }}
            />
          )}

          {/* Aksi utama kontekstual: pesanan siap serah terima langsung bisa diselesaikan. */}
          {bisaSerahTerima && (
            <div className="flex flex-col gap-3 rounded-lg border border-[var(--accent-primary)] bg-[var(--bg-surface-muted)] p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <strong className="block text-sm text-[var(--text-primary)]">
                  Serah terima buku
                </strong>
                <span className="mt-0.5 block text-xs leading-relaxed text-[var(--text-secondary)]">
                  Pastikan buku sudah diserahkan langsung kepada pembeli. Stok dan status
                  pesanan diperbarui otomatis setelah dikonfirmasi.
                </span>
              </div>
              <Button
                onClick={() => void selesaikanPesanan()}
                isLoading={menyelesaikan}
                disabled={menyelesaikan || menyimpan}
              >
                Selesaikan Pesanan (Buku Diserahkan)
              </Button>
            </div>
          )}

          {/* Collapsible: tindakan jadwal lanjutan — tertutup secara default */}
          {bisaSerahTerima && (
            <Lipat judul="Tindakan Jadwal Lanjutan">
              <PanelJadwal
                key={`jadwal-lanjut-${orderId}-${versi}`}
                orderId={orderId}
                peran={peran}
                versi={versi}
                onDraftChange={setDraftJadwal}
                terkunciSetelahSimpan={menyimpan}
              />
            </Lipat>
          )}

          {/* Collapsible: pembatalan — tertutup secara default, tidak menumpuk di atas */}
          {pembatalanBoleh && (
            <Lipat judul="Batalkan Pesanan">
              <PanelPembatalan
                key={`batal-lipat-${orderId}-${versi}`}
                orderId={orderId}
                onKeputusanTersimpan={() => {
                  setVersi((nilai) => nilai + 1)
                  onSaved()
                }}
              />
            </Lipat>
          )}

          {/* Collapsible: catatan perjalanan pesanan dalam bahasa alami */}
          {catatanPerjalanan.length > 0 && (
            <Lipat judul="Catatan Perjalanan Pesanan">
              <ul className="m-0 grid list-none gap-2 p-0">
                {catatanPerjalanan.map((catatan) => (
                  <li
                    key={catatan}
                    className="border-b border-[var(--border-subtle)] pb-2 text-xs leading-relaxed text-[var(--text-secondary)] last:border-0 last:pb-0"
                  >
                    {catatan}
                  </li>
                ))}
              </ul>
            </Lipat>
          )}
        </div>
      )}
    </Modal>
  )
}
