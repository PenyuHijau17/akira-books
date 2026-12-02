"use client"

// src/components/ui/PageHeader.tsx
// Kartu judul halaman yang konsisten untuk seluruh halaman Akira Books.
// Tema baca gelap hangat: gradien var(--bg-surface)/var(--bg-surface-muted), border var(--border-subtle), judul var(--text-primary).

import * as React from "react"
import { NoticeBox, type NoticeBoxVariant } from "./NoticeBox"

export interface PageHeaderProps extends Omit<React.HTMLAttributes<HTMLElement>, "title"> {
  title: React.ReactNode
  subtitle?: React.ReactNode
  notice?: React.ReactNode
  noticeVariant?: NoticeBoxVariant
  actions?: React.ReactNode
  badge?: React.ReactNode
}

/**
 * PageHeader — wadah judul halaman, subjudul ringkas, catatan opsional,
 * dan aksi/badge di sisi kanan. Semua teks halaman memakai Bahasa Indonesia.
 */
export const PageHeader = React.forwardRef<HTMLElement, PageHeaderProps>((props, ref) => {
  const {
    title,
    subtitle,
    notice,
    noticeVariant = "muted",
    actions,
    badge,
    className,
    style,
    children,
    ...rest
  } = props

  const kelas = [
    "flex flex-wrap items-start justify-between gap-4 rounded-[12px] border border-[var(--border-subtle)] px-5 py-4 shadow-[var(--shadow-soft)] sm:px-6 sm:py-5",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ")

  return (
    <header
      ref={ref}
      className={kelas}
      style={{
        background: "linear-gradient(135deg, var(--bg-surface) 0%, var(--bg-surface-muted) 100%)",
        ...style,
      }}
      {...rest}
    >
      <div className="min-w-0 max-w-4xl">
        {badge ? <div className="mb-2 flex flex-wrap gap-2">{badge}</div> : null}
        <h1 className="m-0 font-serif text-2xl font-bold leading-tight text-[var(--text-primary)] sm:text-3xl">
          {title}
        </h1>
        {subtitle ? (
          <div className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--text-secondary)]">{subtitle}</div>
        ) : null}
        {notice ? (
          <div className="mt-3">
            <NoticeBox variant={noticeVariant}>{notice}</NoticeBox>
          </div>
        ) : null}
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
      ) : null}
      {children}
    </header>
  )
})

PageHeader.displayName = "PageHeader"

export default PageHeader
