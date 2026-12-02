"use client"

// src/components/ui/AlertBanner.tsx
// Banner notifikasi untuk error, sukses, peringatan, dan informasi toko libur
// Tema baca gelap hangat: latar status lembut, teks kontras tinggi.

import * as React from "react"

export interface AlertBannerProps {
  type: "error" | "success" | "warning" | "info"
  title?: string
  description?: string
  children?: React.ReactNode
  // Untuk status toko libur
  isStoreClosed?: boolean
  closureReason?: string
}

const variantStyles = {
  error: {
    bg: "var(--status-danger-bg)",
    border: "1px solid var(--status-danger-border)",
    color: "var(--status-danger-text)",
    icon: "alert-triangle",
  },
  success: {
    bg: "var(--status-success-bg)",
    border: "1px solid var(--status-success-border)",
    color: "var(--status-success-text)",
    icon: "check-circle",
  },
  warning: {
    bg: "var(--status-warning-bg)",
    border: "1px solid var(--status-warning-border)",
    color: "var(--status-warning-text)",
    icon: "alert-circle",
  },
  info: {
    bg: "var(--status-info-bg)",
    border: "1px solid var(--status-info-border)",
    color: "var(--status-info-text)",
    icon: "info",
  },
}

const icons = {
  error: "alert-triangle",
  success: "check-circle",
  warning: "alert-circle",
  info: "info",
}

export const AlertBanner = ({
  type,
  title,
  description,
  children,
  isStoreClosed,
  closureReason,
}: AlertBannerProps) => {
  const style = variantStyles[type] || variantStyles.info
  const icon = icons[type] || icons.info

  return (
    <div
      className="mb-4 flex items-start rounded-md p-4"
      style={{ backgroundColor: style.bg, border: style.border, color: style.color }}
    >
      {/* Status toko libur */}
      {isStoreClosed && closureReason && (
        <div className="mb-3 flex items-start">
          <svg className="h-4 w-4 flex-shrink-0" viewBox="0 0 24 24">
            <path fill="currentColor" d="M18 6L6 18m0-6l-6 6m6-6l6 6" />
          </svg>
          <div className="ml-3 flex-1">
            {title && <p className="text-sm font-medium">{title}</p>}
            {closureReason && (
              <p className="text-xs opacity-90">{closureReason}</p>
            )}
          </div>
        </div>
      )}

      {/* Notifikasi biasa */}
      {!isStoreClosed && (
        <div className="flex w-full items-start">
          <svg className="mt-0.5 h-4 w-4 flex-shrink-0" viewBox="0 0 24 24">
            <path
              fill="currentColor"
              d={getIconPath(icon as "error" | "success" | "warning" | "info")}
            />
          </svg>
          <div className="ml-3 min-w-0 flex-1">
            {title && <p className="text-sm font-medium">{title}</p>}
            {description && <p className="text-xs opacity-90">{description}</p>}
            {children && <div className="text-sm opacity-95">{children}</div>}
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * Mendapatkan path ikon berdasarkan tipe
 */
const getIconPath = (type: "error" | "success" | "warning" | "info") => {
  const paths = {
    error: "M18 6L6 18M6 6l12 12",
    success: "M12 2v4l10 10L6 16",
    warning: "M18 6L6 18M6 6l12 12",
    info: "M12 2L12 14M8 9l4-4 4 4",
  }
  return paths[type] || paths.info
}

export default AlertBanner
