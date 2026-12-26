-- Banner Utama (hero default) sebagai Banner ke-1 yang tampil di Beranda.
-- Banner ini tidak boleh dihapus/dinonaktifkan lewat aplikasi, tetapi dapat
-- diedit judul, deskripsi, tautan, dan gambarnya lewat Kelola Banner.

INSERT INTO "Banner" (
  "id",
  "title",
  "description",
  "imageUrl",
  "url",
  "sortOrder",
  "status",
  "submittedById",
  "createdAt"
)
SELECT
  'banner-hero-utama',
  'Buku pilihan untuk dibawa pulang, Minggu pagi.',
  'Kami merawat koleksi buku original dan bekas yang terkurasi satu per satu. Telusuri katalognya lebih dulu, lalu beli langsung di booth CFD Klaten pada hari Minggu pagi.',
  'default:hero',
  NULL,
  -1,
  'ACTIVE',
  "id",
  CURRENT_TIMESTAMP
FROM "User"
WHERE "role" = 'ADMIN_UTAMA'
ORDER BY "createdAt" ASC
LIMIT 1
ON CONFLICT ("id") DO NOTHING;
