// src/app/admin/buku/page.tsx
// Halaman administrasi buku. Prerender aman: komponen interaktif dipisah ke
// AdminBukuKlien.tsx dan dibungkus Suspense (Next.js 16 Cache Components).

import { Suspense } from 'react'
import { Page, Section } from '@/components/ui'
import AdminBukuKlien from './AdminBukuKlien'

// Next.js 16 Cache Components: blokir prerender instan; nilai klien masuk setelah runtime.
export const instant = false

export default function AdminBukuPage() {
  return (
    <Suspense
      fallback={
        <Page>
          <Section>
            <p className="text-sm text-[var(--text-secondary)]">Sedang menyiapkan halaman pengelolaan buku…</p>
          </Section>
        </Page>
      }
    >
      <AdminBukuKlien />
    </Suspense>
  )
}
