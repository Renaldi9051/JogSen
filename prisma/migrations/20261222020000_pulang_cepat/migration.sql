-- Permintaan pulang cepat karyawan, diputuskan boss (22 Des 2026).

-- CreateEnum
CREATE TYPE "StatusPulang" AS ENUM ('MENUNGGU', 'DISETUJUI', 'DITOLAK');

-- CreateTable
CREATE TABLE "PulangCepat" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "jam" TEXT NOT NULL,
    "alasan" TEXT NOT NULL,
    "status" "StatusPulang" NOT NULL DEFAULT 'MENUNGGU',
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "diputuskanAt" TIMESTAMPTZ,

    CONSTRAINT "PulangCepat_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PulangCepat_date_idx" ON "PulangCepat"("date");

-- CreateIndex
CREATE INDEX "PulangCepat_status_idx" ON "PulangCepat"("status");

-- CreateIndex
CREATE UNIQUE INDEX "PulangCepat_userId_date_key" ON "PulangCepat"("userId", "date");

-- AddForeignKey
ALTER TABLE "PulangCepat" ADD CONSTRAINT "PulangCepat_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
