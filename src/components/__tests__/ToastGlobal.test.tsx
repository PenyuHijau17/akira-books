import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { ToastGlobal } from '@/components/ToastGlobal'

describe('ToastGlobal', () => {
  it('tidak merender toast apa pun sebelum ada event', () => {
    expect(renderToStaticMarkup(<ToastGlobal />)).toBe('')
  })
})
