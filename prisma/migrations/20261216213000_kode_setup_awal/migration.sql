CREATE TABLE "KodeSetupAwal" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "dibuatOlehId" TEXT NOT NULL,
    "berakhirAt" TIMESTAMP(3) NOT NULL,
    "dipakaiAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "KodeSetupAwal_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "KodeSetupAwal_tokenHash_key" ON "KodeSetupAwal"("tokenHash");
CREATE INDEX "KodeSetupAwal_berakhirAt_dipakaiAt_idx" ON "KodeSetupAwal"("berakhirAt", "dipakaiAt");
CREATE INDEX "KodeSetupAwal_dibuatOlehId_idx" ON "KodeSetupAwal"("dibuatOlehId");
ALTER TABLE "KodeSetupAwal" ADD CONSTRAINT "KodeSetupAwal_dibuatOlehId_fkey" FOREIGN KEY ("dibuatOlehId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
