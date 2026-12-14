-- Tahap 14: Diskon Produk (buku) dan Diskon Transaksi (penjualan offline).
-- Semua nilai snapshot keuangan disimpan per unit agar laporan memakai uang riil.

-- Diskon produk pada master buku.
ALTER TABLE "Book"
  ADD COLUMN "discountType" TEXT,
  ADD COLUMN "discountValue" INTEGER,
  ADD COLUMN "discountStartAt" TIMESTAMP(3),
  ADD COLUMN "discountEndAt" TIMESTAMP(3);

-- Snapshot keuangan pada item pesanan online.
ALTER TABLE "OrderItem"
  ADD COLUMN "hargaNormal" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "nominalDiskon" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "hargaFinal" INTEGER NOT NULL DEFAULT 0;

-- Backfill data lama: tanpa diskon, harga final = harga snapshot.
UPDATE "OrderItem"
SET "hargaNormal" = "snapshotSellingPrice",
    "nominalDiskon" = 0,
    "hargaFinal" = "snapshotSellingPrice";

-- Diskon transaksi kasir pada penjualan offline.
ALTER TABLE "OfflineSale"
  ADD COLUMN "diskonTipe" TEXT,
  ADD COLUMN "diskonNilai" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "nominalDiskonTransaksi" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "totalSebelumDiskon" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "totalAkhir" INTEGER NOT NULL DEFAULT 0;

-- Snapshot keuangan pada item penjualan offline.
ALTER TABLE "OfflineSaleItem"
  ADD COLUMN "hargaNormal" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "nominalDiskon" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "hargaFinal" INTEGER NOT NULL DEFAULT 0;

UPDATE "OfflineSaleItem"
SET "hargaNormal" = "actualSellingPrice",
    "nominalDiskon" = 0,
    "hargaFinal" = "actualSellingPrice";

-- Backfill total transaksi offline lama (tanpa diskon transaksi).
UPDATE "OfflineSale" s
SET "totalSebelumDiskon" = COALESCE(t.total, 0),
    "totalAkhir" = COALESCE(t.total, 0)
FROM (
  SELECT "offlineSaleId", SUM("subtotal") AS total
  FROM "OfflineSaleItem"
  GROUP BY "offlineSaleId"
) t
WHERE t."offlineSaleId" = s."id";
