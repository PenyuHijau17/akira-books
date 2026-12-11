// src/middleware.ts
// Middleware otorisasi server-side untuk Next.js App Router
// GR-02, BR-002: Semua hak akses divalidasi di server, bukan hanya menyembunyikan tombol UI
//
// Tugas middleware:
// 1. Pengunjung tanpa sesi diarahkan ke /login (yang kini membuka modal auth).
// 2. Pengguna yang sudah login tidak boleh membuka halaman/modal autentikasi;
//    mereka diarahkan ke beranda sesuai peran (/admin atau /katalog).
//
// Catatan: token sesi tetap diverifikasi di API/DB; middleware hanya membaca
// keberadaan cookie agar tetap ringan (Edge runtime).

import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// Fungsi helper cek butuh login
export function butuhLogin(path: string): boolean {
  const halamanButuhLogin = ['/account', '/admin', '/order', '/checkout', '/keranjang', '/pesanan', '/profil', '/store-status'];
  return halamanButuhLogin.some(
    (awalan) => path === awalan || path.startsWith(`${awalan}/`)
  );
}

// Halaman autentikasi: hanya untuk tamu. Setelah login, halaman ini ditutup.
export function halamanAutentikasi(path: string): boolean {
  const halamanAuth = ['/login', '/register', '/forgot-password', '/reset-password'];
  return halamanAuth.some(
    (awalan) => path === awalan || path.startsWith(`${awalan}/`)
  );
}

// Cek keberadaan cookie sesi (token diverifikasi di API/DB, bukan di sini)
export function cookiePunyaSesi(cookie: string): boolean {
  return /(?:^|;\s*)akira_session=/.test(cookie || '');
}

function punyaSesi(request: NextRequest): boolean {
  return cookiePunyaSesi(request.headers.get('cookie') || '');
}

// Tujuan setelah login: Admin ke dashboard, Pelanggan/Pengunjung ke katalog.
export function tujuanSetelahLoginDariCookie(cookie: string): '/admin' | '/katalog' {
  const cocok = (cookie || '').match(/(?:^|;\s*)userRole=(ADMIN_UTAMA|ADMIN_BIASA|CUSTOMER|PENGUNGGUNG)/);
  const peran = cocok?.[1] || '';
  return peran === 'ADMIN_UTAMA' || peran === 'ADMIN_BIASA' ? '/admin' : '/katalog';
}

function tujuanSetelahLogin(request: NextRequest): '/admin' | '/katalog' {
  return tujuanSetelahLoginDariCookie(request.headers.get('cookie') || '');
}

export function middleware(request: NextRequest): NextResponse | null {
  const path = request.nextUrl.pathname;

  if (butuhLogin(path) && !punyaSesi(request)) {
    const loginBaru = new URL('/login', request.url);
    loginBaru.searchParams.set('redirect', request.nextUrl.pathname);
    return NextResponse.redirect(loginBaru);
  }

  // Sudah login: blokir halaman auth dan modal auth (lewat query ?auth=).
  if (punyaSesi(request)) {
    if (halamanAutentikasi(path) || request.nextUrl.searchParams.has('auth')) {
      return NextResponse.redirect(new URL(tujuanSetelahLogin(request), request.url));
    }
  }

  return NextResponse.next();
}

// Konfigurasi matcher: jalankan middleware untuk halaman (bukan aset statis)
export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map)$).*)',
  ],
};
