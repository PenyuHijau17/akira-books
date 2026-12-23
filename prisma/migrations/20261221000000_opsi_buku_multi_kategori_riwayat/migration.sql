-- Tahap 15:
-- 1) Penerbit & Tahun Terbit opsional (boleh kosong).
-- 2) Multi-kategori buku: isi awal BookCategory dari Book.categoryId.
-- 3) Riwayat penjualan tetap utuh saat buku dihapus: bookId item boleh NULL
--    (snapshot judul/kode/harga/laba tetap tersimpan).

ALTER TABLE "Book" ALTER COLUMN "publisher" DROP NOT NULL;
ALTER TABLE "Book" ALTER COLUMN "publishYear" DROP NOT NULL;

ALTER TABLE "OrderItem" ALTER COLUMN "bookId" DROP NOT NULL;
ALTER TABLE "OrderItem" ALTER COLUMN "bookBookId" DROP NOT NULL;

ALTER TABLE "OfflineSaleItem" ALTER COLUMN "bookId" DROP NOT NULL;
ALTER TABLE "OfflineSaleItem" ALTER COLUMN "bookBookId" DROP NOT NULL;

CREATE INDEX IF NOT EXISTS "BookCategory_categoryId_idx" ON "BookCategory"("categoryId");

INSERT INTO "BookCategory" ("bookId", "categoryId")
SELECT "id", "categoryId"
FROM "Book"
WHERE "categoryId" IS NOT NULL AND btrim("categoryId") <> ''
ON CONFLICT ("bookId", "categoryId") DO NOTHING;
