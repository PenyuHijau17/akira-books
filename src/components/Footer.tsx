"use client"

// src/components/Footer.tsx
// Footer global Akira Books yang menyembunyikan tautan Masuk · Daftar saat user sudah login.
// Ramping di layar HP: kolom Jelajahi & Informasi Toko berdampingan (grid 2 kolom),
// lalu melebar menjadi 3 kolom di desktop.
// Tautan "Akun Saya" membuka modal profil (atau modal masuk bila belum login).
// 100% Bahasa Indonesia, mendukung Mode Gelap & Mode Cerah.

import { useEffect, useState } from "react"
import { usePathname } from "next/navigation"
import { KELAS_KONTAINER } from "@/lib/tataLetak"
import { bukaModalAuth } from "@/lib/authKlien"
import { bukaModalProfil } from "@/lib/avatar"

export default function Footer() {
  const pathname = usePathname()
  const [sudahLogin, setSudahLogin] = useState(false)
  const [memuat, setMemuat] = useState(true)

  useEffect(() => {
    let aktif = true

    async function cekSesi() {
      try {
        const res = await fetch("/api/auth", { cache: "no-store" })
        const data = await res.json().catch(() => null)
        if (aktif) {
          setSudahLogin(Boolean(data?.user))
        }
      } catch {
        if (aktif) {
          setSudahLogin(false)
        }
      } finally {
        if (aktif) {
          setMemuat(false)
        }
      }
    }

    cekSesi()
    return () => {
      aktif = false
    }
  }, [pathname])

  function bukaAkunSaya() {
    if (sudahLogin) bukaModalProfil()
    else bukaModalAuth("masuk")
  }

  return (
    <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]">
      <div className={[KELAS_KONTAINER, "py-6 sm:py-10"].join(" ")}>
        <div className="grid grid-cols-2 gap-x-6 gap-y-6 md:grid-cols-3">
          {/* Identitas toko: melebar penuh di HP, satu kolom di desktop. */}
          <div className="col-span-2 md:col-span-1">
            <p className="font-serif text-lg tracking-wide">
              Akira <span className="text-[var(--accent-soft)]">Books</span>
            </p>
            <p className="mt-2 max-w-xs text-xs leading-5 text-[var(--text-secondary)]">
              Toko buku independen dengan koleksi original dan bekas yang
              terkurasi. Dipesan online, diambil langsung di booth CFD Klaten.
            </p>
          </div>

          <div>
            <h4 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-soft)]">
              Jelajahi
            </h4>
            <ul className="mt-2 space-y-1.5 text-xs text-[var(--text-secondary)]">
              <li>
                <a href="/katalog" className="hover:text-[var(--accent-primary)]">
                  Katalog Buku
                </a>
              </li>
              <li>
                <a href="/keranjang" className="hover:text-[var(--accent-primary)]">
                  Keranjang
                </a>
              </li>
              <li>
                <a href="/pesanan" className="hover:text-[var(--accent-primary)]">
                  Pesanan Saya
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={bukaAkunSaya}
                  className="text-left hover:text-[var(--accent-primary)]"
                >
                  Akun Saya
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-soft)]">
              Informasi Toko
            </h4>
            <ul className="mt-2 space-y-1.5 text-xs leading-5 text-[var(--text-secondary)]">
              <li>Pengambilan: Minggu pagi di booth CFD Klaten</li>
              <li>Buka sampai pukul 09.00 WIB</li>
              <li>Pembayaran QRIS toko dan bayar langsung di booth</li>
              {!memuat && !sudahLogin && (
                <li>
                  <a href="/login" className="hover:text-[var(--accent-primary)]">
                    Masuk
                  </a>{" "}
                  ·{" "}
                  <a href="/register" className="hover:text-[var(--accent-primary)]">
                    Daftar
                  </a>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="mt-6 border-t border-[var(--border-subtle)] pt-4 text-[11px] text-[var(--text-muted)] sm:mt-9 sm:pt-5">
          © 2026 Akira Books. Seluruh hak cipta dilindungi.
        </div>
      </div>
    </footer>
  )
}
