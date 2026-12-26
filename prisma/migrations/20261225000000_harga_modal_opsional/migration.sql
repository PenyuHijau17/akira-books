-- Harga Modal (costPrice) menjadi opsional: input dihapus dari form UI,
-- tetapi kolom tetap disimpan di database sebagai nullable agar data buku lama aman.

ALTER TABLE "Book" ALTER COLUMN "costPrice" DROP NOT NULL;

-- Riwayat harga modal juga nullable agar perubahan dari/tanpa modal tetap tercatat.
ALTER TABLE "BookCostHistory" ALTER COLUMN "oldCostPrice" DROP NOT NULL;
ALTER TABLE "BookCostHistory" ALTER COLUMN "newCostPrice" DROP NOT NULL;
