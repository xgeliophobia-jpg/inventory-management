-- AlterEnum
BEGIN;
CREATE TYPE "MovementType_new" AS ENUM ('RECEIPT', 'SALE', 'ADJUSTMENT', 'CONSUMPTION', 'PRODUCTION');
ALTER TABLE "StockMovement" ALTER COLUMN "type" TYPE "MovementType_new" USING ("type"::text::"MovementType_new");
ALTER TYPE "MovementType" RENAME TO "MovementType_old";
ALTER TYPE "MovementType_new" RENAME TO "MovementType";
DROP TYPE "public"."MovementType_old";
COMMIT;

-- DropForeignKey
ALTER TABLE "StockLevel" DROP CONSTRAINT "StockLevel_locationId_fkey";

-- DropForeignKey
ALTER TABLE "StockMovement" DROP CONSTRAINT "StockMovement_locationId_fkey";

-- DropIndex
DROP INDEX "StockLevel_itemId_locationId_key";

-- DropIndex
DROP INDEX "StockLevel_locationId_idx";

-- DropIndex
DROP INDEX "StockMovement_locationId_idx";

-- AlterTable
ALTER TABLE "Item" DROP COLUMN "reorderPoint",
DROP COLUMN "sellingPrice",
DROP COLUMN "unitCost";

-- AlterTable
ALTER TABLE "Sale" DROP COLUMN "totalAmount";

-- AlterTable
ALTER TABLE "SaleLine" DROP COLUMN "lineTotal",
DROP COLUMN "unitPrice";

-- AlterTable
ALTER TABLE "SalesOrder" DROP COLUMN "totalAmount";

-- AlterTable
ALTER TABLE "SalesOrderLine" DROP COLUMN "lineTotal",
DROP COLUMN "unitPrice";

-- AlterTable
ALTER TABLE "StockLevel" DROP COLUMN "locationId";

-- AlterTable
ALTER TABLE "StockMovement" DROP COLUMN "locationId";

-- DropTable
DROP TABLE "Location";

-- DropEnum
DROP TYPE "LocationType";

-- CreateIndex
CREATE UNIQUE INDEX "StockLevel_itemId_key" ON "StockLevel"("itemId");
