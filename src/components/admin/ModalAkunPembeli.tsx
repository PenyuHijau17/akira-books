'use client'

// src/components/admin/ModalAkunPembeli.tsx
// Kompatibilitas: pembungkus tipis di atas ModalDetailAkun agar tampilan akun
// pembeli (Top Pembeli) dan Detail Akun (Kelola Pengguna) tetap satu komponen.
// Halaman /admin/laporan kini memakai ModalDetailAkun secara langsung.

import { ModalDetailAkun } from '@/components/admin/ModalDetailAkun'

export type PembeliTopTampilan = {
  pembeliId: string
  nama: string
  email: string
  jumlahTransaksi: number
  totalUnit: number
  totalNominal: number
}

type Props = {
  terbuka: boolean
  pembeli: PembeliTopTampilan | null
  onTutup: () => void
}

export function ModalAkunPembeli({ terbuka, pembeli, onTutup }: Props) {
  return (
    <ModalDetailAkun
      terbuka={terbuka}
      akun={
        pembeli
          ? {
              id: pembeli.pembeliId,
              nama: pembeli.nama,
              email: pembeli.email,
            }
          : null
      }
      ringkasanAwal={
        pembeli
          ? {
              totalTransaksi: pembeli.jumlahTransaksi,
              totalUnit: pembeli.totalUnit,
              totalPembelian: pembeli.totalNominal,
            }
          : null
      }
      onTutup={onTutup}
    />
  )
}

export default ModalAkunPembeli
