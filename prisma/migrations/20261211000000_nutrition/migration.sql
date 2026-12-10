-- Nutrition facts per ingredient (null = use the standard value for its name)
ALTER TABLE "Ingredient" ADD COLUMN "nutrition" JSONB;
ALTER TABLE "Ingredient" ADD COLUMN "benefit" TEXT;
