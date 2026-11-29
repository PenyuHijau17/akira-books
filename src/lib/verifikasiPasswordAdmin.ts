// src/lib/verifikasiPasswordAdmin.ts
// Verifikasi Kata Sandi Admin Utama untuk tindakan sensitif Kelola Pengguna.
// Helper sengaja hanya mengembalikan boolean: hash kata sandi tidak pernah
// masuk ke DTO, respons API, atau komponen klien (GR-03).

import { verifyPassword } from '@/lib/auth'
import prisma from '@/lib/prisma'

/**
 * Cocokkan kata sandi yang diketik dengan hash akun ADMIN_UTAMA yang sedang
 * login. Mengambil admin dari database (bukan dari payload klien) sehingga
 * pengguna tidak dapat memverifikasi terhadap hash akun lain.
 */
export async function verifikasiPasswordAdminUtama(
  adminId: string,
  adminPassword: unknown
): Promise<boolean> {
  const kata = String(adminPassword ?? '')
  if (!kata) return false

  const admin = await prisma().user.findUnique({
    where: { id: adminId },
    select: { role: true, isActive: true, passwordHash: true },
  })

  if (!admin || admin.role !== 'ADMIN_UTAMA' || !admin.isActive) return false
  return verifyPassword(kata, admin.passwordHash)
}
