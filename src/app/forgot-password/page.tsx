// src/app/forgot-password/page.tsx
// Halaman mandiri Lupa Kata Sandi (dua tahap: email → kode OTP + sandi baru).
//
// Halaman ini melayani pengguna yang membuka /forgot-password langsung
// (mis. dari tautan email/bantuan), sedangkan tautan "Lupa kata sandi?" di
// modal auth tetap memakai formulir yang sama di dalam modal. Keduanya
// memakai komponen <FormLupaSandi> agar alurnya identik.
//
// Tamu diizinkan membuka halaman ini; pengguna yang sudah login dialihkan
// oleh middleware ke beranda sesuai peran.

import Link from 'next/link'
import { Card, Page, PageHeader, Section } from '@/components/ui'
import { FormLupaSandi } from '@/components/auth/FormLupaSandi'

export const metadata = {
  title: 'Lupa Kata Sandi — Akira Books',
  description: 'Pulihkan akses akun Akira Books dengan kode OTP melalui email.',
}

// Halaman ini memakai formulir klien yang membaca window saat mengirim.
export const instant = false

export default function HalamanLupaKataSandi() {
  return (
    <Page>
      <PageHeader
        title="Lupa Kata Sandi"
        subtitle="Masukkan email terdaftar untuk menerima kode OTP 6 digit, lalu buat kata sandi baru."
      />

      <Section className="flex justify-center">
        <div className="w-full max-w-md">
          <Card>
            <FormLupaSandi idAwalan="halaman-lupa" />

            <p className="mt-5 text-center text-xs text-[var(--text-secondary)]">
              Sudah ingat kata sandi?{' '}
              <Link
                href="/?auth=masuk"
                className="font-semibold text-[var(--accent-soft)] underline underline-offset-2 hover:text-[var(--accent-primary)]"
              >
                Kembali ke Masuk
              </Link>
            </p>
          </Card>
        </div>
      </Section>
    </Page>
  )
}
