import { describe, expect, it } from 'vitest'
import {
  BATAS_GESER_NORMAL_AVATAR,
  ZOOM_MAKS_AVATAR,
  ZOOM_MIN_AVATAR,
  apakahCropNetral,
  batasiGeserAvatar,
  batasiZoomAvatar,
  cropAvatarPengguna,
  hitungAreaPemotongan,
  normalkanCropAvatar,
  ukuranGambarPratinjau,
} from '@/lib/cropAvatar'

describe('Pemotongan avatar 1:1', () => {
  it('mengambil seluruh gambar persegi pada zoom minimum', () => {
    const area = hitungAreaPemotongan({
      lebarGambar: 1000,
      tinggiGambar: 1000,
      kotak: 200,
      zoom: 1,
    })

    expect(area).toEqual({ sx: 0, sy: 0, sw: 1000, sh: 1000 })
  })

  it('memusatkan potongan pada gambar lanskap', () => {
    const area = hitungAreaPemotongan({
      lebarGambar: 2000,
      tinggiGambar: 1000,
      kotak: 200,
      zoom: 1,
    })

    expect(area).toEqual({ sx: 500, sy: 0, sw: 1000, sh: 1000 })
  })

  it('memperkecil area sumber saat zoom diperbesar', () => {
    const area = hitungAreaPemotongan({
      lebarGambar: 2000,
      tinggiGambar: 1000,
      kotak: 200,
      zoom: 2,
    })

    expect(area).toEqual({ sx: 750, sy: 250, sw: 500, sh: 500 })
  })

  it('membatasi zoom pada rentang yang diizinkan', () => {
    expect(batasiZoomAvatar(0.2)).toBe(ZOOM_MIN_AVATAR)
    expect(batasiZoomAvatar(99)).toBe(ZOOM_MAKS_AVATAR)
    expect(batasiZoomAvatar(Number.NaN)).toBe(ZOOM_MIN_AVATAR)
  })

  it('menjaga gambar selalu menutupi kotak pratinjau', () => {
    const tampil = ukuranGambarPratinjau(1000, 500, 200, 1)
    expect(tampil.lebar).toBe(400)
    expect(tampil.tinggi).toBe(200)
    expect(batasiGeserAvatar(999, tampil.lebar, 200)).toBe(100)
    expect(batasiGeserAvatar(-999, tampil.lebar, 200)).toBe(-100)
  })

  it('mengabaikan nilai tidak valid tanpa menghasilkan NaN', () => {
    const area = hitungAreaPemotongan({
      lebarGambar: Number.NaN,
      tinggiGambar: 0,
      kotak: 200,
      zoom: Number.NaN,
      geserX: Number.NaN,
      geserY: Number.NaN,
    })

    expect(Number.isFinite(area.sx)).toBe(true)
    expect(Number.isFinite(area.sy)).toBe(true)
    expect(area.sw).toBeGreaterThan(0)
    expect(area.sh).toBe(area.sw)
  })
})

describe('Potongan avatar tersimpan (link URL)', () => {
  it('menyimpan zoom dan geser yang valid', () => {
    expect(normalkanCropAvatar({ zoom: 2, x: 0.5, y: -0.25 })).toEqual({
      zoom: 2,
      x: 0.5,
      y: -0.25,
    })
  })

  it('mengembalikan null untuk potongan netral', () => {
    expect(normalkanCropAvatar({ zoom: 1, x: 0, y: 0 })).toBeNull()
    expect(normalkanCropAvatar(null)).toBeNull()
    expect(normalkanCropAvatar(undefined)).toBeNull()
    expect(normalkanCropAvatar('bukan objek')).toBeNull()
  })

  it('membatasi zoom dan geser ekstrem', () => {
    const crop = normalkanCropAvatar({ zoom: 99, x: 9999, y: -9999 })
    expect(crop).not.toBeNull()
    expect(crop?.zoom).toBe(ZOOM_MAKS_AVATAR)
    expect(crop?.x).toBe(BATAS_GESER_NORMAL_AVATAR)
    expect(crop?.y).toBe(-BATAS_GESER_NORMAL_AVATAR)
  })

  it('mengganti nilai tidak valid dengan nilai netral', () => {
    const crop = normalkanCropAvatar({ zoom: Number.NaN, x: Number.NaN, y: 'abc' })
    expect(crop).toBeNull()
  })

  it('membaca potongan dari baris pengguna', () => {
    expect(
      cropAvatarPengguna({ avatarCropZoom: 1.5, avatarCropX: -0.3, avatarCropY: 0.2 })
    ).toEqual({ zoom: 1.5, x: -0.3, y: 0.2 })
    expect(cropAvatarPengguna({ avatarCropZoom: null })).toBeNull()
    expect(cropAvatarPengguna(null)).toBeNull()
  })

  it('mengenali potongan netral', () => {
    expect(apakahCropNetral(null)).toBe(true)
    expect(apakahCropNetral({ zoom: 1, x: 0, y: 0 })).toBe(true)
    expect(apakahCropNetral({ zoom: 2, x: 0, y: 0 })).toBe(false)
    expect(apakahCropNetral({ zoom: 1, x: 0.1, y: 0 })).toBe(false)
  })
})
