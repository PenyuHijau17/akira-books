// src/lib/masterDataServer.ts
// Operasi server-side untuk Data Master Kategori, Penulis, Penerbit.
// Validasi selalu case-insensitive setelah trim spasi; perubahan nama Penulis/
// Penerbit ikut memperbarui seluruh Book yang memakai nama tersebut.

import prisma from '@/lib/prisma'
import { daftarNamaUnik, kunciNama } from '@/lib/namaBuku'
import {
  cariNamaMasterSama,
  LABEL_JENIS_MASTER,
  pesanDuplikatMaster,
  rapikanNamaMaster,
  validasiNamaMaster,
  type DataMaster,
  type ItemMaster,
  type JenisMaster,
} from '@/lib/masterData'

export class KesalahanMaster extends Error {
  status: number

  constructor(pesan: string, status = 400) {
    super(pesan)
    this.name = 'KesalahanMaster'
    this.status = status
  }
}

type KlienMaster = any
type BarisMaster = { id: string; name: string }

function modelMaster(client: KlienMaster, jenis: JenisMaster) {
  if (jenis === 'kategori') return client.category
  if (jenis === 'penulis') return client.author
  return client.publisher
}

function fieldBukuNama(jenis: 'penulis' | 'penerbit'): 'author' | 'publisher' {
  return jenis === 'penulis' ? 'author' : 'publisher'
}

async function daftarBaris(
  client: KlienMaster,
  jenis: JenisMaster
): Promise<BarisMaster[]> {
  return modelMaster(client, jenis).findMany({
    select: { id: true, name: true },
    orderBy: { name: 'asc' },
  })
}

async function pastikanDaftarNama(
  client: KlienMaster,
  jenis: 'penulis' | 'penerbit',
  namaList: string[]
) {
  if (namaList.length === 0) return
  const ada = await daftarBaris(client, jenis)
  const petaKunci = new Set(ada.map((item: BarisMaster) => kunciNama(item.name)))
  for (const namaMentah of namaList) {
    const nama = rapikanNamaMaster(namaMentah)
    if (!nama) continue
    const kunci = kunciNama(nama)
    if (petaKunci.has(kunci)) continue
    try {
      await modelMaster(client, jenis).create({
        data: { name: nama },
        select: { id: true },
      })
      petaKunci.add(kunci)
    } catch (error: any) {
      if (error?.code !== 'P2002') throw error
      petaKunci.add(kunci)
    }
  }
}

/** Pastikan seluruh nama Penulis/Penerbit pada Book punya baris master. */
export async function pastikanMasterDariBuku(client: KlienMaster = prisma()) {
  const buku = await client.book.findMany({
    select: { author: true, publisher: true },
  })
  const namaPenulis = daftarNamaUnik(buku.map((item: any) => item.author))
  const namaPenerbit = daftarNamaUnik(buku.map((item: any) => item.publisher))
  await pastikanDaftarNama(client, 'penulis', namaPenulis)
  await pastikanDaftarNama(client, 'penerbit', namaPenerbit)
}

/** Pastikan satu nama Penulis/Penerbit terdaftar di master (dipanggil saat simpan buku). */
export async function pastikanNamaMasterTerdaftar(
  client: KlienMaster,
  author: unknown,
  publisher: unknown
) {
  const namaPenulis = rapikanNamaMaster(author)
  const namaPenerbit = rapikanNamaMaster(publisher)
  if (namaPenulis) await pastikanDaftarNama(client, 'penulis', [namaPenulis])
  if (namaPenerbit) await pastikanDaftarNama(client, 'penerbit', [namaPenerbit])
}

export async function daftarNamaMasterBuku(
  client: KlienMaster = prisma()
): Promise<{ penulis: string[]; penerbit: string[] }> {
  await pastikanMasterDariBuku(client)
  const [penulis, penerbit] = await Promise.all([
    client.author.findMany({ select: { name: true } }),
    client.publisher.findMany({ select: { name: true } }),
  ])
  return {
    penulis: daftarNamaUnik(penulis.map((item: any) => item.name)),
    penerbit: daftarNamaUnik(penerbit.map((item: any) => item.name)),
  }
}

async function hitungPemakaianBuku(
  client: KlienMaster,
  jenis: JenisMaster,
  id: string,
  nama: string
): Promise<number> {
  if (jenis === 'kategori') {
    const [buku, relasi] = await Promise.all([
      client.book.findMany({ select: { id: true, categoryId: true } }),
      client.bookCategory.findMany({
        where: { categoryId: id },
        select: { bookId: true },
      }),
    ])
    const idBuku = new Set<string>()
    for (const item of buku) {
      if (item.categoryId === id) idBuku.add(item.id)
    }
    for (const item of relasi) idBuku.add(item.bookId)
    return idBuku.size
  }
  const field = fieldBukuNama(jenis)
  const buku = await client.book.findMany({
    select: { author: true, publisher: true },
  })
  const kunci = kunciNama(nama)
  return buku.filter((item: any) => kunciNama(item[field]) === kunci).length
}

