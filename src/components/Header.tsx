"use client"

// src/components/Header.tsx
// Navigasi utama berbasis foto profil & ikon navigasi.
// Membaca /api/auth untuk status login nyata.
// Otorisasi tetap di server (GR-02); daftar ini hanya pengelompokan UI.

import { useEffect, useState } from "react"
import dynamic from "next/dynamic"
import { usePathname } from "next/navigation"
import { Moon, Sun, User } from "lucide-react"
import { EVENT_PROFIL_BERUBAH, EVENT_PROFIL_BUKA } from "@/lib/avatar"
import { ModalProfilAkun } from "@/components/profil/ModalProfilAkun"
import { AvatarPengguna } from "@/components/AvatarPengguna"
import { cropAvatarPengguna } from "@/lib/cropAvatar"
import { ModalAuth } from "@/components/auth/ModalAuth"
import { ModalCatatPenjualan } from "@/components/admin/ModalCatatPenjualan"
import { ModalBackup } from "@/components/admin/ModalBackup"
import { ModalKelolaBanner } from "@/components/admin/ModalKelolaBanner"
import { EVENT_BUKA_CATAT_PENJUALAN } from "@/lib/modalPenjualanKlien"
import { beritahuBukuBerubah } from "@/lib/modalBukuKlien"
import { tampilkanToastGlobal } from "@/lib/toastGlobal"
import { TumpukanFabAdmin } from "@/components/admin/TumpukanFabAdmin"
import {
  EVENT_AUTH_BUKA,
  bukaModalAuth,
  hapusParameterAuth,
  modeAuthDariQuery,
  type ModeAuth,
} from "@/lib/authKlien"
import { tautanNavigasiUntukPeran } from "@/lib/aksesBelanja"
import { adalahRoleAdmin, daftarMenuAdmin } from "@/lib/navigasiAdmin"
import {
  KUNCI_TEMA,
  TEMA_DEFAULT,
  adalahTemaValid,
  labelTombolTema,
  temaBerikutnya,
  type TemaAplikasi,
} from "@/lib/tema"
import { KELAS_KONTAINER } from "@/lib/tataLetak"

// Form tambah buku dimuat saat FAB Tambah Buku ditekan (hanya admin).
const BookFormModal = dynamic(
  () => import("@/components/admin/BookFormModal").then((mod) => mod.BookFormModal),
  { ssr: false }
)

// Modal Data Master (kategori, penulis, penerbit) dibuka dari panel Menu Admin.
const ModalMasterData = dynamic(
  () => import("@/components/admin/ModalMasterData").then((mod) => mod.ModalMasterData),
  { ssr: false }
)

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

// Gaya tombol ikon navbar (Tema) agar kompak dan konsisten.
const KELAS_TOMBOL_IKON =
  "relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border transition"
const KELAS_TOMBOL_TEKS =
  "inline-flex items-center gap-2 whitespace-nowrap px-3.5 py-2 rounded-md border transition"

