"use client"

// src/components/BatasanPelanggan.tsx
// Pembatas halaman belanja pelanggan: Admin Utama/Admin Biasa otomatis
// dialihkan ke /admin sebelum konten belanja dirender (GR-02).
// Pengunjung dan Customer tetap melihat halaman sebagaimana adanya.

import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { adminDilarangBelanja, TUJUAN_ALIH_ADMIN } from '@/lib/aksesBelanja'

export function BatasanPelanggan({ children }: { children: ReactNode }) {
  const router = useRouter()
  const [peran, setPeran] = useState<string | null | undefined>(undefined)

  useEffect(() => {
    let aktif = true
    fetch('/api/auth', { cache: 'no-store' })
      .then((res) => res.json().catch(() => ({})))
      .then((data) => {
        if (aktif) setPeran(data?.user?.role ?? null)
      })
      .catch(() => {
        if (aktif) setPeran(null)
      })
    return () => {
      aktif = false
    }
  }, [])

  const dilarang = adminDilarangBelanja(peran)

  useEffect(() => {
    if (dilarang) router.replace(TUJUAN_ALIH_ADMIN)
  }, [dilarang, router])

  // Jangan render konten belanja selama sesi belum diketahui atau saat admin
  // sedang dialihkan, agar tidak terjadi kilatan antarmuka pelanggan.
  if (peran === undefined || dilarang) {
    return (
      <div className="container" style={{ padding: '2rem 1rem' }}>
        <p role="status">Mengarahkan ke halaman admin…</p>
      </div>
    )
  }

  return <>{children}</>
}

export default BatasanPelanggan
