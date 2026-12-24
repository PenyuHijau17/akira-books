// src/app/api/admin/master/route.ts
// Daftar lengkap Data Master (Kategori, Penulis, Penerbit) untuk modal admin
// di halaman Katalog Buku. GR-02: hanya Admin Biasa/Admin Utama.

import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { getSessionUser } from '@/lib/auth'
import { butuhAksesAdmin } from '@/lib/rbac'
import { daftarMasterLengkap } from '@/lib/masterDataServer'
import { dataMasterKosong } from '@/lib/masterData'

function gagal(pesan: string, status: number) {
  return NextResponse.json({ error: pesan }, { status })
}

export async function GET(request: Request) {
  try {
    const user = await getSessionUser(request)
    if (!user) return gagal('Sesi tidak valid. Silakan masuk kembali.', 401)
    if (!butuhAksesAdmin(user.role)) {
      return gagal('Hanya admin yang dapat mengelola data master', 403)
    }
    const data = await daftarMasterLengkap(prisma())
    return NextResponse.json(data)
  } catch (error) {
    console.error('Error fetching master data:', error)
    return NextResponse.json(
      { ...dataMasterKosong(), error: 'Gagal mengambil data master' },
      { status: 500 }
    )
  }
}
