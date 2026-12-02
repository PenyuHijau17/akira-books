"use client"

// src/components/ui/Badge.tsx
// Badge dengan varian status: success, warning, danger, info, neutral
// Tema baca gelap hangat: hijau/merah lembut di atas permukaan gelap.

import * as React from "react"

export interface BadgeProps extends React.HTMLAttributes<HTMLElement> {
  variant?:
    | "success"
    | "warning"
    | "danger"
    | "info"
    | "neutral"
}

export const Badge = React.forwardRef<HTMLElement, BadgeProps>((props, ref) => {
  // Prop kustom `variant` sengaja dibuang sebelum spread ke <span>,
  // agar React tidak meneruskannya sebagai atribut DOM yang tidak valid.
  const {
    variant = "neutral",
    className,
    children,
    ...rest
  } = props

  // Memakai utilitas Tailwind v4 yang valid. Nama warna kustom seperti
  // "green-800" atau deklarasi CSS "1px solid green-200" di className
  // tidak menghasilkan CSS dan membuat badge tampil tanpa gaya.
  const variantStyles = {
    success: {
      background: "bg-[var(--status-success-bg)]",
      color: "text-[var(--status-success-text)]",
      border: "border border-[var(--status-success-border)]",
    },
    warning: {
      background: "bg-[var(--status-warning-bg)]",
      color: "text-[var(--status-warning-text)]",
      border: "border border-[var(--status-warning-border)]",
    },
    danger: {
      background: "bg-[var(--status-danger-bg)]",
      color: "text-[var(--status-danger-text)]",
      border: "border border-[var(--status-danger-border)]",
    },
    info: {
      background: "bg-[var(--status-info-bg)]",
      color: "text-[var(--status-info-text)]",
      border: "border border-[var(--status-info-border)]",
    },
    neutral: {
      background: "bg-[var(--bg-surface-muted)]",
      color: "text-[var(--text-secondary)]",
      border: "border border-[var(--border-subtle)]",
    },
  }

  const style = variantStyles[variant] || variantStyles.neutral
  const badgeClass = [
    "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
    style.border,
    style.background,
    style.color,
    className ?? "",
  ].join(" ")

  return (
    <span ref={ref} className={badgeClass} {...rest}>
      {children}
    </span>
  )
})

/* Default export */
export default Badge
