-- AlterTable: add all columns as nullable/with defaults first
ALTER TABLE "Registration"
ADD COLUMN "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN "paymentMethod" TEXT NOT NULL DEFAULT 'card',
ADD COLUMN "quantity"      INTEGER NOT NULL DEFAULT 1,
ADD COLUMN "status"        TEXT NOT NULL DEFAULT 'confirmed',
ADD COLUMN "ticketType"    TEXT NOT NULL DEFAULT 'General Admission',
ADD COLUMN "totalAmount"   DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN "ticketCode"    TEXT;

-- Populate ticketCode for existing rows
UPDATE "Registration" SET "ticketCode" = gen_random_uuid()::text WHERE "ticketCode" IS NULL;

-- Make ticketCode NOT NULL
ALTER TABLE "Registration" ALTER COLUMN "ticketCode" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Registration_ticketCode_key" ON "Registration"("ticketCode");
