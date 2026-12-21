'use client'

// src/components/ToastGlobal.tsx
// Mendengarkan event toast global dan menampilkannya mengambang di bawah
// navbar pada halaman/posisi scroll mana pun. Hilang otomatis setelah
// beberapa detik (default 3,5 detik).

import { useEffect, useState } from 'react'
import { Toast } from '@/components/ui'
import {
  EVENT_TOAST_GLOBAL,
  type PayloadToastGlobal,
  type VarianToastGlobal,
} from '@/lib/toastGlobal'

type ToastAktif = {
  id: number
  variant: VarianToastGlobal
  teks: string
  durasiMs: number
}

export function ToastGlobal() {
  const [toast, setToast] = useState<ToastAktif | null>(null)

  useEffect(() => {
    function tangani(event: Event) {
      const detail = (event as CustomEvent<PayloadToastGlobal>).detail
      if (!detail?.teks) return
      setToast({
        id: Date.now() + Math.random(),
        variant: detail.variant || 'info',
        teks: detail.teks,
        durasiMs: detail.durasiMs ?? 3500,
      })
    }
    window.addEventListener(EVENT_TOAST_GLOBAL, tangani)
    return () => window.removeEventListener(EVENT_TOAST_GLOBAL, tangani)
  }, [])

  return (
    <Toast
      key={toast?.id ?? 'kosong'}
      open={Boolean(toast)}
      variant={toast?.variant ?? 'info'}
      autoDismissMs={toast?.durasiMs}
      onClose={() => setToast(null)}
      className="font-medium"
    >
      {toast?.teks}
    </Toast>
  )
}

export default ToastGlobal
