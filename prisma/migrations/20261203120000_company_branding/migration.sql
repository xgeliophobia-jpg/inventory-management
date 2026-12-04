-- CreateTable
CREATE TABLE "CompanyBranding" (
    "id" TEXT NOT NULL DEFAULT 'singleton',
    "logo" BYTEA,
    "logoMime" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CompanyBranding_pkey" PRIMARY KEY ("id")
);