export async function daftarMasterLengkap(
  client: KlienMaster = prisma()
): Promise<DataMaster> {
  await pastikanMasterDariBuku(client)
  const [kategori, penulis, penerbit, buku, relasi] = await Promise.all([
    daftarBaris(client, 'kategori'),
    daftarBaris(client, 'penulis'),
    daftarBaris(client, 'penerbit'),
    client.book.findMany({
      select: { id: true, categoryId: true, author: true, publisher: true },
    }),
    client.bookCategory.findMany({ select: { bookId: true, categoryId: true } }),
  ])

  const bukuPerKategori = new Map<string, Set<string>>()
  const tambahKategori = (categoryId: string, bookId: string) => {
    if (!categoryId || !bookId) return
    const set = bukuPerKategori.get(categoryId) ?? new Set<string>()
    set.add(bookId)
    bukuPerKategori.set(categoryId, set)
  }
  for (const item of buku) tambahKategori(item.categoryId, item.id)
  for (const item of relasi) tambahKategori(item.categoryId, item.bookId)

  const hitungNama = (jenis: 'penulis' | 'penerbit', nama: string) => {
    const field = fieldBukuNama(jenis)
    const kunci = kunciNama(nama)
    return buku.filter((item: any) => kunciNama(item[field]) === kunci).length
  }

  const lengkapi = (
    jenis: JenisMaster,
    baris: BarisMaster[]
  ): ItemMaster[] =>
    baris
      .map((item) => ({
        id: item.id,
        name: item.name,
        jumlahBuku:
          jenis === 'kategori'
            ? (bukuPerKategori.get(item.id)?.size ?? 0)
            : hitungNama(jenis, item.name),
      }))
      .sort((a, b) => a.name.localeCompare(b.name, 'id'))

  return {
    kategori: lengkapi('kategori', kategori),
    penulis: lengkapi('penulis', penulis),
    penerbit: lengkapi('penerbit', penerbit),
  }
}

export async function tambahMaster(
  client: KlienMaster,
  jenis: JenisMaster,
  namaMentah: unknown
): Promise<{ status: 'dibuat' | 'sudah_ada'; item: ItemMaster }> {
  const cek = validasiNamaMaster(namaMentah)
  if (!cek.valid) throw new KesalahanMaster(cek.alasan, 400)

  if (jenis !== 'kategori') await pastikanMasterDariBuku(client)
  const baris = await daftarBaris(client, jenis)
  const sama = cariNamaMasterSama(baris, cek.nama)
  if (sama) {
    return {
      status: 'sudah_ada',
      item: {
        ...sama,
        jumlahBuku: await hitungPemakaianBuku(client, jenis, sama.id, sama.name),
      },
    }
  }

  try {
    const dibuat = await modelMaster(client, jenis).create({
      data: { name: cek.nama },
      select: { id: true, name: true },
    })
    return { status: 'dibuat', item: { ...dibuat, jumlahBuku: 0 } }
  } catch (error: any) {
    if (error?.code === 'P2002') {
      const lagi = cariNamaMasterSama(await daftarBaris(client, jenis), cek.nama)
      if (lagi) {
        return { status: 'sudah_ada', item: { ...lagi, jumlahBuku: 0 } }
      }
    }
    throw error
  }
}

export async function ubahNamaMaster(
  client: KlienMaster,
  jenis: JenisMaster,
  id: string,
  namaMentah: unknown
): Promise<ItemMaster> {
  if (!id) throw new KesalahanMaster('ID data master wajib diisi.', 400)
  const cek = validasiNamaMaster(namaMentah)
  if (!cek.valid) throw new KesalahanMaster(cek.alasan, 400)

  const baris = await daftarBaris(client, jenis)
  const lama = baris.find((item) => item.id === id)
  if (!lama) {
    throw new KesalahanMaster(
      `${LABEL_JENIS_MASTER[jenis]} tidak ditemukan.`,
      404
    )
  }
  const bentrok = cariNamaMasterSama(baris, cek.nama, id)
  if (bentrok) {
    throw new KesalahanMaster(pesanDuplikatMaster(jenis, cek.nama), 409)
  }

  if (jenis === 'kategori') {
    const hasil = await modelMaster(client, jenis).update({
      where: { id },
      data: { name: cek.nama },
      select: { id: true, name: true },
    })
    return {
      ...hasil,
      jumlahBuku: await hitungPemakaianBuku(client, jenis, id, hasil.name),
    }
  }

  const field = fieldBukuNama(jenis)
  const hasil = await client.$transaction(async (tx: KlienMaster) => {
    const diperbarui = await modelMaster(tx, jenis).update({
      where: { id },
      data: { name: cek.nama },
      select: { id: true, name: true },
    })
    if (lama.name !== cek.nama) {
      await tx.book.updateMany({
        where: { [field]: { equals: lama.name, mode: 'insensitive' } },
        data: { [field]: cek.nama },
      })
    }
    return diperbarui
  })
  return {
    ...hasil,
    jumlahBuku: await hitungPemakaianBuku(client, jenis, id, hasil.name),
  }
}

export async function hapusMaster(
  client: KlienMaster,
  jenis: JenisMaster,
  id: string
): Promise<BarisMaster> {
  if (!id) throw new KesalahanMaster('ID data master wajib diisi.', 400)
  const baris = await daftarBaris(client, jenis)
  const lama = baris.find((item) => item.id === id)
  if (!lama) {
    throw new KesalahanMaster(
      `${LABEL_JENIS_MASTER[jenis]} tidak ditemukan.`,
      404
    )
  }

  const jumlah = await hitungPemakaianBuku(client, jenis, id, lama.name)
  if (jumlah > 0) {
    throw new KesalahanMaster(
      `${LABEL_JENIS_MASTER[jenis]} "${lama.name}" masih digunakan oleh ${jumlah} buku sehingga tidak dapat dihapus.`,
      409
    )
  }

  if (jenis === 'kategori') {
    await client.$transaction(async (tx: KlienMaster) => {
      await tx.bookCategory.deleteMany({ where: { categoryId: id } })
      await tx.category.delete({ where: { id } })
    })
  } else {
    await modelMaster(client, jenis).delete({ where: { id } })
  }
  return lama
}
