// src/app/layout.tsx
// Layout dasar Akira Books dengan dukungan tema gelap/cerah semantik.
// 100% Bahasa Indonesia, responsif HP/tablet/desktop.

import './globals.css';
import { Suspense } from 'react';
import type { Metadata } from 'next';

import Header from '@/components/Header';
import { SKRIP_INISIALISASI_TEMA } from '@/lib/tema';

const Footer = () => {
  return (
    <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:py-12">
        <div className="grid gap-8 md:grid-cols-3">
          <div>
            <p className="font-serif text-lg tracking-wide">
              Akira <span className="text-[var(--accent-soft)]">Books</span>
            </p>
            <p className="mt-3 max-w-xs text-xs leading-6 text-[var(--text-secondary)]">
              Toko buku independen dengan koleksi original dan bekas yang
              terkurasi. Dipesan online, diambil langsung di booth CFD.
            </p>
          </div>
          <div>
            <h4 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--accent-soft)]">
              Jelajahi
            </h4>
            <ul className="mt-3 space-y-2 text-xs text-[var(--text-secondary)]">
              <li><a href="/katalog" className="hover:text-[var(--accent-primary)]">Katalog Buku</a></li>
              <li><a href="/keranjang" className="hover:text-[var(--accent-primary)]">Keranjang</a></li>
              <li><a href="/pesanan" className="hover:text-[var(--accent-primary)]">Pesanan Saya</a></li>
              <li><a href="/notifikasi" className="hover:text-[var(--accent-primary)]">Notifikasi</a></li>
              <li><a href="/account" className="hover:text-[var(--accent-primary)]">Akun Saya</a></li>
            </ul>
          </div>
          <div>
            <h4 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--accent-soft)]">
              Informasi Toko
            </h4>
            <ul className="mt-3 space-y-2 text-xs leading-5 text-[var(--text-secondary)]">
              <li>Pengambilan: Minggu pagi di booth CFD</li>
              <li>Buka sampai pukul 09.00 WIB</li>
              <li>Pembayaran QRIS toko dan bayar langsung di booth</li>
              <li><a href="/login" className="hover:text-[var(--accent-primary)]">Masuk</a> · <a href="/register" className="hover:text-[var(--accent-primary)]">Daftar</a></li>
            </ul>
          </div>
        </div>
        <div className="mt-9 border-t border-[var(--border-subtle)] pt-5 text-[11px] text-[var(--text-muted)]">
          © 2026 Akira Books. Seluruh hak cipta dilindungi.
        </div>
      </div>
    </footer>
  );
};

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
        <main className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
