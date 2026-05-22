-- AlterTable
ALTER TABLE "saved_item"
ADD COLUMN "processedAt" TIMESTAMP(3),
ADD COLUMN "processingAttempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "processingError" TEXT,
ADD COLUMN "processingStatus" TEXT,
ADD COLUMN "reminderJobId" TEXT;
