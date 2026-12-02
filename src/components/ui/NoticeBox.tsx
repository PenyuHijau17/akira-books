"use client"

// src/components/ui/NoticeBox.tsx
// Kotak catatan/instruksi ringan dengan tema baca gelap hangat.
// Dipakai untuk teks keterangan penting yang bukan error/sukses (AlertBanner).

import * as React from "react"

export type NoticeBoxVariant = "info" | "warning" | "muted"

export interface NoticeBoxProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: NoticeBoxVariant
}

const gayaVarian: Record<
  NoticeBoxVariant,
  { iconLatar: string; iconTeks: string; teks: string }
> = {
  info: {
    iconLatar: "var(--accent-primary)",
    iconTeks: "var(--accent-text)",
    teks: "var(--text-primary)",
  },
  warning: {
    iconLatar: "var(--status-warning-text)",
    iconTeks: "var(--status-warning-bg)",
    teks: "var(--status-warning-text)",
  },
  muted: {
    iconLatar: "var(--bg-elevated)",
    iconTeks: "var(--text-secondary)",
    teks: "var(--text-secondary)",
  },
}

/**
 * NoticeBox — bingkai tipis, latar permukaan gelap, ikon "i" bulat,
 * dan konten bebas. Konten boleh teks biasa maupun elemen seperti <strong>.
 */
export const NoticeBox = React.forwardRef<HTMLDivElement, NoticeBoxProps>(
  (props, ref) => {
    const {
      variant = "info",
      className,
      style,
      children,
      ...rest
    } = props

    const gaya = gayaVarian[variant] || gayaVarian.info
    const kelas = [
      "flex items-start gap-2.5 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3 py-2.5 text-sm leading-relaxed",
      className ?? "",
    ]
      .filter(Boolean)
      .join(" ")

    return (
      <div
        ref={ref}
        role="note"
        className={kelas}
        style={{ color: gaya.teks, ...style }}
        {...rest}
      >
        <span
          aria-hidden="true"
          className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full font-serif text-xs font-bold"
          style={{ backgroundColor: gaya.iconLatar, color: gaya.iconTeks, fontStyle: "normal" }}
        >
          i
        </span>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    )
  }
)

NoticeBox.displayName = "NoticeBox"

export default NoticeBox
