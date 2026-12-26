"use client"

// src/lib/useKontakToko.ts
// Hook ringan untuk membaca nomor WhatsApp toko dan email pengguna yang
// sedang login. Hasil bersifat publik (tanpa data sensitif) dan di-cache
// sekali per sesi halaman agar puluhan kartu buku tidak memicu puluhan fetch.

import { useEffect, useState } from 'react'

export type KontakTokoKlien = {
  nomorWhatsapp: string | null
  emailPengguna: string | null
  /** true = toko buka, false = tutup, null = belum diketahui. */
  tokoBuka: boolean | null
}

const KONTAK_KOSONG: KontakTokoKlien = {
  nomorWhatsapp: null,
  emailPengguna: null,
  tokoBuka: null,
}

let kontakTersimpan: KontakTokoKlien | null = null
let janjiKontak: Promise<KontakTokoKlien> | null = null

async function muatKontakToko(): Promise<KontakTokoKlien> {
  if (kontakTersimpan) return kontakTersimpan
  if (!janjiKontak) {
    janjiKontak = Promise.all([
      fetch('/api/store-status', { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .catch(() => null),
      fetch('/api/auth', { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .catch(() => null),
    ])
      .then(([toko, auth]) => {
        kontakTersimpan = {
          nomorWhatsapp: toko?.whatsappNumber ?? null,
          emailPengguna: auth?.user?.email ?? null,
          tokoBuka:
            typeof toko?.isOpen === 'boolean' ? toko.isOpen : null,
        }
        return kontakTersimpan
      })
      .finally(() => {
        janjiKontak = null
      })
  }
  return janjiKontak
}

/** Perbarui cache status buka/tutup toko setelah Admin Utama mengubahnya. */
export function aturTokoBukaTersimpan(isOpen: boolean): void {
  if (kontakTersimpan) {
    kontakTersimpan = { ...kontakTersimpan, tokoBuka: isOpen }
  }
}

export function useKontakToko(): KontakTokoKlien {
  const [kontak, setKontak] = useState<KontakTokoKlien>(
    kontakTersimpan ?? KONTAK_KOSONG
  )

  useEffect(() => {
    let aktif = true
    void muatKontakToko().then((hasil) => {
      if (aktif) setKontak(hasil)
    })
    return () => {
      aktif = false
    }
  }, [])

  return kontak
}
