'use client'

// src/components/auth/ModalAuth.tsx
// Modal autentikasi terpadu: tab Masuk dan Daftar dalam satu dialog.
//
// Mengapa satu modal:
// - Navbar, halaman keranjang/pesanan/checkout, dan rute lama /login maupun
//   /register semuanya membuka dialog yang sama, sehingga tidak ada dua
//   tampilan formulir yang berbeda.
// - Kata sandi punya tombol intip (tampil/sembunyi) agar mudah diperiksa.
// - Setelah masuk, pengguna kembali ke halaman asal (atau ke dashboard admin
//   bila akunnya admin), tanpa perlu halaman login terpisah.
//
// 100% Bahasa Indonesia; tanpa data modal/laba (GR-03); otorisasi tetap
// divalidasi server lewat /api/auth (GR-02).

import { useEffect, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { AlertBanner, Button, Input, Modal } from '@/components/ui'
import { tentukanTujuanSetelahLogin } from '@/lib/admin-dashboard'
import {
  type ModeAuth,
  hapusParameterAuth,
  tujuanRedirectDariQuery,
} from '@/lib/authKlien'

type Props = {
  terbuka: boolean
  modeAwal?: ModeAuth
  onTutup: () => void
}

type Pesan = { jenis: 'success' | 'error'; teks: string } | null

/** Kolom kata sandi dengan tombol intip (mata) di sisi kanan. */
function KolomSandi({
  id,
  label,
  nilai,
  onUbah,
  autoComplete,
  helperText,
  disabled,
}: {
  id: string
  label: string
  nilai: string
  onUbah: (nilai: string) => void
  autoComplete?: string
  helperText?: string
  disabled?: boolean
}) {
  const [tampil, setTampil] = useState(false)

  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
      >
        {label}
      </label>
      <div className="relative">
        <Input
          id={id}
          type={tampil ? 'text' : 'password'}
          value={nilai}
          onChange={(event) => onUbah(event.target.value)}
          autoComplete={autoComplete}
          className="pr-11"
          disabled={disabled}
        />
        <button
          type="button"
          onClick={() => setTampil((sebelumnya) => !sebelumnya)}
          aria-label={tampil ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
          title={tampil ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
          aria-pressed={tampil}
          className="absolute inset-y-0 right-0 grid w-10 place-items-center rounded-r-lg text-[var(--text-secondary)] transition hover:text-[var(--text-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
        >
          {tampil ? (
            <EyeOff className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Eye className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>
      {helperText ? (
        <p className="m-0 text-xs text-[var(--text-secondary)]">{helperText}</p>
      ) : null}
    </div>
  )
}

export function ModalAuth({ terbuka, modeAwal = 'masuk', onTutup }: Props) {
  const [mode, setMode] = useState<ModeAuth>(modeAwal)
  const [nama, setNama] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [konfirmasi, setKonfirmasi] = useState('')
  const [loading, setLoading] = useState(false)
  const [pesan, setPesan] = useState<Pesan>(null)

  // Setiap kali modal dibuka: pakai tab yang diminta dan kosongkan sandi.
  useEffect(() => {
    if (!terbuka) return
    setMode(modeAwal)
    setPassword('')
    setKonfirmasi('')
    setPesan(null)
  }, [terbuka, modeAwal])

  function gantiMode(berikutnya: ModeAuth) {
    if (loading || berikutnya === mode) return
    setMode(berikutnya)
    setPassword('')
    setKonfirmasi('')
    setPesan(null)
  }

  async function kirimMasuk(event: React.FormEvent) {
    event.preventDefault()
    if (loading) return
    setLoading(true)
    setPesan(null)

    try {
      const respons = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'login', email, password }),
      })
      const hasil = await respons.json().catch(() => null)

      if (!respons.ok || !hasil?.success || !hasil?.user) {
        setPesan({
          jenis: 'error',
          teks: hasil?.error || 'Email atau kata sandi tidak sesuai.',
        })
        return
      }

      // Kembali ke halaman asal (tanpa parameter auth) untuk Pelanggan;
      // akun admin diarahkan ke Dashboard Utama.
      const tujuan = tujuanRedirectDariQuery(window.location.search)
      const alamat =
        tujuan ??
        (hasil.user.role === 'CUSTOMER'
          ? hapusParameterAuth(window.location.pathname, window.location.search)
          : tentukanTujuanSetelahLogin(hasil.user.role))

      window.location.assign(alamat)
    } catch {
      setPesan({ jenis: 'error', teks: 'Terjadi kesalahan, silakan coba lagi.' })
    } finally {
      setLoading(false)
    }
  }

  async function kirimDaftar(event: React.FormEvent) {
    event.preventDefault()
    if (loading) return

    if (!nama.trim()) {
      setPesan({ jenis: 'error', teks: 'Nama lengkap wajib diisi.' })
      return
    }
    if (!email.trim()) {
      setPesan({ jenis: 'error', teks: 'Email wajib diisi.' })
      return
    }
    if (password.length < 8) {
      setPesan({ jenis: 'error', teks: 'Kata sandi minimal 8 karakter.' })
      return
    }
    if (password !== konfirmasi) {
      setPesan({ jenis: 'error', teks: 'Kata sandi dan konfirmasi tidak cocok.' })
      return
    }

    setLoading(true)
    setPesan(null)

    try {
      const respons = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'register', nama: nama.trim(), email, password }),
      })
      const hasil = await respons.json().catch(() => null)

      if (!respons.ok || !hasil?.success) {
        setPesan({ jenis: 'error', teks: hasil?.error || 'Gagal mendaftar.' })
        return
      }

      // Pendaftaran berhasil: pindah ke tab Masuk dengan email terisi.
      setMode('masuk')
      setNama('')
      setPassword('')
      setKonfirmasi('')
      setPesan({
        jenis: 'success',
        teks: 'Akun berhasil dibuat. Silakan masuk dengan email Anda.',
      })
    } catch {
      setPesan({ jenis: 'error', teks: 'Sistem error, coba lagi nanti.' })
    } finally {
      setLoading(false)
    }
  }

  async function kirimLupa(event: React.FormEvent) {
    event.preventDefault()
    if (loading) return
    if (!email.trim()) {
      setPesan({ jenis: 'error', teks: 'Email wajib diisi.' })
      return
    }

    setLoading(true)
    setPesan(null)
    try {
      const respons = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'lupa-password', email }),
      })
      const hasil = await respons.json().catch(() => null)

      if (!respons.ok || !hasil?.success) {
        setPesan({
          jenis: 'error',
          teks: hasil?.error || 'Gagal mengirim bantuan pemulihan kata sandi.',
        })
        return
      }

      // Pesan generik agar keberadaan akun tidak bocor.
      setPesan({
        jenis: 'success',
        teks: 'Jika email terdaftar, tautan pemulihan kata sandi akan dikirim.',
      })
    } catch {
      setPesan({ jenis: 'error', teks: 'Terjadi kesalahan, silakan coba lagi.' })
    } finally {
      setLoading(false)
    }
  }

  const kelasTab = (aktif: boolean) =>
    [
      'rounded-md px-3 py-2 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]',
      aktif
        ? 'bg-[var(--accent-primary)] text-[var(--accent-text)] shadow-sm'
        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]',
    ].join(' ')

  return (
    <Modal
      open={terbuka}
      onOpenChange={(buka) => {
        if (!buka) onTutup()
      }}
      title="Akun Akira Books"
      size="md"
    >
      <div className="grid gap-4">
        {mode !== 'lupa' && (
          <div
            role="tablist"
            aria-label="Pilih formulir akun"
            className="grid grid-cols-2 gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-1"
          >
            <button
              type="button"
              role="tab"
              id="tab-auth-masuk"
              aria-selected={mode === 'masuk'}
              aria-controls="panel-auth-masuk"
              onClick={() => gantiMode('masuk')}
              className={kelasTab(mode === 'masuk')}
            >
              Masuk
            </button>
            <button
              type="button"
              role="tab"
              id="tab-auth-daftar"
              aria-selected={mode === 'daftar'}
              aria-controls="panel-auth-daftar"
              onClick={() => gantiMode('daftar')}
              className={kelasTab(mode === 'daftar')}
            >
              Daftar
            </button>
          </div>
        )}

        {pesan && (
          <AlertBanner
            type={pesan.jenis}
            description={pesan.teks}
            autoDismissMs={pesan.jenis === 'success' ? 4000 : undefined}
            onClose={() => setPesan(null)}
          />
        )}

        {mode === 'lupa' ? (
          <form
            id="panel-auth-lupa"
            onSubmit={kirimLupa}
            className="grid gap-4"
            noValidate
          >
            <div>
              <h4 className="m-0 font-serif text-base text-[var(--text-primary)]">
                Lupa Kata Sandi
              </h4>
              <p className="m-0 mt-0.5 text-xs text-[var(--text-secondary)]">
                Masukkan email terdaftar untuk menerima bantuan pemulihan kata sandi.
              </p>
            </div>

            <Input
              id="email-lupa"
              aria-label="Email"
              label="Email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="contoh@domain.com"
              autoComplete="email"
              disabled={loading}
              required
            />

            <Button type="submit" isLoading={loading} loadingText="Mengirim..." className="w-full">
              Kirim Tautan
            </Button>

            <Button
              type="button"
              variant="secondary"
              onClick={() => gantiMode('masuk')}
              disabled={loading}
              className="w-full"
            >
              Kembali ke Masuk
            </Button>
          </form>
        ) : mode === 'masuk' ? (
          <form
            id="panel-auth-masuk"
            role="tabpanel"
            aria-labelledby="tab-auth-masuk"
            onSubmit={kirimMasuk}
            className="grid gap-4"
            noValidate
          >
            <p className="m-0 text-xs text-[var(--text-secondary)]">
              Masuk untuk memesan buku, memantau pesanan, dan menyimpan keranjang Anda.
            </p>

            <Input
              id="email-masuk"
              aria-label="Email"
              label="Email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="contoh@domain.com"
              autoComplete="email"
              disabled={loading}
              required
            />

            <KolomSandi
              id="sandi-masuk"
              label="Kata Sandi"
              nilai={password}
              onUbah={setPassword}
              autoComplete="current-password"
              disabled={loading}
            />

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => gantiMode('lupa')}
                className="text-xs font-semibold text-[var(--accent-soft)] underline underline-offset-2 hover:text-[var(--accent-primary)]"
              >
                Lupa kata sandi?
              </button>
            </div>

            <Button type="submit" isLoading={loading} loadingText="Memproses..." className="w-full">
              Masuk
            </Button>

            <p className="m-0 text-center text-xs text-[var(--text-secondary)]">
              Belum punya akun?{' '}
              <button
                type="button"
                onClick={() => gantiMode('daftar')}
                className="font-semibold text-[var(--accent-soft)] underline underline-offset-2 hover:text-[var(--accent-primary)]"
              >
                Daftar sekarang
              </button>
            </p>
          </form>
        ) : (
          <form
            id="panel-auth-daftar"
            role="tabpanel"
            aria-labelledby="tab-auth-daftar"
            onSubmit={kirimDaftar}
            className="grid gap-4"
            noValidate
          >
            <p className="m-0 text-xs text-[var(--text-secondary)]">
              Buat akun pelanggan baru untuk mulai memesan buku di Akira Books.
            </p>

            <Input
              id="nama-daftar"
              aria-label="Nama Lengkap"
              label="Nama Lengkap"
              value={nama}
              onChange={(event) => setNama(event.target.value)}
              placeholder="Nama lengkap"
              autoComplete="name"
              disabled={loading}
              required
            />

            <Input
              id="email-daftar"
              aria-label="Email"
              label="Email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="contoh@domain.com"
              autoComplete="email"
              disabled={loading}
              required
            />

            <KolomSandi
              id="sandi-daftar"
              label="Kata Sandi"
              nilai={password}
              onUbah={setPassword}
              autoComplete="new-password"
              helperText="Minimal 8 karakter."
              disabled={loading}
            />

            <KolomSandi
              id="konfirmasi-daftar"
              label="Konfirmasi Kata Sandi"
              nilai={konfirmasi}
              onUbah={setKonfirmasi}
              autoComplete="new-password"
              disabled={loading}
            />

            <Button type="submit" isLoading={loading} loadingText="Mendaftar..." className="w-full">
              Daftar Akun
            </Button>

            <p className="m-0 text-center text-xs text-[var(--text-secondary)]">
              Sudah punya akun?{' '}
              <button
                type="button"
                onClick={() => gantiMode('masuk')}
                className="font-semibold text-[var(--accent-soft)] underline underline-offset-2 hover:text-[var(--accent-primary)]"
              >
                Masuk
              </button>
            </p>
          </form>
        )}
      </div>
    </Modal>
  )
}

export default ModalAuth
