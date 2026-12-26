'use client'

// src/components/admin/TumpukanFabAdmin.tsx
// Tumpukan FAB admin di pojok kanan bawah (urut bawah → atas):
// 1. Menu Admin (pop-up berisi menu utama, tanpa Catat Penjualan)
// 2. Tambah Buku (ikon buku + plus, tanpa teks)
// 3. Catat Penjualan (ikon pencatatan, tanpa teks)
// GR-02: ini hanya navigasi UI; otorisasi tetap di server.

import {
  BookPlus,
  ChartColumn,
  Database,
  DatabaseBackup,
  Megaphone,
  Menu,
  NotebookPen,
  Users,
  X,
} from 'lucide-react'
import { tautanSedangAktif, type TautanAdmin } from '@/lib/navigasiAdmin'

type Props = {
  panelTerbuka: boolean
  onTogglePanel: () => void
  onTutupPanel: () => void
  pathname: string
  menu: TautanAdmin[]
  onPilihBanner: () => void
  onPilihMasterData: () => void
  onPilihBackup: () => void
  onCatatPenjualan: () => void
  onTambahBuku: () => void
}

const KELAS_FAB_IKON =
  'inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full border shadow-[var(--shadow-floating)] transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-soft)]'

/** Ikon kiri untuk item di panel Menu Admin. */
function ikonMenuAdmin(href: string) {
  const kelas = 'h-4 w-4 shrink-0'
  switch (href) {
    case '/admin/banner':
      return <Megaphone className={kelas} aria-hidden="true" />
    case '/admin/master-data':
      return <Database className={kelas} aria-hidden="true" />
    case '/admin/laporan':
      return <ChartColumn className={kelas} aria-hidden="true" />
    case '/admin/backup':
      return <DatabaseBackup className={kelas} aria-hidden="true" />
    case '/admin/pengguna':
      return <Users className={kelas} aria-hidden="true" />
    default:
      return null
  }
}

export function TumpukanFabAdmin({
  panelTerbuka,
  onTogglePanel,
  onTutupPanel,
  pathname,
  menu,
  onPilihBanner,
  onPilihMasterData,
  onPilihBackup,
  onCatatPenjualan,
  onTambahBuku,
}: Props) {
  return (
    <>
      {panelTerbuka && (
        <>
          <button
            type="button"
            aria-label="Tutup panel menu admin"
            onClick={onTutupPanel}
            className="fixed inset-0 z-30 bg-[var(--overlay-strong)]/50"
          />
          <div
            id="panel-menu-admin"
            role="dialog"
            aria-modal="true"
            aria-label="Menu Admin"
            className="fixed bottom-20 right-6 z-40 max-h-[70vh] w-[min(20rem,calc(100vw-3rem))] overflow-y-auto rounded-xl border border-[var(--border-strong)]/60 bg-[var(--bg-surface)] p-3 text-[var(--text-primary)] shadow-2xl"
          >
            <div className="mb-2 border-b border-[var(--border-subtle)] pb-2">
              <span className="font-serif text-sm font-bold uppercase tracking-[0.12em] text-[var(--text-primary)]">
                Menu Admin
              </span>
            </div>

            <ul className="space-y-1">
              {menu.map((tautan) => {
                const aktif = tautanSedangAktif(pathname, tautan.href)
                const ikon = ikonMenuAdmin(tautan.href)
                return (
                  <li key={tautan.href}>
                    <a
                      href={tautan.href}
                      onClick={(event) => {
                        onTutupPanel()
                        if (tautan.href === '/admin/banner') {
                          event.preventDefault()
                          onPilihBanner()
                        } else if (tautan.href === '/admin/master-data') {
                          event.preventDefault()
                          onPilihMasterData()
                        } else if (tautan.href === '/admin/backup') {
                          event.preventDefault()
                          onPilihBackup()
                        }
                      }}
                      aria-current={aktif ? 'page' : undefined}
                      className={`flex items-center gap-2.5 rounded-md px-2 py-2 text-sm transition ${
                        aktif
                          ? 'bg-[var(--bg-surface-muted)] font-semibold text-[var(--text-primary)]'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)]'
                      }`}
                    >
                      {ikon}
                      <span>{tautan.label}</span>
                    </a>
                  </li>
                )
              })}
            </ul>
          </div>
        </>
      )}

      {/* DOM atas → bawah: Catat Penjualan, Tambah Buku, Menu Admin.
          Karena kolom flex, urutan tampak bawah → atas adalah kebalikannya.
          Saat Menu Admin terbuka, FAB Catat Penjualan & Tambah Buku disembunyikan. */}
      <div className="fixed bottom-6 right-6 z-40 flex flex-col items-end gap-3">
        {!panelTerbuka && (
          <>
            <button
              type="button"
              onClick={onCatatPenjualan}
              aria-label="Catat Penjualan"
              title="Catat Penjualan"
              aria-haspopup="dialog"
              className={`${KELAS_FAB_IKON} border-transparent bg-[var(--accent-primary)] text-[var(--accent-text)] hover:bg-[var(--accent-primary-hover)]`}
            >
              <NotebookPen className="h-5 w-5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onTambahBuku}
              aria-label="Tambah Buku"
              title="Tambah Buku"
              aria-haspopup="dialog"
              className={`${KELAS_FAB_IKON} border-[var(--border-strong)]/60 bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent-soft)] hover:text-[var(--accent-soft)]`}
            >
              <BookPlus className="h-5 w-5" aria-hidden="true" />
            </button>
          </>
        )}

        <button
          type="button"
          onClick={onTogglePanel}
          aria-expanded={panelTerbuka}
          aria-controls={panelTerbuka ? 'panel-menu-admin' : undefined}
          aria-haspopup="dialog"
          aria-label={panelTerbuka ? 'Tutup Menu Admin' : 'Buka Menu Admin'}
          title={panelTerbuka ? 'Tutup Menu Admin' : 'Buka Menu Admin'}
          className="inline-flex items-center gap-2 rounded-full bg-[var(--accent-primary)] px-4 py-3 text-sm font-semibold text-[var(--accent-text)] shadow-[var(--shadow-floating)] transition hover:bg-[var(--accent-primary-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-soft)]"
        >
          {panelTerbuka ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Menu className="h-5 w-5" aria-hidden="true" />
          )}
          <span>{panelTerbuka ? 'Tutup' : 'Menu Admin'}</span>
        </button>
      </div>
    </>
  )
}

export default TumpukanFabAdmin
