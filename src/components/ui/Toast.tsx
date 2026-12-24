"use client"

// src/components/ui/Toast.tsx
// Notifikasi mengambang (fixed) tepat di bawah navbar. Karena posisinya fixed,
// pesan tetap terlihat di semua posisi scroll tanpa menggeser tata letak.
// Mendukung auto-dismiss dan tombol tutup manual. 100% Bahasa Indonesia.

import * as React from "react"

export type ToastVariant = "success" | "error" | "warning" | "info"

/** Kelas wadah overlay: menempel di bawah navbar (56–60 px) dan di atas konten. */
export const KELAS_TOAST_MENGAMBANG =
  "pointer-events-none fixed inset-x-0 top-[4.5rem] z-[100] flex justify-center px-4"

export interface ToastProps {
  open?: boolean
  variant?: ToastVariant
  /** Jika > 0, toast otomatis ditutup setelah durasi milidetik. */
  autoDismissMs?: number
  onClose?: () => void
  children?: React.ReactNode
  className?: string
}

const gayaVarian: Record<ToastVariant, React.CSSProperties> = {
  success: {
    backgroundColor: "var(--status-success-bg)",
    border: "1px solid var(--status-success-border)",
    color: "var(--status-success-text)",
  },
  error: {
    backgroundColor: "var(--status-danger-bg)",
    border: "1px solid var(--status-danger-border)",
    color: "var(--status-danger-text)",
  },
  warning: {
    backgroundColor: "var(--status-warning-bg)",
    border: "1px solid var(--status-warning-border)",
    color: "var(--status-warning-text)",
  },
  info: {
    backgroundColor: "var(--status-info-bg)",
    border: "1px solid var(--status-info-border)",
    color: "var(--status-info-text)",
  },
}

/**
 * <Toast> — pesan umpan balik aksi yang mengambang di bawah navbar.
 *
 * Timer auto-dismiss memakai ref agar tidak ter-reset setiap render induk;
 * cukup ubah `autoDismissMs` untuk mengatur ulang durasi.
 */
export function Toast({
  open = true,
  variant = "info",
  autoDismissMs,
  onClose,
  children,
  className,
}: ToastProps) {
  const onCloseRef = React.useRef(onClose)

  React.useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  React.useEffect(() => {
    if (!open || !autoDismissMs || autoDismissMs <= 0) return
    const timer = window.setTimeout(() => onCloseRef.current?.(), autoDismissMs)
    return () => window.clearTimeout(timer)
  }, [open, autoDismissMs])

  if (!open || !children) return null

  return (
    <div
      className={KELAS_TOAST_MENGAMBANG}
      aria-live={variant === "error" ? "assertive" : "polite"}
    >
      <div
        role="status"
        className={[
          "pointer-events-auto flex w-full max-w-lg items-start gap-3 rounded-lg px-4 py-3 text-sm shadow-[var(--shadow-floating)]",
          className ?? "",
        ]
          .filter(Boolean)
          .join(" ")}
        style={gayaVarian[variant] ?? gayaVarian.info}
      >
        <span className="min-w-0 flex-1 break-words">{children}</span>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pemberitahuan"
            title="Tutup"
            className="-mr-1 -mt-1 inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md border border-transparent text-base font-bold leading-none opacity-75 transition hover:border-current/30 hover:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-current"
          >
            ×
          </button>
        ) : null}
      </div>
    </div>
  )
}

export default Toast
