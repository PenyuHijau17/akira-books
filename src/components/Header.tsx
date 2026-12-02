"use client"

// src/components/Header.tsx
// Navigasi utama dengan status login nyata (membaca /api/auth).
// MENU ADMIN tidak lagi memakai baris kedua di header. Baik desktop maupun
// mobile memakai FAB yang membuka panel cepat berisi seluruh menu + modul Penjualan.
// Otorisasi tetap di server (GR-02); daftar ini hanya pengelompokan UI.

import { useEffect, useState } from "react"
import { usePathname } from "next/navigation"
import { formatBadgeBelumDibaca } from "@/lib/notifikasi"
import { formatBadgeKeranjang } from "@/lib/keranjang"
import { EVENT_KERANJANG_BERUBAH } from "@/lib/keranjangKlien"
import { tautanNavigasiUntukPeran } from "@/lib/aksesBelanja"
import {
  MODUL_PENJUALAN,
  adalahRoleAdmin,
  bolehBukaTautan,
  daftarMenuAdmin,
  tautanSedangAktif,
} from "@/lib/navigasiAdmin"
import {
  KUNCI_TEMA,
  TEMA_DEFAULT,
  adalahTemaValid,
  labelTombolTema,
  temaBerikutnya,
  type TemaAplikasi,
} from "@/lib/tema"

type User = {
  id: string
  email: string
  name: string | null
  role: "PENGUNGGUNG" | "CUSTOMER" | "ADMIN_BIASA" | "ADMIN_UTAMA"
}

// Menu belanja pelanggan disembunyikan untuk Admin Utama/Admin Biasa.
// Katalog, Akun, Notifikasi, dan FAB Menu Admin tetap tersedia.
// Daftar menu diambil dari helper agar aturannya bisa diuji (GR-02).

