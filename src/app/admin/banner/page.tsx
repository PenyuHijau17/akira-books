"use client"

// src/app/admin/banner/page.tsx
// Halaman pengelolaan Banner Promosi (FR-BNR).
// - Admin Biasa: ajukan banner (maks 3 PENDING), batalkan PENDING miliknya.
// - Admin Utama: setujui, tolak, aktifkan/nonaktifkan, hapus, lihat alasan penolakan.
// 100% Bahasa Indonesia, tema kertas klasik.

import { useCallback, useEffect, useMemo, useState } from "react"
import {
  Button,
  Input,
  Card,
  CardContent,
  Badge,
  AlertBanner,
  NoticeBox,
  Page,
  PageHeader,
  Section,
} from "@/components/ui"
import {
  jenisSumberGambar,
  pratinjauBannerSiap,
  ringkasSumberGambar,
} from "@/lib/bannerPratinjau"

type Role = "PENGUNGGUNG" | "CUSTOMER" | "ADMIN_BIASA" | "ADMIN_UTAMA"

type Banner = {
  id: string
  title?: string | null
  description?: string | null
  imageUrl: string
  url?: string | null
  sortOrder: number
  status: "PENDING" | "ACTIVE" | "INACTIVE" | "REJECTED" | "CANCELLED" | string
  submittedById?: string | null
  rejectReason?: string | null
  createdAt?: string
}

type TabKey = "PENDING" | "ACTIVE" | "INACTIVE"

const tabsBanner: Array<{ key: TabKey; label: string }> = [
  { key: "PENDING", label: "Menunggu" },
  { key: "ACTIVE", label: "Aktif" },
  { key: "INACTIVE", label: "Nonaktif" },
]

const labelStatus: Record<string, string> = {
  PENDING: "Menunggu",
  ACTIVE: "Aktif",
  INACTIVE: "Nonaktif",
  REJECTED: "Ditolak",
  CANCELLED: "Dibatalkan",
}

const varianStatus: Record<
  string,
  "success" | "warning" | "danger" | "info" | "neutral"
> = {
  PENDING: "warning",
  ACTIVE: "success",
  INACTIVE: "neutral",
  REJECTED: "danger",
  CANCELLED: "neutral",
}

