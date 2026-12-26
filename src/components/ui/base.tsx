"use client"

// src/components/ui/base.tsx
// Komponen tata letak dasar terpusat untuk seluruh halaman Akira Books.
//
// Prinsip:
// - <Page>    : wadah utama (<main>) yang hanya mengatur ritme vertikal.
// - <Section> : pemegang kendali lebar maksimum + margin/padding horizontal,
//               sehingga setiap bagian otomatis lurus sejajar.
// - <PageHeader> : memakai basis lebar & margin yang sama persis dengan
//                  <Section> agar banner judul selalu sejajar.
//
// 100% Bahasa Indonesia, mendukung Mode Gelap & Mode Cerah, tanpa data
// modal/laba (GR-03).

import * as React from "react"
import { NoticeBox, type NoticeBoxVariant } from "./NoticeBox"
import { KELAS_KONTAINER } from "@/lib/tataLetak"
import {
  KELAS_KEPALA_TABEL_MENEMPEL,
  KELAS_WADAH_TABEL_GULIR,
} from "@/lib/tabelAdmin"

export { KELAS_KONTAINER }

/**
 * <Page> — Wadah utama halaman (<main>).
 *
 * - Lebar penuh (w-full) tanpa max-width/padding horizontal.
 * - Padding vertikal responsif: py-6 sm:py-8.
 * - Ritme jarak antar bagian: flex flex-col gap-8.
 *
 * Setiap anak langsung <Page> sebaiknya <PageHeader> atau <Section> agar
 * garis tepi kiri-kanan konsisten.
 */
export const Page = React.forwardRef<
  HTMLElement,
  React.HTMLAttributes<HTMLElement>
>((props, ref) => {
  const { children, className, ...rest } = props

  return (
    <main
      ref={ref}
      className={[
        "flex w-full flex-col gap-8 py-6 sm:py-8",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
      {...rest}
    >
      {children}
    </main>
  )
})

Page.displayName = "Page"

/**
 * <PageHeader> — Kartu header halaman seragam di bagian atas.
 *
 * Pembungkus luar memakai KELAS_KONTAINER (sama dengan <Section>) sehingga
 * banner judul selalu sejajar dengan seluruh bagian di bawahnya.
 */
export interface BasePageHeaderProps
  extends Omit<React.HTMLAttributes<HTMLElement>, "title"> {
  title: React.ReactNode
  subtitle?: React.ReactNode
  notice?: React.ReactNode
  noticeVariant?: NoticeBoxVariant
  actions?: React.ReactNode
  badge?: React.ReactNode
  /** Slot lebar penuh di bawah judul untuk filter/ringkasan ringkas dalam kartu yang sama. */
  footer?: React.ReactNode
  className?: string
  style?: React.CSSProperties
}

export const PageHeader = React.forwardRef<HTMLElement, BasePageHeaderProps>(
  (props, ref) => {
    const {
      title,
      subtitle,
      notice,
      noticeVariant = "muted",
      actions,
      badge,
      footer,
      className,
      style,
      children,
      ...rest
    } = props

    return (
      <header
        ref={ref}
        className={[KELAS_KONTAINER, className ?? ""].filter(Boolean).join(" ")}
        {...rest}
      >
        <div
          className="rounded-[12px] border border-[var(--border-subtle)] px-5 py-4 shadow-[var(--shadow-soft)] sm:px-6 sm:py-5"
          style={{
            background:
              "linear-gradient(135deg, var(--bg-surface) 0%, var(--bg-surface-muted) 100%)",
            ...style,
          }}
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 max-w-4xl">
              {badge ? (
                <div className="mb-2 flex flex-wrap gap-2">{badge}</div>
              ) : null}
              <h1 className="m-0 font-serif text-2xl font-bold leading-tight text-[var(--text-primary)] sm:text-3xl">
                {title}
              </h1>
              {subtitle ? (
                <div className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--text-secondary)]">
                  {subtitle}
                </div>
              ) : null}
              {notice ? (
                <div className="mt-3">
                  <NoticeBox variant={noticeVariant}>{notice}</NoticeBox>
                </div>
              ) : null}
              {children}
            </div>
            {actions ? (
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {actions}
              </div>
            ) : null}
          </div>
          {footer ? (
            <div className="mt-4 border-t border-[var(--border-subtle)] pt-4">
              {footer}
            </div>
          ) : null}
        </div>
      </header>
    )
  }
)

PageHeader.displayName = "PageHeader"

/**
 * <Section> — Pembungkus setiap bagian/blok konten di dalam <Page>.
 *
 * Memegang kendali lebar maksimum dan margin/padding horizontal secara
 * terpusat (KELAS_KONTAINER), sehingga semua bagian sejajar vertikal.
 * Mendukung title, description, dan slot actions opsional.
 */
export interface BaseSectionProps
  extends Omit<React.HTMLAttributes<HTMLElement>, "title"> {
  title?: React.ReactNode
  description?: React.ReactNode
  actions?: React.ReactNode
  className?: string
  style?: React.CSSProperties
}

