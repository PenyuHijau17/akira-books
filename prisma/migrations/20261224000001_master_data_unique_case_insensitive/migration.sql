-- Kunci unik case-insensitive untuk Data Master Kategori, Penulis, Penerbit.
-- Melengkapi validasi aplikasi agar "Sastra" dan "sastra" tidak dapat tersimpan ganda.

CREATE UNIQUE INDEX "Category_name_lower_key" ON "Category"(lower("name"));
CREATE UNIQUE INDEX "Author_name_lower_key" ON "Author"(lower("name"));
CREATE UNIQUE INDEX "Publisher_name_lower_key" ON "Publisher"(lower("name"));
