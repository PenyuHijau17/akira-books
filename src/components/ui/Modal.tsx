"use client"

// src/components/ui/Modal.tsx
// Dialog modal responsif untuk konfirmasi aksi & form cepat
// Tema baca gelap hangat: panel var(--bg-surface), border var(--border-subtle), aksen var(--accent-primary).

import * as React from "react"

export interface ModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  children: React.ReactNode
  onConfirm?: () => void
  onCancel?: () => void
  confirmText?: string
  cancelText?: string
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
}: ModalProps) => {
  // `open` wajib dipatuhi: tanpa ini dialog selalu terpasang di DOM dan
  // menutupi halaman meski caller mengirim open={false}.
  if (!open) return null

  return (
    <div style={{ position: "fixed", top: 0, left: 0, width: "100%", height: "100%", background: "var(--overlay)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <div role="dialog" aria-modal="true" aria-label={title} style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)", borderRadius: 12, padding: 20, maxWidth: 500, width: "100%", color: "var(--text-primary)", boxShadow: "var(--shadow-strong)" }}>
        <h3 style={{ margin: 0, marginBottom: 16, fontSize: 18, color: "var(--text-primary)" }}>
          {title}
        </h3>
        {children}
        <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 16 }}>
          {/* Jangan bungkus elemen dalam array literal: React akan mengira itu
              daftar dan memberi peringatan "unique key prop" di dev overlay. */}
          {onCancel && (
            <button style={{ marginRight: 8, background: "var(--bg-elevated)", color: "var(--text-primary)", border: "1px solid var(--border-subtle)", borderRadius: 8, padding: "6px 12px", cursor: "pointer" }} onClick={() => { onCancel?.(); onOpenChange(false) }}>
              {cancelText ?? "Batal"}
            </button>
          )}
          {onConfirm && (
            <button
              style={{
                background: "var(--accent-primary)",
                color: "var(--accent-text)",
                border: "none",
                borderRadius: 8,
                padding: "6px 12px",
                fontWeight: 600,
                cursor: "pointer",
              }}
              onClick={() => {
                if (!open) return
                onConfirm?.()
                onOpenChange(false)
              }}
            >
              {confirmText ?? "Ya"}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
