"use client"

// src/components/ui/AlertBanner.tsx
// Banner notifikasi untuk error, sukses, peringatan, dan informasi toko libur.
// Mendukung auto-dismiss dengan transisi halus serta tombol tutup manual ×.
// Tema baca gelap hangat & cerah klasik: latar status lembut, teks kontras tinggi.

import * as React from "react"

export interface AlertBannerProps {
  type: "error" | "success" | "warning" | "info"
  title?: string
  description?: string
  children?: React.ReactNode
  // Untuk status toko libur
  isStoreClosed?: boolean
  closureReason?: string
  /** Jika > 0, banner otomatis menghilang setelah durasi ms dengan transisi halus. */
  autoDismissMs?: number
  /** Callback saat banner selesai ditutup (manual atau otomatis). */
  onClose?: () => void
  /** Menampilkan tombol tutup manual × meski onClose tidak diberikan. */
  dismissible?: boolean
  className?: string
}

const TRANSISI_TUTUP_MS = 280

const variantStyles = {
  error: {
    bg: "var(--status-danger-bg)",
    border: "1px solid var(--status-danger-border)",
    color: "var(--status-danger-text)",
  },
  success: {
    bg: "var(--status-success-bg)",
    border: "1px solid var(--status-success-border)",
    color: "var(--status-success-text)",
  },
  warning: {
    bg: "var(--status-warning-bg)",
    border: "1px solid var(--status-warning-border)",
    color: "var(--status-warning-text)",
  },
  info: {
    bg: "var(--status-info-bg)",
    border: "1px solid var(--status-info-border)",
    color: "var(--status-info-text)",
  },
}

function IkonBanner({ type }: { type: "error" | "success" | "warning" | "info" }) {
  if (type === "success") {
    return (
      <svg
        aria-hidden="true"
        className="mt-0.5 h-4 w-4 shrink-0"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M8.5 12.5l2.3 2.3 4.7-5.1" />
      </svg>
    )
  }
  if (type === "error") {
    return (
      <svg
        aria-hidden="true"
        className="mt-0.5 h-4 w-4 shrink-0"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M15 9l-6 6M9 9l6 6" />
      </svg>
    )
  }
  if (type === "warning") {
    return (
      <svg
        aria-hidden="true"
        className="mt-0.5 h-4 w-4 shrink-0"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M12 3L2.5 20h19L12 3z" />
        <path d="M12 9.5v4.5M12 17h.01" />
      </svg>
    )
  }
  return (
    <svg
      aria-hidden="true"
      className="mt-0.5 h-4 w-4 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 8h.01" />
    </svg>
  )
}

export const AlertBanner = ({
  type,
  title,
  description,
  children,
  isStoreClosed,
  closureReason,
  autoDismissMs,
  onClose,
  dismissible,
  className,
}: AlertBannerProps) => {
  const style = variantStyles[type] || variantStyles.info
  const dapatDitutup = Boolean(dismissible || onClose || (autoDismissMs && autoDismissMs > 0))

  const [sedangMenutup, setSedangMenutup] = React.useState(false)
  const [tersembunyi, setTersembunyi] = React.useState(false)
  const timerAutoRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const timerAnimasiRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const onCloseRef = React.useRef(onClose)

  React.useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  const bersihkanTimer = React.useCallback(() => {
    if (timerAutoRef.current) {
      clearTimeout(timerAutoRef.current)
      timerAutoRef.current = null
    }
    if (timerAnimasiRef.current) {
      clearTimeout(timerAnimasiRef.current)
      timerAnimasiRef.current = null
    }
  }, [])

  const mulaiTutup = React.useCallback(() => {
    bersihkanTimer()
    setSedangMenutup(true)
    timerAnimasiRef.current = setTimeout(() => {
      setTersembunyi(true)
      onCloseRef.current?.()
    }, TRANSISI_TUTUP_MS)
  }, [bersihkanTimer])

  React.useEffect(() => {
    setSedangMenutup(false)
    setTersembunyi(false)
    bersihkanTimer()

    if (autoDismissMs && autoDismissMs > 0) {
      timerAutoRef.current = setTimeout(() => {
        mulaiTutup()
      }, autoDismissMs)
    }

    return bersihkanTimer
  }, [autoDismissMs, type, title, description, bersihkanTimer, mulaiTutup])

  if (tersembunyi) return null

  const kelas = [
    "mb-4 flex items-start rounded-md p-4 transition-all duration-300 ease-out",
    sedangMenutup ? "pointer-events-none -translate-y-1 opacity-0" : "translate-y-0 opacity-100",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ")

  return (
    <div
      role="status"
      aria-live={type === "error" ? "assertive" : "polite"}
      className={kelas}
      style={{ backgroundColor: style.bg, border: style.border, color: style.color }}
    >
      {/* Status toko libur */}
      {isStoreClosed && closureReason && (
        <div className="flex w-full items-start">
          <IkonBanner type={type} />
          <div className="ml-3 min-w-0 flex-1">
            {title && <p className="text-sm font-medium">{title}</p>}
            {closureReason && (
              <p className="text-xs opacity-90">{closureReason}</p>
            )}
          </div>
          {dapatDitutup && (
            <button
              type="button"
              onClick={mulaiTutup}
              aria-label="Tutup notifikasi"
              title="Tutup"
              className="ml-3 -mr-1 -mt-1 inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md border border-transparent text-base font-bold leading-none opacity-75 transition hover:border-current/30 hover:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-current"
            >
              ×
            </button>
          )}
        </div>
      )}

      {/* Notifikasi biasa */}
      {!isStoreClosed && (
        <div className="flex w-full items-start">
          <IkonBanner type={type} />
          <div className="ml-3 min-w-0 flex-1">
            {title && <p className="text-sm font-medium">{title}</p>}
            {description && <p className="text-xs opacity-90">{description}</p>}
            {children && <div className="text-sm opacity-95">{children}</div>}
          </div>
          {dapatDitutup && (
            <button
              type="button"
              onClick={mulaiTutup}
              aria-label="Tutup notifikasi"
              title="Tutup"
              className="ml-3 -mr-1 -mt-1 inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md border border-transparent text-base font-bold leading-none opacity-75 transition hover:border-current/30 hover:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-current"
            >
              ×
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export default AlertBanner
