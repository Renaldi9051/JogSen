-- Pengumuman dan panggilan nama dari boss + notifikasi karyawan (23 Des 2026).

-- CreateEnum
CREATE TYPE "JenisPengumuman" AS ENUM ('PENGUMUMAN', 'PANGGILAN');

-- CreateTable
CREATE TABLE "Pengumuman" (
    "id" TEXT NOT NULL,
    "jenis" "JenisPengumuman" NOT NULL,
    "judul" TEXT NOT NULL,
    "isi" TEXT NOT NULL DEFAULT '',
    "pengirimId" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Pengumuman_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notifikasi" (
    "id" TEXT NOT NULL,
    "pengumumanId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "dibacaAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notifikasi_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Pengumuman_createdAt_idx" ON "Pengumuman"("createdAt");

-- CreateIndex
CREATE INDEX "Pengumuman_jenis_createdAt_idx" ON "Pengumuman"("jenis", "createdAt");

-- CreateIndex
CREATE INDEX "Notifikasi_userId_dibacaAt_createdAt_idx" ON "Notifikasi"("userId", "dibacaAt", "createdAt");

-- CreateIndex
CREATE INDEX "Notifikasi_pengumumanId_dibacaAt_idx" ON "Notifikasi"("pengumumanId", "dibacaAt");

-- CreateIndex
CREATE UNIQUE INDEX "Notifikasi_pengumumanId_userId_key" ON "Notifikasi"("pengumumanId", "userId");

-- AddForeignKey
ALTER TABLE "Pengumuman" ADD CONSTRAINT "Pengumuman_pengirimId_fkey" FOREIGN KEY ("pengirimId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notifikasi" ADD CONSTRAINT "Notifikasi_pengumumanId_fkey" FOREIGN KEY ("pengumumanId") REFERENCES "Pengumuman"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notifikasi" ADD CONSTRAINT "Notifikasi_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
