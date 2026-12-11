'use client'

// src/app/account/page.tsx
// Rute /account tetap membuka modal profil akun yang sama dengan avatar navbar.
// Dengan begitu tidak ada lagi tampilan profil (dan tombol Keluar) ganda:
// profil hanya punya satu wujud, yaitu modal pop-up.
// 100% Bahasa Indonesia.

import { useRouter } from 'next/navigation'
import { Page } from '@/components/ui'
import { ModalProfilAkun } from '@/components/profil/ModalProfilAkun'

export default function AccountPage() {
  const router = useRouter()

  return (
    <Page>
      <ModalProfilAkun terbuka onTutup={() => router.push('/')} />
    </Page>
  )
}
