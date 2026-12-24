import { afterAll, describe, expect, it } from 'vitest'
import prisma from '@/lib/prisma'
import {
  KesalahanMaster,
  hapusMaster,
  tambahMaster,
  ubahNamaMaster,
} from '@/lib/masterDataServer'

const unik = Date.now().toString(36)
const namaKategori = `Kategori Uji ${unik}`
const namaPenulis = `Penulis Uji ${unik}`
const namaPenerbit = `Penerbit Uji ${unik}`
const idKategori: string[] = []
const idPenulis: string[] = []
const idPenerbit: string[] = []
const idBuku: string[] = []

describe('Data Master — validasi & sinkronisasi database', () => {
  afterAll(async () => {
    const db = prisma()
    if (idBuku.length) {
      await db.book.deleteMany({ where: { id: { in: idBuku } } }).catch(() => undefined)
    }
    if (idKategori.length) {
      await db.category.deleteMany({ where: { id: { in: idKategori } } }).catch(() => undefined)
    }
    if (idPenulis.length) {
      await db.author.deleteMany({ where: { id: { in: idPenulis } } }).catch(() => undefined)
    }
    if (idPenerbit.length) {
      await db.publisher.deleteMany({ where: { id: { in: idPenerbit } } }).catch(() => undefined)
    }
  })

  it('menolak duplikat kategori case-insensitive dan merapikan nama baru', async () => {
    const db = prisma()
    const dibuat = await tambahMaster(db, 'kategori', `  ${namaKategori}  `)
    expect(dibuat.status).toBe('dibuat')
    idKategori.push(dibuat.item.id)
    expect(dibuat.item.name).toBe(namaKategori)

    const duplikat = await tambahMaster(
      db,
      'kategori',
      `  ${namaKategori.toLocaleLowerCase('id-ID')}  `
    )
    expect(duplikat.status).toBe('sudah_ada')
    expect(duplikat.item.id).toBe(dibuat.item.id)

    const semua = await db.category.findMany({
      where: { name: { equals: namaKategori, mode: 'insensitive' } },
    })
    expect(semua).toHaveLength(1)
  })

  it('mengganti nama Penulis dan menyinkronkan seluruh buku yang memakainya', async () => {
    const db = prisma()
    const kategori = await db.category.findUnique({ where: { id: idKategori[0] } })
    expect(kategori).not.toBeNull()

    const penulis = await tambahMaster(db, 'penulis', namaPenulis)
    idPenulis.push(penulis.item.id)
    const penerbit = await tambahMaster(db, 'penerbit', namaPenerbit)
    idPenerbit.push(penerbit.item.id)

    const buku = await db.book.create({
      data: {
        code: `MST-${unik}`,
        title: `Buku Uji Master ${unik}`,
        author: namaPenulis.toLocaleLowerCase('id-ID'),
        publisher: namaPenerbit.toLocaleLowerCase('id-ID'),
        sellingPrice: 50000,
        costPrice: 30000,
        stockTotal: 1,
        stockReserved: 0,
        status: 'TERSEDIA',
        categoryId: idKategori[0],
      },
    })
    idBuku.push(buku.id)

    const namaBaru = `${namaPenulis} Baru`
    const diubah = await ubahNamaMaster(db, 'penulis', penulis.item.id, namaBaru)
    expect(diubah.name).toBe(namaBaru)
    expect(diubah.jumlahBuku).toBe(1)

    const bukuSesudah = await db.book.findUnique({ where: { id: buku.id } })
    expect(bukuSesudah?.author).toBe(namaBaru)

    const penerbitDiubah = await ubahNamaMaster(
      db,
      'penerbit',
      penerbit.item.id,
      `${namaPenerbit} Baru`
    )
    expect(penerbitDiubah.name).toBe(`${namaPenerbit} Baru`)
    expect((await db.book.findUnique({ where: { id: buku.id } }))?.publisher).toBe(
      `${namaPenerbit} Baru`
    )
  })

  it('menolak rename ke nama yang sudah ada (case-insensitive)', async () => {
    const db = prisma()
    const lain = await tambahMaster(db, 'penulis', `Penulis Lain ${unik}`)
    idPenulis.push(lain.item.id)
    await expect(
      ubahNamaMaster(
        db,
        'penulis',
        lain.item.id,
        `${namaPenulis} baru`.toLocaleUpperCase('id-ID')
      )
    ).rejects.toMatchObject({ status: 409 })
  })

  it('menolak hapus data yang masih dipakai buku, tetapi mengizinkan data tak terpakai', async () => {
    const db = prisma()
    await expect(hapusMaster(db, 'penulis', idPenulis[0])).rejects.toBeInstanceOf(
      KesalahanMaster
    )

    const bebas = await tambahMaster(db, 'penerbit', `Penerbit Bebas ${unik}`)
    idPenerbit.push(bebas.item.id)
    const dihapus = await hapusMaster(db, 'penerbit', bebas.item.id)
    expect(dihapus.name).toBe(`Penerbit Bebas ${unik}`)
    idPenerbit.splice(idPenerbit.indexOf(bebas.item.id), 1)
  })
})
