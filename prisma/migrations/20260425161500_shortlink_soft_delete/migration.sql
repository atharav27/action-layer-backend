-- AlterTable
ALTER TABLE "short_link"
ADD COLUMN "deletedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "short_link_createdBy_deletedAt_idx"
ON "short_link"("createdBy", "deletedAt");
