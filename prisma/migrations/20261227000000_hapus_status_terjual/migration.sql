-- Hapus status TERJUAL: buku dengan stok 0 kini otomatis berstatus NONAKTIF.
UPDATE "Book"
SET "status" = 'NONAKTIF'
WHERE "status" = 'TERJUAL';

-- Enum BookStatus tidak dipakai kolom mana pun (Book.status bertipe TEXT),
-- tetapi tetap disinkronkan agar tidak lagi memuat nilai TERJUAL.
ALTER TYPE "BookStatus" RENAME TO "BookStatus_lama";
CREATE TYPE "BookStatus" AS ENUM ('TERSEDIA', 'SEDANG_DIPESAN', 'NONAKTIF');
DROP TYPE "BookStatus_lama";
