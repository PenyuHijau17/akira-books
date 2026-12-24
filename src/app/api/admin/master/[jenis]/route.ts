// src/app/api/admin/master/[jenis]/route.ts
// Tambah/ubah/hapus Data Master Kategori, Penulis, Penerbit.
// Validasi case-insensitive (trim spasi) agar "Sastra" & "sastra" tidak ganda.
// GR-02: otorisasi server-side untuk Admin Biasa dan Admin Utama.

import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { getSessionUser } from '@/lib/auth'
import { butuhAksesAdmin } from '@/lib/rbac'
import { catatAudit } from '@/lib/pembayaranServer'
import {
  LABEL_JENIS_MASTER,
  adalahJenisMaster,
  type JenisMaster,
} from '@/lib/masterData'
import {
  KesalahanMaster,
  hapusMaster,
  tambahMaster,
  ubahNamaMaster,
} from '@/lib/masterDataServer'

function gagal(pesan: string, status: number) {
  return NextResponse.json({ error: pesan }, { status })
}

function namaAksi(jenis: JenisMaster, operasi: 'BUAT' | 'UBAH' | 'HAPUS') {
  return `${operasi}_${jenis.toUpperCase()}`
}

function tanganiKesalahan(error: unknown) {
  if (error instanceof KesalahanMaster) {
    return gagal(error.message, error.status)
  }
  console.error('Error mengelola data master:', error)
  return gagal('Gagal mengelola data master', 500)
}

type Konteks = { params: Promise<{ jenis: string }> }

async function bacaJenis(context: Konteks): Promise<JenisMaster | null> {
  const { jenis } = await context.params
  return adalahJenisMaster(jenis) ? jenis : null
}

export async function POST(request: Request, context: Konteks) {
  try {
    const user = await getSessionUser(request)
    if (!user) return gagal('Sesi tidak valid. Silakan masuk kembali.', 401)
    if (!butuhAksesAdmin(user.role)) {
      return gagal('Hanya admin yang dapat menambah data master', 403)
    }
    const jenis = await bacaJenis(context)
    if (!jenis) return gagal('Jenis data master tidak valid', 400)

    const body = await request.json().catch(() => null)
    const hasil = await tambahMaster(prisma(), jenis, body?.name)
    if (hasil.status === 'sudah_ada') {
      return gagal(
        `${LABEL_JENIS_MASTER[jenis]} "${hasil.item.name}" sudah ada.`,
        409
      )
    }
    await catatAudit({
      actorId: user.id,
      actorRole: user.role,
      action: namaAksi(jenis, 'BUAT'),
      targetEntity: LABEL_JENIS_MASTER[jenis],
      targetId: hasil.item.id,
      oldValue: {},
      newValue: { id: hasil.item.id, name: hasil.item.name },
      reason: `Penambahan data master ${LABEL_JENIS_MASTER[jenis]}`,
    })
    return NextResponse.json(
      {
        success: true,
        item: hasil.item,
        message: `${LABEL_JENIS_MASTER[jenis]} berhasil ditambahkan`,
      },
      { status: 201 }
    )
  } catch (error) {
    return tanganiKesalahan(error)
  }
}

export async function PATCH(request: Request, context: Konteks) {
  try {
    const user = await getSessionUser(request)
    if (!user) return gagal('Sesi tidak valid. Silakan masuk kembali.', 401)
    if (!butuhAksesAdmin(user.role)) {
      return gagal('Hanya admin yang dapat mengubah data master', 403)
    }
    const jenis = await bacaJenis(context)
    if (!jenis) return gagal('Jenis data master tidak valid', 400)

    const body = await request.json().catch(() => null)
    const id = String(body?.id ?? '').trim()
    if (!id) return gagal('ID data master wajib diisi', 400)

    const sebelum =
      (await (jenis === 'kategori'
        ? prisma().category.findUnique({ where: { id }, select: { id: true, name: true } })
        : jenis === 'penulis'
          ? prisma().author.findUnique({ where: { id }, select: { id: true, name: true } })
          : prisma().publisher.findUnique({ where: { id }, select: { id: true, name: true } }))) ?? {}
    const item = await ubahNamaMaster(prisma(), jenis, id, body?.name)
    await catatAudit({
      actorId: user.id,
      actorRole: user.role,
      action: namaAksi(jenis, 'UBAH'),
      targetEntity: LABEL_JENIS_MASTER[jenis],
      targetId: item.id,
      oldValue: sebelum,
      newValue: { id: item.id, name: item.name },
      reason: `Perubahan nama data master ${LABEL_JENIS_MASTER[jenis]}`,
    })
    return NextResponse.json({ success: true, item })
  } catch (error) {
    return tanganiKesalahan(error)
  }
}

export async function DELETE(request: Request, context: Konteks) {
  try {
    const user = await getSessionUser(request)
    if (!user) return gagal('Sesi tidak valid. Silakan masuk kembali.', 401)
    if (!butuhAksesAdmin(user.role)) {
      return gagal('Hanya admin yang dapat menghapus data master', 403)
    }
    const jenis = await bacaJenis(context)
    if (!jenis) return gagal('Jenis data master tidak valid', 400)

    const url = new URL(request.url)
    const body = await request.json().catch(() => null)
    const id = String(body?.id ?? url.searchParams.get('id') ?? '').trim()
    if (!id) return gagal('ID data master wajib diisi', 400)

    const lama = await hapusMaster(prisma(), jenis, id)
    await catatAudit({
      actorId: user.id,
      actorRole: user.role,
      action: namaAksi(jenis, 'HAPUS'),
      targetEntity: LABEL_JENIS_MASTER[jenis],
      targetId: id,
      oldValue: lama,
      newValue: {},
      reason: `Penghapusan data master ${LABEL_JENIS_MASTER[jenis]}`,
    })
    return NextResponse.json({
      success: true,
      message: `${LABEL_JENIS_MASTER[jenis]} berhasil dihapus`,
    })
  } catch (error) {
    return tanganiKesalahan(error)
  }
}