// --- Ikon dari lucide-react ---
export default function Header() {
  const pathname = usePathname()
  const [user, setUser] = useState<User | null>(null)
  const [memuat, setMemuat] = useState(true)
  const [panelAdminTerbuka, setPanelAdminTerbuka] = useState(false)
  const [profilTerbuka, setProfilTerbuka] = useState(false)
  const [authTerbuka, setAuthTerbuka] = useState(false)
  const [catatPenjualanTerbuka, setCatatPenjualanTerbuka] = useState(false)
  const [tambahBukuTerbuka, setTambahBukuTerbuka] = useState(false)
  const [backupTerbuka, setBackupTerbuka] = useState(false)
  const [bannerTerbuka, setBannerTerbuka] = useState(false)
  const [masterDataTerbuka, setMasterDataTerbuka] = useState(false)
  const [modeAuth, setModeAuth] = useState<ModeAuth>("masuk")
  const [tema, setTema] = useState<TemaAplikasi>(TEMA_DEFAULT)

  // Cek ulang sesi setiap pathname berubah.
  useEffect(() => {
    let aktif = true

    async function muat() {
      try {
        const res = await fetch("/api/auth", { cache: "no-store" })
        const data = await res.json()
        if (aktif) setUser(data?.user ?? null)
      } catch {
        if (aktif) setUser(null)
      } finally {
        if (aktif) setMemuat(false)
      }
    }

    muat()
    return () => {
      aktif = false
    }
  }, [pathname])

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

  // Buka modal auth saat komponen lain meminta (mis. tombol Masuk di halaman akun).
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
    setCatatPenjualanTerbuka(false)
    setTambahBukuTerbuka(false)
    setBackupTerbuka(false)
    setBannerTerbuka(false)
    setMasterDataTerbuka(false)
  }, [pathname])

  // Modal Catat Penjualan global: dibuka dari Menu Admin atau tombol pintas
  // di Dashboard/Laporan tanpa berpindah halaman.
  useEffect(() => {
    function tanganiBuka() {
      setCatatPenjualanTerbuka(true)
    }
    window.addEventListener(EVENT_BUKA_CATAT_PENJUALAN, tanganiBuka)
    return () =>
      window.removeEventListener(EVENT_BUKA_CATAT_PENJUALAN, tanganiBuka)
  }, [])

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
  // Menu Admin tidak lagi memuat Catat Penjualan (dipindah ke FAB khusus).
  const tautanMenuAdmin = daftarMenuAdmin(user?.role)
  const tautanTampil = tautanNavigasiUntukPeran(user?.role, memuat)

  // Tautan navigasi berdasarkan href (dihapus "Akun" dari daftar teks)
  const labelUntukHref = (href: string): string => {
    switch (href) {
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
                const aktif = pathname === tautan.href
                const label = labelUntukHref(tautan.href)
                return (
                  <a
                    key={tautan.href}
                    href={tautan.href}
                    title={label}
                    aria-current={aktif ? "page" : undefined}
                    aria-label={label}
                    className={[
                      KELAS_TOMBOL_TEKS,
                      aktif
                        ? "border-[var(--accent-soft)] bg-[var(--accent-primary)]/20 text-[var(--accent-soft)]"
                        : "border-[var(--border-strong)]/60 text-[var(--text-primary)]/90 hover:border-[var(--accent-soft)] hover:text-[var(--accent-soft)]",
                      "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-soft)]",
                    ].join(" ")}
                  >
                    {label}
                  </a>
                )
              })}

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

      {/* Tumpukan FAB admin: Menu Admin (bawah), Tambah Buku, Catat Penjualan (atas). */}
      {adalahAdmin && (
        <TumpukanFabAdmin
          panelTerbuka={panelAdminTerbuka}
          onTogglePanel={() => setPanelAdminTerbuka((buka) => !buka)}
          onTutupPanel={() => setPanelAdminTerbuka(false)}
          pathname={pathname}
          menu={tautanMenuAdmin}
          onPilihBanner={() => setBannerTerbuka(true)}
          onPilihMasterData={() => setMasterDataTerbuka(true)}
          onPilihBackup={() => setBackupTerbuka(true)}
          onCatatPenjualan={() => setCatatPenjualanTerbuka(true)}
          onTambahBuku={() => {
            setPanelAdminTerbuka(false)
            setTambahBukuTerbuka(true)
          }}
        />
      )}

      {/* Modal profil akun — dibuka dari avatar navbar di halaman mana pun. */}
      {user && (
        <ModalProfilAkun
          terbuka={profilTerbuka}
          onTutup={() => setProfilTerbuka(false)}
          pengguna={user}
        />
      )}
      {/* Modal Catat Penjualan global — form saja, riwayat ada di Laporan. */}
      {adalahAdmin && (
        <ModalCatatPenjualan
          terbuka={catatPenjualanTerbuka}
          onTutup={() => setCatatPenjualanTerbuka(false)}
        />
      )}
      {/* Modal Tambah Buku global — dibuka FAB tanpa navigasi/loading halaman. */}
      {adalahAdmin && tambahBukuTerbuka && (
        <BookFormModal
          open
          mode="tambah"
          peran={user?.role}
          onClose={() => setTambahBukuTerbuka(false)}
          onSaved={async () => {
            setTambahBukuTerbuka(false)
            tampilkanToastGlobal({
              variant: "success",
              teks: "Buku baru berhasil ditambahkan.",
            })
            beritahuBukuBerubah()
          }}
        />
      )}
      {/* Modal Data Master — dibuka dari panel Menu Admin tanpa pindah halaman. */}
      {adalahAdmin && masterDataTerbuka && (
        <ModalMasterData
          open
          onClose={() => setMasterDataTerbuka(false)}
          onBerubah={() => beritahuBukuBerubah()}
        />
      )}
      {/* Modal Backup & Pemulihan — dibuka dari Menu Admin (khusus Admin Utama). */}
      {user?.role === "ADMIN_UTAMA" && (
        <ModalBackup
          terbuka={backupTerbuka}
          onTutup={() => setBackupTerbuka(false)}
        />
      )}
      {/* Modal Kelola Banner — dibuka dari Menu Admin tanpa pindah halaman. */}
      {adalahAdmin && (
        <ModalKelolaBanner
          terbuka={bannerTerbuka}
          onTutup={() => setBannerTerbuka(false)}
          peran={user?.role ?? null}
        />
      )}
      {/* Modal auth terpadu — dibuka dari navbar, rute /login dan /register,
          atau saat tamu memicu aksi yang memerlukan login. */}
      <ModalAuth
        terbuka={authTerbuka}
        modeAwal={modeAuth}
        onTutup={() => setAuthTerbuka(false)}
      />
    </nav>
  )
}
