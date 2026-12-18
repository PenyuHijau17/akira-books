'use client'

// src/app/admin/penjualan/PenjualanHubKlien.tsx
// Hub Penjualan: daftar modul transaksi yang masih aktif.
// Mode Katalog Publik + Pencatatan Penjualan Offline: hanya modul pencatatan
// penjualan booth yang tersisa. Proses Pesanan dan QRIS Toko dinonaktifkan
// (lihat src/lib/fiturOnline.ts) sehingga tidak lagi ditawarkan di sini.
// 100% Bahasa Indonesia, komponen @/components/ui, tema krem & cokelat.
// GR-03: tidak ada costPrice/laba yang diambil atau dirender.

import { Badge, Card, CardContent, CardHeader, Page, PageHeader, Section } from '@/components/ui'
import { MODUL_PENJUALAN, bolehBukaTautan, type RoleAdmin } from '@/lib/navigasiAdmin'
import { bukaModalCatatPenjualan } from '@/lib/modalPenjualanKlien'

const kelasCard =
  'flex h-full flex-col rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-[var(--border-subtle)] hover:shadow-md'

const kelasTautan =
  'inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent-soft)] underline decoration-[var(--accent-primary)] underline-offset-4 hover:text-[var(--text-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]'

export default function PenjualanHubKlien({ role }: { role: RoleAdmin }) {
  return (
    <Page>
      <PageHeader
        title="Penjualan"
        subtitle="Pusat operasional transaksi Akira Books. Pilih modul di bawah untuk melanjutkan."
        actions={
          <Badge variant="neutral">
            {role === 'ADMIN_UTAMA' ? 'Admin Utama' : 'Admin'}
          </Badge>
        }
      />

      <Section aria-label="Modul operasional penjualan">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {MODUL_PENJUALAN.map((modul) => {
            const boleh = bolehBukaTautan(role, modul)

            return (
              <Card key={modul.href} className={kelasCard}>
                <CardHeader>
                  <div className="flex w-full items-start justify-between gap-2">
                    <h2 className="m-0 text-base font-semibold text-[var(--text-primary)]">
                      {modul.label}
                    </h2>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{modul.deskripsi}</p>
                  <div className="mt-5 flex items-center">
                    {boleh ? (
                      <a
                        href={modul.href}
                        onClick={(event) => {
                          if (modul.href === '/admin/penjualan-offline') {
                            event.preventDefault()
                            bukaModalCatatPenjualan()
                          }
                        }}
                        className={kelasTautan}
                      >
                        Buka modul <span aria-hidden="true">→</span>
                      </a>
                    ) : (
                      <span
                        aria-disabled="true"
                        className="text-sm font-semibold text-[var(--text-muted)]"
                      >
                        Khusus Admin Utama
                      </span>
                    )}
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      </Section>

      <Section>
        <p className="text-xs text-[var(--text-muted)]">
          Pencatatan transaksi Offline (Booth CFD Klaten) dan Online dilakukan melalui menu Catat
          Penjualan. Seluruh waktu dalam zona WIB.
        </p>
      </Section>
    </Page>
  )
}