export default function Header() {
  const pathname = usePathname()
  const [user, setUser] = useState<User | null>(null)
  const [belumDibaca, setBelumDibaca] = useState(0)
  const [jumlahKeranjang, setJumlahKeranjang] = useState(0)
  const [memuat, setMemuat] = useState(true)
  const [panelAdminTerbuka, setPanelAdminTerbuka] = useState(false)
  const [tema, setTema] = useState<TemaAplikasi>(TEMA_DEFAULT)

  // Cek ulang sesi setiap pathname berubah. Menjaga navbar tetap sinkron
  // setelah login/logout dengan navigasi klien (tanpa refresh manual).
  useEffect(() => {
    let aktif = true

    async function muat() {
      try {
        const res = await fetch("/api/auth", { cache: "no-store" })
        const data = await res.json()
        const pengguna = data?.user ?? null
        if (aktif) setUser(pengguna)

        if (pengguna && ["CUSTOMER", "ADMIN_BIASA", "ADMIN_UTAMA"].includes(pengguna.role)) {
          try {
            const notifRes = await fetch("/api/notifikasi?ringkas=1", { cache: "no-store" })
            const notifData = await notifRes.json()
            if (aktif) setBelumDibaca(Number(notifData?.belumDibaca) || 0)
          } catch {
            if (aktif) setBelumDibaca(0)
          }
        } else if (aktif) {
          setBelumDibaca(0)
        }
      } catch {
        if (aktif) {
          setUser(null)
          setBelumDibaca(0)
        }
      } finally {
        if (aktif) setMemuat(false)
      }
    }

    muat()
    return () => {
      aktif = false
    }
  }, [pathname])

  // Badge Keranjang hanya untuk Customer. Angka diperbarui saat pindah halaman
  // atau ketika halaman katalog/keranjang mengirim event perubahan keranjang.
  useEffect(() => {
    let aktif = true

    if (user?.role !== 'CUSTOMER') {
      setJumlahKeranjang(0)
      return () => {
        aktif = false
      }
    }

    async function muatJumlahKeranjang() {
      try {
        const res = await fetch('/api/keranjang?ringkas=1', { cache: 'no-store' })
        const data = await res.json().catch(() => null)
        if (!res.ok) throw new Error('Gagal memuat jumlah keranjang')
        if (aktif) setJumlahKeranjang(Number(data?.totalEksemplar) || 0)
      } catch {
        if (aktif) setJumlahKeranjang(0)
      }
    }

    function perbaruiJumlah() {
      void muatJumlahKeranjang()
    }

    void muatJumlahKeranjang()
    window.addEventListener(EVENT_KERANJANG_BERUBAH, perbaruiJumlah)
    return () => {
      aktif = false
      window.removeEventListener(EVENT_KERANJANG_BERUBAH, perbaruiJumlah)
    }
  }, [pathname, user?.role])

  // Tutup panel FAB berpindah halaman atau menekan Escape.
  useEffect(() => {
    setPanelAdminTerbuka(false)
  }, [pathname])

  useEffect(() => {
    if (!panelAdminTerbuka) return
    const tutupDenganEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPanelAdminTerbuka(false)
    }
    window.addEventListener("keydown", tutupDenganEscape)
    return () => window.removeEventListener("keydown", tutupDenganEscape)
  }, [panelAdminTerbuka])

  // Sinkronkan status tombol dengan tema yang sudah dipasang skrip anti-flash
  // di <head>, lalu cadangkan ke localStorage agar bertahan antar kunjungan.
  useEffect(() => {
    const terpasang = document.documentElement.getAttribute("data-theme")
    if (adalahTemaValid(terpasang)) {
      setTema(terpasang)
      return
    }
    try {
      const tersimpan = window.localStorage.getItem(KUNCI_TEMA)
      if (adalahTemaValid(tersimpan)) setTema(tersimpan)
    } catch {
      // localStorage bisa diblokir; tema default tetap aman.
    }
  }, [])

  function gantiTema() {
    const berikutnya = temaBerikutnya(tema)
    setTema(berikutnya)
    document.documentElement.setAttribute("data-theme", berikutnya)
    document.documentElement.style.colorScheme = berikutnya
    try {
      window.localStorage.setItem(KUNCI_TEMA, berikutnya)
    } catch {
      // Abaikan bila penyimpanan lokal tidak tersedia.
    }
  }

  async function keluar() {
    try {
      await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "logout" }),
      })
    } finally {
      setUser(null)
      // Langsung ke halaman masuk agar mudah berganti akun setelah keluar.
      window.location.href = "/login"
    }
  }

  const adalahAdmin = adalahRoleAdmin(user?.role)
  const badge = formatBadgeBelumDibaca(belumDibaca)
  const badgeKeranjang = formatBadgeKeranjang(jumlahKeranjang)
  const menuAdmin = daftarMenuAdmin(user?.role)
  // Selama sesi belum diketahui, tautan belanja ikut disembunyikan agar akun
  // admin tidak melihat Keranjang/Pesanan sebelum perannya terverifikasi.
  const tautanTampil = tautanNavigasiUntukPeran(user?.role, memuat)

  return (
    <nav
      aria-label="Navigasi utama"
      className="sticky top-0 z-50 w-full border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-nav)]"
    >
      <div className="mx-auto max-w-7xl px-4">
        {/* Baris utama: identitas toko + navigasi pembeli */}
        <div className="flex flex-nowrap items-center justify-between gap-4 py-3">
          <a href="/" className="group flex shrink-0 items-center gap-2.5" aria-label="Akira Books — beranda">
            <span className="grid h-8 w-8 place-items-center rounded-sm border border-[var(--border-strong)]/60 font-serif text-sm text-[var(--accent-soft)] transition group-hover:border-[var(--accent-soft)]">
              A
            </span>
            <span className="font-serif text-lg tracking-wide">
              Akira <span className="text-[var(--accent-soft)]">Books</span>
            </span>
          </a>

          <div className="flex min-w-0 flex-nowrap items-center gap-x-4 overflow-x-auto whitespace-nowrap text-sm [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:gap-x-5">
            {tautanTampil.map((tautan) => {
              const tampilBadgeKeranjang =
                tautan.href === '/keranjang' && badgeKeranjang.length > 0
              return (
                <a
                  key={tautan.href}
                  href={tautan.href}
                  aria-label={
                    tampilBadgeKeranjang
                      ? `Keranjang, ${jumlahKeranjang} eksemplar`
                      : undefined
                  }
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap text-[var(--text-primary)]/90 transition hover:text-[var(--accent-soft)]"
                >
                  <span>{tautan.label}</span>
                  {tampilBadgeKeranjang && (
                    <span
                      aria-hidden="true"
                      className="inline-flex min-w-[1.2rem] items-center justify-center rounded-full border border-[var(--accent-soft)]/70 bg-[var(--accent-primary)] px-1 text-[10px] font-bold leading-4 text-[var(--accent-text)]"
                    >
                      {badgeKeranjang}
                    </span>
                  )}
                </a>
              )
            })}

            {/* Wishlist hanya untuk Customer yang sedang masuk (GR-02). */}
            {!memuat && user?.role === 'CUSTOMER' && (
              <a
                href="/ditandai"
                aria-current={pathname === '/ditandai' ? 'page' : undefined}
                className={
                  pathname === '/ditandai'
                    ? "inline-flex h-8 shrink-0 items-center whitespace-nowrap font-semibold text-[var(--accent-soft)] underline decoration-[var(--accent-soft)]/70 underline-offset-4"
                    : "inline-flex h-8 shrink-0 items-center whitespace-nowrap text-[var(--text-primary)]/90 transition hover:text-[var(--accent-soft)]"
                }
              >
                Ditandai
              </a>
            )}

            {/* Tombol Keluar wajib tampil untuk semua peran yang sedang masuk,
                ditempatkan tepat di sisi kanan tautan Akun. */}
            {!memuat && user && (
              <button
                type="button"
                onClick={keluar}
                aria-label="Keluar dari akun"
                className="inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-sm border border-[var(--border-strong)]/70 bg-[var(--accent-primary)]/25 px-3 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--accent-primary)] hover:text-[var(--accent-text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-soft)]"
              >
                Keluar
              </button>
            )}

            {!memuat && user && (
              <a
                href="/notifikasi"
                title="Notifikasi"
                aria-label={`Notifikasi${badge ? `, ${belumDibaca} belum dibaca` : ''}`}
                aria-current={pathname === '/notifikasi' ? 'page' : undefined}
                className="relative inline-grid h-8 w-8 shrink-0 place-items-center rounded-md border border-[var(--border-strong)]/60 text-[var(--text-primary)]/90 transition hover:border-[var(--accent-soft)] hover:text-[var(--accent-soft)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-soft)]"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M15 17h5l-1.4-1.4A2 2 0 0 1 18 14.2V11a6 6 0 0 0-5-5.9V4a1 1 0 1 0-2 0v1.1A6 6 0 0 0 6 11v3.2a2 2 0 0 1-.6 1.4L4 17h5m6 0a3 3 0 0 1-6 0"
                  />
                </svg>
                {badge && (
                  <span className="absolute -right-1.5 -top-1.5 min-w-[1.25rem] rounded-full border border-[var(--accent-soft)]/60 bg-[var(--accent-primary)] px-1 text-center text-[10px] font-semibold leading-5 text-[var(--accent-text)]">
                    {badge}
                  </span>
                )}
              </a>
            )}

            <button
              type="button"
              onClick={gantiTema}
              aria-label={labelTombolTema(tema)}
              title={labelTombolTema(tema)}
              className="inline-grid h-8 w-8 shrink-0 place-items-center rounded-md border border-[var(--border-strong)]/60 text-[var(--text-secondary)] transition hover:border-[var(--accent-soft)] hover:text-[var(--accent-soft)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-soft)]"
            >
              {tema === "dark" ? (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                >
                  <circle cx="12" cy="12" r="4" />
                  <path
                    strokeLinecap="round"
                    d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4l1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"
                  />
                </svg>
              ) : (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z"
                  />
                </svg>
              )}
            </button>

            {!memuat && !user && (
              <>
                <a
                  href="/login"
                  className="rounded-sm border border-[var(--border-strong)]/60 px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-soft)] transition hover:bg-[var(--accent-primary)]/15"
                >
                  Masuk
                </a>
                <a
                  href="/register"
                  className="rounded-sm bg-[var(--accent-primary)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-text)] transition hover:bg-[var(--accent-primary-hover)]"
                >
                  Daftar
                </a>
              </>
            )}
          </div>
        </div>

      </div>

      {/* FAB + panel cepat dipakai di desktop maupun mobile (GR-02: tampilan saja). */}
      {adalahAdmin && (
        <div>
          {panelAdminTerbuka && (
            <>
              <button
                type="button"
                aria-label="Tutup panel menu admin"
                onClick={() => setPanelAdminTerbuka(false)}
                className="fixed inset-0 z-30 bg-[var(--overlay-strong)]/50"
              />
              <div
                id="panel-menu-admin"
                role="dialog"
                aria-modal="true"
                aria-label="Menu Admin"
                className="fixed bottom-24 right-6 z-40 max-h-[70vh] w-[min(20rem,calc(100vw-3rem))] overflow-y-auto rounded-xl border border-[var(--border-strong)]/60 bg-[var(--bg-surface)] p-3 text-[var(--text-primary)] shadow-2xl"
              >
                <div className="mb-2 flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
                  <span className="font-serif text-sm font-bold uppercase tracking-[0.12em] text-[var(--text-primary)]">
                    Menu Admin
                  </span>
                  <button
                    type="button"
                    aria-label="Tutup menu admin"
                    onClick={() => setPanelAdminTerbuka(false)}
                    className="grid h-7 w-7 place-items-center rounded-md text-lg leading-none text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)]"
                  >
                    ×
                  </button>
                </div>

                <p className="px-1 pb-1 text-[10px] font-semibold uppercase tracking-widest text-[var(--accent-primary)]">
                  Menu utama
                </p>
                <ul className="space-y-1">
                  {menuAdmin.map((tautan) => {
                    const aktif = tautanSedangAktif(pathname, tautan.href)
                    return (
                      <li key={tautan.href}>
                        <a
                          href={tautan.href}
                          onClick={() => setPanelAdminTerbuka(false)}
                          aria-current={aktif ? "page" : undefined}
                          className={`block rounded-md px-2 py-2 text-sm transition ${
                            aktif
                              ? "bg-[var(--bg-surface-muted)] font-semibold text-[var(--text-primary)]"
                              : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)]"
                          }`}
                        >
                          {tautan.label}
                        </a>
                      </li>
                    )
                  })}
                </ul>

                <p className="mt-3 px-1 pb-1 text-[10px] font-semibold uppercase tracking-widest text-[var(--accent-primary)]">
                  Penjualan
                </p>
                <ul className="space-y-1">
                  {MODUL_PENJUALAN.map((modul) => {
                    const boleh = bolehBukaTautan(user?.role, modul)
                    const konten = (
                      <>
                        <span>{modul.label}</span>
                        {!boleh && (
                          <span className="ml-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-1.5 py-0.5 text-[9px] font-semibold text-[var(--accent-primary)]">
                            Admin Utama
                          </span>
                        )}
                      </>
                    )
                    return (
                      <li key={modul.href}>
                        {boleh ? (
                          <a
                            href={modul.href}
                            onClick={() => setPanelAdminTerbuka(false)}
                            className="block rounded-md px-2 py-2 text-sm text-[var(--text-secondary)] transition hover:bg-[var(--bg-surface-muted)]"
                          >
                            {konten}
                          </a>
                        ) : (
                          <span
                            aria-disabled="true"
                            className="block cursor-not-allowed rounded-md px-2 py-2 text-sm text-[var(--text-muted)]"
                          >
                            {konten}
                          </span>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </div>
            </>
          )}

          <button
            type="button"
            onClick={() => setPanelAdminTerbuka((buka) => !buka)}
            aria-expanded={panelAdminTerbuka}
            aria-controls={panelAdminTerbuka ? "panel-menu-admin" : undefined}
            aria-haspopup="dialog"
            aria-label={panelAdminTerbuka ? "Tutup Menu Admin" : "Buka Menu Admin"}
            title={panelAdminTerbuka ? "Tutup Menu Admin" : "Buka Menu Admin"}
            className="fixed bottom-6 right-6 z-40 inline-flex items-center gap-2 rounded-full bg-[var(--accent-primary)] px-4 py-3 text-sm font-semibold text-[var(--accent-text)] shadow-[var(--shadow-floating)] transition hover:bg-[var(--accent-primary-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-soft)]"
          >
            {panelAdminTerbuka ? (
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" d="M6 6l12 12M18 6L6 18" />
              </svg>
            ) : (
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            )}
            <span>{panelAdminTerbuka ? "Tutup" : "Menu Admin"}</span>
          </button>
        </div>
      )}
    </nav>
  )
}
