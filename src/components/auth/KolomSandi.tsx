'use client'

// src/components/auth/KolomSandi.tsx
// Kolom kata sandi dengan tombol intip (mata) di sisi kanan.
// Dipakai bersama oleh modal auth (Masuk/Daftar) dan formulir Lupa Kata Sandi
// agar tampilan serta perilaku aksesibilitasnya selalu sama.

import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Input } from '@/components/ui'

export function KolomSandi({
  id,
  label,
  nilai,
  onUbah,
  autoComplete,
  helperText,
  disabled,
}: {
  id: string
  label: string
  nilai: string
  onUbah: (nilai: string) => void
  autoComplete?: string
  helperText?: string
  disabled?: boolean
}) {
  const [tampil, setTampil] = useState(false)

  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
      >
        {label}
      </label>
      <div className="relative">
        <Input
          id={id}
          type={tampil ? 'text' : 'password'}
          value={nilai}
          onChange={(event) => onUbah(event.target.value)}
          autoComplete={autoComplete}
          className="pr-11"
          disabled={disabled}
        />
        <button
          type="button"
          onClick={() => setTampil((sebelumnya) => !sebelumnya)}
          aria-label={tampil ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
          title={tampil ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
          aria-pressed={tampil}
          className="absolute inset-y-0 right-0 grid w-10 place-items-center rounded-r-lg text-[var(--text-secondary)] transition hover:text-[var(--text-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
        >
          {tampil ? (
            <EyeOff className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Eye className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>
      {helperText ? (
        <p className="m-0 text-xs text-[var(--text-secondary)]">{helperText}</p>
      ) : null}
    </div>
  )
}

export default KolomSandi
