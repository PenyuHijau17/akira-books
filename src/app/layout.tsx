// src/app/layout.tsx
// Layout dasar Akira Books dengan dukungan tema gelap/cerah semantik.
// 100% Bahasa Indonesia, responsif HP/tablet/desktop.

import './globals.css';
import { Suspense } from 'react';
import type { Metadata } from 'next';

import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { ToastGlobal } from '@/components/ToastGlobal';
import { SKRIP_INISIALISASI_TEMA } from '@/lib/tema';

export const metadata: Metadata = {
  title: 'Akira Books',
  description: 'Toko buku bacaan original dan bekas',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className="min-h-full" data-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SKRIP_INISIALISASI_TEMA }} />
      </head>
      <body className="min-h-full flex flex-col bg-[var(--bg-page)] text-[var(--text-primary)]">
        <Suspense
          fallback={
            <div
              className="h-14 w-full border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]"
              aria-hidden="true"
            />
          }
        >
          <Header />
        </Suspense>
        {/* Wadah konten fleksibel; setiap halaman menyediakan elemen <main>
            sendiri melalui komponen <Page> agar tidak ada <main> bersarang. */}
        <div className="flex flex-1 flex-col">{children}</div>
        <Suspense fallback={null}>
          <Footer />
        </Suspense>
        {/* Notifikasi mengambang global (toast sukses/gagal) lintas halaman. */}
        <ToastGlobal />
      </body>
    </html>
  );
}
