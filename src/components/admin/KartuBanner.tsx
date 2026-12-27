"use client"

// src/components/admin/KartuBanner.tsx
// Kartu satu banner di modal Kelola Banner.
// - Data URL gambar tidak pernah ditampilkan mentah; diganti label sumber.
// - URL/teks panjang dipotong agar tidak keluar dari kartu.
// - Tombol aksi mengikuti peran (GR-02 tetap ditegakkan di API).

import { Badge, Button } from "@/components/ui"
import { teksSumberGambar } from "@/lib/bannerPratinjau"
import { adalahBannerUtama, adalahGambarBannerUtama } from "@/lib/bannerUtama"

export type BannerAdmin = {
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

type Props = {
  banner: BannerAdmin
  peran: string | null
  onAksi: (id: string, action: string) => void
  onHapus: (id: string) => void
  /** Buka modal edit dengan data banner terisi (Admin Utama). */
  onEdit?: (banner: BannerAdmin) => void
}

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

export function KartuBanner({ banner: b, peran, onAksi, onHapus, onEdit }: Props) {
  const adalahAdminUtama = peran === "ADMIN_UTAMA"
  const milikSendiri = peran === "ADMIN_BIASA" && b.submittedById != null
  const bannerUtama = adalahBannerUtama(b) || adalahGambarBannerUtama(b.imageUrl)
  const labelSumber = bannerUtama
    ? "Latar gradien bawaan (Banner Utama)"
    : teksSumberGambar(b.imageUrl)
  const labelTujuan = teksSumberGambar(b.url)

  return (
    <article className="min-w-0 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 shadow-sm">
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row">
        <div className="min-w-0 shrink-0 sm:w-48">
          {bannerUtama ? (
            <div
              className="flex aspect-video h-auto w-full items-center justify-center rounded-lg border border-[var(--border-subtle)] px-3 text-center text-[11px] font-semibold text-white sm:h-28"
              style={{
                backgroundImage:
                  'radial-gradient(circle at top left, var(--accent-primary) 0%, #111827 55%, #05070c 100%)',
              }}
            >
              Banner Utama
            </div>
          ) : (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={b.imageUrl}
              alt={b.title || "Banner"}
              className="aspect-video h-auto w-full rounded-lg border border-[var(--border-subtle)] object-cover sm:h-28"
            />
          )}
          {labelSumber && (
            <p
              className="mt-1 truncate text-[11px] leading-4 text-[var(--text-muted)]"
              title={labelSumber}
            >
              {labelSumber}
            </p>
          )}
        </div>

        <div className="min-w-0 flex-1 overflow-hidden">
          <div className="mb-1.5 flex min-w-0 flex-wrap items-center gap-2">
            <Badge variant={varianStatus[b.status] || "neutral"}>
              {labelStatus[b.status] || b.status}
            </Badge>
            {bannerUtama && <Badge variant="info">Banner Utama</Badge>}
            <span className="shrink-0 text-xs text-[var(--text-muted)]">
              Urutan: {b.sortOrder}
            </span>
          </div>

          <h3
            className="truncate font-semibold text-[var(--text-primary)]"
            title={b.title || undefined}
          >
            {b.title || "(Tanpa judul)"}
          </h3>
          {b.description && (
            <p
              className="line-clamp-2 break-words text-sm text-[var(--text-secondary)]"
              title={b.description}
            >
              {b.description}
            </p>
          )}
          {labelTujuan && (
            <p
              className="mt-1 truncate text-xs text-[var(--text-muted)]"
              title={labelTujuan}
            >
              Tujuan: {labelTujuan}
            </p>
          )}

          <div className="mt-3 flex min-w-0 flex-wrap items-center gap-2">
            {adalahAdminUtama && (
              <Button
                variant="secondary"
                onClick={() => onEdit?.(b)}
                className="px-3 py-1.5 text-xs"
              >
                Edit
              </Button>
            )}

            {adalahAdminUtama && b.status === "PENDING" && (
              <>
                <Button
                  onClick={() => onAksi(b.id, "approve")}
                  className="px-3 py-1.5 text-xs"
                >
                  Setujui
                </Button>
                <Button
                  variant="danger"
                  onClick={() => onAksi(b.id, "reject")}
                  className="px-3 py-1.5 text-xs"
                >
                  Tolak
                </Button>
              </>
            )}

            {adalahAdminUtama && b.status === "INACTIVE" && (
              <Button
                onClick={() => onAksi(b.id, "activate")}
                className="px-3 py-1.5 text-xs"
              >
                Aktifkan
              </Button>
            )}

            {adalahAdminUtama && b.status === "ACTIVE" && !bannerUtama && (
              <Button
                variant="secondary"
                onClick={() => onAksi(b.id, "deactivate")}
                className="px-3 py-1.5 text-xs"
              >
                Nonaktifkan
              </Button>
            )}

            {adalahAdminUtama && !bannerUtama && (
              <Button
                variant="danger"
                onClick={() => onHapus(b.id)}
                className="px-3 py-1.5 text-xs"
              >
                Hapus
              </Button>
            )}

            {!adalahAdminUtama && b.status === "PENDING" && (
              <Button
                variant="secondary"
                onClick={() => onAksi(b.id, "cancel")}
                className="px-3 py-1.5 text-xs"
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
    </article>
  )
}

export default KartuBanner
