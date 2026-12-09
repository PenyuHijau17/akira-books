"use client"

// src/components/Header.tsx
// Navigasi utama berbasis foto profil & ikon navigasi.
// Membaca /api/auth untuk status login nyata.
// Otorisasi tetap di server (GR-02); daftar ini hanya pengelompokan UI.

import { useEffect, useState } from "react"
import { usePathname } from "next/navigation"
import { Menu, User, X } from "lucide-react"
import { EVENT_NOTIFIKASI_BERUBAH, formatBadgeBelumDibaca } from "@/lib/notifikasi"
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
import { KELAS_KONTAINER } from "@/lib/tataLetak"

type User = {
  id: string
  email: string
  name: string | null
  avatarUrl: string | null
  role: "PENGUNGGUNG" | "CUSTOMER" | "ADMIN_BIASA" | "ADMIN_UTAMA"
}

// --- Ikon dari lucide-react ---
export default function Header() {
  const pathname = usePathname()
  const [user, setUser] = useState<User | null>(null)
  const [belumDibaca, setBelumDibaca] = useState(0)
  const [jumlahKeranjang, setJumlahKeranjang] = useState(0)
  const [memuat, setMemuat] = useState(true)
  const [panelAdminTerbuka, setPanelAdminTerbuka] = useState(false)
  const [tema, setTema] = useState<TemaAplikasi>(TEMA_DEFAULT)

  // Inisial nama untuk avatar tanpa foto
  const inisialNama = user?.name
    ? user.name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : "?"

  // Cek ulang sesi setiap pathname berubah.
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

  // Sinkronkan penghitung notifikasi saat status baca berubah di halaman /notifikasi.
  useEffect(() => {
    if (!user || !["CUSTOMER", "ADMIN_BIASA", "ADMIN_UTAMA"].includes(user.role)) return

    let aktif = true
    async function segarkanBelumDibaca() {
      try {
        const res = await fetch("/api/notifikasi?ringkas=1", { cache: "no-store" })
        const data = await res.json()
        if (aktif) setBelumDibaca(Number(data?.belumDibaca) || 0)
      } catch {
        // Biarkan angka lama; pemuatan ulang halaman akan menyinkronkan kembali.
      }
    }

    window.addEventListener(EVENT_NOTIFIKASI_BERUBAH, segarkanBelumDibaca)
    return () => {
      aktif = false
      window.removeEventListener(EVENT_NOTIFIKASI_BERUBAH, segarkanBelumDibaca)
    }
  }, [user])

  // Badge Keranjang hanya untuk Customer.
  useEffect(() => {
    let aktif = true

    if (user?.role !== "CUSTOMER") {
      setJumlahKeranjang(0)
      return () => {
        aktif = false
      }
    }

    async function muatJumlahKeranjang() {
      try {
        const res = await fetch("/api/keranjang?ringkas=1", { cache: "no-store" })
        const data = await res.json().catch(() => null)
        if (!res.ok) throw new Error("Gagal memuat jumlah keranjang")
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

  // Sinkronkan status tombol dengan tema.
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
      window.location.href = "/login"
    }
  }

  const adalahAdmin = adalahRoleAdmin(user?.role)
  const badge = formatBadgeBelumDibaca(belumDibaca)
  const badgeKeranjang = formatBadgeKeranjang(jumlahKeranjang)
  const menuAdmin = daftarMenuAdmin(user?.role)
  const tautanTampil = tautanNavigasiUntukPeran(user?.role, memuat)

  // Tautan navigasi berdasarkan href (dihapus "Akun" dari daftar teks)
  const labelUntukHref = (href: string): string => {
    switch (href) {
      case "/katalog":
        return "Katalog"
      case "/keranjang":
        return "Keranjang"
      case "/pesanan":
        return "Pesanan"
      case "/ditandai":
        return "Ditandai"
      default:
        return href
    }
  }

  return (
    <nav
      aria-label="Navigasi utama"
      className="sticky top-0 z-50 w-full overflow-visible border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-nav)]"
    >
      <div className={[KELAS_KONTAINER, "overflow-visible"].join(" ")}>
        {/* Baris utama: avatar/foto profil + identitas toko + navigasi teks.
            justify-between menjaga item kiri & kanan menempel ke tepi kontainer. */}
        <div className="flex w-full flex-nowrap items-center justify-between gap-4 overflow-visible py-3">
          {/* Sisi kiri: avatar/foto profil + nama toko */}
          <div className="flex shrink-0 items-center gap-2.5">
            {/* Foto profil / avatar pengguna */}
            {!memuat && user ? (
              <a
                href="/account"
                className="flex shrink-0 items-center justify-center h-8 w-8 rounded-full border border-[var(--border-strong)]/60 overflow-hidden transition hover:border-[var(--accent-soft)]"
                aria-label="Buka profil akun Anda"
              >
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={`Foto profil ${user.name}`}
                    className="h-8 w-8 object-cover"
                  />
                ) : (
                  <span className="h-8 w-8 flex items-center justify-center bg-[var(--accent-primary)] text-[var(--accent-text)] font-serif text-sm font-bold">
                    {inisialNama}
                  </span>
                )}
              </a>
            ) : (
              <div className="flex shrink-0 items-center justify-center h-8 w-8 rounded-full border border-[var(--border-strong)]/60 bg-[var(--bg-surface-muted)] text-[var(--text-muted)]">
                <User />
              </div>
            )}
            <a
              href="/"
              className="group flex shrink-0 items-center gap-1.5 font-serif text-lg tracking-wide"
              aria-label="Akira Books — beranda"
            >
              Akira <span className="text-[var(--accent-soft)]">Books</span>
            </a>
          </div>

          {/* Navigasi teks — selalu menempel kanan via ml-auto */}
          <div className="ml-auto flex flex-nowrap items-center gap-x-2 overflow-x-auto whitespace-nowrap py-2.5 -my-2.5 pr-2 -mr-2 text-sm [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:gap-x-3">
            {tautanTampil
              .filter((t) => t.label !== "Akun")
              .map((tautan) => {
                const tampilBadgeKeranjang =
                  tautan.href === "/keranjang" && badgeKeranjang.length > 0
                const aktif = pathname === tautan.href
                return (
                  <a
                    key={tautan.href}
                    href={tautan.href}
                    aria-current={aktif ? "page" : undefined}
                    aria-label={
                      tampilBadgeKeranjang
                        ? `${labelUntukHref(tautan.href)}, ${jumlahKeranjang} eksemplar`
                        : labelUntukHref(tautan.href)
                    }
                    className={[`
                      inline-flex items-center gap-2 whitespace-nowrap px-3.5 py-2 rounded-md border transition
                    `,
                      aktif
                        ? "border-[var(--accent-soft)] bg-[var(--accent-primary)]/20 text-[var(--accent-soft)]"
                        : "border-[var(--border-strong)]/60 text-[var(--text-primary)]/90 hover:border-[var(--accent-soft)] hover:text-[var(--accent-soft)]",
                      "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-soft)]",
                    ].join(" ")}
                  >
                    {labelUntukHref(tautan.href)}
                    {tampilBadgeKeranjang && (
                      <span
                        aria-hidden="true"
                        className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full border border-[var(--bg-surface)] bg-[var(--accent-primary)] px-1 text-center text-[10px] font-bold leading-none text-[var(--accent-text)] shadow-sm"
                      >
                        {badgeKeranjang}
                      </span>
                    )}
                  </a>
                )
              })}

            {/* Notifikasi lonceng */}
            {!memuat && user && (
              <a
                href="/notifikasi"
                title="Notifikasi"
                aria-label={`Notifikasi${badge ? `, ${belumDibaca} belum dibaca` : ""}`}
                aria-current={pathname === "/notifikasi" ? "page" : undefined}
                className={[`
                  inline-flex items-center gap-2 whitespace-nowrap px-3.5 py-2 rounded-md border transition
                `,
                  pathname === "/notifikasi"
                    ? "border-[var(--accent-soft)] bg-[var(--accent-primary)]/20 text-[var(--accent-soft)]"
                    : "border-[var(--border-strong)]/60 text-[var(--text-primary)]/90 hover:border-[var(--accent-soft)] hover:text-[var(--accent-soft)]",
                  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-soft)]",
                ].join(" ")}
              >
                Notifikasi
                {badge && (
                  <span
                    className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full border border-[var(--bg-surface)] bg-[var(--accent-primary)] px-1 text-center text-[10px] font-bold leading-none text-[var(--accent-text)] shadow-sm"
                  >
                    {badge}
                  </span>
                )}
              </a>
            )}

            {/* Tombol Keluar */}
            {!memuat && user && (
              <button
                type="button"
                onClick={keluar}
                aria-label="Keluar dari akun"
                className="inline-flex h-10 shrink-0 items-center whitespace-nowrap rounded-sm border border-[var(--border-strong)]/70 bg-[var(--accent-primary)]/25 px-3 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--accent-primary)] hover:text-[var(--accent-text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-soft)]"
              >
                Keluar
              </button>
            )}

            {/* Tema */}
            <button
              type="button"
              onClick={gantiTema}
              aria-label={labelTombolTema(tema)}
              title={labelTombolTema(tema)}
              className="inline-flex items-center gap-2 whitespace-nowrap px-3.5 py-2 rounded-md border border-[var(--border-strong)]/60 text-[var(--text-secondary)] transition hover:border-[var(--accent-soft)] hover:text-[var(--accent-soft)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-soft)]"
            >
              {tema === "dark" ? (
                <>
                  <span className="text-xs">☀️</span>
                  <span className="text-xs">Terang</span>
                </>
              ) : (
                <>
                  <span className="text-xs">🌙</span>
                  <span className="text-xs">Gelap</span>
                </>
              )}
            </button>

            {/* Masuk / Daftar (belum login) */}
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

      {/* FAB + panel cepat (admin) */}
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
                    <X className="h-7 w-7" />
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
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            <span>{panelAdminTerbuka ? "Tutup" : "Menu Admin"}</span>
          </button>
        </div>
      )}
    </nav>
  )
}