export const Section = React.forwardRef<HTMLElement, BaseSectionProps>(
  (props, ref) => {
    const {
      title,
      description,
      actions,
      className,
      style,
      children,
      ...rest
    } = props

    return (
      <section
        ref={ref}
        className={[KELAS_KONTAINER, "space-y-4", className ?? ""]
          .filter(Boolean)
          .join(" ")}
        style={style}
        {...rest}
      >
        {title || description || actions ? (
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              {title ? (
                <h2 className="m-0 font-serif text-lg font-bold leading-snug text-[var(--text-primary)] sm:text-xl">
                  {title}
                </h2>
              ) : null}
              {description ? (
                <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {description}
                </p>
              ) : null}
            </div>
            {actions ? (
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {actions}
              </div>
            ) : null}
          </div>
        ) : null}
        {children}
      </section>
    )
  }
)

Section.displayName = "Section"

/**
 * <BookGrid> — Pembungkus daftar kartu buku yang standar di seluruh aplikasi.
 *
 * - grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch
 * - Memakai 3 kolom di desktop agar lebar kartu lebih proporsional dan tidak
 *   menyisakan ruang kosong melebar ke samping.
 * - items-stretch + BookCard h-full membuat tinggi kartu satu baris seragam.
 */
export const BookGrid = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLElement>
>((props, ref: React.Ref<HTMLDivElement>) => {
  const { children, className, ...rest } = props

  return (
    <div
      ref={ref}
      className={[
        "grid w-full grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 items-stretch",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
      {...rest}
    >
      {children}
    </div>
  )
})

BookGrid.displayName = "BookGrid"

// ---------------------------------------------------------------------------
// Tabel terpusat
// ---------------------------------------------------------------------------
//
// Semua tabel daftar panjang (pengguna, inventaris, laporan) memakai kumpulan
// komponen di bawah agar padding, jarak antarkolom, dan kepala tabel yang
// menempel (sticky) selalu seragam di Mode Gelap maupun Mode Cerah.

/**
 * <TabelGulir> — wadah tabel yang membatasi tinggi dan menggulir sendiri,
 * sehingga kepala tabel menempel di dalam kartu, bukan menutupi navbar.
 */
export const TabelGulir = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>((props, ref) => {
  const { children, className, ...rest } = props

  return (
    <div
      ref={ref}
      className={[KELAS_WADAH_TABEL_GULIR, "relative w-full", className ?? ""]
        .filter(Boolean)
        .join(" ")}
      {...rest}
    >
      {children}
    </div>
  )
})

TabelGulir.displayName = "TabelGulir"

/**
 * <Tabel> — tabel dasar dengan lebar minimum agar kolom Aksi tidak terpotong.
 * Beri `className` untuk menyesuaikan lebar minimum per halaman.
 */
export const Tabel = React.forwardRef<
  HTMLTableElement,
  React.TableHTMLAttributes<HTMLTableElement>
>((props, ref) => {
  const { children, className, ...rest } = props

  return (
    <table
      ref={ref}
      className={[
        "w-full min-w-[44rem] border-collapse text-left text-sm text-[var(--text-primary)]",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
      {...rest}
    >
      {children}
    </table>
  )
})

Tabel.displayName = "Tabel"

/** <KepalaTabel> — <thead> dengan baris judul kolom bergaya seragam. */
export const KepalaTabel = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>((props, ref) => {
  const { children, className, ...rest } = props

  return (
    <thead ref={ref} {...rest}>
      <tr
        className={[
          "text-xs uppercase tracking-wide text-[var(--text-secondary)]",
          className ?? "",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        {children}
      </tr>
    </thead>
  )
})

KepalaTabel.displayName = "KepalaTabel"

/**
 * <SelKepala> — sel kepala tabel (<th>) yang menempel saat digulir.
 * Padding 3 (0.75rem) konsisten dengan <SelTabel>.
 */
export const SelKepala = React.forwardRef<
  HTMLTableCellElement,
  React.ThHTMLAttributes<HTMLTableCellElement>
>((props, ref) => {
  const { children, className, scope = "col", ...rest } = props

  return (
    <th
      ref={ref}
      scope={scope}
      className={[
        KELAS_KEPALA_TABEL_MENEMPEL,
        "px-3 py-2.5 text-left align-middle font-semibold",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
      {...rest}
    >
      {children}
    </th>
  )
})

SelKepala.displayName = "SelKepala"

/** <SelTabel> — sel isi tabel (<td>) dengan padding seragam. */
export const SelTabel = React.forwardRef<
  HTMLTableCellElement,
  React.TdHTMLAttributes<HTMLTableCellElement>
>((props, ref) => {
  const { children, className, ...rest } = props

  return (
    <td
      ref={ref}
      className={["px-3 py-3 align-middle", className ?? ""]
        .filter(Boolean)
        .join(" ")}
      {...rest}
    >
      {children}
    </td>
  )
})

SelTabel.displayName = "SelTabel"
