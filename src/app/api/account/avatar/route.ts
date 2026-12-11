// src/app/api/account/avatar/route.ts
// Foto profil milik sendiri: unggah/ganti/hapus. GR-02: sesi divalidasi server.
// Berkas disimpan lokal di public/uploads/avatars (tanpa layanan eksternal, GR-01).

import { NextResponse } from 'next/server'
import { mkdir, unlink, writeFile } from 'fs/promises'
import path from 'path'
import { getSessionUser } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { berkasAvatarDariUrl, urlAvatar, validasiAvatar, validasiUrlGambarAvatar } from '@/lib/avatar'
import { cropAvatarPengguna, normalkanCropAvatar } from '@/lib/cropAvatar'

const DIRECTORI = path.join(process.cwd(), 'public', 'uploads', 'avatars')

function gagal(pesan: string, status: number) {
  return NextResponse.json({ error: pesan }, { status })
}

async function hapusBerkas(url: string | null | undefined) {
  const nama = berkasAvatarDariUrl(url)
  if (!nama) return
  await unlink(path.join(DIRECTORI, nama)).catch(() => undefined)
}

export async function POST(request: Request) {
  try {
    const pengguna = await getSessionUser(request)
    if (!pengguna) return gagal('Sesi tidak valid. Silakan masuk kembali.', 401)

    // Jalur 1: foto dari link URL (JSON). Hanya https yang divalidasi server.
    const tipe = request.headers.get('content-type') || ''
    if (tipe.includes('application/json')) {
      const body = await request.json().catch(() => null)
      const cekUrl = validasiUrlGambarAvatar(body?.avatarUrl)
      if (!cekUrl.valid || !cekUrl.url)
        return gagal(cekUrl.alasan || 'Link gambar tidak valid.', 400)

      const sebelum = await prisma().user.findUnique({
        where: { id: pengguna.id },
        select: { avatarUrl: true },
      })
      // Simpan juga potongan 1:1 pilihan pengguna agar foto tidak kembali
      // menampilkan gambar penuh setelah modal ditutup.
      const crop = normalkanCropAvatar(body?.crop)
      const diperbarui = await prisma().user.update({
        where: { id: pengguna.id },
        data: {
          avatarUrl: cekUrl.url,
          avatarCropZoom: crop?.zoom ?? null,
          avatarCropX: crop?.x ?? null,
          avatarCropY: crop?.y ?? null,
        },
      })
      // Berkas lokal lama dibersihkan; URL luar cukup diganti di database.
      await hapusBerkas(sebelum?.avatarUrl)

      return NextResponse.json({
        success: true,
        avatarUrl: cekUrl.url,
        crop: cropAvatarPengguna(diperbarui),
      })
    }

    // Jalur 2: unggah berkas hasil potongan 1:1 dari browser.
    const bentuk = await request.formData().catch(() => null)
    const berkas = bentuk?.get('file')
    if (!(berkas instanceof File))
      return gagal('Pilih foto profil terlebih dahulu.', 400)

    const bytes = new Uint8Array(await berkas.arrayBuffer())
    const cek = validasiAvatar({ size: berkas.size, type: berkas.type, bytes })
    if (!cek.valid || !cek.ekstensi)
      return gagal(cek.alasan || 'Foto profil tidak valid.', 400)

    const sebelum = await prisma().user.findUnique({
      where: { id: pengguna.id },
      select: { avatarUrl: true },
    })

    await mkdir(DIRECTORI, { recursive: true })
    const avatarBaru = urlAvatar(pengguna.id, cek.ekstensi)
    await writeFile(path.join(DIRECTORI, berkasAvatarDariUrl(avatarBaru)!), bytes)

    try {
      await prisma().user.update({
        where: { id: pengguna.id },
        data: {
          avatarUrl: avatarBaru,
          // Foto unggahan sudah dipotong di klien; potongan URL lama dibuang.
          avatarCropZoom: null,
          avatarCropX: null,
          avatarCropY: null,
        },
      })
    } catch (error) {
      await hapusBerkas(avatarBaru)
      throw error
    }

    await hapusBerkas(sebelum?.avatarUrl)
    return NextResponse.json({ success: true, avatarUrl: avatarBaru, crop: null })
  } catch (error) {
    console.error('Gagal menyimpan foto profil:', error)
    return gagal('Gagal menyimpan foto profil', 500)
  }
}

export async function DELETE(request: Request) {
  try {
    const pengguna = await getSessionUser(request)
    if (!pengguna) return gagal('Sesi tidak valid. Silakan masuk kembali.', 401)

    const sebelum = await prisma().user.findUnique({
      where: { id: pengguna.id },
      select: { avatarUrl: true },
    })
    await prisma().user.update({
      where: { id: pengguna.id },
      data: {
        avatarUrl: null,
        avatarCropZoom: null,
        avatarCropX: null,
        avatarCropY: null,
      },
    })
    await hapusBerkas(sebelum?.avatarUrl)

    return NextResponse.json({ success: true, avatarUrl: null, crop: null })
  } catch (error) {
    console.error('Gagal menghapus foto profil:', error)
    return gagal('Gagal menghapus foto profil', 500)
  }
}
