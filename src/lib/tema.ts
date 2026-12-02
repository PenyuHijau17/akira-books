// src/lib/tema.ts
// Utilitas tema terang/gelap Akira Books.
// 100% Bahasa Indonesia, tanpa data sensitif.

export const KUNCI_TEMA = 'akira-books-theme'
export type TemaAplikasi = 'light' | 'dark'

export const TEMA_DEFAULT: TemaAplikasi = 'dark'

export function adalahTemaValid(nilai: unknown): nilai is TemaAplikasi {
  return nilai === 'light' || nilai === 'dark'
}

export function temaBerikutnya(tema: TemaAplikasi): TemaAplikasi {
  return tema === 'dark' ? 'light' : 'dark'
}

export function labelTombolTema(tema: TemaAplikasi): string {
  return tema === 'dark' ? 'Beralih ke Mode Cerah' : 'Beralih ke Mode Gelap'
}

export const SKRIP_INISIALISASI_TEMA = `(() => {
  try {
    const kunci = '${KUNCI_TEMA}';
    const tersimpan = localStorage.getItem(kunci);
    const tema = tersimpan === 'light' || tersimpan === 'dark' ? tersimpan : '${TEMA_DEFAULT}';
    document.documentElement.setAttribute('data-theme', tema);
    document.documentElement.style.colorScheme = tema;
  } catch {
    document.documentElement.setAttribute('data-theme', '${TEMA_DEFAULT}');
    document.documentElement.style.colorScheme = '${TEMA_DEFAULT}';
  }
})();`
