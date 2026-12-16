"use client"

// src/components/Header.tsx
// Navigasi utama berbasis foto profil & ikon navigasi.
// Membaca /api/auth untuk status login nyata.
// Otorisasi tetap di server (GR-02); daftar ini hanya pengelompokan UI.

import { useEffect, useState } from "react"
import { usePathname } from "next/navigation"
import { Menu, User, X, BookOpen, ShoppingCart, ClipboardList, Sun, Moon, Bell } from "lucide-react"
import { EVENT_NOTIFIKASI_BERUBAH, formatBadgeBelumDibaca } from "@/lib/notifikasi"
import { EVENT_PROFIL_BERUBAH, EVENT_PROFIL_BUKA } from "@/lib/avatar"
import {
  bolehTampilMenuNotifikasi,
  lencanaNotifikasiUntukHref,
} from "@/lib/navigasiNotifikasi"
import { ModalProfilAkun } from "@/components/profil/ModalProfilAkun"
import { AvatarPengguna } from "@/components/AvatarPengguna"
import { cropAvatarPengguna } from "@/lib/cropAvatar"
import { ModalAuth } from "@/components/auth/ModalAuth"
import { ModalKelolaQris } from "@/components/admin/ModalKelolaQris"
import {
  EVENT_AUTH_BUKA,
  bukaModalAuth,
  hapusParameterAuth,
  modeAuthDariQuery,
  type ModeAuth,
} from "@/lib/authKlien"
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
  avatarCropZoom?: number | null
  avatarCropX?: number | null
  avatarCropY?: number | null
  role: "PENGUNGGUNG" | "CUSTOMER" | "ADMIN_BIASA" | "ADMIN_UTAMA"
}

// Gaya tombol ikon navbar (Katalog, Keranjang, Pesanan, Tema) agar kompak
// dan konsisten. Badge mengambang di sudut kanan atas garis border tombol.
const KELAS_TOMBOL_IKON =
  "relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border transition"
const KELAS_TOMBOL_TEKS =
  "inline-flex items-center gap-2 whitespace-nowrap px-3.5 py-2 rounded-md border transition"
const KELAS_LENCANA_MENGAMBANG =
  "absolute -top-1.5 -right-1.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full border border-[var(--bg-surface)] px-1 text-center text-[10px] font-bold leading-none shadow-sm"

/** Ikon untuk tautan navbar yang diminta tampil sebagai tombol ikon. */
function ikonUntukHref(href: string) {
  switch (href) {
    case "/katalog":
      return <BookOpen className="h-[18px] w-[18px]" aria-hidden="true" />
    case "/keranjang":
      return <ShoppingCart className="h-[18px] w-[18px]" aria-hidden="true" />
    case "/pesanan":
      return <ClipboardList className="h-[18px] w-[18px]" aria-hidden="true" />
    default:
      return null
  }
}

