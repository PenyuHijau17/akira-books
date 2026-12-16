'use client'

// src/app/admin/qris/page.tsx
// Fallback URL untuk Kelola QRIS Toko.
// Alur utama sekarang berupa Modal Pop-up yang dibuka dari Menu Admin
// (lihat Header & hub Penjualan), sehingga Admin Utama tidak perlu berpindah
// halaman. Route ini tetap dipertahankan agar tautan lama tidak rusak.
//
// Otorisasi (khusus Admin Utama) tetap divalidasi di /api/admin/qris (GR-02).

import { useState } from 'react'
import { Button, NoticeBox, Page, PageHeader, Section } from '@/components/ui'
import { ModalKelolaQris } from '@/components/admin/ModalKelolaQris'

export default function HalamanKelolaQris() {
  const [terbuka, setTerbuka] = useState(true)

  return (
    <Page>
      <PageHeader
        title="Kelola QRIS Toko"
        subtitle="Kelola metode pembayaran QRIS toko untuk pesanan pelanggan."
        notice="Hanya Admin Utama yang dapat mengganti QRIS. Modal ini juga dapat dibuka langsung dari Menu Admin tanpa berpindah halaman."
        noticeVariant="muted"
      />

      <Section>
        <NoticeBox variant="muted">
          Kelola QRIS Toko kini tampil sebagai modal pop-up. Halaman ini adalah fallback URL dan
          tetap berfungsi bila modal ditutup.
        </NoticeBox>
        <Button type="button" className="mt-4" onClick={() => setTerbuka(true)}>
          Buka Kelola QRIS Toko
        </Button>
      </Section>

      <ModalKelolaQris terbuka={terbuka} onTutup={() => setTerbuka(false)} />
    </Page>
  )
}
