-- Format laporan baru: Pekerjaan, Progress, Kendala, Rencana ke depan.
-- Kolom lama diganti nama (bukan dihapus) supaya laporan yang sudah ada tetap utuh.
ALTER TABLE "ProgressReport" RENAME COLUMN "title" TO "pekerjaan";
ALTER TABLE "ProgressReport" RENAME COLUMN "content" TO "progress";
ALTER TABLE "ProgressReport" ADD COLUMN "kendala" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ProgressReport" ADD COLUMN "rencana" TEXT NOT NULL DEFAULT '';
