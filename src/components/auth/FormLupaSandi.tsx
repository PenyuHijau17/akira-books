'use client'

// src/components/auth/FormLupaSandi.tsx
// Formulir Lupa Kata Sandi tiga tahap yang dipakai bersama oleh modal auth
// (mode "lupa") dan halaman mandiri /forgot-password.
//
// Tahap 1 (email): masukkan email terdaftar → kirim kode OTP 6 digit.
// Tahap 2 (kode):  masukkan kode OTP → diverifikasi server lewat
//                  /api/auth/forgot-password/verify-otp. Hanya kolom OTP,
//                  tombol Verifikasi Kode, dan opsi kirim ulang yang tampil.
// Tahap 3 (sandi): baru setelah server menyatakan kode valid, tampilkan form
//                  Kata Sandi Baru + Konfirmasi → simpan lewat /reset.
//
// Catatan keamanan & UX:
// - Pesan pengiriman selalu generik ("jika email terdaftar") agar keberadaan
//   akun tidak bocor.
// - Tombol kirim ulang terkunci 60 detik sesuai jeda server (429).
// - State loading selalu direset lewat finally di setiap handler async
//   sehingga tombol tidak pernah macet.
// - Setelah berhasil, seluruh sesi lama dicabut server dan pengguna diarahkan
//   ke /login untuk masuk dengan kata sandi baru.
// - 100% Bahasa Indonesia; tanpa data modal/laba (GR-03).

import { useEffect, useState } from 'react'
import { AlertBanner, Button, Input } from '@/components/ui'
import { KolomSandi } from '@/components/auth/KolomSandi'

type Props = {
  /** Awalan id input agar dua formulir (modal & halaman) tidak bentrok. */
  idAwalan?: string
  /** Dipanggil saat pengguna memilih kembali ke formulir Masuk. */
  onKembaliMasuk?: () => void
  /** Tujuan setelah kata sandi berhasil diperbarui. */
  tujuanSetelahBerhasil?: string
}

type Pesan = { jenis: 'success' | 'error' | 'info'; teks: string } | null
type Tahap = 'email' | 'kode' | 'sandi' | 'selesai'