export default function AdminBannerPage() {
  const [role, setRole] = useState<Role | null>(null)
  const [cekSesi, setCekSesi] = useState(true)

  const [tab, setTab] = useState<TabKey>("PENDING")
  const [banners, setBanners] = useState<Banner[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pesan, setPesan] = useState<string | null>(null)

  // Form pengajuan
  const [judul, setJudul] = useState("")
  const [deskripsi, setDeskripsi] = useState("")
  const [imageUrl, setImageUrl] = useState("")
  const [url, setUrl] = useState("")
  const [mengirim, setMengirim] = useState(false)

  const adalahAdminUtama = role === "ADMIN_UTAMA"
  const adalahAdmin = role === "ADMIN_BIASA" || role === "ADMIN_UTAMA"

  // Pratinjau banner: ringkasan sumber gambar dihitung sekali per perubahan agar
  // teks panjang data:image/...;base64 tidak diolah di setiap render.
  const ringkasanGambar = useMemo(() => ringkasSumberGambar(imageUrl), [imageUrl])
  const gambarDataUrl = useMemo(() => jenisSumberGambar(imageUrl) === "data", [imageUrl])
  const siapPratinjau = useMemo(() => pratinjauBannerSiap(imageUrl), [imageUrl])
  const urlTujuanRingkas = url.trim()

  const daftarTab = tabsBanner

  // Cek sesi pengguna
  useEffect(() => {
    let aktif = true
    async function cek() {
      try {
        const res = await fetch("/api/auth", { cache: "no-store" })
        const data = await res.json()
        if (aktif) setRole((data?.user?.role as Role) ?? null)
      } catch {
        if (aktif) setRole(null)
      } finally {
        if (aktif) setCekSesi(false)
      }
    }
    cek()
    return () => {
      aktif = false
    }
  }, [])

  const muatBanner = useCallback(async (status: TabKey) => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`/api/admin/banner?status=${status}`, {
        cache: "no-store",
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || "Gagal memuat banner")
      setBanners(Array.isArray(data?.banners) ? data.banners : [])
    } catch (e) {
      setBanners([])
      setError(e instanceof Error ? e.message : "Gagal memuat banner")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!adalahAdmin) return
    muatBanner(tab)
  }, [adalahAdmin, tab, muatBanner])

  async function ajukanBanner(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setPesan(null)

    if (!imageUrl.trim()) {
      setError("URL gambar banner wajib diisi")
      return
    }

    setMengirim(true)
    try {
      const res = await fetch("/api/admin/banner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: judul.trim() || null,
          description: deskripsi.trim() || null,
          imageUrl: imageUrl.trim(),
          url: url.trim() || null,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || "Gagal mengajukan banner")

      setPesan(
        data?.message ||
          (adalahAdminUtama
            ? "Banner berhasil diterbitkan dan langsung tampil."
            : "Banner berhasil diajukan dan menunggu persetujuan Admin Utama.")
      )
      setJudul("")
      setDeskripsi("")
      setImageUrl("")
      setUrl("")
      const tabTujuan: TabKey = adalahAdminUtama ? "ACTIVE" : "PENDING"
      setTab(tabTujuan)
      muatBanner(tabTujuan)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal mengajukan banner")
    } finally {
      setMengirim(false)
    }
  }

  async function aksi(id: string, action: string, extra?: Record<string, unknown>) {
    setError(null)
    setPesan(null)

    let rejectReason: string | undefined
    if (action === "reject") {
      const alasan = window.prompt("Alasan penolakan banner (wajib diisi):") || ""
      if (!alasan.trim()) {
        setError("Alasan penolakan wajib diisi")
        return
      }
      rejectReason = alasan.trim()
    }

    try {
      const res = await fetch(`/api/admin/banner/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, rejectReason, ...extra }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || "Aksi gagal")

      setPesan(data?.message || "Aksi berhasil dilakukan.")
      muatBanner(tab)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Aksi gagal")
    }
  }

  async function hapus(id: string) {
    if (!window.confirm("Hapus banner ini secara permanen?")) return
    setError(null)
    setPesan(null)
    try {
      const res = await fetch(`/api/admin/banner/${id}`, { method: "DELETE" })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || "Gagal menghapus banner")
      setPesan("Banner berhasil dihapus permanen.")
      muatBanner(tab)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menghapus banner")
    }
  }

  if (cekSesi) {
    return (
      <Page>
        <Section>
          <p className="text-center text-sm text-[var(--text-secondary)]">Memuat sesi...</p>
        </Section>
      </Page>
    )
  }

  if (!adalahAdmin) {
    return (
      <Page>
        <Section>
          <AlertBanner
            type="warning"
            title="Akses ditolak"
            description="Halaman ini hanya dapat diakses oleh Admin Biasa atau Admin Utama."
          />
          <NoticeBox variant="info" className="mt-4 text-center">
            Silakan{' '}
            <a href="/login" className="text-[var(--text-secondary)] underline">
              masuk
            </a>{' '}
            dengan akun admin.
          </NoticeBox>
        </Section>
      </Page>
    )
  }

  return (
    <Page>
      <PageHeader
        title="Banner Promosi"
        subtitle="Kelola banner promosi yang tampil di halaman beranda dan katalog."
        notice="Admin Utama menerbitkan banner langsung Aktif. Admin Biasa maksimal memiliki 3 banner berstatus Menunggu; banner yang disetujui Admin Utama tampil otomatis di halaman publik."
        noticeVariant="muted"
      />

      {(error || pesan) && (
        <Section>
          {error && <AlertBanner type="error" title="Terjadi kesalahan" description={error} />}
          {pesan && <AlertBanner type="success" title="Berhasil" description={pesan} />}
        </Section>
      )}

      {/* Form pengajuan / penerbitan banner */}
      <Section
        title={adalahAdminUtama ? "Tambah Banner Baru" : "Ajukan Banner Baru"}
        description={
          adalahAdminUtama
            ? "Banner akan langsung berstatus Aktif dan tampil di Beranda & Katalog."
            : "Banner akan berstatus Menunggu hingga disetujui Admin Utama."
        }
      >
        <Card>
          <CardContent>
            <form onSubmit={ajukanBanner} className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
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
                        onClick={() => setImageUrl("")}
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

                <div className="flex justify-end">
                  <Button type="submit" isLoading={mengirim} className="px-6 py-2">
                    {adalahAdminUtama ? "Terbitkan Banner" : "Ajukan Banner"}
                  </Button>
                </div>
              </div>

              {/* Pratinjau real-time mengikuti proporsi banner Beranda & Katalog. */}
              <aside aria-label="Pratinjau banner" className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-primary)]">
                  Pratinjau Banner
                </p>
                <div
                  className="relative w-full overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] shadow-sm"
                  style={{ aspectRatio: "16 / 9" }}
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
                  Proporsi mengikuti banner Beranda &amp; Katalog (lebar 16:9) dengan teks di sisi
                  kiri. {ringkasanGambar.label !== "Belum ada gambar dipilih" ? `Gambar: ${ringkasanGambar.label}.` : ""}
                </p>
              </aside>
            </form>
          </CardContent>
        </Card>
      </Section>

      {/* Tab status */}
      <Section title="Kelola Banner">
        <div className="mb-4 flex flex-wrap gap-2">
          {daftarTab.map((t) => (
            <Button
              key={t.key}
              variant={tab === t.key ? "primary" : "secondary"}
              onClick={() => setTab(t.key)}
              className="px-4 py-2 text-sm"
            >
              {t.label}
            </Button>
          ))}
        </div>

      {loading && (
        <p className="py-8 text-center text-sm text-[var(--text-secondary)]">Memuat banner...</p>
      )}

      {!loading && banners.length === 0 && (
        <Card>
          <CardContent>
            <p className="py-6 text-center text-sm text-[var(--text-secondary)]">
              Belum ada banner pada kategori ini.
            </p>
          </CardContent>
        </Card>
      )}

      <div className="space-y-4">
        {banners.map((b) => {
          const milikSendiri =
            role === "ADMIN_BIASA" && b.submittedById !== undefined

          return (
            <Card key={b.id}>
              <CardContent>
                <div className="flex flex-col gap-4 sm:flex-row">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={b.imageUrl}
                    alt={b.title || "Banner"}
                    className="h-32 w-full rounded-md object-cover sm:w-56"
                  />

                  <div className="flex-1">
                    <div className="mb-2 flex items-center gap-2">
                      <Badge variant={varianStatus[b.status] || "neutral"}>
                        {labelStatus[b.status] || b.status}
                      </Badge>
                      <span className="text-xs text-[var(--text-muted)]">
                        Urutan: {b.sortOrder}
                      </span>
                    </div>

                    <h3 className="font-semibold text-[var(--text-primary)]">
                      {b.title || "(Tanpa judul)"}
                    </h3>
                    {b.description && (
                      <p className="text-sm text-[var(--text-secondary)]">{b.description}</p>
                    )}
                    {b.url && (
                      <p className="mt-1 break-all text-xs text-[var(--text-muted)]">
                        {b.url}
                      </p>
                    )}

                    {/* Aksi */}
                    <div className="mt-4 flex flex-wrap gap-2">
                      {adalahAdminUtama && b.status === "PENDING" && (
                        <>
                          <Button
                            onClick={() => aksi(b.id, "approve")}
                            className="px-3 py-1.5 text-sm"
                          >
                            Setujui
                          </Button>
                          <Button
                            variant="danger"
                            onClick={() => aksi(b.id, "reject")}
                            className="px-3 py-1.5 text-sm"
                          >
                            Tolak
                          </Button>
                        </>
                      )}

                      {adalahAdminUtama && b.status === "INACTIVE" && (
                        <Button
                          onClick={() => aksi(b.id, "activate")}
                          className="px-3 py-1.5 text-sm"
                        >
                          Aktifkan
                        </Button>
                      )}

                      {adalahAdminUtama && b.status === "ACTIVE" && (
                        <Button
                          variant="secondary"
                          onClick={() => aksi(b.id, "deactivate")}
                          className="px-3 py-1.5 text-sm"
                        >
                          Nonaktifkan
                        </Button>
                      )}

                      {adalahAdminUtama && (
                        <Button
                          variant="danger"
                          onClick={() => hapus(b.id)}
                          className="px-3 py-1.5 text-sm"
                        >
                          Hapus
                        </Button>
                      )}

                      {!adalahAdminUtama && b.status === "PENDING" && (
                        <Button
                          variant="secondary"
                          onClick={() => aksi(b.id, "cancel")}
                          className="px-3 py-1.5 text-sm"
                        >
                          Batalkan
                        </Button>
                      )}

                      {milikSendiri && (
                        <span className="self-center text-xs text-[var(--text-muted)]">
                          Diajukan oleh Anda
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>
      </Section>
    </Page>
  )
}
