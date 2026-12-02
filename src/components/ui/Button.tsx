"use client"

// src/components/ui/Button.tsx
// Tombol UI dengan varian primary, secondary, danger, ghost.
// Tema baca gelap hangat: aksen karamel var(--accent-primary) dengan teks arang var(--bg-page),
// permukaan var(--bg-surface)/var(--bg-surface-muted), dan border halus var(--border-subtle).

import * as React from "react"

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "danger" | "ghost"
  isLoading?: boolean
  /** Teks saat isLoading; default "Memproses...". */
  loadingText?: string
  asChild?: boolean
}

const variants = {
  primary:
    "bg-[var(--accent-primary)] text-[var(--accent-text)] shadow-sm hover:bg-[var(--accent-primary-hover)] hover:shadow active:bg-[var(--accent-primary-active)]",
  secondary:
    "border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated-hover)] active:bg-[var(--bg-surface-muted)]",
  danger:
    "border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger-text)] hover:bg-[var(--status-danger-bg-hover)] active:bg-[var(--status-danger-bg-active)]",
  ghost:
    "text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)]",
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>((props, ref) => {
  const variant = props.variant ?? "primary"
  const isLoading = props.isLoading ?? false
  const {
    className,
    variant: _variant,
    isLoading: _isLoading,
    loadingText = "Memproses...",
    asChild: _asChild,
    disabled,
    children,
    ...rest
  } = props

  return (
    <button
      ref={ref}
      className={[
        "inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-semibold",
        "transition duration-200",
        "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]",
        "disabled:cursor-not-allowed disabled:opacity-50",
        variants[variant] ?? variants.primary,
        isLoading ? "cursor-not-allowed opacity-50" : "cursor-pointer",
        className ?? "",
      ].join(" ")}
      disabled={isLoading || disabled}
      {...rest}
    >
      {isLoading ? (
        <span className="flex items-center justify-center">
          <svg
            className="mr-2 h-4 w-4 animate-spin"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
            />
          </svg>
          {loadingText}
        </span>
      ) : (
        <span className="flex items-center justify-center">{children}</span>
      )}
    </button>
  )
})

Button.displayName = "Button"

/* Default export untuk kemudahan import */
export default Button
