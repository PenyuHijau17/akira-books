'use client'

// src/components/admin/ModalBannerForm.tsx
// Modal pop-up Tambah/Ajukan Banner dengan pratinjau real-time 16:9.
// Dipakai dari Beranda (tombol "+ Tambah Banner") dan halaman /admin/banner
// sebagai pengganti form inline, sehingga pengguna tidak perlu menunggu
// navigasi halaman penuh. Otorisasi tetap di API (GR-02).

import { useMemo, useState } from 'react'
import { AlertBanner, Button, Input, Modal } from '@/components/ui'
import {
  jenisSumberGambar,
  pratinjauBannerSiap,
  ringkasSumberGambar,
} from '@/lib/bannerPratinjau'
import { beritahuBannerBerubah } from '@/lib/modalBannerKlien'

type Props = {
  terbuka: boolean
  onTutup: () => void
  peran: string | null
  onBerhasil?: (pesan: string) => void
}

export function ModalBannerForm({ terbuka, onTutup, peran, onBerhasil }: Props) {
  const adalahAdminUtama = peran === 'ADMIN_UTAMA'

  const [judul, setJudul] = useState('')
  const [deskripsi, setDeskripsi] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [url, setUrl] = useState('')
  const [galat, setGalat] = useState<string | null>(null)
  const [mengirim, setMengirim] = useState(false)

  const ringkasanGambar = useMemo(() => ringkasSumberGambar(imageUrl), [imageUrl])
  const gambarDataUrl = useMemo(() => jenisSumberGambar(imageUrl) === 'data', [imageUrl])
  const siapPratinjau = useMemo(() => pratinjauBannerSiap(imageUrl), [imageUrl])
  const urlTujuanRingkas = url.trim()

  function resetForm() {
    setJudul('')
    setDeskripsi('')
    setImageUrl('')
    setUrl('')
    setGalat(null)
  }

  function tutup() {
    if (mengirim) return
    resetForm()
    onTutup()
  }

  async function ajukanBanner(e: React.FormEvent) {
    e.preventDefault()
    setGalat(null)
    if (!imageUrl.trim()) {
      setGalat('URL gambar banner wajib diisi')
      return
    }

    setMengirim(true)
    try {
      const res = await fetch('/api/admin/banner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: judul.trim() || null,
          description: deskripsi.trim() || null,
          imageUrl: imageUrl.trim(),
          url: url.trim() || null,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || 'Gagal mengajukan banner')
      const pesan =
        data?.message ||
        (adalahAdminUtama
          ? 'Banner berhasil diterbitkan dan langsung tampil.'
          : 'Banner berhasil diajukan dan menunggu persetujuan Admin Utama.')
      resetForm()
      onTutup()
      onBerhasil?.(pesan)
      beritahuBannerBerubah()
    } catch (e) {
      setGalat(e instanceof Error ? e.message : 'Gagal mengajukan banner')
    } finally {
      setMengirim(false)
    }
  }

  return (
    <Modal
      open={terbuka}
      onOpenChange={(buka) => {
        if (!buka) tutup()
      }}
      title={adalahAdminUtama ? 'Tambah Banner Baru' : 'Ajukan Banner Baru'}
      size="xl"
      footer={
        <>
          <button
            type="button"
            onClick={tutup}
            disabled={mengirim}
            className="cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-elevated-hover)] disabled:opacity-60"
          >
            Batal
          </button>
          <Button type="submit" form="form-banner" isLoading={mengirim}>
            {adalahAdminUtama ? 'Terbitkan Banner' : 'Ajukan Banner'}
          </Button>
        </>
      }
    >
      <p className="mb-4 text-sm text-[var(--text-secondary)]">
        {adalahAdminUtama
          ? 'Banner akan langsung berstatus Aktif dan tampil di Beranda & Katalog.'
          : 'Banner akan berstatus Menunggu hingga disetujui Admin Utama.'}
      </p>
      {galat && (
        <div className="mb-4">
          <AlertBanner type="error" title="Terjadi kesalahan" description={galat} />
        </div>
      )}
      <form
        id="form-banner"
        onSubmit={ajukanBanner}
        className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]"
      >
        <div className="space-y-4">
          <Input
            label="Judul (opsional)"
            value={judul}
            onChange={(e) => setJudul(e.target.value)}
            placeholder="Contoh: Promo Akhir Tahun"
          />
          <Input
            as="textarea"
            label="Deskripsi (opsional)"
            value={deskripsi}
            onChange={(e) => setDeskripsi(e.target.value)}
            placeholder="Keterangan singkat banner"
          />

          {gambarDataUrl ? (
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3">
              <p className="mb-2 text-xs font-semibold text-[var(--text-secondary)]">
                Gambar Banner
              </p>
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageUrl.trim()}
                  alt="Gambar banner terpilih"
                  className="h-14 w-14 shrink-0 rounded-md border border-[var(--border-subtle)] object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                    {ringkasanGambar.label}
                  </p>
                  <p className="text-[11px] leading-4 text-[var(--text-muted)]">
                    Data gambar disimpan sebagai teks panjang, jadi kolomnya diringkas agar
                    formulir tetap rapi.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setImageUrl('')}
                  className="shrink-0 px-3 py-1.5 text-xs"
                >
                  Ganti
                </Button>
              </div>
            </div>
          ) : (
            <Input
              label="URL Gambar"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="https://.../banner.jpg"
              helperText="Wajib. Format JPG/PNG/WebP, maksimal 5 MB. Boleh juga data gambar yang sudah tertempel."
            />
          )}

          <Input
            label="URL Tujuan (opsional)"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://..."
          />
        </div>

        {/* Pratinjau real-time mengikuti proporsi banner Beranda & Katalog. */}
        <aside aria-label="Pratinjau banner" className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-primary)]">
            Pratinjau Banner
          </p>
          <div
            className="relative w-full overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] shadow-sm"
            style={{ aspectRatio: '16 / 9' }}
          >
            {siapPratinjau ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageUrl.trim()}
                  alt="Pratinjau gambar banner"
                  className="h-full w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-[var(--overlay-strong)]/70 via-[var(--overlay-strong)]/35 to-transparent backdrop-blur-[2px]" />
                {(judul.trim() || deskripsi.trim()) && (
                  <div className="absolute inset-y-0 left-0 flex max-w-[85%] flex-col justify-center gap-1.5 p-4 text-[var(--text-on-overlay)]">
                    {judul.trim() && (
                      <p className="text-base font-bold leading-tight drop-shadow sm:text-lg">
                        {judul.trim()}
                      </p>
                    )}
                    {deskripsi.trim() && (
                      <p className="text-xs leading-snug text-[var(--text-on-overlay)]/90">
                        {deskripsi.trim()}
                      </p>
                    )}
                  </div>
                )}
                {urlTujuanRingkas && (
                  <span
                    className="absolute bottom-2 right-2 max-w-[70%] truncate rounded-full border border-[var(--border-subtle)] bg-[var(--overlay-strong)]/80 px-2.5 py-1 text-[10px] font-semibold text-[var(--text-on-overlay)]"
                    title={urlTujuanRingkas}
                  >
                    Tujuan: {urlTujuanRingkas}
                  </span>
                )}
              </>
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-1 p-4 text-center">
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  Pratinjau banner
                </p>
                <p className="text-[11px] leading-5 text-[var(--text-secondary)]">
                  Isi URL gambar (http/https atau data gambar) untuk melihat tampilannya di
                  beranda.
                </p>
              </div>
            )}
          </div>
          <p className="text-[11px] leading-5 text-[var(--text-muted)]">
            Proporsi mengikuti banner Beranda &amp; Katalog (lebar 16:9) dengan teks di sisi kiri.{' '}
            {ringkasanGambar.label !== 'Belum ada gambar dipilih'
              ? `Gambar: ${ringkasanGambar.label}.`
              : ''}
          </p>
        </aside>
      </form>
    </Modal>
  )
}

export default ModalBannerForm
