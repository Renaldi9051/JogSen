-- Cuti karyawan, diputuskan boss (22 Des 2026). Enum status dipakai bersama pulang cepat.

-- AlterEnum
ALTER TYPE "StatusPulang" RENAME TO "StatusPengajuan";

-- CreateTable
CREATE TABLE "Cuti" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "mulai" TEXT NOT NULL,
    "selesai" TEXT NOT NULL,
    "alasan" TEXT NOT NULL,
    "status" "StatusPengajuan" NOT NULL DEFAULT 'MENUNGGU',
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "diputuskanAt" TIMESTAMPTZ,

    CONSTRAINT "Cuti_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Cuti_userId_mulai_idx" ON "Cuti"("userId", "mulai");

-- CreateIndex
CREATE INDEX "Cuti_status_idx" ON "Cuti"("status");

-- CreateIndex
CREATE INDEX "Cuti_selesai_idx" ON "Cuti"("selesai");

-- AddForeignKey
ALTER TABLE "Cuti" ADD CONSTRAINT "Cuti_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
