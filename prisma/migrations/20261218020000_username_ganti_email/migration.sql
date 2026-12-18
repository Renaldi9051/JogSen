-- Login memakai username (@nama, huruf kecil), email dihapus (18 Des 2026).
-- Username disimpan tanpa "@". Akun lama diberi username dari bagian depan
-- emailnya (rina@kantor.test -> rina), dibersihkan ke huruf kecil/angka/titik/
-- garis bawah, minimal 3 karakter; kalau bentrok diberi angka (rina2).

ALTER TABLE "User" ADD COLUMN "username" TEXT;

WITH bersih AS (
    SELECT "id", "createdAt",
           left(regexp_replace(lower(split_part("email", '@', 1)), '[^a-z0-9._]', '', 'g'), 27) AS "x"
    FROM "User"
), base AS (
    -- rpad juga memotong teks yang lebih panjang, jadi hanya untuk yang < 3 karakter.
    SELECT "id", "createdAt", CASE WHEN length("x") < 3 THEN rpad("x", 3, '0') ELSE "x" END AS "b"
    FROM bersih
), numbered AS (
    SELECT "id", "b", row_number() OVER (PARTITION BY "b" ORDER BY "createdAt", "id") AS "n"
    FROM base
)
UPDATE "User" u
SET "username" = CASE WHEN numbered."n" = 1 THEN numbered."b" ELSE numbered."b" || numbered."n" END
FROM numbered
WHERE u."id" = numbered."id";

ALTER TABLE "User" ALTER COLUMN "username" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

-- DropIndex
DROP INDEX "User_email_key";

-- AlterTable
ALTER TABLE "User" DROP COLUMN "email";
