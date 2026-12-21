import { describe, expect, it } from 'vitest'
import { EVENT_TOAST_GLOBAL, tampilkanToastGlobal } from '@/lib/toastGlobal'
describe('toastGlobal', () => {
  it('mengabaikan panggilan saat window tidak ada (SSR) tanpa melempar', () => {
    expect(() => tampilkanToastGlobal({ variant: 'success', teks: 'OK' })).not.toThrow()
    expect(EVENT_TOAST_GLOBAL).toBe('akira:toast:global')
  })
})
