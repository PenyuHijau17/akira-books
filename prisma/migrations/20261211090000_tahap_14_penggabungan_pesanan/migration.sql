-- Tahap 14: penggabungan bukti pembayaran QRIS multi-order.
-- Pesanan yang dilebur menyimpan rujukan ke pesanan utama; item & nominal
-- dipindahkan ke pesanan utama saat Admin Utama menyetujui bukti gabungan.

ALTER TABLE "Order" ADD COLUMN "mergedIntoOrderId" TEXT;

CREATE INDEX "Order_mergedIntoOrderId_idx" ON "Order"("mergedIntoOrderId");
