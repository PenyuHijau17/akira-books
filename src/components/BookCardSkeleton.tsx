// src/components/BookCardSkeleton.tsx
// Skeleton kartu buku yang meniru struktur & proporsi BookCard asli (kartu
// landscape dengan sampul di sisi kanan, badge+stok, judul 2 baris, penulis,
// harga, dan tombol aksi) agar transisi memuat tidak menimbulkan layout shift.
// Dekoratif: disembunyikan dari pembaca layar (aria-hidden).

export function BookCardSkeleton({ className = '' }: { className?: string }) {
  return (
    <article
      aria-hidden="true"
      data-slot="book-card-skeleton"
      className={[
        'relative flex h-full w-full min-w-0 flex-col break-inside-avoid overflow-hidden rounded-[14px]',
        'border border-stone-700 bg-stone-900 text-stone-100 shadow-sm',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {/* Area sampul kanan, seukuran dengan latar gambar BookCard asli */}
      <div className="pointer-events-none absolute inset-y-0 right-0 z-0 h-full w-3/5 animate-pulse bg-stone-800 sm:w-2/3" />

      {/* Gradien kiri agar teks skeleton menempel di area gelap seperti kartu asli.
          Memakai inline style agar gradasi tidak bergantung pada utility class
          Tailwind yang bisa ter-purge saat build production. */}
      <div
        aria-hidden="true"
        data-slot="gradasi-kartu"
        className="pointer-events-none absolute inset-0 z-0"
        style={{
          backgroundImage:
            'linear-gradient(to right, #1c1917 0%, rgba(28, 25, 23, 0.85) 50%, rgba(28, 25, 23, 0) 100%)',
        }}
      />

      <div className="relative z-10 flex flex-1 flex-col justify-between p-5">
        <div>
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <span className="h-5 w-14 animate-pulse rounded-full bg-stone-700/80" />
            <span className="h-3 w-12 animate-pulse rounded bg-stone-700/60" />
          </div>

          <div className="mt-1 space-y-1.5">
            <span className="block h-3.5 w-11/12 animate-pulse rounded bg-stone-700/80" />
            <span className="block h-3.5 w-3/4 animate-pulse rounded bg-stone-700/80" />
          </div>

          <span className="mt-1.5 block h-3 w-1/3 animate-pulse rounded bg-stone-700/60" />

          <div className="mt-2 flex flex-wrap items-baseline gap-1.5">
            <span className="h-4 w-24 animate-pulse rounded bg-stone-700/80" />
          </div>
        </div>

        <div className="relative z-10 mt-4 flex flex-wrap items-end justify-start gap-1.5">
          <span className="h-[26px] w-[88px] animate-pulse rounded-md bg-stone-700/80" />
        </div>
      </div>
    </article>
  )
}

export default BookCardSkeleton
