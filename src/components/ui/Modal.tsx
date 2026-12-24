"use client"

// src/components/ui/Modal.tsx
// Dialog modal responsif untuk konfirmasi aksi & form cepat.
// Diposisikan tepat di tengah layar (vertikal & horizontal) dengan padding seimbang.
// Tema baca gelap hangat & cerah klasik: panel var(--bg-surface), border var(--border-subtle), aksen var(--accent-primary).

import * as React from "react"

export type ModalSize = "sm" | "md" | "lg" | "xl"

export interface ModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  children: React.ReactNode
  onConfirm?: () => void
  onCancel?: () => void
  confirmText?: string
  cancelText?: string
  size?: ModalSize
  /** Isi footer kustom (mis. dua tombol aksi). Menggantikan tombol bawaan. */
  footer?: React.ReactNode
  /** Elemen tambahan di header, di sebelah judul (mis. kode buku). */
  headerExtra?: React.ReactNode
}

const kelasUkuran: Record<ModalSize, string> = {
  sm: "max-w-[460px]",
  md: "max-w-lg",
  lg: "max-w-2xl",
  xl: "max-w-3xl",
}

export const Modal = ({
  open,
  onOpenChange,
  title,
  children,
  onConfirm,
  onCancel,
  confirmText,
  cancelText,
  size = "md",
  footer,
  headerExtra,
}: ModalProps) => {
  const tutup = React.useCallback(() => {
    onCancel?.()
    onOpenChange(false)
  }, [onCancel, onOpenChange])

  React.useEffect(() => {
    if (!open) return
    const tanganiEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") tutup()
    }
    window.addEventListener("keydown", tanganiEscape)
    return () => window.removeEventListener("keydown", tanganiEscape)
  }, [open, tutup])

  // `open` wajib dipatuhi: tanpa ini dialog selalu terpasang di DOM dan
  // menutupi halaman meski caller mengirim open={false}.
  if (!open) return null

  const adaFooter = footer !== undefined || Boolean(onCancel || onConfirm)

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-[var(--overlay)] p-4 sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) tutup()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={[
          "my-auto flex w-full flex-col overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-strong)]",
          "max-h-[calc(100dvh-2rem)] sm:max-h-[calc(100dvh-3rem)]",
          kelasUkuran[size] ?? kelasUkuran.md,
        ].join(" ")}
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-4 sm:px-6">
          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
            <h3 className="m-0 font-serif text-lg font-semibold leading-snug text-[var(--text-primary)]">
              {title}
            </h3>
            {headerExtra}
          </div>
          <button
            type="button"
            onClick={tutup}
            aria-label="Tutup dialog"
            title="Tutup"
            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-transparent text-lg leading-none text-[var(--text-secondary)] transition hover:border-[var(--border-subtle)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
          >
            ×
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-6">
          {children}
        </div>

        {/* Jangan bungkus elemen dalam array literal: React akan mengira itu
            daftar dan memberi peringatan "unique key prop" di dev overlay. */}
        {adaFooter && (
          <div className="sticky bottom-0 z-10 flex shrink-0 flex-wrap items-center justify-end gap-2.5 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-4 sm:px-6">
            {footer ?? (
              <>
                {onCancel && (
                  <button
                    type="button"
                    className="cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-elevated-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                    onClick={tutup}
                  >
                    {cancelText ?? "Batal"}
                  </button>
                )}
                {onConfirm && (
                  <button
                    type="button"
                    className="cursor-pointer rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-[var(--accent-text)] transition hover:bg-[var(--accent-primary-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                    onClick={() => {
                      if (!open) return
                      onConfirm?.()
                      onOpenChange(false)
                    }}
                  >
                    {confirmText ?? "Ya"}
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
