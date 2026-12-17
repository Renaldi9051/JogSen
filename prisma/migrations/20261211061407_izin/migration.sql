-- CreateEnum
CREATE TYPE "JenisIzin" AS ENUM ('SAKIT', 'IZIN');

-- CreateTable
CREATE TABLE "Izin" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "jenis" "JenisIzin" NOT NULL,
    "alasan" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Izin_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Izin_date_idx" ON "Izin"("date");

-- CreateIndex
CREATE UNIQUE INDEX "Izin_userId_date_key" ON "Izin"("userId", "date");

-- AddForeignKey
ALTER TABLE "Izin" ADD CONSTRAINT "Izin_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
