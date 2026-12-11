-- CreateTable
CREATE TABLE "HariLibur" (
    "id" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "keterangan" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HariLibur_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "HariLibur_date_key" ON "HariLibur"("date");
