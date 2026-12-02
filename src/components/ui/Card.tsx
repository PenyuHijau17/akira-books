"use client"

// src/components/ui/Card.tsx
// Komponen Card dengan sub-Komponen: CardHeader, CardContent, CardFooter
// Tema baca gelap hangat: permukaan var(--bg-surface), border halus var(--border-subtle).

import * as React from "react"

/**
 * Card - Container utama dengan latar gelap hangat dan border halus
 */
export const Card = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  (props, ref) => {
    return (
      <div
        ref={ref}
        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-soft)]"
        {...props}
      />
    )
  }
)

Card.displayName = "Card"

/**
 * CardHeader - Header bagian atas Card
 */
export const CardHeader = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  (props, ref) => {
    return (
      <div
        ref={ref}
        className="mb-5 flex items-start border-b border-[var(--border-subtle)] pb-4"
        {...props}
      />
    )
  }
)

CardHeader.displayName = "CardHeader"

/**
 * CardContent - Konten utama Card
 */
export const CardContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  (props, ref) => {
    return (
      <div
        ref={ref}
        className="flex-1"
        {...props}
      />
    )
  }
)

CardContent.displayName = "CardContent"

/**
 * CardFooter - Footer bagian bawah Card
 */
export const CardFooter = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  (props, ref) => {
    return (
      <div
        ref={ref}
        className="mt-5 flex items-end border-t border-[var(--border-subtle)] pt-4"
        {...props}
      />
    )
  }
)

CardFooter.displayName = "CardFooter"
