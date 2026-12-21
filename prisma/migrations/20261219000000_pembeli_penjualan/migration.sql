-- Relasi opsional pembeli terdaftar pada transaksi penjualan (OfflineSale).
-- Boleh kosong untuk pembeli umum / non-akun.
ALTER TABLE "OfflineSale" ADD COLUMN "buyerUserId" TEXT;

CREATE INDEX "OfflineSale_buyerUserId_idx" ON "OfflineSale"("buyerUserId");
