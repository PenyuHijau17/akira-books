// src/lib/modalBannerKlien.ts
// Event lintas komponen untuk pemberitahuan perubahan banner (mis. setelah
// banner baru diterbitkan lewat modal di Beranda).

export const EVENT_BANNER_BERUBAH = 'akira:banner:berubah'

export function beritahuBannerBerubah() {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new Event(EVENT_BANNER_BERUBAH))
}
