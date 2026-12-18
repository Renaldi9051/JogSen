-- Karyawan bisa mengganti username sendiri; perubahan dicatat untuk boss (18 Des 2026).

-- CreateTable
CREATE TABLE "PerubahanUsername" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "usernameLama" TEXT NOT NULL,
    "usernameBaru" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PerubahanUsername_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PerubahanUsername_createdAt_idx" ON "PerubahanUsername"("createdAt");

-- CreateIndex
CREATE INDEX "PerubahanUsername_userId_idx" ON "PerubahanUsername"("userId");

-- AddForeignKey
ALTER TABLE "PerubahanUsername" ADD CONSTRAINT "PerubahanUsername_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
