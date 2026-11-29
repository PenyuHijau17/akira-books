// scripts/bersihkan-notifikasi-duplikat.ts
// Pembersihan sekali jalan untuk notifikasi lama yang sudah terlanjur menumpuk.
// Jalankan di dalam container: npx tsx scripts/bersihkan-notifikasi-duplikat.ts
// Aman dijalankan berulang (idempoten). Tidak menghapus akun, pesanan, atau audit.

import { PrismaClient } from '../src/generated/prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { bersihkanDuplikatNotifikasi } from '../src/lib/notifikasiPenyimpanan'

async function utama() {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) throw new Error('DATABASE_URL belum tersedia')

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  })

  try {
    const hasil = await bersihkanDuplikatNotifikasi({ client: prisma })
    const tersisa = await prisma.notification.count()
    console.log(
      `Bersihkan notifikasi selesai: ${hasil.diperiksa} diperiksa, ${hasil.dihapus} duplikat dihapus, ` +
        `${hasil.dinormalkan} kunci dinormalkan, ${tersisa} notifikasi tersisa.`
    )
  } finally {
    await prisma.$disconnect()
  }
}

utama().catch((error) => {
  console.error('Gagal membersihkan notifikasi:', error)
  process.exitCode = 1
})