export function FormLupaSandi({
  idAwalan = 'lupa',
  onKembaliMasuk,
  tujuanSetelahBerhasil = '/login',
}: Props) {
  const [tahap, setTahap] = useState<Tahap>('email')
  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [sandi, setSandi] = useState('')
  const [konfirmasi, setKonfirmasi] = useState('')
  const [sisaDetik, setSisaDetik] = useState(0)
  const [loading, setLoading] = useState(false)
  const [pesan, setPesan] = useState<Pesan>(null)

  // Hitung mundur kirim ulang (1 detik per langkah) tanpa mengubah state
  // ketika komponen tidak lagi menampilkan tahap kode.
  useEffect(() => {
    if (sisaDetik <= 0) return
    const timer = setTimeout(() => {
      setSisaDetik((sebelumnya) => (sebelumnya <= 1 ? 0 : sebelumnya - 1))
    }, 1000)
    return () => clearTimeout(timer)
  }, [sisaDetik])

  function resetTahapKode() {
    setOtp('')
    setSandi('')
    setKonfirmasi('')
    setPesan(null)
  }

  function ubahEmail() {
    resetTahapKode()
    setTahap('email')
  }

  function kembaliKeVerifikasi() {
    setSandi('')
    setKonfirmasi('')
    setPesan(null)
    setTahap('kode')
  }

  async function mintaKode(alamatEmail: string) {
    const respons = await fetch('/api/auth/forgot-password/send-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: alamatEmail }),
    })
    const hasil = await respons.json().catch(() => null)

    if (respons.status === 429) {
      const detik = Math.ceil(Number(hasil?.sisaDetik))
      setSisaDetik(Number.isFinite(detik) && detik > 0 ? detik : 60)
      setTahap('kode')
      setPesan({
        jenis: 'error',
        teks: hasil?.error || 'Tunggu sebentar sebelum meminta kode baru.',
      })
      return false
    }

    if (!respons.ok || !hasil?.success) {
      setPesan({
        jenis: 'error',
        teks: hasil?.error || 'Kode gagal dikirim. Silakan coba lagi.',
      })
      return false
    }

    setOtp('')
    setSandi('')
    setKonfirmasi('')
    setSisaDetik(60)
    setTahap('kode')
    setPesan({
      jenis: 'success',
      teks:
        hasil?.message ||
        'Jika email terdaftar, kode OTP telah dikirim. Periksa kotak masuk Anda.',
    })
    return true
  }

  async function kirimKode(event: React.FormEvent) {
    event.preventDefault()
    if (loading) return

    const alamatEmail = email.trim().toLowerCase()
    if (!alamatEmail) {
      setPesan({ jenis: 'error', teks: 'Email wajib diisi.' })
      return
    }

    setLoading(true)
    setPesan(null)
    try {
      const berhasil = await mintaKode(alamatEmail)
      if (berhasil) setEmail(alamatEmail)
    } catch {
      setPesan({ jenis: 'error', teks: 'Terjadi kesalahan, silakan coba lagi.' })
    } finally {
      setLoading(false)
    }
  }

  async function kirimUlangKode() {
    if (loading || sisaDetik > 0) return
    setLoading(true)
    setPesan(null)
    try {
      await mintaKode(email.trim().toLowerCase())
    } catch {
      setPesan({ jenis: 'error', teks: 'Terjadi kesalahan, silakan coba lagi.' })
    } finally {
      setLoading(false)
    }
  }

  async function verifikasiKode(event: React.FormEvent) {
    event.preventDefault()
    if (loading) return

    if (!/^\d{6}$/.test(otp.trim())) {
      setPesan({ jenis: 'error', teks: 'Kode OTP harus 6 digit angka.' })
      return
    }

    setLoading(true)
    setPesan(null)
    try {
      const respons = await fetch('/api/auth/forgot-password/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          otp: otp.trim(),
        }),
      })
      const hasil = await respons.json().catch(() => null)

      if (!respons.ok || !hasil?.success) {
        setPesan({
          jenis: 'error',
          teks: hasil?.error || 'Kode OTP salah atau sudah kedaluwarsa.',
        })
        return
      }

      // Server sudah memverifikasi kode: baru tampilkan formulir sandi baru.
      setSandi('')
      setKonfirmasi('')
      setTahap('sandi')
      setPesan({
        jenis: 'success',
        teks:
          hasil?.message ||
          'Kode OTP terverifikasi. Silakan buat kata sandi baru.',
      })
    } catch {
      setPesan({ jenis: 'error', teks: 'Terjadi kesalahan, silakan coba lagi.' })
    } finally {
      setLoading(false)
    }
  }

  async function simpanSandiBaru(event: React.FormEvent) {
    event.preventDefault()
    if (loading) return

    if (sandi.length < 8) {
      setPesan({ jenis: 'error', teks: 'Kata sandi minimal 8 karakter.' })
      return
    }
    if (sandi !== konfirmasi) {
      setPesan({
        jenis: 'error',
        teks: 'Kata sandi dan konfirmasi tidak cocok.',
      })
      return
    }

    setLoading(true)
    setPesan(null)
    try {
      const respons = await fetch('/api/auth/forgot-password/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          otp: otp.trim(),
          newPassword: sandi,
        }),
      })
      const hasil = await respons.json().catch(() => null)

      if (!respons.ok || !hasil?.success) {
        setPesan({
          jenis: 'error',
          teks: hasil?.error || 'Kata sandi gagal diperbarui. Silakan coba lagi.',
        })
        return
      }

      setTahap('selesai')
      setOtp('')
      setSandi('')
      setKonfirmasi('')
      setPesan({
        jenis: 'success',
        teks:
          hasil?.message ||
          'Kata sandi berhasil diperbarui. Silakan masuk kembali.',
      })

      // Beri waktu membaca pesan sukses, lalu buka formulir Masuk.
      setTimeout(() => {
        if (typeof window !== 'undefined') {
          window.location.assign(tujuanSetelahBerhasil)
        }
      }, 1800)
    } catch {
      setPesan({ jenis: 'error', teks: 'Terjadi kesalahan, silakan coba lagi.' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="grid gap-4">
      {pesan && (
        <AlertBanner
          type={pesan.jenis === 'info' ? 'info' : pesan.jenis}
          description={pesan.teks}
          autoDismissMs={pesan.jenis === 'success' ? 8000 : undefined}
          onClose={() => setPesan(null)}
        />
      )}

      {tahap === 'email' ? (
        <form onSubmit={kirimKode} className="grid gap-4" noValidate>
          <div>
            <h4 className="m-0 font-serif text-base text-[var(--text-primary)]">
              Lupa Kata Sandi
            </h4>
            <p className="m-0 mt-0.5 text-xs text-[var(--text-secondary)]">
              Masukkan email terdaftar. Kami akan mengirim kode OTP 6 digit
              yang berlaku 5 menit.
            </p>
          </div>

          <Input
            id={`${idAwalan}-email`}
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

          <Button
            type="submit"
            isLoading={loading}
            loadingText="Mengirim kode..."
            className="w-full"
          >
            Kirim Kode OTP
          </Button>

          {onKembaliMasuk ? (
            <Button
              type="button"
              variant="secondary"
              onClick={onKembaliMasuk}
              disabled={loading}
              className="w-full"
            >
              Kembali ke Masuk
            </Button>
          ) : null}
        </form>
      ) : tahap === 'kode' ? (
        <form onSubmit={verifikasiKode} className="grid gap-4" noValidate>
          <div>
            <h4 className="m-0 font-serif text-base text-[var(--text-primary)]">
              Verifikasi Kode OTP
            </h4>
            <p className="m-0 mt-0.5 text-xs text-[var(--text-secondary)]">
              Kode dikirim ke <strong>{email}</strong>. Masukkan 6 digit kode
              untuk melanjutkan. Kode berlaku 5 menit.
            </p>
          </div>

          <Input
            id={`${idAwalan}-otp`}
            aria-label="Kode OTP"
            label="Kode OTP (6 digit)"
            value={otp}
            onChange={(event) =>
              setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))
            }
            placeholder="000000"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            disabled={loading}
            required
          />

          <Button
            type="submit"
            isLoading={loading}
            loadingText="Memverifikasi..."
            className="w-full"
          >
            Verifikasi Kode
          </Button>

          <div className="grid gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={kirimUlangKode}
              disabled={loading || sisaDetik > 0}
              className="w-full"
            >
              {sisaDetik > 0
                ? `Kirim Ulang dalam ${sisaDetik} detik`
                : 'Kirim Ulang Kode'}
            </Button>

            <button
              type="button"
              onClick={ubahEmail}
              disabled={loading}
              className="text-xs font-semibold text-[var(--accent-soft)] underline underline-offset-2 hover:text-[var(--accent-primary)]"
            >
              Ubah email
            </button>
          </div>
        </form>
      ) : tahap === 'sandi' ? (
        <form onSubmit={simpanSandiBaru} className="grid gap-4" noValidate>
          <div>
            <h4 className="m-0 font-serif text-base text-[var(--text-primary)]">
              Buat Kata Sandi Baru
            </h4>
            <p className="m-0 mt-0.5 text-xs text-[var(--text-secondary)]">
              Kode OTP untuk <strong>{email}</strong> sudah terverifikasi.
              Buat kata sandi baru minimal 8 karakter.
            </p>
          </div>

          <KolomSandi
            id={`${idAwalan}-sandi-baru`}
            label="Kata Sandi Baru"
            nilai={sandi}
            onUbah={setSandi}
            autoComplete="new-password"
            helperText="Minimal 8 karakter."
            disabled={loading}
          />

          <KolomSandi
            id={`${idAwalan}-konfirmasi-sandi`}
            label="Konfirmasi Kata Sandi Baru"
            nilai={konfirmasi}
            onUbah={setKonfirmasi}
            autoComplete="new-password"
            disabled={loading}
          />

          <Button
            type="submit"
            isLoading={loading}
            loadingText="Menyimpan..."
            className="w-full"
          >
            Simpan Kata Sandi Baru
          </Button>

          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
            <button
              type="button"
              onClick={kembaliKeVerifikasi}
              disabled={loading}
              className="text-xs font-semibold text-[var(--accent-soft)] underline underline-offset-2 hover:text-[var(--accent-primary)]"
            >
              Ganti kode OTP
            </button>
            <button
              type="button"
              onClick={ubahEmail}
              disabled={loading}
              className="text-xs font-semibold text-[var(--accent-soft)] underline underline-offset-2 hover:text-[var(--accent-primary)]"
            >
              Ubah email
            </button>
          </div>
        </form>
      ) : (
        <div className="grid gap-4">
          <div>
            <h4 className="m-0 font-serif text-base text-[var(--text-primary)]">
              Kata Sandi Diperbarui
            </h4>
            <p className="m-0 mt-0.5 text-xs text-[var(--text-secondary)]">
              Semua sesi lama telah dicabut. Anda akan diarahkan ke formulir
              Masuk.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}

export default FormLupaSandi
