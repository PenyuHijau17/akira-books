-- Tahap 14 lanjutan: saluran penjualan (Offline/Online) dan nomor WhatsApp toko.
-- Kolom lama tetap aman: saluran memiliki nilai bawaan 'OFFLINE' untuk data historis.

ALTER TABLE "OfflineSale"
ADD COLUMN IF NOT EXISTS "saluran" TEXT NOT NULL DEFAULT 'OFFLINE';

ALTER TABLE "StoreStatus"
ADD COLUMN IF NOT EXISTS "whatsappNumber" TEXT;

CREATE INDEX IF NOT EXISTS "OfflineSale_saluran_idx" ON "OfflineSale"("saluran");
