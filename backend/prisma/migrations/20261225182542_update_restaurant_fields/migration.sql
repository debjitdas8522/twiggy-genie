-- AlterTable
ALTER TABLE "Dish" ADD COLUMN     "vegType" TEXT NOT NULL DEFAULT 'veg';

-- AlterTable
ALTER TABLE "Restaurant" ADD COLUMN     "openHours" TEXT,
ADD COLUMN     "priceBand" INTEGER;
