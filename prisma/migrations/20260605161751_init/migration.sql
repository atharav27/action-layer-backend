-- CreateEnum
CREATE TYPE "ContentType" AS ENUM ('ARTICLE', 'VIDEO', 'PLAYLIST', 'PDF', 'AUDIO', 'BOOKMARK');

-- CreateEnum
CREATE TYPE "ItemStatus" AS ENUM ('UNREAD', 'IN_PROGRESS', 'COMPLETED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "PlanStatus" AS ENUM ('NOT_STARTED', 'IN_PROGRESS', 'COMPLETED', 'PAUSED');

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('CONSUMER', 'CREATOR');

-- CreateEnum
CREATE TYPE "PlanVisibility" AS ENUM ('PUBLIC', 'RESTRICTED');

-- CreateEnum
CREATE TYPE "PlanAccessType" AS ENUM ('FREE', 'PAID');

-- CreateEnum
CREATE TYPE "CreatorPlanStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "TaskType" AS ENUM ('WATCH', 'READ', 'PRACTICE', 'REFLECT', 'DOWNLOAD');

-- CreateTable
CREATE TABLE "user" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "name" TEXT,
    "role" "UserRole" NOT NULL DEFAULT 'CONSUMER',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "short_link" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "originalUrl" TEXT NOT NULL,
    "title" TEXT,
    "description" TEXT,
    "thumbnail" TEXT,
    "contentType" "ContentType" NOT NULL DEFAULT 'BOOKMARK',
    "customTitle" TEXT,
    "customDescription" TEXT,
    "createdBy" TEXT,
    "tapCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),
    "saveCount" INTEGER NOT NULL DEFAULT 0,
    "planCount" INTEGER NOT NULL DEFAULT 0,
    "completeCount" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "short_link_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "saved_item" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "originalUrl" TEXT NOT NULL,
    "title" TEXT,
    "description" TEXT,
    "thumbnailUrl" TEXT,
    "contentType" "ContentType" NOT NULL DEFAULT 'BOOKMARK',
    "source" TEXT,
    "shortLinkCode" TEXT,
    "category" TEXT,
    "isFavorite" BOOLEAN NOT NULL DEFAULT false,
    "status" "ItemStatus" NOT NULL DEFAULT 'UNREAD',
    "isProcessed" BOOLEAN NOT NULL DEFAULT false,
    "processingStatus" TEXT,
    "processingError" TEXT,
    "processingAttempts" INTEGER NOT NULL DEFAULT 0,
    "processedAt" TIMESTAMP(3),
    "remindAt" TIMESTAMP(3),
    "reminderJobId" TEXT,
    "isPlanRequired" BOOLEAN,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "saved_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plan" (
    "id" TEXT NOT NULL,
    "savedItemId" TEXT NOT NULL,
    "userGoal" TEXT NOT NULL,
    "targetDays" INTEGER NOT NULL,
    "dailyMinutes" INTEGER NOT NULL,
    "experienceLevel" TEXT NOT NULL,
    "extraContext" TEXT,
    "planTitle" TEXT NOT NULL,
    "completionMilestone" TEXT NOT NULL,
    "status" "PlanStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "planType" TEXT NOT NULL DEFAULT 'PERSONAL',
    "sourceCreatorPlanId" TEXT,

    CONSTRAINT "plan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plan_day" (
    "id" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "dayNumber" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "isCompleted" BOOLEAN NOT NULL DEFAULT false,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "plan_day_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plan_step" (
    "id" TEXT NOT NULL,
    "planDayId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "estimatedMinutes" INTEGER NOT NULL,
    "isCompleted" BOOLEAN NOT NULL DEFAULT false,
    "completedAt" TIMESTAMP(3),
    "userNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "plan_step_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "creator_plan" (
    "id" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "coverImage" TEXT,
    "difficulty" TEXT,
    "estimatedDays" INTEGER NOT NULL,
    "dailyMinutes" INTEGER NOT NULL,
    "completionMilestone" TEXT,
    "categoryId" TEXT,
    "visibility" "PlanVisibility" NOT NULL DEFAULT 'PUBLIC',
    "accessType" "PlanAccessType" NOT NULL DEFAULT 'FREE',
    "price" DECIMAL(65,30),
    "status" "CreatorPlanStatus" NOT NULL DEFAULT 'DRAFT',
    "enrollBy" TIMESTAMP(3),
    "shareCode" TEXT,
    "enrollCount" INTEGER NOT NULL DEFAULT 0,
    "completeCount" INTEGER NOT NULL DEFAULT 0,
    "dropoutAnalysis" JSONB,
    "dropoutAnalyzedAt" TIMESTAMP(3),
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "creator_plan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "creator_plan_day" (
    "id" TEXT NOT NULL,
    "creatorPlanId" TEXT NOT NULL,
    "dayNumber" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "creator_plan_day_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "creator_plan_step" (
    "id" TEXT NOT NULL,
    "creatorPlanDayId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "taskType" "TaskType" NOT NULL DEFAULT 'WATCH',
    "url" TEXT,
    "actionPrompt" TEXT,
    "estimatedMinutes" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "creator_plan_step_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "enrollment" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "creatorPlanId" TEXT NOT NULL,
    "planId" TEXT,
    "enrolledAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "enrollment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "category" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "icon" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tag" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "tag_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "creator_plan_tag" (
    "creatorPlanId" TEXT NOT NULL,
    "tagId" TEXT NOT NULL,

    CONSTRAINT "creator_plan_tag_pkey" PRIMARY KEY ("creatorPlanId","tagId")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_email_key" ON "user"("email");

-- CreateIndex
CREATE UNIQUE INDEX "short_link_code_key" ON "short_link"("code");

-- CreateIndex
CREATE UNIQUE INDEX "plan_savedItemId_key" ON "plan"("savedItemId");

-- CreateIndex
CREATE UNIQUE INDEX "creator_plan_shareCode_key" ON "creator_plan"("shareCode");

-- CreateIndex
CREATE UNIQUE INDEX "enrollment_planId_key" ON "enrollment"("planId");

-- CreateIndex
CREATE UNIQUE INDEX "enrollment_userId_creatorPlanId_key" ON "enrollment"("userId", "creatorPlanId");

-- CreateIndex
CREATE UNIQUE INDEX "category_name_key" ON "category"("name");

-- CreateIndex
CREATE UNIQUE INDEX "category_slug_key" ON "category"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "tag_name_key" ON "tag"("name");

-- AddForeignKey
ALTER TABLE "short_link" ADD CONSTRAINT "short_link_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saved_item" ADD CONSTRAINT "saved_item_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan" ADD CONSTRAINT "plan_savedItemId_fkey" FOREIGN KEY ("savedItemId") REFERENCES "saved_item"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan" ADD CONSTRAINT "plan_sourceCreatorPlanId_fkey" FOREIGN KEY ("sourceCreatorPlanId") REFERENCES "creator_plan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_day" ADD CONSTRAINT "plan_day_planId_fkey" FOREIGN KEY ("planId") REFERENCES "plan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_step" ADD CONSTRAINT "plan_step_planDayId_fkey" FOREIGN KEY ("planDayId") REFERENCES "plan_day"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "creator_plan" ADD CONSTRAINT "creator_plan_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "creator_plan" ADD CONSTRAINT "creator_plan_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "creator_plan_day" ADD CONSTRAINT "creator_plan_day_creatorPlanId_fkey" FOREIGN KEY ("creatorPlanId") REFERENCES "creator_plan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "creator_plan_step" ADD CONSTRAINT "creator_plan_step_creatorPlanDayId_fkey" FOREIGN KEY ("creatorPlanDayId") REFERENCES "creator_plan_day"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enrollment" ADD CONSTRAINT "enrollment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enrollment" ADD CONSTRAINT "enrollment_creatorPlanId_fkey" FOREIGN KEY ("creatorPlanId") REFERENCES "creator_plan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enrollment" ADD CONSTRAINT "enrollment_planId_fkey" FOREIGN KEY ("planId") REFERENCES "plan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "creator_plan_tag" ADD CONSTRAINT "creator_plan_tag_creatorPlanId_fkey" FOREIGN KEY ("creatorPlanId") REFERENCES "creator_plan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "creator_plan_tag" ADD CONSTRAINT "creator_plan_tag_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "tag"("id") ON DELETE CASCADE ON UPDATE CASCADE;
