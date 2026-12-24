-- Data master Penulis & Penerbit + pembersihan duplikat case-insensitive.
-- Semua nama dirapikan (trim + spasi tunggal) lalu duplikat digabung ke 1 data
-- dengan ejaan kanonik (paling sering dipakai, lalu berawalan huruf kapital).

CREATE TABLE "Author" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Author_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Publisher" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Publisher_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Author_name_key" ON "Author"("name");
CREATE UNIQUE INDEX "Publisher_name_key" ON "Publisher"("name");

-- 1) Kategori: trim spasi berlebih.
UPDATE "Category"
SET "name" = btrim(regexp_replace("name", '\s+', ' ', 'g'))
WHERE "name" <> btrim(regexp_replace("name", '\s+', ' ', 'g'));

-- 2) Kategori: gabungkan duplikat case-insensitive (mis. "Sastra" & "sastra").
CREATE TEMP TABLE "_KategoriKanonik" AS
SELECT "id" AS "duplikatId", "kanonikId"
FROM (
  SELECT
    "id",
    first_value("id") OVER (
      PARTITION BY lower("name")
      ORDER BY ("name" ~ '^[A-Z]') DESC, length("name") DESC, "name" ASC, "id" ASC
    ) AS "kanonikId"
  FROM "Category"
) q
WHERE "id" <> "kanonikId";

UPDATE "Book" b
SET "categoryId" = k."kanonikId"
FROM "_KategoriKanonik" k
WHERE b."categoryId" = k."duplikatId";

INSERT INTO "BookCategory" ("bookId", "categoryId")
SELECT bc."bookId", k."kanonikId"
FROM "BookCategory" bc
JOIN "_KategoriKanonik" k ON bc."categoryId" = k."duplikatId"
ON CONFLICT ("bookId", "categoryId") DO NOTHING;

DELETE FROM "BookCategory" bc
USING "_KategoriKanonik" k
WHERE bc."categoryId" = k."duplikatId";

DELETE FROM "Category" c
USING "_KategoriKanonik" k
WHERE c."id" = k."duplikatId";

DROP TABLE "_KategoriKanonik";

-- 3) Penulis pada Book: rapikan spasi & samakan ejaan duplikat case-insensitive.
CREATE TEMP TABLE "_PenulisKanonik" AS
WITH varian AS (
  SELECT btrim(regexp_replace("author", '\s+', ' ', 'g')) AS "rapi", count(*)::int AS "jumlah"
  FROM "Book"
  WHERE btrim("author") <> ''
  GROUP BY 1
), berperingkat AS (
  SELECT
    "rapi",
    lower("rapi") AS "kunci",
    first_value("rapi") OVER (
      PARTITION BY lower("rapi")
      ORDER BY "jumlah" DESC, ("rapi" ~ '^[A-Z]') DESC, "rapi" ASC
    ) AS "kanonik"
  FROM varian
)
SELECT DISTINCT "kunci", "kanonik"
FROM berperingkat;

UPDATE "Book" b
SET "author" = k."kanonik"
FROM "_PenulisKanonik" k
WHERE lower(btrim(regexp_replace(b."author", '\s+', ' ', 'g'))) = k."kunci"
  AND b."author" <> k."kanonik";

DROP TABLE "_PenulisKanonik";

-- 4) Penerbit pada Book: sama seperti Penulis (abaikan nilai kosong).
CREATE TEMP TABLE "_PenerbitKanonik" AS
WITH varian AS (
  SELECT btrim(regexp_replace("publisher", '\s+', ' ', 'g')) AS "rapi", count(*)::int AS "jumlah"
  FROM "Book"
  WHERE "publisher" IS NOT NULL AND btrim("publisher") <> ''
  GROUP BY 1
), berperingkat AS (
  SELECT
    "rapi",
    lower("rapi") AS "kunci",
    first_value("rapi") OVER (
      PARTITION BY lower("rapi")
      ORDER BY "jumlah" DESC, ("rapi" ~ '^[A-Z]') DESC, "rapi" ASC
    ) AS "kanonik"
  FROM varian
)
SELECT DISTINCT "kunci", "kanonik"
FROM berperingkat;

UPDATE "Book" b
SET "publisher" = k."kanonik"
FROM "_PenerbitKanonik" k
WHERE b."publisher" IS NOT NULL
  AND lower(btrim(regexp_replace(b."publisher", '\s+', ' ', 'g'))) = k."kunci"
  AND b."publisher" <> k."kanonik";

DROP TABLE "_PenerbitKanonik";

-- 5) Isi master Penulis & Penerbit dari data buku yang sudah ada.
INSERT INTO "Author" ("id", "name", "createdAt")
SELECT gen_random_uuid()::text, nama, CURRENT_TIMESTAMP
FROM (SELECT DISTINCT btrim("author") AS nama FROM "Book" WHERE btrim("author") <> '') x
ON CONFLICT ("name") DO NOTHING;

INSERT INTO "Publisher" ("id", "name", "createdAt")
SELECT gen_random_uuid()::text, nama, CURRENT_TIMESTAMP
FROM (SELECT DISTINCT btrim("publisher") AS nama FROM "Book" WHERE "publisher" IS NOT NULL AND btrim("publisher") <> '') x
ON CONFLICT ("name") DO NOTHING;