// --- Ikon dari lucide-react ---
export default function Header() {
  const pathname = usePathname()
  const [user, setUser] = useState<User | null>(null)
  const [belumDibaca, setBelumDibaca] = useState(0)
  const [jumlahKeranjang, setJumlahKeranjang] = useState(0)
  const [memuat, setMemuat] = useState(true)
  const [panelAdminTerbuka, setPanelAdminTerbuka] = useState(false)
  const [profilTerbuka, setProfilTerbuka] = useState(false)
  const [authTerbuka, setAuthTerbuka] = useState(false)
  const [qrisTerbuka, setQrisTerbuka] = useState(false)
  const [modeAuth, setModeAuth] = useState<ModeAuth>("masuk")
  const [tema, setTema] = useState<TemaAplikasi>(TEMA_DEFAULT)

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

  // Segarkan identitas Header setelah profil/foto diubah lewat modal profil.
  useEffect(() => {
    let aktif = true

    async function segarkanProfil() {
      try {
        const res = await fetch("/api/auth", { cache: "no-store" })
        const data = await res.json()
        if (aktif) setUser(data?.user ?? null)
      } catch {
        // Biarkan data lama; halaman berikutnya akan memuat ulang sesi.
      }
    }

    window.addEventListener(EVENT_PROFIL_BERUBAH, segarkanProfil)
    return () => {
      aktif = false
      window.removeEventListener(EVENT_PROFIL_BERUBAH, segarkanProfil)
    }
  }, [])

  // Buka modal profil saat komponen lain (mis. tautan Akun Saya di Footer)
  // memintanya. Hanya berlaku bila sesi sudah termuat.
  useEffect(() => {
    function tanganiBukaProfil() {
      if (user) setProfilTerbuka(true)
    }

    window.addEventListener(EVENT_PROFIL_BUKA, tanganiBukaProfil)
    return () => window.removeEventListener(EVENT_PROFIL_BUKA, tanganiBukaProfil)
  }, [user])

  // Buka modal auth saat komponen lain meminta (mis. tombol Masuk di keranjang).
  // Pengguna yang sudah login tidak boleh dipaksa membuka modal auth.
  useEffect(() => {
    function tanganiPermintaan(event: Event) {
      if (user) return
      const detail = (event as CustomEvent<{ mode?: ModeAuth }>).detail
      const mode = detail?.mode
      setModeAuth(mode === "daftar" || mode === "lupa" ? mode : "masuk")
      setAuthTerbuka(true)
    }

    window.addEventListener(EVENT_AUTH_BUKA, tanganiPermintaan)
    return () => window.removeEventListener(EVENT_AUTH_BUKA, tanganiPermintaan)
  }, [user])

  // Bila sesi baru terbentuk, tutup modal auth yang mungkin masih terbuka.
  useEffect(() => {
    if (user) setAuthTerbuka(false)
  }, [user])

  // Rute lama /login dan /register dialihkan ke /?auth=masuk|daftar.
  // Parameter dibaca setelah sesi diketahui agar pengguna yang sudah login
  // tidak melihat modal, lalu URL dibersihkan supaya tidak terbuka lagi.
  useEffect(() => {
    if (memuat) return
    const mode = modeAuthDariQuery(window.location.search)
    if (!mode) return

    const bersih = hapusParameterAuth(window.location.pathname, window.location.search)
    window.history.replaceState(null, "", bersih)

    if (!user) {
      setModeAuth(mode)
      setAuthTerbuka(true)
    }
  }, [memuat, user, pathname])

  // Tutup panel FAB berpindah halaman atau menekan Escape.
  useEffect(() => {
    setPanelAdminTerbuka(false)
    setProfilTerbuka(false)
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
      // Kembali ke beranda; jangan langsung membuka modal auth setelah keluar.
      window.location.href = "/"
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
            {/* Foto profil / avatar pengguna — membuka modal profil dari halaman mana pun */}
            {!memuat && user ? (
              <button
                type="button"
                onClick={() => setProfilTerbuka(true)}
                className="shrink-0 rounded-full transition hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-soft)]"
                aria-label="Buka profil akun Anda"
                aria-haspopup="dialog"
                aria-expanded={profilTerbuka}
                title="Profil Akun"
              >
                {/* AvatarPengguna sudah menangani cadangan inisial bila foto gagal dimuat. */}
                <AvatarPengguna nama={user.name} avatarUrl={user.avatarUrl} crop={cropAvatarPengguna(user)} ukuran="kecil" />
              </button>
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
                const badgeNotifikasi = lencanaNotifikasiUntukHref(
                  user?.role,
                  tautan.href,
                  belumDibaca
                )
                const aktif = pathname === tautan.href
                const label = labelUntukHref(tautan.href)
                const ikon = ikonUntukHref(tautan.href)
                const keteranganAkses = tampilBadgeKeranjang
                  ? `${label}, ${jumlahKeranjang} eksemplar`
                  : badgeNotifikasi
                    ? `${label}, ${belumDibaca} notifikasi belum dibaca`
                    : label
                return (
                  <a
                    key={tautan.href}
                    href={tautan.href}
                    title={label}
                    aria-current={aktif ? "page" : undefined}
                    aria-label={keteranganAkses}
                    className={[
                      ikon ? KELAS_TOMBOL_IKON : KELAS_TOMBOL_TEKS,
                      aktif
                        ? "border-[var(--accent-soft)] bg-[var(--accent-primary)]/20 text-[var(--accent-soft)]"
                        : "border-[var(--border-strong)]/60 text-[var(--text-primary)]/90 hover:border-[var(--accent-soft)] hover:text-[var(--accent-soft)]",
                      "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-soft)]",
                    ].join(" ")}
                  >
                    {ikon ?? label}
                    {tampilBadgeKeranjang && (
                      <span
                        aria-hidden="true"
                        className={[
                          KELAS_LENCANA_MENGAMBANG,
                          "bg-[var(--accent-primary)] text-[var(--accent-text)]",
                        ].join(" ")}
                      >
                        {badgeKeranjang}
                      </span>
                    )}
                    {badgeNotifikasi && (
                      <span
                        aria-hidden="true"
                        className={[
                          KELAS_LENCANA_MENGAMBANG,
                          "bg-[var(--status-warning-text)] text-[var(--bg-surface)]",
                        ].join(" ")}
                      >
                        {badgeNotifikasi}
                      </span>
                    )}
                  </a>
                )
              })}

            {/* Notifikasi — tombol ikon lonceng khusus Admin; Pelanggan memakai
                lencana di tombol Pesanan. Badge mengambang di sudut border. */}
            {!memuat && user && bolehTampilMenuNotifikasi(user.role) && (
              <a
                href="/notifikasi"
                title={badge ? `Notifikasi (${belumDibaca} belum dibaca)` : "Notifikasi"}
                aria-label={`Notifikasi${badge ? `, ${belumDibaca} belum dibaca` : ""}`}
                aria-current={pathname === "/notifikasi" ? "page" : undefined}
                className={[
                  KELAS_TOMBOL_IKON,
                  pathname === "/notifikasi"
                    ? "border-[var(--accent-soft)] bg-[var(--accent-primary)]/20 text-[var(--accent-soft)]"
                    : "border-[var(--border-strong)]/60 text-[var(--text-primary)]/90 hover:border-[var(--accent-soft)] hover:text-[var(--accent-soft)]",
                  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-soft)]",
                ].join(" ")}
              >
                <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
                {badge && (
                  <span
                    aria-hidden="true"
                    className={[
                      KELAS_LENCANA_MENGAMBANG,
                      "bg-[var(--status-warning-text)] text-[var(--bg-surface)]",
                    ].join(" ")}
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

            {/* Tema — tombol ikon matahari/bulan */}
            <button
              type="button"
              onClick={gantiTema}
              aria-label={labelTombolTema(tema)}
              title={labelTombolTema(tema)}
              className={[
                KELAS_TOMBOL_IKON,
                "border-[var(--border-strong)]/60 text-[var(--text-secondary)] hover:border-[var(--accent-soft)] hover:text-[var(--accent-soft)]",
                "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-soft)]",
              ].join(" ")}
            >
              {tema === "dark" ? (
                <Sun className="h-[18px] w-[18px]" aria-hidden="true" />
              ) : (
                <Moon className="h-[18px] w-[18px]" aria-hidden="true" />
              )}
            </button>

            {/* Masuk / Daftar (belum login) — membuka modal auth terpadu */}
            {!memuat && !user && (
              <>
                <button
                  type="button"
                  onClick={() => bukaModalAuth("masuk")}
                  aria-haspopup="dialog"
                  className="rounded-sm border border-[var(--border-strong)]/60 px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-soft)] transition hover:bg-[var(--accent-primary)]/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-soft)]"
                >
                  Masuk
                </button>
                <button
                  type="button"
                  onClick={() => bukaModalAuth("daftar")}
                  aria-haspopup="dialog"
                  className="rounded-sm bg-[var(--accent-primary)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-text)] transition hover:bg-[var(--accent-primary-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-soft)]"
                >
                  Daftar
                </button>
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
                    // QRIS Toko dibuka sebagai modal untuk Admin Utama agar tidak
                    // perlu berpindah halaman; route /admin/qris tetap fallback.
                    const bukaSebagaiModal =
                      modul.href === "/admin/qris" && user?.role === "ADMIN_UTAMA"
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
                        {boleh && bukaSebagaiModal ? (
                          <button
                            type="button"
                            aria-haspopup="dialog"
                            onClick={() => {
                              setPanelAdminTerbuka(false)
                              setQrisTerbuka(true)
                            }}
                            className="block w-full rounded-md px-2 py-2 text-left text-sm text-[var(--text-secondary)] transition hover:bg-[var(--bg-surface-muted)]"
                          >
                            {konten}
                          </button>
                        ) : boleh ? (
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

      {/* Modal profil akun — dibuka dari avatar navbar di halaman mana pun. */}
      {user && (
        <ModalProfilAkun
          terbuka={profilTerbuka}
          onTutup={() => setProfilTerbuka(false)}
          pengguna={user}
        />
      )}
      {/* Modal auth terpadu — dibuka dari navbar, rute /login dan /register,
          atau saat tamu memicu aksi yang memerlukan login. */}
      <ModalAuth
        terbuka={authTerbuka}
        modeAwal={modeAuth}
        onTutup={() => setAuthTerbuka(false)}
      />
      {/* Modal Kelola QRIS Toko — dibuka dari Menu Admin tanpa pindah halaman. */}
      {user?.role === "ADMIN_UTAMA" && (
        <ModalKelolaQris terbuka={qrisTerbuka} onTutup={() => setQrisTerbuka(false)} />
      )}
    </nav>
  )
}
